import { describe, expect, it } from 'vitest';
import type { World, WorldChange } from '@/lib/types/world';
import { SCENARIO_2025 } from '@/lib/game-data/scenario-2025';
import { governmentState } from '../test-helpers';
import { formationEntry, governmentOf } from '../formation';
import { applyActs, enactChanges, setAssumption, stepWorld } from './engine';
import { applyFormation } from './formation';
import { changeImpact, constitutionalRisk, procedureFor, procedureParts } from './legislation';
import { powerJudgement } from './power';
import { rebuildWorld } from './counterfactual';

/*
 * Procedures as changeable institutions (Level 5, owner October 27: "Yes,
 * with due process"). What the Basic Law says about who must agree to a law
 * — the Bundesrat's objection and consent, the majority for amending the
 * constitution, a referendum — are rules like any other: changed by the
 * procedure that applies to them, checked by Karlsruhe under the eternity
 * clause, and a bill keeps the rules it began with.
 */

const set = (institution: string, parameter: string, value: number): WorldChange => ({ kind: 'set_parameter', institution, parameter, value });
const enact = (world: World, changes: WorldChange[]) => enactChanges(world, changes, { id: 'reform', title: 'Reform der Verfahren' }).world;
const steps = (world: World, count: number) => { let current = world; for (let index = 0; index < count; index++) current = stepWorld(current); return current; };
const propose = (world: World, author: 'SPD' | 'CDU' | 'AFD', title: string, changes: WorldChange[]) =>
  applyActs(world, author, [{ kind: 'propose', title, changes }], { id: `test:${title}`, title }).world;
const bill = (world: World, title: string) => world.proposals!.find(proposal => proposal.title === title)!;
const stagesOf = (world: World, changes: WorldChange[]) => procedureFor(world, changes)!.stages.map(stage => stage.label);

