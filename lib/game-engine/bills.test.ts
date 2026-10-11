// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { GameLoop } from './GameLoop';
import { governmentState } from './test-helpers';
import { billActs, billBlockReason, billTitle, draftableInstitutions, draftChanges, parameterStep, previewBill, type BillDraft } from './bills';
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
  it('offers every rule outside the budget cycle, with sliders on a round grid', () => {
    const world = governmentState(4).world!;
    const ids = draftableInstitutions(world).map(institution => institution.id);
    expect(ids).toEqual(expect.arrayContaining(['wealth_tax', 'minimum_wage', 'debt_brake', 'ecb_mandate', 'spd_member_vote']));
    expect(ids).not.toContain('budget_law');
    expect(ids).not.toContain('emergency_borrowing');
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

  it('introduces the draft as an ordinary bill that uses the month, and replays from the log', () => {
    const state = governmentState(4);
    expect(billBlockReason(state, { changes: [] })).toBe('Der Entwurf ändert noch nichts an den geltenden Regeln.');
    const introduced = loop.introduceBill(state, wealthTax);
    const bill = introduced.world!.proposals!.at(-1)!;
    expect(bill).toMatchObject({ title: 'Gesetz zur Änderung: Vermögensteuer', procedure: 'consent_law', status: 'pending', author: 'SPD' });
    expect(introduced.actionPlayed).toBe(true);
    expect(introduced.events.at(-1)).toMatchObject({ title: 'Gesetzentwurf eingebracht: Gesetz zur Änderung: Vermögensteuer' });
    expect(introduced.events.at(-1)!.description).toMatch(/^Zustimmungsgesetz: scheitert nach heutigem Stand im Koalitionsausschuss/);
    // One action per month, nothing while a decision waits, no second bill on the same rule.
    expect(billBlockReason(introduced, wealthTax)).toMatch(/schon gehandelt/);
    expect(loop.introduceBill(introduced, wealthTax)).toBe(introduced);
    expect(billBlockReason({ ...state, campaign: { ...state.campaign, pendingDilemma: { instanceId: 'x', dilemmaId: 'x', round: 4 } } }, wealthTax)).toBe('Zuerst die politische Entscheidung treffen.');
    expect(billBlockReason({ ...introduced, actionPlayed: false }, { changes: [{ institution: 'wealth_tax', parameter: 'ratePct', value: 2 }] })).toBe('„Gesetz zur Änderung: Vermögensteuer“ ändert diese Regel bereits und ist noch im Verfahren.');
    // The Union blocks it in the coalition committee; the lobbies had already campaigned.
    const decided = month(introduced);
    const after = decided.world!.proposals!.find(proposal => proposal.id === bill.id)!;
    expect(after.status).toBe('failed');
    expect(after.campaigns!.map(campaign => campaign.actor)).toEqual(expect.arrayContaining(['eigentuemer', 'gewerkschaften']));
    const later = month(month(decided));
    const rebuilt = rebuildWorld(later.world!, SCENARIO_2025)!;
    expect(rebuilt.variables).toEqual(later.world!.variables);
    expect(rebuilt.proposals).toEqual(later.world!.proposals);
  });
});
