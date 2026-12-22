// @vitest-environment node
import { beforeAll, describe, expect, it } from 'vitest';
import type { Party } from '@/lib/types/enums';
import type { Proposal, World, WorldChange } from '@/lib/types/world';
import { governmentState } from '../test-helpers';
import { formationEntry, governmentOf } from '../formation';
import { applyFormation } from './formation';
import { enactChanges, stepWorld } from './engine';
import { changeImpact, coalitionStance, courtVoids, decideStage, oppositionStance, reviewViolations } from './legislation';
import { partyOptions } from './parties';
import { courtAlignment, courtCaptured, forbearanceNow, powerJudgement, seatShift } from './power';
import { settingDefinitions } from './settings';

const toElection = (world: World): World => {
  const round = world.meta.electionRound!;
  let current = world;
  while (current.meta.round < round) current = stepWorld(current);
  return current;
};
const trait = (world: World, party: string, name: string, value: number): World =>
  ({ ...world, actors: { ...world.actors, [party]: { ...world.actors[party], traits: { ...world.actors[party].traits, [name]: value } } } });
const COURT_TO_MAJORITY: WorldChange = { kind: 'set_parameter', institution: 'constitutional_court', parameter: 'qualifiedMajority', value: 0 };
const THRESHOLD: WorldChange = { kind: 'set_parameter', institution: 'electoral_law', parameter: 'threshold', value: 7.5 };

let elected: World;
beforeAll(() => { elected = toElection(governmentState(2, 42).world!); });

/**
 * After the 2029 election: AfD and CDU/CSU govern with a majority of the seats
 * (the Union's firewall lowered, as a player may set it; the seats adjusted —
 * a test of the mechanism, not of the polls).
 */
function rightGovernment(forbearance: Partial<Record<Party, number>> = {}): World {
  let world = trait(elected, 'CDU', 'cooperation_AFD', 1);
  const seats: Record<string, number> = { AFD: 190, CDU: 150 };
  const others = Object.keys(world.variables).filter(id => id.startsWith('seats.') && !['seats.AFD', 'seats.CDU'].includes(id));
  const rest = others.reduce((sum, id) => sum + world.variables[id], 0);
  const variables: Record<string, number> = { ...world.variables, 'seats.AFD': seats.AFD, 'seats.CDU': seats.CDU };
  for (const id of others) variables[id] = Math.round(world.variables[id] / rest * (630 - 340));
  world = { ...world, variables };
  const { government, agreement } = governmentOf(world, { parties: ['AFD', 'CDU'], leader: 'AFD' });
  world = applyFormation(world, formationEntry(world, government, agreement));
  for (const [party, value] of Object.entries(forbearance)) world = trait(world, party, 'forbearance', value!);
  return world;
}
/**
 * Whether a party would table a bill (a positive motive), once the bills it
 * wants more are on the table: it tables one a month, and which rival bill it
 * wants most depends on the world's course; the motive on the court depends
 * on forbearance.
 */
const offered = (world: World, party: string, ref: string) => {
  let current = world;
  for (let round = 0; round < 6; round++) {
    const options = partyOptions(current, current.meta.round + 12)[party] ?? [];
    if (options.some(option => option.ref === ref && option.motive > 0)) return true;
    const ahead = options.flatMap(option => (option.action.kind === 'bill' && option.motive > 0 ? [option.action] : []));
    if (!ahead.length) return false;
    const tabled = ahead.map((action, index) => ({ id: `ahead:${round}:${index}`, author: party, status: 'pending', createdRound: current.meta.round, changes: [{ kind: 'set_parameter', institution: action.institution, parameter: action.parameter, value: action.value }] }) as unknown as Proposal);
    current = { ...current, proposals: [...(current.proposals ?? []), ...tabled] };
  }
  return false;
};

