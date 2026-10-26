import { describe, expect, it } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import { GameLoop } from '@/lib/game-engine/GameLoop';
import { governmentState } from '@/lib/game-engine/test-helpers';
import { ACTION_DECKS } from '@/lib/game-data/action-cards';
import type { GameState } from '@/lib/types/game-state';
import { LegislationPanel } from './LegislationPanel';
import { ActionCard } from './ActionCard';
import { draftProposal, formatPreview, previewActs, procedureFor, withProcedure } from '@/lib/game-engine/world/legislation';
import { extendWorld, ruleCatalog } from '@/lib/game-engine/world/extensions';
import { parseRuleDraft } from '@/lib/modules/rule-smith';
import { COUNCIL_BODY } from '@/lib/game-engine/world/grown-issues.fixture';
import { applyActs, enactChanges, stepWorld } from '@/lib/game-engine/world/engine';
import type { World } from '@/lib/types/world';
import { partyOptions } from '@/lib/game-engine/world/parties';
import { recordPersons } from '@/lib/game-engine/world/gm-records';

const loop = new GameLoop();
const month = (state: GameState): GameState => { const next = loop.advanceRound(state); return { ...next, campaign: { ...next.campaign, pendingDilemma: null } }; };
const card = (id: string) => ACTION_DECKS.government.find(entry => entry.id === id)!;

/** A coalition in which the Union leads economic, labour and fiscal policy. */
function unionLedEconomy(): GameState {
  const state = governmentState(2);
  state.world = { ...state.world!, meta: { ...state.world!.meta, agreement: { ...state.world!.meta.agreement, wirtschaft_arbeit_finanzen: { level: 'high', owningParty: 'CDU' } } } };
  return state;
}

