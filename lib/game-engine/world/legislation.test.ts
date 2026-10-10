// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { World, WorldChange } from '@/lib/types/world';
import { governmentState } from '../test-helpers';
import { applyActs, stepWorld } from './engine';
import { changeImpact, coalitionStance, draftProposal, previewProcedure, procedureFor } from './legislation';

const base = (): World => governmentState(2, 4).world!;
const adjust = (institution: string, parameter: string, by: number): WorldChange => ({ kind: 'adjust_parameter', institution, parameter, by });
const months = (world: World, count: number) => { let current = world; for (let i = 0; i < count; i++) current = stepWorld(current); return current; };

describe('the legislative process (vision pillar 7)', () => {
  it('chooses the procedure the changed institutions require, the strictest one winning', () => {
    const world = base();
    expect(procedureFor(world, [adjust('minimum_wage', 'hourlyEur', 1)])!.id).toBe('federal_law');
    expect(procedureFor(world, [adjust('wealth_tax', 'ratePct', 1)])!.id).toBe('consent_law');
    expect(procedureFor(world, [adjust('care_staffing', 'strictness', 0.1)])!.id).toBe('executive');
    expect(procedureFor(world, [{ kind: 'set_parameter', institution: 'spd_member_vote', parameter: 'enabled', value: 1 }])!.id).toBe('party_statute');
    expect(procedureFor(world, [adjust('minimum_wage', 'hourlyEur', 1), adjust('wealth_tax', 'ratePct', 1)])!.id).toBe('consent_law');
    expect(world.institutions.wealth_tax.amendmentBasis).toContain('Art. 105 Abs. 3 GG');
  });

  it('enacts a bill only after coalition, cabinet, Bundestag and Bundesrat have passed it, month by month', () => {
    const introduced = applyActs(base(), 'SPD', [{ kind: 'propose', changes: [adjust('infrastructure_fund', 'bnPerYear', 15)] }], { id: 'infra', title: 'Infrastrukturpaket' }).world;
    const stages: string[] = [];
    let world = introduced;
    for (let month = 0; month < 5; month++) {
      world = stepWorld(world);
      stages.push(world.proposals![0].record.map(record => `${record.kind}:${record.passed}`).join(','));
      if (month < 4) expect(world.institutions.infrastructure_fund.parameters.bnPerYear).toBe(0);
    }
    expect(stages.at(-1)).toBe('coalition:true,cabinet:true,bundestag:true,bundesrat:true');
    expect(world.proposals![0].status).toBe('enacted');
    expect(world.institutions.infrastructure_fund.parameters.bnPerYear).toBe(15);
    expect(world.institutions.infrastructure_fund.history.at(-1)).toMatchObject({ from: 0, to: 15, round: world.meta.round });
    expect(world.log.at(-1)).toMatchObject({ kind: 'decision', title: 'Beschlossen: Infrastrukturpaket', tone: 'positive' });
  });

  it('counts the Bundestag by seats and lets a constitutional amendment fail without two thirds', () => {
    const world = base();
    world.institutions.minimum_wage = { ...world.institutions.minimum_wage, amendment: 'constitutional_amendment' };
    const draft = draftProposal(world, 'SPD', [adjust('minimum_wage', 'hourlyEur', 0.5)], 'Test', ['CDU'])!;
    const preview = previewProcedure(world, draft);
    const bundestag = preview.find(record => record.kind === 'bundestag')!;
    expect(bundestag.votes!.total).toBe(630);
    expect(bundestag.votes!.required).toBe(420);
    expect(bundestag.votes!.byActor.CDU).toMatchObject({ vote: 'yes', weight: 208, reason: 'Koalitionsdisziplin' });
    // Union and SPD hold 328 seats: a constitutional change needs the opposition.
    expect(bundestag.passed).toBe(bundestag.votes!.yes >= 420);
    expect(bundestag.votes!.yes).toBeGreaterThanOrEqual(328);
  });

  it('lets the Länder decide consent laws; coalitions that disagree abstain', () => {
    const world = base();
    // The Union's Bürgergeld reform with the SPD's consent: a consent law (administration by Länder and municipalities).
    const draft = draftProposal(world, 'CDU', [adjust('basic_income_support', 'generosity', -0.15)], 'Neue Grundsicherung', ['SPD'])!;
    const preview = previewProcedure(world, draft);
    const bundesrat = preview.find(record => record.kind === 'bundesrat')!;
    expect(bundesrat.votes!.total).toBe(69);
    expect(bundesrat.votes!.required).toBe(35);
    expect(bundesrat.votes!.byActor['land.ni']).toMatchObject({ vote: 'abstain', weight: 6 });
    expect(bundesrat.votes!.byActor['land.ni'].reason).toBe('Koalition uneinig (Grüne nicht dafür)');
    expect(bundesrat.votes!.byActor['land.he']).toMatchObject({ vote: 'yes', weight: 5 });
    expect(bundesrat.passed).toBe(false);
    // An objection law passes unless an absolute majority of the Länder objects.
    const objection = previewProcedure(world, draftProposal(world, 'CDU', [adjust('defence_budget', 'pctGdp', 0.5)], 'Wehretat', ['SPD'])!);
    expect(objection.find(record => record.kind === 'bundesrat')).toMatchObject({ passed: true });
  });

  it('lets the partner judge proposals by policy, red lines, the coalition agreement, its mood and memory', () => {
    const world = base();
    const cuts = changeImpact(world, [adjust('basic_income_support', 'generosity', -0.6)]);
    expect(coalitionStance(world, 'SPD', 'CDU', cuts)).toMatchObject({ vote: 'no', reason: 'Rote Linie: Kein Abbau der sozialen Sicherung' });
    // In a field the Union leads, an SPD proposal against its line is blocked …
    world.meta.agreement = { ...world.meta.agreement, wirtschaft_arbeit_finanzen: { level: 'high', owningParty: 'CDU' } };
    const wage = changeImpact(world, [adjust('minimum_wage', 'hourlyEur', 1)]);
    expect(coalitionStance(world, 'CDU', 'SPD', wage).vote).toBe('no');
    // … unless the SPD has earned goodwill with concessions.
    const conceded = applyActs(world, 'SPD', [{ kind: 'interact', target: 'CDU', interaction: 'concession', size: 2 }], { id: 'c', title: 'c' }).world;
    expect(coalitionStance(conceded, 'CDU', 'SPD', wage).vote).toBe('yes');
    expect(coalitionStance(conceded, 'CDU', 'SPD', wage).reason).toContain('frühere Zugeständnisse');
  });

  it('decides party statutes at the party conference', () => {
    const introduced = applyActs(base(), 'SPD', [{ kind: 'propose', changes: [{ kind: 'set_parameter', institution: 'spd_member_vote', parameter: 'enabled', value: 1 }] }], { id: 'mv', title: 'Mitgliederentscheid' }).world;
    const decided = months(introduced, 2);
    expect(decided.proposals![0].record[0]).toMatchObject({ kind: 'party_conference' });
    expect(decided.proposals![0].status).toBe(decided.proposals![0].record[0].passed ? 'enacted' : 'failed');
  });

  it('backs a partner initiative the player agreed to: the coalition committee is already settled', () => {
    const world = base();
    const introduced = applyActs(world, 'SPD', [{ kind: 'propose', changes: [adjust('defence_budget', 'pctGdp', 0.5)], author: 'CDU', title: 'Aufstockung des Verteidigungsetats' }], { id: 'i', title: 'Zustimmen' }).world;
    expect(introduced.proposals![0]).toMatchObject({ author: 'CDU', agreedBy: ['CDU', 'SPD'], title: 'Aufstockung des Verteidigungsetats' });
    const month = stepWorld(introduced);
    expect(month.proposals![0].record[0]).toMatchObject({ kind: 'coalition', passed: true });
  });

  it('keeps saves from before the legislative process playable: without procedures a proposal is enacted at once', () => {
    const { procedures: _procedures, ...legacy } = base();
    void _procedures;
    const applied = applyActs(legacy, 'SPD', [{ kind: 'propose', changes: [adjust('minimum_wage', 'hourlyEur', 1)] }], { id: 'wage', title: 'Mindestlohn' }).world;
    expect(applied.proposals ?? []).toHaveLength(0);
    expect(applied.institutions.minimum_wage.parameters.hourlyEur).toBe(legacy.institutions.minimum_wage.parameters.hourlyEur + 1);
  });
});