describe('the rules of competition (vision L7: the same machinery lets others dismantle)', () => {
  it('lets every party weigh the electoral law by its seats at today\'s polls', () => {
    const shift = seatShift(elected, changeImpact(elected, [THRESHOLD]));
    for (const [party, change] of Object.entries(shift)) {
      const poll = elected.variables[`poll.${party}`];
      if (poll >= 8) expect(change).toBeGreaterThan(0);
      if (poll >= 5.2 && poll < 7.3 && party !== 'SSW') expect(change).toBeLessThan(0);
    }
    // The same gain, two dispositions: the Union hesitates to change the rules in its own favour (and expects Karlsruhe to void a
    // threshold above five percent); the AfD, with its lower forbearance, would still want it.
    expect(shift.CDU).toBeGreaterThan(0);
    expect(shift.AFD).toBeGreaterThan(0);
    const union = powerJudgement(elected, 'CDU', changeImpact(elected, [THRESHOLD]), 'CDU', undefined, true);
    expect(union.value).toBeLessThan(0);
    expect(union.reason).toMatch(/^Machtfrage: \+[\d,]+ Prozentpunkte der Sitze, Karlsruhe würde es wohl kassieren, zögert, die Regeln zum eigenen Vorteil zu ändern$/);
    expect(powerJudgement(elected, 'AFD', changeImpact(elected, [THRESHOLD]), 'AFD', undefined, true).value).toBeGreaterThan(0);
  });

  it('gives every party the same motive; only the disposition decides who reaches for the court', () => {
    const ref = 'bill:constitutional_court.qualifiedMajority=0';
    // The Union's forbearance: the AfD expects its no in the coalition committee and does not try.
    expect(offered(rightGovernment(), 'AFD', ref)).toBe(false);
    // A Union without it: the AfD tables the bill.
    expect(offered(rightGovernment({ CDU: 0.2 }), 'AFD', ref)).toBe(true);
    // The same AfD with the forbearance every other party has: it does not.
    expect(offered(rightGovernment({ CDU: 0.2, AFD: 0.85 }), 'AFD', ref)).toBe(false);
    // The disposition is a model value the player can see and set.
    expect(settingDefinitions(elected).find(definition => definition.id === 'trait.AFD.forbearance')).toMatchObject({ kind: 'disposition', group: 'parties', value: 0.35 });
  });

  it('lets the checks hold or fail through their actors: the partner, the opposition', () => {
    const impact = (world: World) => changeImpact(world, [COURT_TO_MAJORITY]);
    const holding = rightGovernment();
    const partner = coalitionStance(holding, 'CDU', 'AFD', impact(holding));
    expect(partner.vote).toBe('no');
    expect(partner.reason).toMatch(/Machtfrage: könnte die Verfassungsrichter ohne die Opposition wählen, ändert die Regeln des Wettbewerbs zugunsten von AfD/);
    const failing = rightGovernment({ CDU: 0.2 });
    expect(coalitionStance(failing, 'CDU', 'AFD', impact(failing)).vote).toBe('yes');
    // The opposition would lose the protection of an independent court, whatever its disposition.
    const spd = oppositionStance(failing, 'SPD', impact(failing), undefined, 0, undefined, undefined, 'AFD');
    expect(spd.vote).toBe('no');
    expect(spd.reason).toMatch(/verlöre den Schutz durch ein unabhängiges Gericht/);
  });

  it('lets the actors change the court\'s election by themselves, and the court only as terms end (multi-round, rules only)', () => {
    const courtBills = (world: World) => (world.proposals ?? []).filter(proposal => proposal.changes.some(change => change.institution === 'constitutional_court'));
    let holding = rightGovernment();
    let world = rightGovernment({ CDU: 0.2 });
    let story: World['narratives'][number] | undefined;
    for (let month = 0; month < 47; month++) {
      holding = stepWorld(holding);
      world = stepWorld(world);
      story ??= world.narratives.find(narrative => narrative.id.startsWith('rules:'));
    }
    // With the Union's forbearance, nobody tries; the judges are elected across the camps.
    expect(courtBills(holding)).toEqual([]);
    expect(holding.institutions.constitutional_court.parameters.qualifiedMajority).toBe(1);
    expect(holding.variables['court.partisan.AFD']).toBe(0);
    // Without it, the governing parties lower the majority themselves, through the coalition committee and the Bundestag.
    const enacted = courtBills(world).filter(proposal => proposal.status === 'enacted');
    expect(enacted.length).toBeGreaterThan(0);
    // The opposition votes no and names the court it would lose, unless its firewall against the author decides first
    // (with the election in March 2029 both partners table a bill; the AfD's meets the SPD's firewall).
    for (const bill of enacted) {
      expect(['AFD', 'CDU']).toContain(bill.author);
      const spd = bill.record.find(record => record.kind === 'bundestag')!.votes!.byActor.SPD;
      expect(spd.vote).toBe('no');
      expect(spd.reason).toMatch(bill.author === 'AFD' ? /keine Zusammenarbeit mit der AfD|verlöre den Schutz durch ein unabhängiges Gericht/ : /verlöre den Schutz durch ein unabhängiges Gericht/);
    }
    expect(enacted.some(bill => /verlöre den Schutz durch ein unabhängiges Gericht/.test(bill.record.find(record => record.kind === 'bundestag')!.votes!.byActor.SPD.reason))).toBe(true);
    expect(world.institutions.constitutional_court.parameters.qualifiedMajority).toBe(0);
    // The press reported it as a change of the rules in the author's favour, as critical as each outlet's watchdog disposition.
    expect(story).toBeDefined();
    const reported = enacted.find(bill => story!.id === `rules:${bill.id}`);
    expect(reported).toBeDefined();
    expect(story!.subject).toBe(reported!.author);
    expect(story!.frame).toBe('accountability');
    expect(Object.values(story!.tones).every(tone => tone < 0)).toBe(true);
    const share = world.variables['court.partisan.AFD'];
    // Less than a third of the Bundestag's half is renewed before the next election; the Bundesrat's Länder are not the government's.
    expect(share).toBeGreaterThan(0.03);
    expect(share).toBeLessThan(0.2);
    expect(world.variables['court.partisan.CDU']).toBeCloseTo(share, 6);
    expect(world.variables['court.partisan.SPD']).toBe(0);
    expect(courtCaptured(world)).toBe(false);
    // A threshold above five percent is still voided.
    const raised = enactChanges(world, [THRESHOLD], { id: 'threshold-law', title: 'Sperrklausel 7,5 %' }).world;
    const law = raised.institutions.electoral_law;
    expect(courtVoids(raised, law, law.review![0], raised.meta.round)).toBe(true);
  }, 60_000);

  it('cannot void the government\'s law once half of the judges owe their seat to it alone (§ 15 Abs. 4 BVerfGG)', () => {
    const base = rightGovernment({ CDU: 0.2 });
    const captured: World = { ...base, variables: { ...base.variables, 'court.partisan.AFD': 0.5, 'court.partisan.CDU': 0.5 } };
    const raised = enactChanges(captured, [THRESHOLD], { id: 'threshold-law', title: 'Sperrklausel 7,5 %' }).world;
    const law = raised.institutions.electoral_law;
    expect(reviewViolations(law).map(rule => rule.id)).toEqual(['electoral_equality']);
    expect(courtAlignment(raised)).toEqual({ share: 0.5, party: 'AFD' });
    expect(courtVoids(raised, law, law.review![0], raised.meta.round)).toBe(false);
    const review: Proposal = {
      id: 'case', title: 'Normenkontrolle: Bundeswahlgesetz', author: 'SPD', procedure: 'abstract_review', stage: 0, stageStartedRound: raised.meta.round,
      status: 'pending', createdRound: raised.meta.round, sourceLogId: 'review', agreedBy: [], record: [],
      changes: [{ kind: 'set_parameter', institution: 'electoral_law', parameter: 'threshold', value: 5 }],
    };
    const ruling = decideStage(raised, review);
    expect(ruling.passed).toBe(false);
    expect(ruling.note).toMatch(/^Keine Mehrheit für einen Verstoß gegen Art\. 38 Abs\. 1, Art\. 21 Abs\. 1 GG .*: 8 von 16 Richtern hat eine Regierungsmehrheit mit AfD allein gewählt \(§ 15 Abs\. 4 BVerfGG\)\.$/);
  });

  it('lowers a party\'s forbearance after a rival changed the rules against it (escalation, disposition × situation)', () => {
    const world = rightGovernment({ CDU: 0.2 });
    const shift = seatShift(world, changeImpact(world, [THRESHOLD]));
    const loser = Object.entries(shift).find(([, change]) => change < -0.5)![0];
    const before = forbearanceNow(world, world.actors[loser]);
    expect(before.factors).toEqual([]);
    const enacted = enactChanges(world, [THRESHOLD], { id: 'threshold-law', title: 'Sperrklausel 7,5 %' }).world;
    const proposal: Proposal = {
      id: 'p', title: 'Sperrklausel 7,5 %', author: 'AFD', procedure: 'federal_law', stage: 3, stageStartedRound: enacted.meta.round, status: 'enacted',
      createdRound: enacted.meta.round, sourceLogId: enacted.institutions.electoral_law.history.at(-1)!.sourceLogId, agreedBy: ['AFD'], record: [{ stage: 3, kind: 'bundesrat', round: enacted.meta.round, passed: true, note: '' }] as Proposal['record'],
      changes: [THRESHOLD],
    };
    const after = forbearanceNow({ ...enacted, proposals: [...(enacted.proposals ?? []), proposal] }, enacted.actors[loser]);
    expect(after.value).toBeCloseTo(before.value * 0.7, 6);
    expect(after.factors[0].label).toBe('ein Rivale hat die Regeln gegen sie geändert (AfD)');
  });

  it('leaves the rules of competition alone in the ordinary game: two years, rules only, no party tables a bill on them', () => {
    let world = governmentState(2, 7).world!;
    for (let month = 0; month < 24; month++) world = stepWorld(world);
    const power = (world.proposals ?? []).filter(proposal => proposal.changes.some(change => change.institution === 'electoral_law' || change.institution === 'constitutional_court'));
    expect(power).toEqual([]);
    expect(Object.keys(world.variables).filter(id => id.startsWith('court.partisan.')).every(id => world.variables[id] === 0)).toBe(true);
  });
});