describe('the legislation panel', () => {
  it('explains an empty legislature', () => {
    renderWithI18n(<LegislationPanel world={governmentState(2).world!} />);
    expect(screen.getByRole('region', { name: 'Gesetzgebung' })).toHaveTextContent('Noch keine Gesetzentwürfe');
  });

  it('shows a pending bill with its stages and an honest preview, then who blocked it and why', () => {
    const wage = card('gov-minimum-wage');
    const introduced = loop.resolveAction({ ...unionLedEconomy(), hand: [wage] }, wage);
    const { unmount } = renderWithI18n(<LegislationPanel world={introduced.world!} />);
    const bill = screen.getByRole('article', { name: 'Gesetzentwurf: Gesetz zur Erhöhung des Mindestlohns' });
    expect(bill).toHaveTextContent('Entwurf: SPD · Einspruchsgesetz');
    expect(within(bill).getByRole('listitem', { name: 'Koalitionsausschuss: in Beratung' })).toBeInTheDocument();
    expect(within(bill).getByRole('listitem', { name: 'Bundesrat (Einspruch): ausstehend' })).toBeInTheDocument();
    expect(bill).toHaveTextContent('Nach heutigem Stand scheitert der Entwurf im Koalitionsausschuss: CDU/CSU blockiert: gegen ihre Linie');
    unmount();

    const decided = month(introduced);
    renderWithI18n(<LegislationPanel world={decided.world!} />);
    const panel = screen.getByRole('region', { name: 'Gesetzgebung' });
    expect(panel).toHaveTextContent('0 im Verfahren · 0 beschlossen · 1 gescheitert');
    const failed = within(panel).getByRole('listitem', { name: 'Gescheitert: Gesetz zur Erhöhung des Mindestlohns' });
    expect(failed).toHaveTextContent('gescheitert im Koalitionsausschuss');
    fireEvent.click(within(failed).getByText('Abstimmungen'));
    expect(failed).toHaveTextContent(/CDU\/CSU\s*Nein\s*gegen ihre Linie/);
  });

  it('starts an opposition motion\'s stage tracker in the Bundestag: no committee or cabinet shown as passed', () => {
    const world = governmentState(2, 4).world!;
    const action = partyOptions(world, world.meta.round + 1).GRUNE.find(option => option.action.kind === 'bill')!.action;
    const tabled = stepWorld(recordPersons(world, [], undefined, { model: 'stub', hash: '1' }, [{ party: 'GRUNE', action, reason: 'Farbe bekennen.' }]));
    const motion = tabled.proposals!.find(proposal => proposal.author === 'GRUNE')!;
    renderWithI18n(<LegislationPanel world={tabled} />);
    const bill = screen.getByRole('article', { name: `Gesetzentwurf: ${motion.title}` });
    const stages = within(bill).getByRole('list', { name: 'Verfahrensstufen' });
    expect(stages).not.toHaveTextContent('Koalitionsausschuss');
    expect(stages).not.toHaveTextContent('Kabinett');
    expect(within(stages).getAllByRole('listitem')[0]).toHaveAccessibleName(/^Bundestag.*: in Beratung$/);
  });

  it('records the seats and reasons of the Bundestag vote and the Länder in the Bundesrat', () => {
    const infrastructure = card('gov-infrastructure-compromise');
    let state = loop.resolveAction({ ...governmentState(2), hand: [infrastructure] }, infrastructure);
    for (let step = 0; step < 5; step++) state = month(state);
    renderWithI18n(<LegislationPanel world={state.world!} />);
    const enacted = screen.getByRole('listitem', { name: 'Beschlossen: Infrastruktur-Investitionsgesetz' });
    fireEvent.click(within(enacted).getByText('Abstimmungen'));
    expect(enacted).toHaveTextContent(/CDU\/CSU \(208\)\s*Ja\s*Koalitionsdisziplin/);
    expect(enacted).toHaveTextContent('Bundesrat (Einspruch)');
    expect(enacted).toHaveTextContent(/Kein Einspruch/);
  });

  it('puts the procedure and today\'s verdict on a card', () => {
    const state = unionLedEconomy();
    const wage = card('gov-minimum-wage');
    const preview = previewActs(state.world!, 'SPD', wage.execution.kind === 'immediate' ? wage.execution.outcome.acts : []);
    expect(preview).toEqual([expect.objectContaining({ procedure: 'Einspruchsgesetz', passes: false, failsAt: 'Koalitionsausschuss' })]);
    renderWithI18n(<ActionCard action={wage} procedure={preview.map(entry => ({ short: formatPreview(entry, true), long: formatPreview(entry), passes: entry.passes }))} />);
    const line = within(screen.getByRole('list', { name: 'Gesetzgebungsverfahren' })).getByRole('listitem');
    expect(line).toHaveTextContent('Einspruchsgesetz: scheitert heute im Koalitionsausschuss');
    expect(line).toHaveAttribute('title', expect.stringContaining('CDU/CSU blockiert'));
  });

  it('shows who would win and lose from a pending bill and which groups campaign for and against it', () => {
    const wage = card('gov-minimum-wage');
    const introduced = loop.resolveAction({ ...governmentState(2), hand: [wage] }, wage);
    renderWithI18n(<LegislationPanel world={stepWorld(introduced.world!)} />);
    const bill = screen.getByRole('article', { name: 'Gesetzentwurf: Gesetz zur Erhöhung des Mindestlohns' });
    expect(bill).toHaveTextContent(/Pro Haushalt und Monat gewinnt am meisten: Prekär Beschäftigte & Geringverdienende \+\d+ €/);
    const campaigns = within(bill).getByLabelText('Kampagnen');
    expect(campaigns).toHaveTextContent(/Dafür werben: .*Gewerkschaften/);
    expect(campaigns).toHaveTextContent(/Dagegen machen mobil: .*Wirtschaftsverbände/);
  });

  it('says how the court\'s judges are elected and whose they are (vision L7)', () => {
    const world = governmentState(2).world!;
    const { unmount } = renderWithI18n(<LegislationPanel world={world} />);
    expect(screen.getByLabelText('Bundesverfassungsgericht')).toHaveTextContent('Bundesverfassungsgericht · Richterwahl mit Zweidrittelmehrheit · alle 16 Richter über die Lager hinweg gewählt.');
    unmount();
    // In force from the month after its enactment.
    const simple = stepWorld(enactChanges(world, [{ kind: 'set_parameter', institution: 'constitutional_court', parameter: 'qualifiedMajority', value: 0 }], { id: 'court', title: 'Richterwahl' }).world);
    const captured: World = { ...simple, variables: { ...simple.variables, 'court.partisan.CDU': 0.5 } };
    renderWithI18n(<LegislationPanel world={captured} />);
    expect(screen.getByLabelText('Bundesverfassungsgericht')).toHaveTextContent('Richterwahl mit einfacher Mehrheit · 8 von 16 Richtern hat eine Regierungsmehrheit mit CDU/CSU allein gewählt – Gesetze der Regierung kann es nicht mehr für nichtig erklären (§ 15 Abs. 4 BVerfGG).');
  });

  it('shows public broadcasting as a check: its boards, its fee, its independence and reach (vision L7)', () => {
    const world = governmentState(3).world!;
    const { unmount } = renderWithI18n(<LegislationPanel world={world} />);
    expect(screen.getByLabelText('Öffentlich-rechtlicher Rundfunk')).toHaveTextContent('Öffentlich-rechtlicher Rundfunk (ARD/ZDF) · Beitrag 18,36 € im Monat · 30 % staatsnahe Mitglieder in den Gremien · unabhängig · Reichweite 100 % des Starts · ändern nur alle 16 Länder gemeinsam');
    unmount();
    let captured = enactChanges(world, [{ kind: 'set_parameter', institution: 'public_broadcasting', parameter: 'stateShare', value: 0.7 }, { kind: 'set_parameter', institution: 'public_broadcasting', parameter: 'feeEur', value: 9 }], { id: 'x', title: 'x' }).world;
    for (let month = 0; month < 4; month++) captured = stepWorld(captured);
    renderWithI18n(<LegislationPanel world={captured} />);
    expect(screen.getByLabelText('Öffentlich-rechtlicher Rundfunk')).toHaveTextContent(/Beitrag 9,00 € im Monat · 70 % staatsnahe Mitglieder in den Gremien · abhängig zu 55 % von denen, die sie entsenden · Reichweite 70 % des Starts/);
  });

  it('names the norm-breaking voters remember, by party (vision L7)', () => {
    const state = governmentState(3);
    const { unmount } = renderWithI18n(<LegislationPanel world={state.world!} />);
    expect(screen.queryByLabelText('Normbrüche')).toBeNull();
    unmount();
    const introduced = loop.introduceBill(state, { changes: [{ institution: 'constitutional_court', parameter: 'qualifiedMajority', value: 0 }] });
    renderWithI18n(<LegislationPanel world={stepWorld(introduced.world!)} />);
    expect(screen.getByLabelText('Normbrüche')).toHaveTextContent(/^Normbrüche, die Wählerinnen und Wähler sich merken · SPD \d,\d$/);
  });

  it('lists rulings from Karlsruhe apart from laws', () => {
    let world: World = enactChanges(governmentState(2).world!, [
      { kind: 'set_parameter', institution: 'budget_law', parameter: 'enactedForYear', value: 2028 },
      { kind: 'set_parameter', institution: 'basic_income_support', parameter: 'generosity', value: 0.2 },
    ], { id: 'law', title: 'Gesetz' }).world;
    for (let step = 0; step < 20; step++) world = stepWorld(world);
    renderWithI18n(<LegislationPanel world={world} />);
    const panel = screen.getByRole('region', { name: 'Gesetzgebung' });
    expect(panel).toHaveTextContent('1 Urteil aus Karlsruhe');
    const ruling = within(panel).getByRole('listitem', { name: 'Urteil: Richtervorlage: Bürgergeld / Grundsicherung' });
    expect(ruling).toHaveTextContent('für nichtig erklärt');
  });

  it('shows how the other member states voted on a treaty change', () => {
    let world: World = applyActs(governmentState(4).world!, 'CDU', [{ kind: 'propose', title: 'Doppelmandat für die EZB', changes: [{ kind: 'set_parameter', institution: 'ecb_mandate', parameter: 'outputWeight', value: 1 }] }], { id: 'x', title: 'x' }).world;
    for (let step = 0; step < 8; step++) world = stepWorld(world);
    renderWithI18n(<LegislationPanel world={world} />);
    const failed = screen.getByRole('listitem', { name: 'Gescheitert: Doppelmandat für die EZB' });
    expect(failed).toHaveTextContent('gescheitert in der Regierungskonferenz der Mitgliedstaaten');
    fireEvent.click(within(failed).getByText('Abstimmungen'));
    expect(failed).toHaveTextContent(/Niederlande \(17,9 Mio\.\)\s*Nein\s*gegen ihre Linie bei Geld & Preise/);
  });

  it('names who spoke for or against a bill in public and who broke ranks in the vote (G29)', () => {
    const world = applyActs(governmentState(2, 4).world!, 'SPD', [{ kind: 'propose', changes: [{ kind: 'set_parameter', institution: 'wealth_tax', parameter: 'ratePct', value: 1 }] }], { id: 'wealth', title: 'Vermögensteuer' }).world;
    const proposals = [...world.proposals!];
    const index = proposals.length - 1;
    proposals[index] = {
      ...proposals[index],
      voices: [{ person: 'csu-soeder', actor: 'CDU', stance: 'against', weight: 0.06, round: 2 }, { person: 'linke-reichinnek', actor: 'LINKE', stance: 'for', weight: 0.05, round: 2 }],
      dissent: [{ person: 'spd-muetzenich', party: 'SPD', seats: 12, vote: 'no', round: 2 }],
    };
    renderWithI18n(<LegislationPanel world={{ ...world, proposals }} />);
    const voices = screen.getByLabelText('Stimmen zum Entwurf');
    expect(voices).toHaveTextContent('Öffentlich: Markus Söder (CDU/CSU) dagegen · Heidi Reichinnek (Die Linke) dafür');
    expect(voices).toHaveTextContent('Rolf Mützenich und 11 weitere Abgeordnete der SPD stimmen mit Nein');
  });
});

