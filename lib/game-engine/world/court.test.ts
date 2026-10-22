// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { World, WorldChange } from '@/lib/types/world';
import { governmentState } from '../test-helpers';
import { enactChanges, stepWorld } from './engine';
import { formatPreview, newCourtCases, previewActs } from './legislation';

const base = (): World => governmentState(2, 4).world!;
const months = (world: World, count: number) => { let current = world; for (let i = 0; i < count; i++) current = stepWorld(current); return current; };
const set = (institution: string, parameter: string, value: number): WorldChange => ({ kind: 'set_parameter', institution, parameter, value });
const enact = (world: World, ...changes: WorldChange[]) => enactChanges(world, changes, { id: 'law', title: 'Gesetz' }).world;

describe('the Federal Constitutional Court (data model 2.4: judicial review; L2, L3)', () => {
  it('voids a wealth tax on outdated valuations after a court refers it (BVerfG 1995)', () => {
    const law = enact(base(), set('budget_law', 'enactedForYear', 2028), set('wealth_tax', 'ratePct', 1), set('wealth_tax', 'valuation', 0));
    const filed = months(law, 1);
    const reviewCase = filed.proposals!.find(proposal => proposal.procedure === 'concrete_review')!;
    // No quarter of the 2025 Bundestag wants it voided: a court refers the law in a taxpayer's case (Art. 100 GG).
    expect(reviewCase).toMatchObject({ title: 'Richtervorlage: Vermögensteuer', author: 'bverfg', status: 'pending', changes: [set('wealth_tax', 'ratePct', 0)] });
    expect(filed.log.some(entry => entry.kind === 'decision' && entry.title === 'Karlsruhe prüft: Vermögensteuer')).toBe(true);
    // Each law is reviewed once.
    expect(newCourtCases(filed)).toEqual([]);
    const ruled = months(filed, 18);
    expect(ruled.proposals!.find(proposal => proposal.id === reviewCase.id)).toMatchObject({ status: 'enacted' });
    expect(ruled.institutions.wealth_tax.parameters.ratePct).toBe(0);
    const ruling = ruled.log.find(entry => entry.kind === 'decision' && entry.title === 'Bundesverfassungsgericht: Vermögensteuer verfassungswidrig');
    expect(ruling && ruling.kind === 'decision' && ruling.description).toContain('2 BvL 37/91');
    expect(ruled.narratives.some(narrative => narrative.title === 'Karlsruhe kippt: Vermögensteuer' && narrative.frame === 'accountability')).toBe(true);
  });

  it('leaves a wealth tax on market values alone', () => {
    const law = enact(base(), set('wealth_tax', 'ratePct', 1));
    expect(newCourtCases(months(law, 1))).toEqual([]);
  });

  it('protects the subsistence minimum (BVerfG 2010, 2019)', () => {
    const cut = months(enact(base(), set('budget_law', 'enactedForYear', 2028), set('basic_income_support', 'generosity', 0.2)), 20);
    expect(cut.institutions.basic_income_support.parameters.generosity).toBe(0.5);
    expect(cut.log.some(entry => entry.kind === 'decision' && entry.title === 'Bundesverfassungsgericht: Bürgergeld / Grundsicherung verfassungswidrig')).toBe(true);
  });

  it('needs an applicant for an emergency credit: where nobody sues, the law stands; with one, a crisis decides (BVerfG 2023)', () => {
    const emergency = (world: World) => enact(world, set('emergency_borrowing', 'amountBn', 30), set('emergency_borrowing', 'validForYear', 2025));
    // In the 2025 Bundestag no opposition group reaches a quarter of the seats without the AfD.
    expect(newCourtCases(months(emergency(base()), 1))).toEqual([]);
    // With a fiscally strict opposition holding a quarter of the seats, it applies for abstract review.
    const strict = base();
    strict.variables['seats.FDP'] = 300;
    const filed = months(emergency(strict), 1);
    const reviewCase = filed.proposals!.find(proposal => proposal.procedure === 'abstract_review')!;
    expect(reviewCase).toMatchObject({ author: 'FDP', title: 'Normenkontrolle: Notlagenkredite' });
    const ruled = months(filed, 9);
    expect(ruled.institutions.emergency_borrowing.parameters.amountBn).toBe(0);
    // After a real crisis the court upholds it.
    const crisis = base();
    crisis.variables['seats.FDP'] = 300;
    crisis.log.push({ id: 'shock:test', round: crisis.meta.round, kind: 'shock', issue: 'economy_industry', title: 'Rezession', description: '', magnitude: 0.14 });
    const upheld = months(emergency(crisis), 10);
    expect(upheld.institutions.emergency_borrowing.parameters.amountBn).toBe(30);
    expect(upheld.log.some(entry => entry.kind === 'decision' && entry.title === 'Bundesverfassungsgericht: Notlagenkredite verfassungsgemäß')).toBe(true);
  });

  it('warns before a bill that the court could void', () => {
    const world = base();
    const [preview] = previewActs(world, 'SPD', [{ kind: 'propose', changes: [set('wealth_tax', 'ratePct', 1), set('wealth_tax', 'valuation', 0)] }]);
    expect(preview.risks.map(rule => rule.id)).toEqual(['equal_valuation']);
    expect(formatPreview(preview, true)).toContain('verfassungsrechtlich angreifbar');
  });
});
