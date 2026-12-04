import { describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { fireEvent, screen, within } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import type { AssignmentTask, World, WorldChange } from '@/lib/types/world';
import { governmentState } from '@/lib/game-engine/test-helpers';
import { applyActs, stepWorld } from '@/lib/game-engine/world/engine';
import { amend, appoint, assign } from '@/lib/game-engine/world/people';
import { TeamPanel } from './TeamPanel';
import { TeamMoves } from './TeamMoves';
import { AssignmentDialog } from './AssignmentDialog';
import { ContestCard } from './ContestCard';
import { backContest } from '@/lib/game-engine/world/people';
import { briefing } from '@/lib/game-engine/briefing';
import { CabinetSelectionView } from '@/components/modules/coalition/CabinetSelectionView';
import { GameLoop } from '@/lib/game-engine/GameLoop';
import { openingState } from '@/lib/game-engine/government';
import { createInitialState } from '@/lib/game-engine/GameState';

const set = (institution: string, parameter: string, value: number): WorldChange => ({ kind: 'set_parameter', institution, parameter, value });
const withRailBill = (): World => applyActs(governmentState(2, 4).world!, 'SPD', [{ kind: 'propose', changes: [set('rail_investment', 'bnPerYear', 15)] }], { id: 'rail', title: 'Schienenoffensive' }).world;

/** The dialog with a world that answers like the store does. */
function Harness({ initial }: { initial?: { person?: string; task?: AssignmentTask } }) {
  const [world, setWorld] = useState(withRailBill);
  return (
    <>
      <AssignmentDialog world={world} open onOpenChange={() => undefined} initial={initial}
        onAssign={(person, task) => setWorld(current => assign(current, person, task))}
        onAmend={(proposal, actor, person, scale) => setWorld(current => amend(current, proposal, actor, person, scale))} />
      <p data-testid="rail">{world.proposals!.at(-1)!.changes.map(change => (change.kind === 'set_parameter' ? change.value : 0)).join()}</p>
    </>
  );
}

describe('the team on screen (data model 2.10)', () => {
  it('puts a challenge for the chair before the manager: who, when, how it would go today and why, and three choices', () => {
    const state = governmentState(2, 4);
    const world = structuredClone(state.world!);
    world.people!.contest = { office: 'party_chair', challenger: 'spd-wiese', challengerOffice: null, holder: 'spd-esken', announced: 2, decides: 3 };
    const onBack = vi.fn();
    const { unmount } = renderWithI18n(<ContestCard world={world} onBack={onBack} blocked={null} />);
    const card = screen.getByRole('region', { name: 'Kampfkandidatur um den Parteivorsitz' });
    expect(card).toHaveTextContent('Saskia Esken');
    expect(card).toHaveTextContent('Dirk Wiese');
    expect(card).toHaveTextContent(/Parteitag im April 2025/);
    expect(within(card).getByRole('status')).toHaveTextContent(/^Nach heutigem Stand (behält Saskia Esken|übernimmt Dirk Wiese) den Parteivorsitz \((knapp|klar|deutlich)\)\.$/);
    expect(within(card).getByRole('list', { name: 'Was die Delegierten bewegt' })).toHaveTextContent('Stimmung der Flügel zur Parteiführung');
    expect(card).toHaveTextContent('Ein Amt für Dirk Wiese');
    fireEvent.click(within(card).getByRole('button', { name: 'Hinter Saskia Esken stellen' }));
    expect(onBack).toHaveBeenCalledWith('spd-esken');
    fireEvent.click(within(card).getByRole('button', { name: 'Neutral bleiben' }));
    expect(onBack).toHaveBeenLastCalledWith(null);
    unmount();

    // Once the manager has said, the card says so; the briefing puts the contest on the desk.
    const backed = backContest(world, 'spd-esken');
    renderWithI18n(<ContestCard world={backed} onBack={onBack} blocked={null} />);
    expect(screen.getByRole('region', { name: 'Kampfkandidatur um den Parteivorsitz' })).toHaveTextContent('Du stehst hinter Saskia Esken.');
    expect(screen.queryByRole('button', { name: 'Neutral bleiben' })).toBeNull();
    const agenda = briefing({ ...state, world: backed })!.agenda;
    expect(agenda).toContainEqual(expect.objectContaining({ tone: 'warning', text: 'Kampfkandidatur: Dirk Wiese gegen Saskia Esken', detail: expect.stringContaining('Du stehst hinter Saskia Esken.') }));
  });

  it('shows convictions, what persons might do on their own, and the other parties\' leading figures (G29)', () => {
    const world = structuredClone(governmentState(2, 4).world!);
    Object.assign(world.people!.persons['spd-wiese'], { ambition: 18, popularity: 50, loyalty: 6 });
    world.variables['members.SPD'] = 25;
    world.people!.offices['minister:Finanzen'] = { ...world.people!.offices['minister:Finanzen'], holder: null };
    renderWithI18n(<TeamPanel world={world} onAppoint={vi.fn()} blocked={null} />);
    const unrest = screen.getByRole('list', { name: 'Unruhe im Team' });
    const warnings = within(unrest).getAllByRole('listitem');
    expect(warnings[0]).toHaveTextContent('Dirk Wiese könnte gegen Saskia Esken um den Parteivorsitz kandidieren');
    expect(warnings[0]).toHaveTextContent('Ein Amt nimmt den Druck');
    expect(unrest).toHaveTextContent('Unbesetzt: Ministerium Finanzen');
    expect(screen.getByRole('listitem', { name: 'Amt: Ministerium Finanzen' })).toHaveTextContent('Unbesetzt: Das Ressort führen nur die Beamten.');

    const muetzenich = within(screen.getByRole('article', { name: 'Person: Rolf Mützenich' })).getByLabelText('Überzeugungen');
    expect(muetzenich).toHaveTextContent('Schätzung des Spiels aus dem öffentlichen Profil');
    expect(muetzenich).toHaveTextContent(`${world.issues.security_defence.label}: deutlich näher an „${world.issues.security_defence.lowPole}“ als der Flügel`);

    const figures = screen.getByLabelText('Köpfe der anderen Parteien');
    expect(within(figures).getByRole('heading', { name: 'CDU/CSU' })).toBeInTheDocument();
    expect(within(figures).getByRole('listitem', { name: 'Person: Friedrich Merz' })).toHaveTextContent('führt die Partei');
    expect(within(figures).getByRole('listitem', { name: 'Person: Markus Söder' })).toHaveTextContent('Ehrgeiz hoch');
    expect(figures).toHaveTextContent('was sie im Spiel tun, ist Fiktion');
  });

  it('shows every office with its holder, the bench, and a reshuffle\'s consequences before it happens', () => {
    const world = governmentState(2, 4).world!;
    const onAppoint = vi.fn();
    renderWithI18n(<TeamPanel world={world} onAppoint={onAppoint} blocked={null} />);
    const finance = screen.getByRole('listitem', { name: 'Amt: Ministerium Finanzen' });
    expect(within(finance).getByRole('article', { name: 'Person: Jörg Kukies' })).toBeInTheDocument();
    expect(within(finance).getByRole('img', { name: /^Fachkenntnis: herausragend/ })).toBeInTheDocument();
    expect(screen.getByRole('listitem', { name: 'Amt: Fraktionsvorsitz' })).toHaveTextContent('Lars Klingbeil');
    expect(screen.getAllByRole('article', { name: /^Person: / }).length).toBe(Object.keys(world.people!.persons).length);
    fireEvent.change(within(finance).getByLabelText('Neu besetzen: Ministerium Finanzen'), { target: { value: 'talent-demir' } });
    expect(within(finance).getByRole('list', { name: 'Folgen der Umbesetzung' })).toHaveTextContent('Jörg Kukies verliert das Amt');
    fireEvent.click(within(finance).getByRole('button', { name: 'Umbesetzen' }));
    expect(onAppoint).toHaveBeenCalledWith('minister:Finanzen', 'talent-demir');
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
    expect(result).toHaveTextContent('Lars Klingbeil: Gespräch mit CDU/CSU');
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
    fireEvent.click(screen.getByRole('button', { name: 'Auftrag an Lars Klingbeil' }));
    expect(onOpen).toHaveBeenCalledWith(leader);
    const done = screen.getByRole('list', { name: 'Aufträge dieses Monats' });
    expect(done).toHaveTextContent('Lars Klingbeil: Gespräch mit CDU/CSU');
    fireEvent.click(within(done).getByRole('button', { name: /^Entwurf auf \d+ % abschwächen$/ }));
    expect(onAmend).toHaveBeenCalledWith(world.proposals!.at(-1)!.id, 'CDU', leader, expect.any(Number));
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
    expect(screen.getByLabelText('Besetzung: Ministerium Verteidigung')).toHaveValue('spd-pistorius');
    fireEvent.change(screen.getByLabelText('Besetzung: Generalsekretariat'), { target: { value: 'talent-hartwig' } });
    expect(screen.getByText(/Gestaltungskraft ×/)).toBeInTheDocument();
    fireEvent.click(swear);
    expect(onForm).toHaveBeenCalledWith(
      expect.objectContaining({ Verteidigung: 'spd-pistorius', Finanzen: 'spd-kukies' }),
      expect.objectContaining({ party_chair: 'spd-esken', general_secretary: 'talent-hartwig', group_leader: 'spd-klingbeil' }),
    );

    // The SPD's statute lets the chair also run a ministry (owner, October 15): she keeps the chair, and the team check says what it costs.
    const finance = screen.getByLabelText('Besetzung: Ministerium Finanzen');
    expect(within(finance).getByRole('option', { name: /^Saskia Esken.*\(zusätzlich zum Parteivorsitz\)$/ })).toBeInTheDocument();
    expect(within(screen.getByLabelText('Besetzung: Generalsekretariat')).getByRole('option', { name: /^Saskia Esken.*\(anderswo eingeplant\)$/ })).toBeInTheDocument();
    fireEvent.change(finance, { target: { value: 'spd-esken' } });
    expect(screen.getByLabelText('Besetzung: Parteivorsitz')).toHaveValue('spd-esken');
    expect(screen.getByText('Saskia Esken: Parteivorsitz und Ministerium Finanzen')).toBeInTheDocument();
    expect(screen.getByText(/Zwei Ämter, ein Kalender/)).toBeInTheDocument();
    fireEvent.click(swear);
    expect(onForm).toHaveBeenLastCalledWith(expect.objectContaining({ Finanzen: 'spd-esken' }), expect.objectContaining({ party_chair: 'spd-esken' }));
  });

  it('shows people with history: a rivalry on the card, the career on demand (October 27)', () => {
    let world = appoint(governmentState(3, 42).world!, 'minister:Arbeit & Soziales', 'talent-demir');
    world = stepWorld(world);
    renderWithI18n(<TeamPanel world={world} onAppoint={vi.fn()} blocked={null} />);
    expect(screen.getByLabelText('Beziehungen: Hubertus Heil')).toHaveTextContent('Rivalität mit Aylin Demir');
    expect(screen.getAllByText(/^Laufbahn: /).some(line => /bis heute/.test(line.textContent ?? ''))).toBe(true);
  });
});

describe('the assignment dialog in opposition and while a decision waits (December 2026)', () => {
  const oppositionWorld = (): World => {
    const loop = new GameLoop();
    return loop.formOpposition(openingState(createInitialState(), 'GRUNE', 42)).world!;
  };

  it('offers talks with another group and a parliamentary question, not ministry work', () => {
    renderWithI18n(<AssignmentDialog world={oppositionWorld()} open onOpenChange={() => undefined} onAssign={() => undefined} onAmend={() => undefined} />);
    expect(screen.getByLabelText('Gespräch mit einer anderen Fraktion')).toBeInTheDocument();
    expect(screen.getByLabelText('Kleine Anfrage')).toBeInTheDocument();
    expect(screen.queryByLabelText('Ressortarbeit')).toBeNull();
    // The junior partner first.
    expect(within(screen.getByLabelText('Fraktion')).getAllByRole('option')[0].textContent).toMatch(/SPD – Juniorpartner/);
  });

  it('points to the waiting decision instead of a button that cannot be sent', () => {
    const go = vi.fn();
    renderWithI18n(<AssignmentDialog world={oppositionWorld()} open onOpenChange={() => undefined} onAssign={() => undefined} onAmend={() => undefined}
      blocked="Zuerst die politische Entscheidung treffen." decision="Ein Antrag der Linken" onGoToDecision={go} />);
    expect(screen.getByText('Erst entscheidest du: „Ein Antrag der Linken“')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Auftrag erteilen' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Zur Entscheidung' }));
    expect(go).toHaveBeenCalled();
  });
});