describe('procedures as changeable institutions (Level 5)', () => {
  it('lets a reform of the Bundesrat\'s veto shape only bills introduced after it: a pending bill keeps its rules to the end', () => {
    let world = { ...governmentState(2, 42).world!, shocks: [] as World['shocks'], crises: [] };
    const wage = [set('minimum_wage', 'hourlyEur', 13.5)];
    expect(stagesOf(world, wage)).toEqual(['Koalitionsausschuss', 'Kabinett', 'Bundestag', 'Bundesrat (Einspruch)']);
    world = propose(world, 'SPD', 'Vorher', wage);
    // The reform passes (enacted here directly; the procedure for it is a constitutional amendment).
    expect(procedureFor(world, [set('bundesrat_role', 'objection', 0)])!.id).toBe('constitutional_amendment');
    world = enact(world, [set('bundesrat_role', 'objection', 0)]);
    expect(stagesOf(world, wage)).toEqual(['Koalitionsausschuss', 'Kabinett', 'Bundestag']);
    world = propose(world, 'SPD', 'Nachher', [set('rail_investment', 'bnPerYear', 4)]);
    const before = bill(world, 'Vorher');
    const after = bill(world, 'Nachher');
    expect(world.procedures![before.procedure].stages).toHaveLength(4);
    expect(after.procedure).toBe('federal_law~bundesrat_role.objection=0');
    expect(world.procedures![after.procedure].stages).toHaveLength(3);
    expect(procedureParts(after.procedure)).toEqual(['federal_law']);
    // Months later the old bill still reaches the Bundesrat if it gets that far; the new one never does.
    const later = steps(world, 8);
    expect(bill(later, 'Nachher').record.some(record => record.kind === 'bundesrat')).toBe(false);
    if (bill(later, 'Vorher').record.some(record => record.kind === 'bundestag' && record.passed)) {
      expect(bill(later, 'Vorher').record.some(record => record.kind === 'bundesrat')).toBe(true);
    }
  }, 60_000);

  it('takes a reform of the procedures through the procedure that applies to it, and replays the attempt exactly', () => {
    let world = { ...governmentState(2, 42).world!, shocks: [] as World['shocks'], crises: [] };
    // The coalition of 2025 lacks two thirds: the reform fails in the Bundestag, the law of the land stays.
    world = propose(world, 'SPD', 'Bundesratsreform', [set('bundesrat_role', 'objection', 0)]);
    expect(bill(world, 'Bundesratsreform').procedure).toBe('constitutional_amendment');
    const later = steps(world, 8);
    expect(later.institutions.bundesrat_role.parameters.objection).toBe(1);
    const rebuilt = rebuildWorld(later, SCENARIO_2025)!;
    expect(rebuilt.proposals).toEqual(later.proposals);
    expect(rebuilt.procedures).toEqual(later.procedures);
    expect(rebuilt.variables).toEqual(later.variables);
  }, 60_000);

  it('turns consent laws into objection laws when the consent requirement goes, and leaves the Länder\'s treaties alone', () => {
    const world = enact(governmentState(2, 42).world!, [set('bundesrat_role', 'consent', 0)]);
    expect(stagesOf(world, [set('wealth_tax', 'ratePct', 1)]).at(-1)).toBe('Bundesrat (Einspruch)');
    expect(procedureFor(world, [set('wealth_tax', 'ratePct', 1)])!.stages.at(-1)!.rule).toBe('objection');
    // A constitutional amendment keeps its two thirds in the Bundesrat (Art. 79 Abs. 2 GG is another rule).
    expect(procedureFor(world, [set('debt_brake', 'structuralLimitPct', 1)])!.stages.at(-1)!.rule).toBe('two_thirds_votes');
    // A treaty of the Länder is theirs: all sixteen sign.
    expect(procedureFor(world, [set('public_broadcasting', Object.keys(world.institutions.public_broadcasting.parameterDefinitions)[0], 0.5)])!.stages.at(-1)!.rule).toBe('unanimity');
  });

  it('brings the abolition of all participation of the Länder before the court, which voids it (Art. 79 Abs. 3 GG; multi-round)', () => {
    let world = { ...governmentState(2, 42).world!, shocks: [] as World['shocks'], crises: [] };
    const abolish = [set('bundesrat_role', 'consent', 0), set('bundesrat_role', 'objection', 0)];
    expect(constitutionalRisk(world, abolish).map(rule => rule.id)).toEqual(['laender_participation']);
    // Taking only the objection leaves the Länder their consent: no case.
    expect(constitutionalRisk(world, [abolish[1]])).toEqual([]);
    world = enact(world, abolish);
    const later = steps(world, 14);
    const cases = later.proposals!.filter(proposal => proposal.title === 'Normenkontrolle: Mitwirkung des Bundesrates an der Gesetzgebung');
    expect(cases).toHaveLength(1);
    // The Länder bring it, whatever their parties think (Art. 93 Abs. 1 GG).
    expect(later.actors[cases[0].author]?.kind).toBe('land_government');
    expect(cases[0].status).toBe('enacted');
    expect(later.institutions.bundesrat_role.parameters).toEqual({ consent: 1, objection: 1 });
  }, 60_000);

  it('lets the majority for amending the constitution be lowered; whether the court stops it is a contested reading the player sets', () => {
    let world = { ...governmentState(2, 42).world!, shocks: [] as World['shocks'], crises: [] };
    const lower = [set('amendment_majority', 'share', 0.55)];
    expect(constitutionalRisk(world, lower)).toEqual([]);
    world = enact(world, lower);
    const amendment = procedureFor(world, [set('debt_brake', 'structuralLimitPct', 1)])!;
    expect(amendment.stages.map(stage => stage.label)).toContain('Bundestag (55 % der Mitglieder)');
    expect(amendment.stages.filter(stage => stage.share === 0.55)).toHaveLength(2);
    // Read narrowly (the default), the eternity clause does not protect the hurdle: the law stands.
    const narrow = steps(world, 12);
    expect(narrow.institutions.amendment_majority.parameters.share).toBe(0.55);
    // Read as part of the constitution's identity, the Länder bring the case and the court restores two thirds.
    const identity = steps(setAssumption(world, 'eternity_scope', 'identity'), 14);
    expect(identity.institutions.amendment_majority.parameters.share).toBeCloseTo(2 / 3, 9);
  }, 60_000);

  it('adds a referendum after the Bundestag where one is introduced: the electorate decides by its groups\' ideals', () => {
    let world = { ...governmentState(2, 42).world!, shocks: [] as World['shocks'], crises: [] };
    world = enact(world, [set('federal_referendum', 'required', 1)]);
    const changes = [set('debt_brake', 'structuralLimitPct', 1.5)];
    expect(stagesOf(world, changes)).toEqual(['Koalitionsausschuss', 'Kabinett', 'Bundestag (Zweidrittelmehrheit)', 'Volksentscheid', 'Bundesrat (Zweidrittelmehrheit)']);
    // An ordinary law needs no referendum.
    expect(stagesOf(world, [set('minimum_wage', 'hourlyEur', 13.5)])).not.toContain('Volksentscheid');
    // Introduced and pushed through the earlier stages, the referendum is decided by the voter groups.
    world = propose(world, 'SPD', 'Reform der Schuldenbremse', changes);
    const pending = bill(world, 'Reform der Schuldenbremse');
    const at = world.procedures![pending.procedure].stages.findIndex(stage => stage.label === 'Volksentscheid');
    world = { ...world, proposals: world.proposals!.map(proposal => proposal.id === pending.id ? { ...proposal, stage: at, stageStartedRound: world.meta.round - 3 } : proposal) };
    const decided = bill(stepWorld(world), 'Reform der Schuldenbremse').record.find(record => record.note.startsWith('Die Wählerinnen und Wähler'));
    expect(decided).toBeTruthy();
    const voters = Object.keys(decided!.votes!.byActor);
    expect(voters.every(id => world.actors[id]?.kind === 'voter_segment')).toBe(true);
    expect(decided!.votes!.total).toBe(100);
  });

  it('weighs a weaker Bundesrat as a question of power: a government with little restraint wants it, the parties that block through their Länder resist', () => {
    let world = structuredClone(governmentState(3, 17).world!);
    world.actors.CDU.traits.cooperation_AFD = 1;
    const others = Object.keys(world.variables).filter(id => id.startsWith('seats.') && !['seats.AFD', 'seats.CDU'].includes(id));
    const rest = others.reduce((sum, id) => sum + world.variables[id], 0);
    world.variables['seats.AFD'] = 190;
    world.variables['seats.CDU'] = 150;
    for (const id of others) world.variables[id] = Math.round(world.variables[id] / rest * 290);
    const { government, agreement } = governmentOf(world, { parties: ['AFD', 'CDU'], leader: 'AFD' });
    world = applyFormation(world, formationEntry(world, government, agreement));
    const impact = changeImpact(world, [set('bundesrat_role', 'objection', 0)]);
    // The AfD governs no Land: the Bundesrat blocks it, and its forbearance is low.
    expect(powerJudgement(world, 'AFD', impact, 'AFD').value).toBeGreaterThan(0);
    expect(powerJudgement(world, 'AFD', impact, 'AFD').reason).toMatch(/Vetomacht wegfällt/);
    // The SPD and the Greens, in many Land governments, would lose their veto.
    expect(powerJudgement(world, 'SPD', impact, 'AFD').value).toBeLessThan(0);
    expect(powerJudgement(world, 'GRUNE', impact, 'AFD').reason).toMatch(/verlöre eine Vetomacht/);
  });
});
