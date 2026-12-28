// @vitest-environment node
import { plainNumbers } from '@/lib/text/model-numbers';
import { describe, expect, it } from 'vitest';
import { GameLoop } from './GameLoop';
import { governmentState } from './test-helpers';
import { billActs, billBlockReason, billTiming, billTitle, capacity, capacityRelief, cheapestDraft, draftableInstitutions, draftableParameters, draftChanges, monthLabel, parameterStep, previewBill, type BillDraft } from './bills';
import { rebuildWorld } from './world/counterfactual';
import { SCENARIO_2025 } from '../game-data/scenario-2025';
import type { GameState } from '../types/game-state';

const loop = new GameLoop();
const month = (state: GameState): GameState => { const next = loop.advanceRound(state); return { ...next, campaign: { ...next.campaign, pendingDilemma: null } }; };
const wealthTax: BillDraft = { changes: [
  { institution: 'wealth_tax', parameter: 'ratePct', value: 1 },
  { institution: 'wealth_tax', parameter: 'exemptionMEur', value: 5 },
] };

describe('the bill workshop (maturity level 2: players set real instruments)', () => {
  it('offers every rule outside the annual budget, with sliders on a round grid', () => {
    const world = governmentState(4).world!;
    const ids = draftableInstitutions(world).map(institution => institution.id);
    expect(ids).toEqual(expect.arrayContaining(['wealth_tax', 'minimum_wage', 'debt_brake', 'ecb_mandate', 'spd_member_vote', 'emergency_borrowing']));
    expect(ids).not.toContain('budget_law');
    // An emergency credit is always for the current year: the workshop sets the year itself.
    expect(draftableParameters(world.institutions.emergency_borrowing)).toEqual(['amountBn']);
    expect(parameterStep({ label: '', unit: '0/1', min: 0, max: 1, reference: 0 })).toBe(1);
    expect(parameterStep({ label: '', unit: 'Index 0–1', min: 0, max: 1, reference: 0.5 })).toBe(0.01);
    expect(parameterStep(world.institutions.minimum_wage.parameterDefinitions.hourlyEur)).toBe(0.2);
  });

  // Persona quick check, December 23, 2026: „das Wahlalter auf 14 senken …“ has no rule in the world; the model's reading
  // set the amendment majority from 2/3 to 0.67, and five months later a constitutional amendment „0,67 → 0,67“ was law.
  it('takes a change players cannot see for none: the value as they read it must move', () => {
    const world = governmentState(4).world!;
    const none = (institution: string, parameter: string, value: number) => draftChanges(world, { changes: [{ institution, parameter, value }] });
    expect(none('amendment_majority', 'share', 0.67)).toEqual([]);
    expect(none('amendment_majority', 'share', 0.666)).toEqual([]);
    expect(none('rent_regulation', 'strictness', 0.404)).toEqual([]);
    expect(none('coal_exit', 'endYear', 2038.4)).toEqual([]);
    expect(none('coal_exit', 'endYear', 2037)).toHaveLength(1);
    // A yes/no rule moves only across its middle.
    const yesNo = Object.values(world.institutions).flatMap(institution => draftableParameters(institution)
      .filter(parameter => institution.parameterDefinitions[parameter].unit === '0/1' && institution.parameters[parameter] === 0)
      .map(parameter => ({ institution: institution.id, parameter })))[0];
    expect(none(yesNo.institution, yesNo.parameter, 0.3)).toEqual([]);
    expect(none(yesNo.institution, yesNo.parameter, 1)).toHaveLength(1);
    // The smallest step players can read is a change.
    expect(none('amendment_majority', 'share', 0.6)).toEqual([{ kind: 'set_parameter', institution: 'amendment_majority', parameter: 'share', value: 0.6 }]);
    expect(none('rent_regulation', 'strictness', 0.41)).toHaveLength(1);
    expect(billBlockReason(governmentState(4), { changes: [{ institution: 'amendment_majority', parameter: 'share', value: 0.67 }] })).toBe('Der Entwurf ändert noch nichts an den geltenden Regeln.');
  });

  it('turns a draft into clamped changes and a title in the style of German legislation', () => {
    const world = governmentState(4).world!;
    expect(draftChanges(world, { changes: [
      { institution: 'vat', parameter: 'ratePct', value: 99 },
      { institution: 'minimum_wage', parameter: 'hourlyEur', value: world.institutions.minimum_wage.parameters.hourlyEur },
      { institution: 'budget_law', parameter: 'enactedForYear', value: 2030 },
    ] })).toEqual([{ kind: 'set_parameter', institution: 'vat', parameter: 'ratePct', value: 25 }]);
    expect(billTitle(world, draftChanges(world, wealthTax))).toBe('Gesetz zur Änderung: Vermögensteuer');
    expect(billTitle(world, draftChanges(world, { changes: [{ institution: 'debt_brake', parameter: 'investmentShare', value: 0.5 }] }))).toBe('Gesetz zur Änderung des Grundgesetzes (Schuldenbremse)');
    expect(billTitle(world, draftChanges(world, { changes: [{ institution: 'ecb_mandate', parameter: 'outputWeight', value: 1 }] }))).toBe('Initiative zur Änderung der EU-Verträge (Mandat und Unabhängigkeit der EZB)');
    expect(billTitle(world, draftChanges(world, { changes: [
      { institution: 'minimum_wage', parameter: 'hourlyEur', value: 14 }, { institution: 'vat', parameter: 'ratePct', value: 20 },
    ] }))).toBe('Gesetz zur Änderung: Gesetzlicher Mindestlohn und Mehrwertsteuer');
    // A supplementary budget with an emergency: the year follows from the calendar, a set year is ignored.
    const supplementary = draftChanges(world, { changes: [
      { institution: 'emergency_borrowing', parameter: 'amountBn', value: 20 },
      { institution: 'emergency_borrowing', parameter: 'validForYear', value: 2031 },
    ] });
    expect(supplementary).toEqual([
      { kind: 'set_parameter', institution: 'emergency_borrowing', parameter: 'amountBn', value: 20 },
      { kind: 'set_parameter', institution: 'emergency_borrowing', parameter: 'validForYear', value: 2025 },
    ]);
    expect(billTitle(world, supplementary)).toBe('Nachtragshaushalt 2025 mit Notlagenbeschluss');
    // The player's own title wins; the bill announces the course it would set.
    const acts = billActs(world, { ...wealthTax, title: 'Vermögensteuergesetz' });
    expect(acts[0]).toMatchObject({ kind: 'propose', title: 'Vermögensteuergesetz' });
    expect(acts[1]).toMatchObject({ kind: 'communicate', issues: ['budget_taxes'], frame: 'promise' });
  });

  it('previews what the world would do with the draft: procedure, risk, cost, campaigns', () => {
    const world = governmentState(4).world!;
    const preview = previewBill(world, wealthTax);
    expect(preview.procedure).toMatchObject({ procedure: 'Zustimmungsgesetz', passes: false, failsAt: 'Koalitionsausschuss' });
    expect(preview.fiscal!.laenderRevenue).toBeGreaterThan(5);
    expect(preview.procedure!.distribution.find(entry => entry.segment === 'self_employed')!.euros).toBeLessThan(0);
    expect(preview.campaigns).toEqual(expect.arrayContaining([
      expect.objectContaining({ group: 'eigentuemer', stance: 'against' }),
      expect.objectContaining({ group: 'gewerkschaften', stance: 'for' }),
    ]));
    // Outdated valuations make it vulnerable in Karlsruhe.
    expect(previewBill(world, { changes: [...wealthTax.changes, { institution: 'wealth_tax', parameter: 'valuation', value: 0 }] }).procedure!.risks.map(rule => rule.id)).toEqual(['equal_valuation']);
    expect(previewBill(world, { changes: [] })).toMatchObject({ procedure: null, fiscal: null, campaigns: [] });
  });

  it('introduces the draft as an ordinary bill that binds capacity, and replays from the log', () => {
    const state = governmentState(4);
    expect(billBlockReason(state, { changes: [] })).toBe('Der Entwurf ändert noch nichts an den geltenden Regeln.');
    const introduced = loop.introduceBill(state, wealthTax);
    const bill = introduced.world!.proposals!.at(-1)!;
    expect(bill).toMatchObject({ title: 'Gesetz zur Änderung: Vermögensteuer', procedure: 'consent_law', status: 'pending', author: 'SPD' });
    // A bill is not the month's action: it binds part of the government's capacity instead.
    expect(introduced.actionPlayed).toBe(false);
    expect(introduced.round.number).toBe(state.round.number);
    expect(introduced.events.at(-1)).toMatchObject({ title: 'Gesetzentwurf eingebracht: Gesetz zur Änderung: Vermögensteuer' });
    expect(introduced.events.at(-1)!.description).toMatch(/^Zustimmungsgesetz: scheitert nach heutigem Stand im Koalitionsausschuss/);
    const before = capacity(state.world!);
    const bound = capacity(introduced.world!);
    expect(before.bound).toBe(0);
    expect(bound.pending).toEqual([expect.objectContaining({ id: bill.id, cost: expect.any(Number) })]);
    expect(bound.free).toBeCloseTo(before.free - bound.pending[0].cost);
    // A second bill in the same month is fine while capacity is left …
    const wage = loop.introduceBill(introduced, { changes: [{ institution: 'minimum_wage', parameter: 'hourlyEur', value: 14 }] });
    expect(wage.world!.proposals!.filter(proposal => proposal.status === 'pending')).toHaveLength(2);
    expect(new Set(wage.world!.proposals!.map(proposal => proposal.id)).size).toBe(wage.world!.proposals!.length);
    // … a treaty change on top is not: it binds more than is free.
    const treaty: BillDraft = { changes: [{ institution: 'ecb_mandate', parameter: 'outputWeight', value: 1 }] };
    expect(billBlockReason(state, treaty)).toBeNull();
    expect(plainNumbers(billBlockReason(wage, treaty)!)).toMatch(/^Dafür reicht die Gestaltungskraft gerade nicht \(der Entwurf bindet \d+, frei sind \d+ von \d+\): 2 laufende Verfahren binden sie, bis darüber entschieden ist\.$/);
    expect(loop.introduceBill(wage, treaty)).toBe(wage);
    // When it comes back: each pending bill's next decision, soonest first (the workshop's answer to a full agenda).
    const relief = capacityRelief(wage.world!);
    expect(relief.map(entry => entry.id).sort()).toEqual(capacity(wage.world!).pending.map(entry => entry.id).sort());
    expect(relief[0]).toMatchObject({ stage: expect.any(String), months: expect.any(Number), cost: expect.any(Number) });
    expect(relief.every((entry, index) => index === 0 || relief[index - 1].months <= entry.months)).toBe(true);
    expect(cheapestDraft(wage.world!)).toBeGreaterThan(0);
    // Nothing while a decision waits, no second bill on the same rule.
    expect(billBlockReason({ ...state, campaign: { ...state.campaign, pendingDilemma: { instanceId: 'x', dilemmaId: 'x', round: 4 } } }, wealthTax)).toMatch(/^Erst entscheidest du: „.+“ – die Karte steht oben im Monat\.$/);
    expect(billBlockReason(introduced, { changes: [{ institution: 'wealth_tax', parameter: 'ratePct', value: 2 }] })).toMatch(/^Dein Gesetzentwurf „Gesetz zur Änderung: Vermögensteuer“ ändert diese Regel schon und ist im Verfahren; die nächste Entscheidung fällt .+\. Bis dahin geht kein zweiter Entwurf auf dieselbe Regel: Nimm sie aus dem Entwurf oder wähl eine andere\.$/);
    // The Union blocks it in the coalition committee; the lobbies had already campaigned.
    const decided = month(introduced);
    const after = decided.world!.proposals!.find(proposal => proposal.id === bill.id)!;
    expect(after.status).toBe('failed');
    // A decided bill frees what it bound.
    expect(capacity(decided.world!).pending.map(entry => entry.id)).not.toContain(bill.id);
    expect(after.campaigns!.map(campaign => campaign.actor)).toEqual(expect.arrayContaining(['eigentuemer', 'gewerkschaften']));
    const later = month(month(decided));
    const rebuilt = rebuildWorld(later.world!, SCENARIO_2025)!;
    expect(rebuilt.variables).toEqual(later.world!.variables);
    expect(rebuilt.proposals).toEqual(later.world!.proposals);
  });

  it('shows when a draft would be decided and in force, and refuses a supplementary budget that would come too late (review R2)', () => {
    const emergency: BillDraft = { changes: [{ institution: 'emergency_borrowing', parameter: 'amountBn', value: 1 }] };
    const july = governmentState(6, 42);
    expect(monthLabel(july.world!, 6)).toBe('Juli 2025');
    expect(billTiming(july.world!, draftChanges(july.world!, emergency))).toMatchObject({ months: 2, decidedRound: 8, effectiveRound: 8, validForYear: 2025, tooLate: false });
    expect(billBlockReason(july, emergency)).toBeNull();
    // October still makes it in December; November would only be decided in January.
    expect(billBlockReason(governmentState(9, 42), emergency)).toBeNull();
    expect(billBlockReason(governmentState(10, 42), emergency)).toBe('Käme zu spät: Der Nachtragshaushalt wäre frühestens ab Januar 2026 in Kraft, die Notlagenkredite gelten nur für 2025. Eine Notlage für das nächste Jahr gehört in dessen Haushalt.');
    // An ordinary law: decided after its stages, in force after the rule's implementation.
    const rail = billTiming(july.world!, draftChanges(july.world!, { changes: [{ institution: 'rail_investment', parameter: 'bnPerYear', value: 3 }] }))!;
    expect(rail).toMatchObject({ months: 5, decidedRound: 11, tooLate: false });
    expect(rail.effectiveRound).toBeGreaterThan(rail.decidedRound);
    // Multi-round: the July draft becomes effective in its year.
    let state = loop.introduceBill(july, emergency);
    const id = state.world!.proposals!.at(-1)!.id;
    for (let i = 0; i < 2; i++) state = month(state);
    const bill = state.world!.proposals!.find(proposal => proposal.id === id)!;
    expect(bill.record.map(record => record.kind)).toEqual(['coalition', 'cabinet', 'bundestag', 'bundesrat']);
    if (bill.status === 'enacted') expect(state.world!.variables['debtBrake.emergency']).toBe(1);
  });

  it('names a package with a party statute and binds the capacity of both procedures (review R1)', () => {
    const world = governmentState(4).world!;
    const changes = draftChanges(world, { changes: [{ institution: 'spd_member_vote', parameter: 'enabled', value: 1 }, { institution: 'rail_investment', parameter: 'bnPerYear', value: 3 }] });
    expect(billTitle(world, changes)).toBe('Gesetz zur Änderung: SPD-Mitgliederentscheid über den Regierungskurs und Schieneninvestitionen mit Satzungsänderung');
    const preview = previewBill(world, { changes: changes.map(change => change.kind === 'set_parameter' ? { institution: change.institution, parameter: change.parameter, value: change.value } : null!).filter(Boolean) });
    expect(preview.procedure!.procedure).toBe('Einspruchsgesetz mit Satzungsänderung auf dem Parteitag');
    expect(preview.cost).toBeGreaterThanOrEqual(40);
  });
});