describe('a bill before a body the world grew (M4)', () => {
  it('shows the council\'s stage and its objection as a delay, not as a defeat', () => {
    const start = governmentState(3).world!;
    const result = parseRuleDraft(COUNCIL_BODY, { catalog: ruleCatalog(start) });
    const draft = result && 'draft' in result ? result.draft : null;
    const grown = extendWorld(start, draft!, 'Ein ausgeloster Bürgerrat', { model: 'gpt-test', hash: 'x' });
    let world = enactChanges(grown, [{ kind: 'set_parameter', institution: draft!.id, parameter: 'established', value: 1 }, { kind: 'set_parameter', institution: draft!.id, parameter: 'vetoMonths', value: 6 }], { id: 'council', title: 'Bürgerrat' }).world;
    const changes = [{ kind: 'set_parameter' as const, institution: 'rent_regulation', parameter: 'strictness', value: 0 }];
    world = withProcedure(world, procedureFor(world, changes)!);
    const bill = draftProposal(world, 'SPD', changes, 'Mietrecht')!;
    const stage = world.procedures![bill.procedure].stages.findIndex(entry => entry.kind === 'body');
    world = stepWorld({ ...world, proposals: [{ ...bill, id: 'bill', sourceLogId: 'bill', stage, stageStartedRound: world.meta.round }] });
    renderWithI18n(<LegislationPanel world={world} />);
    const article = screen.getByRole('article', { name: 'Gesetzentwurf: Mietrecht' });
    expect(article).toHaveTextContent('Einspruchsgesetz mit Bürgerrat');
    expect(article).toHaveTextContent(/Bürgerrat · .* · Einspruch: 6 Monate Aufschub/);
    expect(article).toHaveTextContent('Das Verfahren ruht 6 Monate, dann geht es weiter.');
  });
});
