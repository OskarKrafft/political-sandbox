// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { World, WorldChange } from '@/lib/types/world';
import { governmentState } from '../test-helpers';
import { applyActs, stepWorld } from './engine';
import { changeImpact, coalitionStance, decideStage, draftProposal, previewProcedure, procedureFor, withProcedure } from './legislation';

const base = (round = 2): World => governmentState(round, 4).world!;
const adjust = (institution: string, parameter: string, by: number): WorldChange => ({ kind: 'adjust_parameter', institution, parameter, by });
const set = (institution: string, parameter: string, value: number): WorldChange => ({ kind: 'set_parameter', institution, parameter, value });
const months = (world: World, count: number) => { let current = world; for (let i = 0; i < count; i++) current = stepWorld(current); return current; };

/** Engine text with its model-number markers (text/model-numbers) removed. */
const plainText = (text: string) => text.replace(/\u2060/g, '');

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
    expect(world.log.find(entry => entry.kind === 'decision' && entry.title === 'Beschlossen: Infrastrukturpaket')).toMatchObject({ round: world.meta.round, tone: 'positive' });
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

  it('needs half of the yes and no votes plus one for a simple majority: a number a vote can reach (December 22)', () => {
    const world = base();
    const draft = draftProposal(world, 'SPD', [adjust('minimum_wage', 'hourlyEur', 0.5)], 'Test', ['CDU'])!;
    const bundestag = previewProcedure(world, draft).find(record => record.kind === 'bundestag')!;
    const votes = bundestag.votes!;
    expect(votes.required).toBe(Math.floor((votes.yes + votes.no) / 2) + 1);
    expect(votes.required).toBeLessThanOrEqual(316);
    expect(bundestag.passed).toBe(votes.yes > votes.no);
    expect(plainText(bundestag.note)).toMatch(new RegExp(`^${votes.yes} Ja, ${votes.no} Nein, .*; nötig: ${votes.required} \\(mehr Ja als Nein\\)\\.`));
    // An opposition motion that fails: what is needed is a share of the votes cast, never more than the no side holds.
    const motion = draftProposal(world, 'LINKE', [adjust('minimum_wage', 'hourlyEur', 3)], 'Antrag', [])!;
    const failed = previewProcedure(world, motion).find(record => record.kind === 'bundestag')!;
    expect(failed.passed).toBe(false);
    expect(failed.votes!.required).toBeLessThanOrEqual(failed.votes!.yes + failed.votes!.no);
    expect(failed.votes!.required - failed.votes!.yes).toBeLessThan(failed.votes!.no);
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

  it('lets parties weigh what a bill costs: unfinanced spending is blocked when the debt brake leaves no room', () => {
    const world = base();
    world.meta.agreement = { ...world.meta.agreement, klima_umwelt_infrastruktur: undefined };
    const rail = changeImpact(world, [adjust('rail_investment', 'bnPerYear', 10)]);
    world.variables['budget.room'] = -20;
    world.variables['budget.plannedRoom'] = -20;
    const tight = coalitionStance(world, 'CDU', 'SPD', rail);
    expect(tight.vote).toBe('no');
    expect(tight.reason).toContain('nicht gegenfinanziert (10 Mrd. € über der Schuldenbremse)');
    world.variables['budget.room'] = 40;
    world.variables['budget.plannedRoom'] = 40;
    expect(coalitionStance(world, 'CDU', 'SPD', rail).reason).not.toContain('nicht gegenfinanziert');
    // Consolidation that closes a gap counts in its favour.
    world.variables['budget.room'] = -20;
    world.variables['budget.plannedRoom'] = -20;
    expect(coalitionStance(world, 'CDU', 'SPD', changeImpact(world, [adjust('spending_restraint', 'cutsBn', 5)])).reason).toContain('hilft, die Schuldenbremse einzuhalten');
    // The Union values consolidation through higher taxes far less than through cuts.
    expect(coalitionStance(world, 'CDU', 'SPD', changeImpact(world, [adjust('tax_enforcement', 'strength', 0.3)])).reason).not.toContain('hilft, die Schuldenbremse');
  });

  it('recognises an emergency only after a real crisis (Art. 115 Abs. 2 GG)', () => {
    const world = base();
    const emergency = changeImpact(world, [set('emergency_borrowing', 'amountBn', 25), set('emergency_borrowing', 'validForYear', 2026)]);
    expect(procedureFor(world, emergency.parameters.map(change => set(change.institution, change.parameter, change.to)))!.id).toBe('emergency_budget');
    expect(coalitionStance(world, 'CDU', 'SPD', emergency)).toMatchObject({ vote: 'no' });
    expect(coalitionStance(world, 'CDU', 'SPD', emergency).reason).toContain('keine außergewöhnliche Notlage erkennbar');
    world.log.push({ id: 'shock:test', round: world.meta.round, kind: 'shock', issue: 'economy_industry', title: 'Rezession', description: '', magnitude: 0.14 });
    expect(coalitionStance(world, 'CDU', 'SPD', emergency).reason).toContain('Notlage anerkannt');
  });

  it('lets the Länder defend their revenue in the Bundesrat', () => {
    const world = base();
    // The Union's corporate tax cut costs the Länder and municipalities about 9 bn € a year.
    const draft = draftProposal(world, 'CDU', [adjust('corporate_tax', 'ratePct', -3)], 'Unternehmenssteuerreform', ['SPD'])!;
    const bundesrat = previewProcedure(world, draft).find(record => record.kind === 'bundesrat')!;
    expect(bundesrat.passed).toBe(false);
    expect(bundesrat.votes!.byActor['land.he']).toMatchObject({ vote: 'abstain' });
    expect(bundesrat.votes!.byActor['land.he'].reason).toBe('CDU/CSU: Einnahmeausfälle der Länder (9,3 Mrd. € pro Jahr); SPD: Einnahmeausfälle der Länder (9,3 Mrd. € pro Jahr)');
    expect(bundesrat.votes!.byActor['land.by'].reason).toContain('Einnahmeausfälle der Länder');
  });

  it('needs two thirds to reform the debt brake, which the coalition alone does not have', () => {
    const world = base();
    const draft = draftProposal(world, 'SPD', [set('debt_brake', 'investmentShare', 0.5)], 'Investitionsregel', ['CDU'])!;
    expect(draft.procedure).toBe('constitutional_amendment');
    const bundestag = previewProcedure(world, draft).find(record => record.kind === 'bundestag')!;
    expect(bundestag.votes!.required).toBe(420);
    expect(bundestag.votes!.byActor.AFD).toMatchObject({ vote: 'no', reason: 'lockert die Schuldenbremse' });
    expect(bundestag.votes!.byActor.LINKE.vote).toBe('yes');
    expect(bundestag.passed).toBe(bundestag.votes!.yes >= 420);
  });

  it('enacts a budget law and ends the provisional budget', () => {
    const introduced = applyActs(base(5), 'SPD', [{ kind: 'propose', changes: [set('budget_law', 'enactedForYear', 2026), adjust('spending_restraint', 'cutsBn', 12)], title: 'Haushaltsgesetz 2026' }], { id: 'budget', title: 'Haushalt' }).world;
    expect(introduced.proposals![0].procedure).toBe('budget_law');
    const passed = months(introduced, 7);
    expect(passed.proposals![0]).toMatchObject({ status: 'enacted' });
    expect(passed.institutions.budget_law.parameters.enactedForYear).toBe(2026);
    expect(passed.variables['budget.provisional']).toBe(0);
  });

  it('binds the partner only to moderate bills in the author\'s field, and lets it reject large tax increases outright', () => {
    const world = base();
    world.meta.agreement = { ...world.meta.agreement, klima_umwelt_infrastruktur: { level: 'medium', owningParty: 'SPD' } };
    const small = changeImpact(world, [set('rail_investment', 'bnPerYear', 2)]);
    const large = changeImpact(world, [set('rail_investment', 'bnPerYear', 20)]);
    expect(Math.abs(large.course.infrastructure)).toBeGreaterThan(0.12);
    expect(coalitionStance(world, 'CDU', 'SPD', small).reason).toContain('im Koalitionsvertrag vereinbart');
    expect(coalitionStance(world, 'CDU', 'SPD', large).reason).toContain('geht über den Koalitionsvertrag hinaus');
    // "No tax increases": a large one is a red line; better enforcement of existing law is not a tax increase.
    const vat = coalitionStance(world, 'CDU', 'SPD', changeImpact(world, [set('vat', 'ratePct', 25)]));
    expect(vat.vote).toBe('no');
    expect(plainText(vat.reason ?? '')).toBe('Rote Linie: keine Steuererhöhung dieser Größenordnung (78 Mrd. € pro Jahr, toleriert 11,8 Mrd. € (Lücke unter der Schuldenbremse ×1,33))');
    expect(coalitionStance(world, 'CDU', 'SPD', changeImpact(world, [set('tax_enforcement', 'strength', 1)])).reason).not.toContain('Steuererhöhung');
  });

  it('keeps every authority in a package: a party statute bundled with a law still needs the party conference (review R1)', () => {
    const world = base();
    const changes = [set('spd_member_vote', 'enabled', 1), set('rail_investment', 'bnPerYear', 0.2)];
    const procedure = procedureFor(world, changes)!;
    expect(procedure).toMatchObject({ id: 'federal_law+party_statute', label: 'Einspruchsgesetz mit Satzungsänderung auf dem Parteitag' });
    expect(procedure.stages.map(stage => stage.kind)).toEqual(['coalition', 'cabinet', 'bundestag', 'bundesrat', 'party_conference']);
    // A procedure another one contains drops out: a federal law inside a consent law is no package.
    expect(procedureFor(world, [adjust('minimum_wage', 'hourlyEur', 1), adjust('wealth_tax', 'ratePct', 1)])!.id).toBe('consent_law');
    expect(procedureFor(world, [adjust('minimum_wage', 'hourlyEur', 1), set('debt_brake', 'investmentShare', 0.5)])!.id).toBe('constitutional_amendment');

    // Multi-round: nothing changes before the party conference has decided.
    // (Other parties table their own motions meanwhile: the package is looked up by its id.)
    let packageId = '';
    const run = (start: World) => {
      let current = applyActs(start, 'SPD', [{ kind: 'propose', title: 'Paket', changes }], { id: 'package', title: 'Paket' }).world;
      packageId = current.proposals!.at(-1)!.id;
      const pkg = (state: World) => state.proposals!.find(proposal => proposal.id === packageId)!;
      for (let month = 0; month < 10 && pkg(current).status === 'pending'; month++) {
        current = stepWorld(current);
        if (pkg(current).status === 'pending') expect(current.institutions.spd_member_vote.parameters.enabled).toBe(0);
      }
      return current;
    };
    const decided = run(world);
    const bill = decided.proposals!.find(proposal => proposal.id === packageId)!;
    expect(bill.record.map(record => record.kind)).toEqual(['coalition', 'cabinet', 'bundestag', 'bundesrat', 'party_conference']);
    expect(decided.institutions.spd_member_vote.parameters.enabled).toBe(bill.status === 'enacted' ? 1 : 0);
    // A party that will not follow its leadership can stop the whole package at its conference, the law included.
    const rebellious = withProcedure({ ...world, variables: Object.fromEntries(Object.entries(world.variables).map(([id, value]) => [id, id.startsWith('wing.') ? 0 : value])) }, procedure);
    const atConference = { ...draftProposal(rebellious, 'SPD', changes, 'Paket')!, stage: 4 };
    expect(decideStage(rebellious, atConference)).toMatchObject({ kind: 'party_conference', passed: false });
  });

  it('passes a supplementary budget with an emergency in an expedited procedure, several stages in one month (review R2)', () => {
    const world = base(6);
    const introduced = applyActs(world, 'SPD', [{ kind: 'propose', title: 'Nachtragshaushalt', changes: [set('emergency_borrowing', 'amountBn', 1), set('emergency_borrowing', 'validForYear', 2025)] }], { id: 'supplementary', title: 'Nachtragshaushalt' }).world;
    const id = introduced.proposals!.at(-1)!.id;
    const find = (state: World) => state.proposals!.find(proposal => proposal.id === id)!;
    expect(find(introduced).procedure).toBe('emergency_budget');
    const first = stepWorld(introduced);
    expect(find(first).record.map(record => `${record.kind}:${record.round}`)).toEqual(['coalition:7', 'cabinet:7']);
    const second = stepWorld(first);
    const bill = find(second);
    expect(bill.record.map(record => `${record.kind}:${record.round}`)).toEqual(['coalition:7', 'cabinet:7', 'bundestag:8', 'bundesrat:8']);
    if (bill.status === 'enacted') {
      // A credit authorisation applies at once, in its own year.
      expect(second.institutions.emergency_borrowing.effective.amountBn).toBe(1);
      expect(second.variables['debtBrake.emergency']).toBe(1);
    }
  });
});
