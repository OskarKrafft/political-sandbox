// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { GameLoop } from './GameLoop';
import { governmentState } from './test-helpers';
import { billActs, billBlockReason, billTitle, capacity, draftableInstitutions, draftableParameters, draftChanges, parameterStep, previewBill, type BillDraft } from './bills';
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
    expect(billBlockReason(wage, treaty)).toMatch(/^Zu wenig Gestaltungskraft: Der Entwurf bindet \d+, frei sind \d+ von \d+ – 2 laufende Verfahren binden den Rest\.$/);
    expect(loop.introduceBill(wage, treaty)).toBe(wage);
    // Nothing while a decision waits, no second bill on the same rule.
    expect(billBlockReason({ ...state, campaign: { ...state.campaign, pendingDilemma: { instanceId: 'x', dilemmaId: 'x', round: 4 } } }, wealthTax)).toBe('Zuerst die politische Entscheidung treffen.');
    expect(billBlockReason(introduced, { changes: [{ institution: 'wealth_tax', parameter: 'ratePct', value: 2 }] })).toBe('„Gesetz zur Änderung: Vermögensteuer“ ändert diese Regel bereits und ist noch im Verfahren.');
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
});
