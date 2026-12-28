import { describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { fireEvent, screen, within } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import type { AssignmentTask, World, WorldChange } from '@/lib/types/world';
import { governmentState } from '@/lib/game-engine/test-helpers';
import { applyActs, stepWorld } from '@/lib/game-engine/world/engine';
import { amend, appoint, assign } from '@/lib/game-engine/world/people';
import { TeamScreen } from '@/components/screens/team/TeamScreen';
import { TeamMoves } from './TeamMoves';
import { useUiPreferences } from '@/lib/store/uiPreferences';
import { AssignmentDialog } from './AssignmentDialog';
import { ContestCard } from './ContestCard';
import { backContest } from '@/lib/game-engine/world/people';
import { briefing, worldWatch } from '@/lib/game-engine/briefing';
import { CabinetSelectionView } from '@/components/modules/coalition/CabinetSelectionView';
import { GameLoop } from '@/lib/game-engine/GameLoop';
import { openingState } from '@/lib/game-engine/government';
import { createInitialState } from '@/lib/game-engine/GameState';
import { findCard } from '@/lib/game-engine/action-availability';
import { suggestedTalk, teamOffices } from '@/lib/game-engine/team';
import { TeamProposal } from '@/components/cockpit/ContextColumn';

const set = (institution: string, parameter: string, value: number): WorldChange => ({ kind: 'set_parameter', institution, parameter, value });
const withRailBill = (): World => applyActs(governmentState(2, 4).world!, 'SPD', [{ kind: 'propose', changes: [set('rail_investment', 'bnPerYear', 15)] }], { id: 'rail', title: 'Schienenoffensive' }).world;

/** The dialog with a world that answers like the store does. */
function Harness({ initial }: { initial?: { person?: string; task?: AssignmentTask } }) {
  const [world, setWorld] = useState(withRailBill);
  return (
    <>
      <AssignmentDialog world={world} open onOpenChange={() => undefined} initial={initial}
        onAssign={(person, task) => setWorld(current => assign(current, person, task))}
        onAmend={(proposal, actor, person, scale) => setWorld(current => amend(current, proposal, actor, person, scale))} onInterview={() => undefined} />
      <p data-testid="rail">{world.proposals!.at(-1)!.changes.map(change => (change.kind === 'set_parameter' ? change.value : 0)).join()}</p>
    </>
  );
}

describe('the team on screen (data model 2.10)', () => {
  it('offers a group an alliance: its answer before the offer, what the promise binds you to, and the deadline in the briefing (L10, T3)', () => {
    renderWithI18n(<Harness />);
    fireEvent.click(screen.getByLabelText('Bündnis mit einem Verband'));
    fireEvent.change(screen.getByLabelText('Verband'), { target: { value: 'eigentuemer' } });
    const preview = screen.getByRole('region', { name: 'Vorschau des Auftrags' });
    // No tie to the party: the refusal and its reason, and no law to promise.
    expect(preview).toHaveTextContent('Haus & Grund: „Mit der SPD arbeiten wir nicht zusammen.“');
    expect(screen.queryByLabelText('Versprochenes Gesetz')).toBeNull();
    fireEvent.change(screen.getByLabelText('Verband'), { target: { value: 'mieterbund' } });
    expect(preview).toHaveTextContent(/Deutscher Mieterbund: „Das hilft unseren Mitgliedern\. Wir sind dabei\.“ 12 Monate lang/);
    expect(preview).toHaveTextContent('Bringst du das Gesetz nicht ein, bricht das Bündnis');
    const promised = (screen.getByLabelText('Versprochenes Gesetz') as HTMLSelectElement).value;
    fireEvent.click(screen.getByRole('button', { name: 'Auftrag erteilen' }));
    expect(screen.getByRole('region', { name: 'Ergebnis des Auftrags' })).toHaveTextContent(promised.split(':')[0]);
  });

  it('keeps the promised value from the defeat even when a smaller step would do', () => {
    const task: AssignmentTask = { kind: 'alliance', group: 'mieterbund', demand: { institution: 'rent_regulation', parameter: 'strictness', value: 1 } };
    const onAssign = vi.fn();
    renderWithI18n(<AssignmentDialog world={withRailBill()} open onOpenChange={vi.fn()} initial={{ task }} onAssign={onAssign} onAmend={vi.fn()} onInterview={vi.fn()} />);
    expect(onAssign).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Auftrag erteilen' }));
    expect(onAssign).toHaveBeenCalledWith(expect.any(String), task);
  });

  it('reminds you of the promise until it is kept', () => {
    const state = governmentState(2, 4);
    const task: AssignmentTask = { kind: 'alliance', group: 'mieterbund', demand: { institution: 'rent_regulation', parameter: 'strictness', value: 0.8 } };
    const world = stepWorld(assign(state.world!, 'spd-lorenz', task));
    expect(world.alliances).toHaveLength(1);
    expect(worldWatch(world).map(line => line.text).join()).toMatch(/Versprochen im Bündnis mit dem Deutschen Mieterbund: ein Gesetz bis /);
    const kept = stepWorld(applyActs(world, 'SPD', [{ kind: 'propose', changes: [set('rent_regulation', 'strictness', 0.8)] }], { id: 'rent', title: 'Mietrecht' }).world);
    expect(worldWatch(kept).some(line => line.text.startsWith('Versprochen'))).toBe(false);
  });

  it('puts a challenge for the chair before the manager: who, when, how it would go today and why, and three choices', () => {
    const state = governmentState(2, 4);
    const world = structuredClone(state.world!);
    world.people!.contest = { office: 'party_chair', challenger: 'spd-dietrich', challengerOffice: null, holder: 'spd-kessler', announced: 2, decides: 3 };
    const onBack = vi.fn();
    const { unmount } = renderWithI18n(<ContestCard world={world} onBack={onBack} blocked={null} />);
    const card = screen.getByRole('region', { name: 'Kampfkandidatur um den Parteivorsitz' });
    expect(card).toHaveTextContent('Miriam Kessler');
    expect(card).toHaveTextContent('Sven Dietrich');
    expect(card).toHaveTextContent(/Parteitag im April 2025/);
    expect(within(card).getByRole('status')).toHaveTextContent(/^Nach heutigem Stand (behält Miriam Kessler|übernimmt Sven Dietrich) den Parteivorsitz \((knapp|klar|deutlich)\)\.$/);
    expect(within(card).getByRole('list', { name: 'Was die Delegierten bewegt' })).toHaveTextContent('Stimmung der Flügel zur Parteiführung');
    expect(card).toHaveTextContent('Ein Amt für Sven Dietrich');
    fireEvent.click(within(card).getByRole('button', { name: 'Hinter Miriam Kessler stellen' }));
    expect(onBack).toHaveBeenCalledWith('spd-kessler');
    fireEvent.click(within(card).getByRole('button', { name: 'Neutral bleiben' }));
    expect(onBack).toHaveBeenLastCalledWith(null);
    unmount();

    // Once the manager has said, the card says so; the briefing puts the contest on the desk.
    const backed = backContest(world, 'spd-kessler');
    renderWithI18n(<ContestCard world={backed} onBack={onBack} blocked={null} />);
    expect(screen.getByRole('region', { name: 'Kampfkandidatur um den Parteivorsitz' })).toHaveTextContent('Du stehst hinter Miriam Kessler.');
    expect(screen.queryByRole('button', { name: 'Neutral bleiben' })).toBeNull();
    const agenda = briefing({ ...state, world: backed })!.agenda;
    expect(agenda).toContainEqual(expect.objectContaining({ tone: 'warning', text: 'Kampfkandidatur: Sven Dietrich gegen Miriam Kessler', detail: expect.stringContaining('Du stehst hinter Miriam Kessler.') }));
  });

  it('shows unrest, the other parties\' heads and a reshuffle\'s consequences before it happens (team screen)', () => {
    const world = structuredClone(governmentState(2, 4).world!);
    Object.assign(world.people!.persons['spd-dietrich'], { ambition: 18, popularity: 50, loyalty: 6 });
    world.variables['members.SPD'] = 25;
    const onAppoint = vi.fn();
    renderWithI18n(<TeamScreen world={world} actions={{ blocked: null, onAppoint, onAssign: vi.fn() }} />);
    expect(screen.getByRole('heading', { name: 'Wer trägt was?' })).toBeInTheDocument();
    const unrest = screen.getByRole('list', { name: 'Unruhe im Team' });
    expect(within(unrest).getAllByRole('listitem')[0]).toHaveTextContent('Sven Dietrich könnte gegen Miriam Kessler um den Parteivorsitz kandidieren');
    // The selected person (the first minister) with abilities and a role to choose.
    const detail = screen.getByRole('region', { name: 'Person: Jens Ostermann' });
    expect(detail).toHaveTextContent('Fachkenntnis');
    fireEvent.click(within(detail).getByRole('button', { name: /Rolle wählen/ }));
    fireEvent.click(screen.getByRole('button', { name: /Generalsekretariat/ }));
    expect(screen.getByRole('list', { name: 'Folgen' })).toHaveTextContent('Jonas Weidner');
    fireEvent.click(screen.getByRole('button', { name: 'Umbesetzen' }));
    expect(onAppoint).toHaveBeenCalledWith('general_secretary', 'spd-ostermann');

    fireEvent.click(screen.getByRole('tab', { name: 'Beziehungen' }));
    const figures = screen.getByRole('region', { name: 'Köpfe der anderen Parteien' });
    expect(figures).toHaveTextContent('Konrad Berger');
    expect(figures).toHaveTextContent('was sie im Spiel tun, ist Fiktion');
  });

  it('shows the party from the Bund to the Kommunen, the Länder it governs, the wings and the next generation', () => {
    const world = governmentState(2, 4).world!;
    renderWithI18n(<TeamScreen world={world} actions={{ blocked: null, onAppoint: vi.fn(), onAssign: vi.fn(), onOwnMove: vi.fn() }} />);
    fireEvent.click(screen.getByRole('tab', { name: 'Struktur' }));
    const laender = screen.getByRole('region', { name: 'Länder: Regierung' });
    expect(within(laender).getByRole('heading', { name: /^In \d+ Ländern regiert die SPD mit$/ })).toBeInTheDocument();
    expect(within(laender).getAllByRole('row').length).toBeGreaterThan(5);
    fireEvent.click(screen.getByRole('tab', { name: 'Flügel' }));
    expect(screen.getByRole('region', { name: 'Jusos' })).toHaveTextContent('30 %');
    fireEvent.click(screen.getByRole('tab', { name: 'Nachwuchs' }));
    expect(screen.getByRole('region', { name: 'Nachwuchs' })).toHaveTextContent('Lena Hartwig');
  });

  it('gives an assignment with a preview, reports the answer at once and lets the player pay a talk\'s price', () => {
    const world = withRailBill();
    const leader = world.people!.offices.group_leader.holder!;
    renderWithI18n(<Harness initial={{ person: leader, task: { kind: 'talk', proposal: world.proposals!.at(-1)!.id, actor: 'CDU' } }} />);
    const preview = screen.getByRole('region', { name: 'Vorschau des Auftrags' });
    expect(preview).toHaveTextContent('Heute: CDU/CSU lehnt ab');
    expect(preview).toHaveTextContent(/ihr Preis: Schieneninvestitionen/);
    fireEvent.click(screen.getByRole('button', { name: 'Auftrag erteilen' }));
    const result = screen.getByRole('region', { name: 'Ergebnis des Auftrags' });
    expect(result).toHaveTextContent('Stefan Lorenz: Gespräch mit CDU/CSU');
    expect(result).toHaveTextContent('CDU/CSU wäre dabei mit');
    fireEvent.click(within(result).getByRole('button', { name: 'Entwurf so ändern' }));
    expect(screen.getByText('Der Entwurf ist geändert.')).toBeInTheDocument();
    expect(Number(screen.getByTestId('rail').textContent)).toBeLessThan(15);
  });

  it('lists who still has assignments this month and what this month\'s assignments did', () => {
    let world = withRailBill();
    const leader = world.people!.offices.group_leader.holder!;
    world = assign(world, leader, { kind: 'talk', proposal: world.proposals!.at(-1)!.id, actor: 'CDU' });
    const onOpen = vi.fn();
    const onAmend = vi.fn();
    renderWithI18n(<TeamMoves world={world} onOpen={onOpen} onAmend={onAmend} blocked={null} />);
    fireEvent.click(screen.getByRole('button', { name: 'Auftrag an Stefan Lorenz' }));
    expect(onOpen).toHaveBeenCalledWith(leader);
    const done = screen.getByRole('list', { name: 'Aufträge dieses Monats' });
    expect(done).toHaveTextContent('Stefan Lorenz: Gespräch mit CDU/CSU');
    fireEvent.click(within(done).getByRole('button', { name: /^Entwurf auf \d+ % abschwächen$/ }));
    expect(onAmend).toHaveBeenCalledWith(world.proposals!.at(-1)!.id, 'CDU', leader, expect.any(Number));
  });

  it('says a talk\'s answer and its price without the model\'s values at the simple level (December 28)', () => {
    useUiPreferences.setState({ detailLevel: 'simple' });
    const world = withRailBill();
    const leader = world.people!.offices.group_leader.holder!;
    renderWithI18n(<Harness initial={{ person: leader, task: { kind: 'talk', proposal: world.proposals!.at(-1)!.id, actor: 'CDU' } }} />);
    const preview = screen.getByRole('region', { name: 'Vorschau des Auftrags' });
    expect(preview).toHaveTextContent('CDU/CSU sagt heute Nein');
    expect(preview).toHaveTextContent('Stefan Lorenz verhandelt stark.');
    expect(preview).toHaveTextContent(/außer du kommst ihr entgegen: Schieneninvestitionen.*Damit bekämst du .+ deines Vorhabens\./);
    expect(preview).not.toHaveTextContent(/wiegt|%/);
    fireEvent.click(screen.getByRole('button', { name: 'Auftrag erteilen' }));
    const result = screen.getByRole('region', { name: 'Ergebnis des Auftrags' });
    expect(result).toHaveTextContent('CDU/CSU wäre dabei mit');
    expect(result).toHaveTextContent(/Den Entwurf auf etwa .+ abschwächen und so die Zustimmung bekommen\?/);
    expect(result).not.toHaveTextContent('%');
  });

  it('forms the team at the start: a suggestion fills every office, and the choice reaches the government', () => {
    const onForm = vi.fn();
    renderWithI18n(<CabinetSelectionView obtainedMinistries={['Finanzen', 'Verteidigung', 'Wohnen']} onFormCabinet={onForm} onBack={vi.fn()} />);
    const swear = screen.getByRole('button', { name: 'Regierung vereidigen' });
    // The screen opens with the leadership's suggestion in every office (October 28): ready to swear in, open to change.
    expect(swear).toBeEnabled();
    // The chair, the ministries, the parliamentary group and the party headquarters.
    expect(screen.getAllByRole('group')).toHaveLength(6);
    fireEvent.change(screen.getByLabelText('Besetzung: Ministerium Verteidigung'), { target: { value: '' } });
    expect(swear).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Team vorschlagen' }));
    expect(swear).toBeEnabled();
    expect(screen.getByLabelText('Besetzung: Ministerium Verteidigung')).toHaveValue('spd-becker');
    fireEvent.change(screen.getByLabelText('Besetzung: Generalsekretariat'), { target: { value: 'talent-hartwig' } });
    expect(screen.getByText(/Gestaltungskraft ×/)).toBeInTheDocument();
    fireEvent.click(swear);
    expect(onForm).toHaveBeenCalledWith(
      expect.objectContaining({ Verteidigung: 'spd-becker', Finanzen: 'spd-ostermann' }),
      expect.objectContaining({ party_chair: 'spd-kessler', general_secretary: 'talent-hartwig', group_leader: 'spd-lorenz' }),
    );

    // The SPD's statute lets the chair also run a ministry (owner, October 15): she keeps the chair, and the team check says what it costs.
    const finance = screen.getByLabelText('Besetzung: Ministerium Finanzen');
    expect(within(finance).getByRole('option', { name: /^Miriam Kessler.*\(zusätzlich zum Parteivorsitz\)$/ })).toBeInTheDocument();
    expect(within(screen.getByLabelText('Besetzung: Generalsekretariat')).getByRole('option', { name: /^Miriam Kessler.*\(anderswo eingeplant\)$/ })).toBeInTheDocument();
    fireEvent.change(finance, { target: { value: 'spd-kessler' } });
    expect(screen.getByLabelText('Besetzung: Parteivorsitz')).toHaveValue('spd-kessler');
    expect(screen.getByText('Miriam Kessler: Parteivorsitz und Ministerium Finanzen')).toBeInTheDocument();
    expect(screen.getByText(/Zwei Ämter, ein Kalender/)).toBeInTheDocument();
    fireEvent.click(swear);
    expect(onForm).toHaveBeenLastCalledWith(expect.objectContaining({ Finanzen: 'spd-kessler' }), expect.objectContaining({ party_chair: 'spd-kessler' }));
  });

  it('shows people with history: a rivalry as a link with an Aussprache (October 27)', () => {
    let world = appoint(governmentState(3, 42).world!, 'minister:Arbeit & Soziales', 'talent-demir');
    world = stepWorld(world);
    const onAssign = vi.fn();
    renderWithI18n(<TeamScreen world={world} actions={{ blocked: null, onAppoint: vi.fn(), onAssign }} />);
    fireEvent.click(screen.getByRole('tab', { name: 'Beziehungen' }));
    const row = screen.getAllByText(/Thomas Kröger und Aylin Demir|Aylin Demir und Thomas Kröger/)[0].closest("li")!;
    expect(row).toHaveTextContent('Rivalität');
    fireEvent.click(within(row).getByRole('button', { name: /Aussprache/ }));
    expect(onAssign).toHaveBeenCalledWith(world.people!.offices.party_chair.holder, expect.objectContaining({ kind: 'reconcile' }));
  });
});

describe('the assignment dialog in opposition and while a decision waits (December 2026)', () => {
  const oppositionWorld = (): World => {
    const loop = new GameLoop();
    return loop.formOpposition(openingState(createInitialState(), 'GRUNE', 42)).world!;
  };

  it('sends a person on air through the interview, the one door onto television (screen audit 2)', () => {
    const world = withRailBill();
    const onAssign = vi.fn();
    const onInterview = vi.fn();
    const secretary = world.people!.offices.general_secretary.holder!;
    renderWithI18n(<AssignmentDialog world={world} open onOpenChange={() => undefined} initial={{ person: secretary }} onAssign={onAssign} onAmend={() => undefined} onInterview={onInterview} />);
    fireEvent.click(screen.getByLabelText('Fernsehinterview', { exact: true }));
    // No topic to pick: the host's questions pick them, and the player answers in the studio.
    expect(screen.queryByLabelText('Thema')).toBeNull();
    expect(screen.getByRole('region', { name: 'Vorschau des Auftrags' })).toHaveTextContent('Die Fragen beantwortest du im Studio.');
    fireEvent.click(screen.getByRole('button', { name: 'Ins Studio' }));
    expect(onInterview).toHaveBeenCalledWith(secretary);
    expect(onAssign).not.toHaveBeenCalled();
  });

  it('offers talks with another group and a parliamentary question, not ministry work', () => {
    renderWithI18n(<AssignmentDialog world={oppositionWorld()} open onOpenChange={() => undefined} onAssign={() => undefined} onAmend={() => undefined} onInterview={() => undefined} />);
    expect(screen.getByLabelText('Gespräch mit einer anderen Fraktion')).toBeInTheDocument();
    expect(screen.getByLabelText('Kleine Anfrage')).toBeInTheDocument();
    expect(screen.queryByLabelText('Ressortarbeit')).toBeNull();
    // The junior partner first.
    expect(within(screen.getByLabelText('Fraktion')).getAllByRole('option')[0].textContent).toMatch(/SPD – Juniorpartner/);
  });

  it('sends the team to the group that wants the motion and says it votes with its coalition (quick check, December 23)', () => {
    const loop = new GameLoop();
    const base = loop.formOpposition(openingState(createInitialState(), 'GRUNE', 42));
    const state = loop.resolveAction({ ...base, campaign: { ...base.campaign, pendingDilemma: null } }, findCard('opposition-wedge', base.world)!);
    const world = state.world!;
    const motion = world.proposals!.find(proposal => proposal.author === 'GRUNE' && proposal.status === 'pending')!;
    const person = teamOffices(world).find(entry => entry.person)!.person!;
    renderWithI18n(<AssignmentDialog world={world} open onOpenChange={() => undefined} onAssign={() => undefined} onAmend={() => undefined} onInterview={() => undefined}
      initial={{ person: person.id, task: { kind: 'talk', proposal: motion.id, actor: 'SPD' } }} />);
    const partners = within(screen.getByLabelText('Gesprächspartner')).getAllByRole('option').map(option => option.textContent);
    expect(partners[0]).toMatch(/^SPD – Regierungsfraktion, will den Antrag/);
    expect(partners.some(partner => partner?.startsWith('Grüne'))).toBe(false);
    expect(screen.getByText('Heute: SPD stimmt mit der Koalition dagegen (Koalitionsdisziplin).')).toBeInTheDocument();
    expect(screen.getByText('Danach wohl weiter dagegen: Ein Gespräch allein wiegt die Koalitionsdisziplin nicht auf.')).toBeInTheDocument();
  });

  it('the team\'s suggestion speaks of a party with its article and names the bill once (December 23)', () => {
    const loop = new GameLoop();
    const base = loop.formOpposition(openingState(createInitialState(), 'GRUNE', 42));
    const played = loop.resolveAction({ ...base, campaign: { ...base.campaign, pendingDilemma: null } }, findCard('opposition-wedge', base.world)!);
    // As if the SPD were one talk short of breaking ranks: only then does a talk change its vote, and only then does the team suggest one.
    const state = { ...played, world: { ...played.world!, settings: { ...played.world!.settings, 'parties.breakRanks': 0.8 } } };
    const talk = suggestedTalk(state.world)!;
    renderWithI18n(<TeamProposal state={state} onTalk={() => undefined} onAssign={() => undefined} onTeam={() => undefined} />);
    const card = screen.getByRole('region', { name: 'Vorschlag deines Teams' });
    expect(within(card).getByText(`Ich spreche mit der SPD über „${talk.proposal.title}“.`)).toBeInTheDocument();
    expect(card.textContent!.split(talk.proposal.title)).toHaveLength(2);
  });

  it('suggests no talk that changes no vote, and names what the opposition assigns itself (December 23)', () => {
    const loop = new GameLoop();
    const base = loop.formOpposition(openingState(createInitialState(), 'GRUNE', 42));
    const state = loop.resolveAction({ ...base, campaign: { ...base.campaign, pendingDilemma: null } }, findCard('opposition-wedge', base.world)!);
    renderWithI18n(<TeamProposal state={state} onTalk={() => undefined} onAssign={() => undefined} onTeam={() => undefined} />);
    const card = screen.getByRole('region', { name: 'Vorschlag deines Teams' });
    expect(within(card).queryByRole('button', { name: /Ins Gespräch schicken/ })).toBeNull();
    expect(within(card).getByText('Kein Gespräch drängt. Auftritte, Basisarbeit und Kleine Anfragen vergibst du selbst.')).toBeInTheDocument();
  });

  it('points to the waiting decision instead of a button that cannot be sent', () => {
    const go = vi.fn();
    renderWithI18n(<AssignmentDialog world={oppositionWorld()} open onOpenChange={() => undefined} onAssign={() => undefined} onAmend={() => undefined} onInterview={() => undefined}
      blocked="Zuerst die politische Entscheidung treffen." decision="Ein Antrag der Linken" onGoToDecision={go} />);
    expect(screen.getByText('Erst entscheidest du: „Ein Antrag der Linken“')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Auftrag erteilen' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Zur Entscheidung' }));
    expect(go).toHaveBeenCalled();
  });
});
