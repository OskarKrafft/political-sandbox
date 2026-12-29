import { describe, expect, it } from 'vitest';
import { plainNumbers } from '../text/model-numbers';
import type { GameState } from '../types/game-state';
import type { World } from '../types/world';
import { createInitialState } from './GameState';
import { GameLoop } from './GameLoop';
import { openingState } from './government';
import { dilemmaFor } from '../game-data/campaign-events';
import { coalitionPair } from './world/formation';
import { stepWorld, checkInvariants } from './world/engine';
import { changeTone, cockpitKpis, monthVerdict } from './cockpit';
import { behindFirewall, breakChain, DEBATE_TOPICS, findFirewallWedge, findWedge, governmentCrisis, pressedCoalition, pushTenths, pushWords, soreIssues, sorestIssue } from './opposition';
import { allianceDilemma, firewallDilemma, governmentCrisisDilemma, wedgeDilemma } from '../game-data/opposition-events';
import { alternativeFor, alternativeWords, courtingPull, exitFearWords, exitLine } from './world/coalition-mood';
import { actionMenu } from './action-availability';
import { previewActs, previewProcedure, voteRound } from './world/legislation';
import { edgePercent, motionReading } from './wedge';
import { assignmentBlockReason, talkPreview, talkTargets } from './world/people';
import { suggestedTalk, teamOffices } from './team';
import { adviserMoves } from './delegation';
import { gmVocabulary } from './game-master';
import { forecastAlternatives, formatForecast, strongestPressure } from './world/forecast';
import { adviserWeights, monthReport, recommendations } from './briefing';
import { findCard } from './action-availability';
import { lineOutlook } from './motions';
import { stageRound, upcoming } from './calendar';
import { monthLabel } from './world/fiscal';
import { billBlockReason, capacity } from './bills';
import { governmentState } from './test-helpers';
import { responseOptions } from './world/parties';
import { debateForecasts, debateTopics, moveConsequences } from '../game-data/opposition-cards';

/*
 * Opposition as a full role (vision 4.2; December 2026). Self-play found an
 * opposition party met almost no decision in two years. These tests hold the
 * opposition's levers to the world: the government the opposition presses is
 * a coalition with a mood of its own, a wedge motion strains it through the
 * coalition mechanic, a government can fall, and the situations arise from
 * the state of the world for whichever party the player leads.
 */

const loop = new GameLoop();
const month = (state: GameState): GameState => { const next = loop.advanceRound(state); return { ...next, campaign: { ...next.campaign, pendingDilemma: null } }; };
const opposition = (seed = 42): GameState => loop.formOpposition(openingState(createInitialState(), 'GRUNE', seed));

/** Two years in opposition: each situation answered with its first choice, every other month left to run. */
function twoYears(seed: number): { state: GameState; ids: string[] } {
  let state = opposition(seed);
  const ids: string[] = [];
  for (let month = 0; month < 24 && !state.campaign.result; month++) {
    const pending = state.campaign.pendingDilemma;
    if (pending) {
      const dilemma = dilemmaFor(pending, state.world)!;
      expect(dilemma.choices.length).toBeGreaterThan(1);
      ids.push(dilemma.id);
      state = loop.resolveDilemma(state, pending.instanceId, dilemma.choices[0].id);
    }
    if (state.world!.people?.contest && state.world!.people.contest.backing === undefined) state = loop.backContest(state, null);
    if (state.world!.meta.formationPending) state = loop.formOpposition(state);
    state = loop.advanceRound(state);
  }
  return { state, ids };
}

describe('the government the opposition presses', () => {
  it('is a coalition with a mood of its own: the SPD the junior partner, the Union the chancellor\'s party', () => {
    const world = opposition().world!;
    expect(pressedCoalition(world)).toEqual({ junior: 'SPD', chancellor: 'CDU' });
    expect(coalitionPair(world)).toEqual({ partner: 'SPD', counterpart: 'CDU' });
    expect(world.variables['satisfaction.SPD']).toBeGreaterThan(0);
    expect(world.variables['coalition.stability']).toBeGreaterThan(0);
    checkInvariants(world);
  });

  it('has no pressed coalition while the player governs (the Greens on election day, still in the caretaker government)', () => {
    const opened = openingState(createInitialState(), 'GRUNE', 42);
    expect(pressedCoalition(opened.world!)).toBeNull();
  });

  it('lets the partner leave and calls an early election when its stability breaks', () => {
    const world = opposition().world!;
    const broken: World = { ...world, variables: { ...world.variables, 'satisfaction.SPD': 2, 'coalition.stability': 1 } };
    const next = stepWorld(broken);
    expect(next.meta.coalitionEndedBy).toBe('SPD');
    expect(next.meta.electionRound).toBeLessThan(world.meta.electionRound!);
    expect(next.log.some(entry => entry.kind === 'decision' && entry.title.includes('verlässt die Regierung'))).toBe(true);
    // A fallen government presses no one.
    expect(pressedCoalition(next)).toBeNull();
  });

  it('meets an unhappy partner in the coalition committee: the chancellor\'s party concedes, by an act, not a number', () => {
    const world = opposition().world!;
    const unhappy: World = { ...world, variables: { ...world.variables, 'satisfaction.SPD': 25 } };
    const next = stepWorld(unhappy);
    expect(next.actors.SPD.memory.some(entry => entry.from === 'CDU' && entry.kind === 'concession')).toBe(true);
    expect(next.log.some(entry => entry.id.startsWith('conciliate:CDU:'))).toBe(true);
  });

  it('reports a government in crisis near the partner\'s exit line', () => {
    const world = opposition().world!;
    expect(governmentCrisis(world, [])).toBeNull();
    const shaky: World = { ...world, variables: { ...world.variables, 'coalition.stability': exitLine(world, 'SPD').value + 5 } };
    expect(governmentCrisis(shaky, [])).not.toBeNull();
    // Answered recently: not again before the cooldown.
    expect(governmentCrisis(shaky, [{ instanceId: 'x', dilemmaId: 'government-crisis:1', choiceId: 'a', round: shaky.meta.round, title: '', choiceTitle: '' }])).toBeNull();
  });
});

describe('the wedge motion', () => {
  it('is a rule the player and the junior partner want and the chancellor\'s party rejects', () => {
    const world = opposition().world!;
    const wedge = findWedge(world);
    expect(wedge).not.toBeNull();
    expect(wedge!.playerGain).toBeGreaterThan(0);
    expect(wedge!.juniorGain).toBeGreaterThan(0);
    expect(wedge!.chancellorGain).toBeLessThan(0);
  });

  it('tabled, goes before the Bundestag and makes the partner choose between its wish and its coalition', () => {
    let state = opposition();
    const world = state.world!;
    const wedge = findWedge(world)!;
    const pending = { instanceId: 'wedge-test', dilemmaId: `wedge:${wedge.institution}:${wedge.parameter}`, round: state.round.number, params: { value: wedge.value } };
    const dilemma = wedgeDilemma(world, pending)!;
    expect(dilemma.choices.map(choice => choice.id)).toContain('motion');
    state = loop.resolveDilemma({ ...state, campaign: { ...state.campaign, pendingDilemma: pending } }, 'wedge-test', 'motion');
    const motion = state.world!.proposals!.find(proposal => proposal.author === 'GRUNE');
    expect(motion?.changes[0]).toMatchObject({ institution: wedge.institution, parameter: wedge.parameter, value: wedge.value });
    // A month on, the Bundestag has voted; the SPD remembers either the coalition's discipline or its break with it.
    for (let month = 0; month < 3; month++) state = loop.advanceRound(state);
    const after = state.world!;
    const decided = after.proposals!.find(proposal => proposal.id === motion!.id)!;
    expect(decided.status).not.toBe('pending');
    const strain = [...after.actors.SPD.memory, ...after.actors.CDU.memory].filter(entry => entry.round >= world.meta.round && (entry.from === 'CDU' || entry.from === 'SPD'));
    expect(strain.length).toBeGreaterThan(0);
    // The vote is told as a scene: did the partner fold or break ranks?
    const scene = after.log.find(entry => entry.id.startsWith(`wedge-vote:${motion!.id}:`));
    expect(scene?.kind).toBe('decision');
    expect(scene && 'title' in scene ? scene.title : '').toMatch(/Koalitionszwang|Wechselnde Mehrheit|Die Koalition steht/);
    expect(state.events.some(event => event.id === scene!.id)).toBe(true);
  });
});

describe('two years in opposition', () => {
  it('bring the player real decisions, built from the world, and replay exactly', () => {
    const run = twoYears(42);
    // Self-play before December 2026: about one decision a year in opposition.
    expect(run.ids.length).toBeGreaterThanOrEqual(6);
    const families = new Set(run.ids.map(id => id.split(':')[0]));
    expect(families.size).toBeGreaterThanOrEqual(3);
    expect([...families].some(family => ['wedge', 'bundesrat', 'alliance', 'general-debate', 'government-crisis', 'opposition'].includes(family))).toBe(true);
    checkInvariants(run.state.world!);
    const again = twoYears(42);
    expect(again.ids).toEqual(run.ids);
    expect(again.state.world!.variables).toEqual(run.state.world!.variables);
  }, 120_000);

  it('finds the issue where the government lies furthest from the player\'s party', () => {
    const world = opposition().world!;
    const issue = sorestIssue(world);
    expect(issue).not.toBeNull();
    expect(world.issues[issue!]).toBeDefined();
  });
});

describe('the cockpit from the opposition\'s side', () => {
  it('says how firmly the government holds and never judges it for the player (owner, December 29)', () => {
    const state = opposition();
    const kpis = cockpitKpis(state);
    const approval = kpis.find(kpi => kpi.id === 'gov.approval')!;
    expect(approval.rival).toBe(true);
    expect([changeTone(approval, -3), changeTone(approval, 3), changeTone(kpis.find(kpi => kpi.id === 'poll.GRUNE')!, 3)]).toEqual(['neutral', 'neutral', 'good']);
    expect(kpis.filter(kpi => kpi.rival).map(kpi => kpi.status.tone)).toEqual(['ok', 'ok', 'ok']);
    const holds = kpis.find(kpi => kpi.label === 'Regierung hält');
    expect(holds?.rival).toBe(true);
    // A falling government approval is the month's news in the number's own words, neither a good month nor a bad one.
    expect(monthVerdict([{ ...approval, delta: -6 }])).toMatchObject({ tone: 'calm', headline: 'Die Regierung verliert deutlich Zustimmung.' });
    expect(monthVerdict([{ ...approval, delta: 3 }])).toMatchObject({ tone: 'calm', headline: 'Die Regierung gewinnt Zustimmung.' });
    const moved = (deltas: Record<string, number>, before: Record<string, number> = {}) =>
      monthVerdict(kpis.map(kpi => ({ ...kpi, delta: deltas[kpi.id] ?? 0, deltaBefore: before[kpi.id] ?? null }))).headline;
    expect(moved({ 'poll.GRUNE': -0.5, 'coalition.stability': -2 })).toBe('Es geht leicht abwärts: Die Grünen verlieren an Zuspruch.');
    const junior = kpis.find(kpi => kpi.id.startsWith('satisfaction.'));
    if (junior) {
      expect(moved({ [junior.id]: -3 })).toMatch(/^Die \S+ hadert mit der Koalition\.$/);
      expect(moved({ [junior.id]: -3 }, { [junior.id]: -2 })).toMatch(/^Die \S+ hadert weiter mit der Koalition\.$/);
      expect(moved({ [junior.id]: -5 })).toMatch(/^Die \S+ stellt die Koalition infrage\.$/);
    }
  });
});

describe('the action menu in opposition', () => {
  it('folds away what only a government can start and keeps what an opposition can play', () => {
    const menu = actionMenu(opposition());
    const entries = Object.values(menu).flat();
    expect(entries.some(entry => entry.governmentOnly)).toBe(true);
    expect(entries.some(entry => !entry.governmentOnly && !entry.blocked)).toBe(true);
    // Each folded card is closed for a reason a player can read.
    for (const entry of entries.filter(item => item.governmentOnly)) expect(entry.blocked).toBeTruthy();
  });
});

describe('the preview of an opposition motion', () => {
  it('starts in the Bundestag, not in the coalition committee the opposition does not sit in', () => {
    const world = opposition().world!;
    const wedge = findWedge(world)!;
    const [preview] = previewActs(world, 'GRUNE', [{ kind: 'propose', changes: [{ kind: 'set_parameter', institution: wedge.institution, parameter: wedge.parameter, value: wedge.value }] }]);
    expect(preview.failsAt ?? '').not.toMatch(/Koalitionsausschuss/);
  });
});

describe('the team in opposition (December 2026: persona Selin called its assignments dead levers)', () => {
  const holderOf = (world: World, kind: string) => Object.values(world.people!.offices).find(office => office.kind === kind && office.holder)!.holder!;

  it('meets its first situation in its second month', () => {
    let state = opposition();
    expect(state.campaign.pendingDilemma).toBeNull();
    state = loop.advanceRound(state);
    expect(state.round.number).toBe(2);
    expect(state.campaign.pendingDilemma).not.toBeNull();
  });

  it('courts the junior partner: the SPD remembers the offer and its mood in the coalition falls, without a story of a united government', () => {
    const state = opposition();
    const world = state.world!;
    const chair = holderOf(world, 'group_leader');
    const courted = loop.assignTask(state, chair, { kind: 'group', party: 'SPD' });
    expect(courted).not.toBe(state);
    const after = courted.world!;
    expect(after.actors.SPD.memory.some(entry => entry.from === 'GRUNE' && entry.kind === 'cooperation')).toBe(true);
    expect(after.narratives.length).toBe(world.narratives.length);
    expect(after.people!.assignments.at(-1)!.outcome).toMatch(/Weg aus der Koalition/);
    // The coalition mechanic reads the offer as a way out: the partner is less satisfied than without it.
    const control = stepWorld(world);
    const next = stepWorld(after);
    expect(next.variables['satisfaction.SPD']).toBeLessThan(control.variables['satisfaction.SPD']);
    checkInvariants(next);
    // Once a month per group.
    expect(assignmentBlockReason(after, holderOf(after, 'party_chair'), { kind: 'group', party: 'SPD' })).toMatch(/schon gesprochen/);
  });

  it('wears out when repeated: a year of monthly offers unsettles the partner but does not topple the government alone', () => {
    const year = (court: boolean) => {
      let state = opposition();
      for (let month = 0; month < 12; month++) {
        const pending = state.campaign.pendingDilemma;
        if (pending) state = loop.resolveDilemma(state, pending.instanceId, dilemmaFor(pending, state.world)!.choices[0].id);
        if (court) state = loop.assignTask(state, holderOf(state.world!, 'group_leader'), { kind: 'group', party: 'SPD' });
        state = loop.advanceRound(state);
      }
      return state.world!;
    };
    const quiet = year(false);
    const courted = year(true);
    expect(courted.variables['satisfaction.SPD']).toBeLessThan(quiet.variables['satisfaction.SPD'] - 5);
    expect(courted.meta.coalitionEndedBy ?? null).toBeNull();
    checkInvariants(courted);
  }, 60_000);

  it('talks only where no firewall stands and only in opposition', () => {
    const world = opposition().world!;
    expect(assignmentBlockReason(world, holderOf(world, 'group_leader'), { kind: 'group', party: 'AFD' })).toMatch(/schließt die Zusammenarbeit aus/);
    const governing: World = { ...world, meta: { ...world.meta, governingParties: ['GRUNE', 'CDU'] } };
    expect(assignmentBlockReason(governing, holderOf(world, 'group_leader'), { kind: 'group', party: 'SPD' })).toMatch(/führt die Opposition/);
    expect(assignmentBlockReason(governing, holderOf(world, 'group_leader'), { kind: 'inquiry', issue: sorestIssue(world)! })).toMatch(/stellt die Opposition/);
  });

  it('files a parliamentary question: the group chair asks, the press reports the government\'s course as a dispute', () => {
    const state = opposition();
    const world = state.world!;
    const issue = sorestIssue(world)!;
    expect(assignmentBlockReason(world, holderOf(world, 'general_secretary'), { kind: 'inquiry', issue })).toMatch(/Fraktionsvorsitz/);
    const chair = holderOf(world, 'group_leader');
    const asked = loop.assignTask(state, chair, { kind: 'inquiry', issue });
    const story = asked.world!.narratives.at(-1)!;
    expect(story).toMatchObject({ subject: 'government', issue, frame: 'conflict', stance: world.variables[`policy.${issue}`] });
    expect(asked.world!.people!.assignments.at(-1)!.outcome).toMatch(/Bundesregierung muss zu .* antworten/);
    expect(assignmentBlockReason(asked.world!, chair, { kind: 'inquiry', issue })).toMatch(/schon eine Anfrage/);
  });

  it('is played by the advisers too (a question on the sorest issue), and offered to the Game Master', () => {
    const state = opposition();
    const { moves } = adviserMoves(state);
    expect(moves.some(move => move.includes('Kleine Anfrage'))).toBe(true);
    const vocabulary = gmVocabulary(state);
    expect(vocabulary.groups?.some(group => group.ref === 'actor:SPD')).toBe(true);
    expect(vocabulary.groups?.some(group => group.ref === 'actor:AFD')).toBe(false);
    expect(vocabulary.persons.some(person => person.inquiry)).toBe(true);
  });
});

describe('the AfD in opposition: behind every firewall (December 2026)', () => {
  const afd = (seed = 42): GameState => loop.formOpposition(openingState(createInitialState(), 'AFD', seed));

  it('finds a firewall motion: a rule the chancellor\'s party demands itself and its partner rejects', () => {
    const world = afd().world!;
    expect(behindFirewall(world)).toBe(true);
    expect(findWedge(world)).toBeNull();
    const wedge = findFirewallWedge(world)!;
    expect(wedge.playerGain).toBeGreaterThan(0);
    expect(wedge.chancellorGain).toBeGreaterThan(0);
    expect(wedge.juniorGain).toBeLessThan(0);
    // A party the government talks to gets the ordinary wedge, not this one.
    expect(findFirewallWedge(opposition().world!)).toBeNull();
  });

  it('tabled, the Union votes against its own demand: told as a scene and a press story about the Union', () => {
    let state = afd();
    const world = state.world!;
    const wedge = findFirewallWedge(world)!;
    const pending = { instanceId: 'firewall-test', dilemmaId: `firewall:${wedge.institution}:${wedge.parameter}`, round: state.round.number, params: { value: wedge.value } };
    const dilemma = firewallDilemma(world, pending)!;
    expect(dilemma.title).toMatch(/beim Wort nehmen/);
    state = loop.resolveDilemma({ ...state, campaign: { ...state.campaign, pendingDilemma: pending } }, 'firewall-test', 'motion');
    const motion = state.world!.proposals!.find(proposal => proposal.author === 'AFD')!;
    for (let month = 0; month < 3; month++) state = loop.advanceRound(state);
    const after = state.world!;
    expect(after.proposals!.find(proposal => proposal.id === motion.id)!.status).toBe('failed');
    const scene = after.log.find(entry => entry.id.startsWith(`wedge-vote:${motion.id}:`));
    expect(scene && 'title' in scene ? scene.title : '').toMatch(/Brandmauer hält: Die CDU\/CSU stimmt gegen die eigene Forderung/);
    expect(after.narratives.some(story => story.id.startsWith(`firewall:${motion.id}:`) && story.subject === 'CDU' && story.frame === 'conflict')).toBe(true);
    checkInvariants(after);
  });

  it('nobody takes its offer, whatever their mood: no way out for the SPD, no open door, no bridge, no joint appearance (December 22)', () => {
    const world = afd().world!;
    const round = world.meta.round;
    // Self-play found the SPD „zeigte sich offen für die AfD“ and counted its offers as a way out of the coalition.
    const offered = structuredClone(world);
    offered.variables['satisfaction.SPD'] = 30;
    offered.actors.SPD.memory.push({ id: 'afd:offer', round, from: 'AFD', kind: 'cooperation', size: 2, note: 'Angebot der AfD' });
    expect(courtingPull(offered, 'SPD', 'CDU')).toBeCloseTo(0, 10);
    const options = responseOptions(offered, round + 1, 'SPD');
    expect(options.map(option => option.ref)).toEqual(['respond:offer:rebuff']);
    expect(options[0].motive).toBeGreaterThan(0);
    // The Left's offer, the same in size, is a way out (a small one: SPD, Greens and Left have no majority).
    const courted = structuredClone(offered);
    courted.actors.SPD.memory.push({ id: 'linke:offer', round, from: 'LINKE', kind: 'cooperation', size: 2, note: 'Angebot der Linken' });
    expect(courtingPull(courted, 'SPD', 'CDU')).toBeLessThan(-0.1);
    // A government crisis offers the AfD no bridge to the SPD; the Greens build one, in the dative.
    const crisis = (state: GameState) => governmentCrisisDilemma(state.world!, { instanceId: 'crisis-test', dilemmaId: `government-crisis:${round}`, round, params: { stability: 22, exit: 20 } })!;
    expect(crisis(afd()).choices.map(choice => choice.id)).toEqual(['elections', 'calm']);
    expect(crisis(opposition()).choices.find(choice => choice.id === 'bridge')?.title).toBe('Der SPD eine Brücke bauen');
    // Another party's motion: the AfD may vote yes, but the Left appears with nobody from it.
    const institution = Object.values(world.institutions).find(candidate => Object.keys(candidate.parameterDefinitions ?? {}).length)!;
    const parameter = Object.keys(institution.parameterDefinitions)[0];
    const motion = { id: 'linke-motion', author: 'LINKE', title: 'Antrag der Linken', status: 'pending', changes: [{ kind: 'set_parameter', institution: institution.id, parameter, value: institution.parameterDefinitions[parameter].max }] } as unknown as Parameters<typeof allianceDilemma>[1];
    const join = allianceDilemma(world, motion, true).choices.find(choice => choice.id === 'join')!;
    expect(join.title).toBe('Zustimmen');
    expect(join.acts.some(act => act.kind === 'interact')).toBe(false);
    const greens = allianceDilemma(opposition().world!, motion, true).choices.find(choice => choice.id === 'join')!;
    expect(greens.title).toBe('Gemeinsam mit der Linken zustimmen');
    expect(greens.acts.some(act => act.kind === 'interact')).toBe(true);
  });

  it('meets as many situations as any other opposition in two years', () => {
    let state = afd();
    const ids: string[] = [];
    for (let month = 0; month < 24 && !state.campaign.result; month++) {
      const pending = state.campaign.pendingDilemma;
      if (pending) {
        ids.push(pending.dilemmaId);
        state = loop.resolveDilemma(state, pending.instanceId, dilemmaFor(pending, state.world)!.choices[0].id);
      }
      if (state.world!.people?.contest && state.world!.people.contest.backing === undefined) state = loop.backContest(state, null);
      if (state.world!.meta.formationPending) state = loop.formOpposition(state);
      state = loop.advanceRound(state);
    }
    // Before: five in two years (no wedge, no alliance, no Länder).
    expect(ids.length).toBeGreaterThanOrEqual(7);
    expect(ids.some(id => id.startsWith('firewall:'))).toBe(true);
    checkInvariants(state.world!);
  }, 120_000);
});

describe('an offer counts by the majority behind it (December 22, 2026)', () => {
  // Self-play: every active opposition toppled Union and SPD within 18–26 months by offers to the SPD, though SPD,
  // Greens and Left hold 269 of 630 seats: talk without arithmetic. Building the alternative is the lever (vision 4.2).
  const offered = (world: World) => {
    const next = structuredClone(world);
    next.actors.SPD.memory.push({ id: 'grune:offer', round: next.meta.round, from: 'GRUNE', kind: 'cooperation', size: 2, note: 'Angebot der Grünen' });
    return next;
  };
  const withSeats = (world: World, seats: Record<string, number>) => ({ ...world, variables: { ...world.variables, ...Object.fromEntries(Object.entries(seats).map(([party, value]) => [`seats.${party}`, value])) } });
  // The coalition keeps its majority (Union and SPD 320 seats), and SPD, Greens and Left would have one too (320).
  const MAJORITY_BEHIND = { CDU: 170, AFD: 139, SPD: 150, GRUNE: 100, LINKE: 70, SSW: 1 };
  const withPolls = (world: World, polls: Record<string, number>) => ({ ...world, variables: { ...world.variables, ...Object.fromEntries(Object.entries(polls).map(([party, value]) => [`poll.${party}`, value])) } });

  it('in the 2025 Bundestag no majority stands behind an offer to the SPD: it counts a little, and the player is told why', () => {
    const world = opposition().world!;
    const alternative = alternativeFor(world, 'SPD', 'GRUNE', 'CDU');
    expect(alternative.when).toBeNull();
    expect(alternative.parties).toEqual(expect.arrayContaining(['SPD', 'GRUNE', 'LINKE']));
    expect(alternative.seats).toBeLessThan(alternative.majority);
    expect(alternativeWords(world, alternative)).toMatch(/^Eine andere Mehrheit gibt es nicht: SPD, Grüne, Linke und SSW kämen auf 270 von 316 nötigen Sitzen/);
    const pull = courtingPull(offered(world), 'SPD', 'CDU');
    expect(pull).toBeCloseTo(-0.8 * Math.tanh(0.5) * 0.35, 6);
  });

  it('a majority in this Bundestag makes the offer a real way out; one by the polls only, a way through an early election', () => {
    const world = opposition().world!;
    const now = withSeats(world, MAJORITY_BEHIND);
    const alternative = alternativeFor(now, 'SPD', 'GRUNE', 'CDU');
    expect(alternative.when).toBe('now');
    expect(alternative.parties).toEqual(['SPD', 'GRUNE', 'LINKE']);
    expect(alternativeWords(now, alternative)).toBe('SPD, Grüne und Linke hätten schon in diesem Bundestag eine Mehrheit (320 Sitze, nötig 316).');
    expect(courtingPull(offered(now), 'SPD', 'CDU')).toBeCloseTo(-0.8 * Math.tanh(0.5), 6);
    const polls = withPolls(world, { CDU: 21, AFD: 20, SPD: 24, GRUNE: 17, LINKE: 12, FDP: 3, BSW: 3 });
    expect(alternativeFor(polls, 'SPD', 'GRUNE', 'CDU').when).toBe('polls');
    expect(alternativeWords(polls, alternativeFor(polls, 'SPD', 'GRUNE', 'CDU'))).toMatch(/nach heutigen Umfragen eine Mehrheit .*Der Weg führt über eine Neuwahl/);
    expect(courtingPull(offered(polls), 'SPD', 'CDU')).toBeCloseTo(-0.8 * Math.tanh(0.5) * 0.65, 6);
  });

  it('a year of monthly offers with a majority behind them unsettles the SPD far more than without', () => {
    const year = (court: boolean, seats?: Record<string, number>) => {
      // Without foreign crises: one that asks its question in the last month displaces the wedge motion there, which is not the offers' doing.
      let state = opposition();
      state = { ...state, world: { ...state.world!, crises: [] } };
      if (seats) state = { ...state, world: withSeats(state.world!, seats) };
      for (let month = 0; month < 12; month++) {
        const pending = state.campaign.pendingDilemma;
        if (pending) state = loop.resolveDilemma(state, pending.instanceId, dilemmaFor(pending, state.world)!.choices[0].id);
        const chair = Object.values(state.world!.people!.offices).find(office => office.kind === 'group_leader' && office.holder)!.holder!;
        if (court) state = loop.assignTask(state, chair, { kind: 'group', party: 'SPD' });
        state = loop.advanceRound(state);
      }
      checkInvariants(state.world!);
      return state.world!.variables['satisfaction.SPD'];
    };
    // What the offers cost the SPD's mood, against the same year without them (the seats change more than the offers).
    // The pull is 1/0.35 times as strong; the year's mood shows less of it, since the chancellor's party comes toward a
    // partner below 45 in the coalition committee (6.5 vs. 11.7 points; 9.6 since the papers judge bills by their direction).
    const effect = (seats?: Record<string, number>) => year(false, seats) - year(true, seats);
    const without = effect();
    const behind = effect(MAJORITY_BEHIND);
    expect(without).toBeGreaterThan(2);
    expect(behind).toBeGreaterThan(1.3 * without);
  }, 120_000);
});

describe('a partner weighs what an early election would cost it (G13, December 22, 2026)', () => {
  // Self-play: every active opposition toppled Union and SPD within two years, the SPD leaving at its usual line though
  // an election would cost it a fifth of its seats. A partner polling below its result clings to office.
  // Polls as the 2025 result, the BSW below the threshold even among the eight parties' polls: today's seats are the Bundestag's.
  const RESULT_2025 = { CDU: 28.5, AFD: 20.8, SPD: 16.4, GRUNE: 11.6, LINKE: 8.8, BSW: 4.4, FDP: 4.3, SSW: 0.2 };
  // The polls of all eight parties, scaled to 100 as the world keeps them.
  const polled = (world: World, polls: Record<string, number>): World => {
    const total = Object.values(polls).reduce((sum, value) => sum + value, 0);
    return { ...world, variables: { ...world.variables, ...Object.fromEntries(Object.entries(polls).map(([party, value]) => [`poll.${party}`, value * 100 / total])) } };
  };
  // A fifth of the SPD's voters gone to the Union.
  const WEAK_SPD = { ...RESULT_2025, SPD: 13.1, CDU: 31.8 };
  // What the news says about the exit, if the partner left.
  const exitNews = (world: World): string | undefined => {
    const entry = world.log.find(candidate => candidate.id.startsWith('decision:exit:'));
    return entry && 'description' in entry ? entry.description : undefined;
  };

  it('keeps its own line at its result; below it, the line falls with the seats it would lose, at most to half', () => {
    const world = opposition().world!;
    const even = exitLine(polled(world, RESULT_2025), 'SPD');
    expect(even).toMatchObject({ base: 20, value: 20, seats: 120, seatsToday: 120 });
    expect(exitFearWords(polled(world, RESULT_2025), 'SPD')).toBe('');
    const weak = polled(world, WEAK_SPD);
    const line = exitLine(weak, 'SPD');
    expect(line.change).toBeCloseTo(-0.2, 1);
    expect(line.value).toBeCloseTo(20 * (1 + 1.5 * line.change), 6);
    expect(exitFearWords(weak, 'SPD')).toBe(`Die SPD hält mehr aus als sonst (sonst ginge sie unter 20): Eine Neuwahl kostete sie nach heutigen Umfragen ${120 - line.seatsToday} ihrer 120 Sitze.`);
    // Out of the Bundestag by today's polls: the line falls no further than half (an unbearable coalition breaks anyway).
    const wiped = exitLine(polled(world, { ...RESULT_2025, SPD: 4, CDU: 40.9 }), 'SPD');
    expect(wiped).toMatchObject({ seatsToday: 0, value: 10 });
    // Above its result the partner keeps its usual line: a popular government does not lose its partner for that.
    expect(exitLine(polled(world, { ...RESULT_2025, SPD: 22, CDU: 22.9 }), 'SPD').value).toBe(20);
  });

  it('holds a strained coalition together for months while an election would cost it seats, and breaks it when it would not', () => {
    // The SPD very unhappy, the coalition at 17: a month later below the SPD's own line (20), above the one its fear draws (about 16).
    const strained = (polls: Record<string, number>): World => {
      const world = polled(opposition().world!, polls);
      return { ...world, variables: { ...world.variables, 'satisfaction.SPD': 10, 'coalition.stability': 17 } };
    };
    const even = stepWorld(strained(RESULT_2025));
    expect(even.meta.coalitionEndedBy).toBe('SPD');
    expect(exitNews(even)).toBeDefined();
    expect(exitNews(even)).not.toContain('Neuwahl schreckt');
    let weak = strained(WEAK_SPD);
    for (let month = 0; month < 6; month++) {
      weak = stepWorld(weak);
      expect(weak.variables['coalition.stability']).toBeGreaterThanOrEqual(exitLine(weak, 'SPD').value);
      expect(weak.meta.coalitionEndedBy).toBeFalsy();
    }
    checkInvariants(weak);
    // The chain says why the SPD holds on.
    expect(exitFearWords(weak, 'SPD')).toMatch(/^Die SPD hält mehr aus als sonst \(sonst ginge sie unter 20\): Eine Neuwahl kostete sie nach heutigen Umfragen \d+ ihrer 120 Sitze\.$/);
  }, 60_000);

  it('leaves once the coalition falls below even that line, and the news says the election no longer frightens it', () => {
    const world = polled(opposition().world!, WEAK_SPD);
    const broken = stepWorld({ ...world, variables: { ...world.variables, 'satisfaction.SPD': 2, 'coalition.stability': 1 } });
    expect(broken.meta.coalitionEndedBy).toBe('SPD');
    expect(exitNews(broken)).toMatch(/Selbst die Neuwahl schreckt die SPD nicht mehr, obwohl sie nach heutigen Umfragen \d+ Sitze verlöre\./);
  });

  it('holds for a governing player\'s partner too: the Union polling below its result clings to the coalition', () => {
    const world = governmentState(2, 4).world!;
    const weak = polled(world, { ...RESULT_2025, CDU: 22.8, SPD: 22.1 });
    expect(exitLine(weak, 'CDU').value).toBeLessThan(20);
    const kpi = cockpitKpis({ ...governmentState(2, 4), world: weak }).find(entry => entry.id === 'coalition.stability')!;
    expect(kpi.meter.danger?.at).toBe(Math.round(exitLine(weak, 'CDU').value));
    expect(kpi.meter.danger?.text).toMatch(/Die CDU\/CSU hält mehr aus als sonst \(sonst ginge sie unter 20\): Eine Neuwahl kostete sie nach heutigen Umfragen \d+ ihrer 208 Sitze\./);
  });
});

describe('the firewall as the player\'s assumption (December 2026)', () => {
  const afdWith = (option: string, settings: Record<string, number> = {}): GameState => {
    const state = loop.formOpposition(openingState(createInitialState(), 'AFD', 42));
    const world = state.world!;
    return { ...state, world: { ...world, settings: { ...(world.settings ?? {}), ...settings }, assumptions: { ...world.assumptions, firewall: { ...world.assumptions.firewall, current: option } } } };
  };
  const tableAndVote = (state: GameState): World => {
    const wedge = findFirewallWedge(state.world!)!;
    const pending = { instanceId: 'fw', dilemmaId: `firewall:${wedge.institution}:${wedge.parameter}`, round: state.round.number, params: { value: wedge.value } };
    let next = loop.resolveDilemma({ ...state, campaign: { ...state.campaign, pendingDilemma: pending } }, 'fw', 'motion');
    for (let month = 0; month < 3; month++) next = loop.advanceRound(next);
    return next.world!;
  };
  const scene = (world: World) => {
    const entry = world.log.find(item => item.id.startsWith('wedge-vote:'));
    return entry && 'title' in entry ? entry.title : '';
  };

  it('holds by default and is a contested assumption the player can change', () => {
    const world = afdWith('holds').world!;
    expect(world.assumptions.firewall.defaultOption).toBe('holds');
    expect(world.assumptions.firewall.options.map(option => option.id)).toEqual(['holds', 'bends', 'gone']);
    expect(scene(tableAndVote(afdWith('holds')))).toMatch(/^Brandmauer hält/);
  });

  it('without a firewall, the Union still votes with its coalition — and the scene says so', () => {
    expect(scene(tableAndVote(afdWith('gone')))).toMatch(/^Koalitionsdisziplin: Die CDU\/CSU stimmt gegen die eigene Forderung/);
  });

  it('when the rule matters more than the coalition and nothing holds the Union back, it takes the votes: told as a broken firewall', () => {
    const world = tableAndVote(afdWith('gone', { 'parties.breakRanks': -5 }));
    expect(scene(world)).toMatch(/^Brandmauer gebrochen: Die CDU\/CSU stimmt mit der AfD/);
    expect(world.narratives.some(story => story.id.startsWith('firewall:') && story.subject === 'CDU' && story.title.startsWith('Brandmauer gebrochen'))).toBe(true);
    checkInvariants(world);
  });
});

describe('what a move sets off, right after the decision (persona run 9)', () => {
  it('forecasts pressure on the coalition and the junior partner\'s unrest, as gains for the opposition', () => {
    const world = opposition().world!;
    const [none, court] = forecastAlternatives(world, 'GRUNE', [[], [{ kind: 'interact', target: 'SPD', interaction: 'cooperation', size: 2 }]]);
    for (const item of none) expect(item.delta).toBeCloseTo(0, 9);
    const pressure = court.find(item => item.metric === 'opposition.pressure')!;
    const unrest = court.find(item => item.metric === 'opposition.unrest.SPD')!;
    // Courting the SPD lowers its satisfaction and the coalition's cohesion: both read as "+".
    expect(unrest.delta).toBeGreaterThan(0);
    expect(pressure.delta).toBeGreaterThan(0);
    const chips = formatForecast(court);
    expect(chips.some(chip => /^Unmut der SPD \+/.test(chip))).toBe(true);
    expect(chips.some(chip => /^Druck auf die Koalition \+/.test(chip))).toBe(true);
    // The government's approval shows only inverted, never as the player's own "Zustimmung".
    expect(chips.some(chip => chip.startsWith('Zustimmung '))).toBe(false);
    expect(court.find(item => item.metric === 'gov.approval')).toBeDefined();
  });

  it('names who voted how in the Bundestag', () => {
    let state = opposition();
    for (let month = 0; month < 6 && !state.campaign.pendingDilemma?.dilemmaId.startsWith('alliance:'); month++) state = loop.advanceRound(state);
    const pending = state.campaign.pendingDilemma!;
    expect(pending.dilemmaId).toMatch(/^alliance:/);
    // Before the choice: what joining means for the vote, by group (persona run 10).
    const join = dilemmaFor(pending, state.world)!.choices.find(choice => choice.id === 'join')!;
    expect(lineOutlook(state.world!, join.acts)).toEqual([expect.stringMatching(/^Abstimmung Ende (\S+ \d{4}|dieses Monats): heute (abgelehnt|angenommen) \(\d+ Ja, \d+ Nein[^)]*\)\. Dafür: [^.]*Grüne[^.]*Die Linke/)]);
    state = loop.resolveDilemma(state, pending.instanceId, 'join');
    expect(state.events.at(-1)!.facts![0]).toMatch(/^Linie der Grünen zu/);
    for (let month = 0; month < 3; month++) state = loop.advanceRound({ ...state, campaign: { ...state.campaign, pendingDilemma: null } });
    const vote = state.world!.log.find(entry => entry.kind === 'decision' && /Antrag der Linken/.test(entry.title) && /Bundestag/.test(entry.title));
    expect(vote && 'description' in vote ? vote.description : '').toMatch(/Dafür: [^.]*Grüne[^.]*Die Linke[^.]*\. Dagegen: [^.]*CDU\/CSU/);
  });
});

describe('the advisers count from the player\'s side (December 2026)', () => {
  const value = (weights: Record<string, number>, items: { metric: string; delta: number }[]) => items.reduce((sum, item) => sum + (weights[item.metric] ?? 0) * item.delta, 0);

  it('in government, the government\'s approval and the coalition\'s cohesion count as gains', () => {
    const weights = adviserWeights(governmentState(4, 4).world!, []);
    expect(weights['gov.approval']).toBeGreaterThan(0);
    expect(weights['coalition.stability']).toBeGreaterThan(0);
    expect(Object.keys(weights).some(id => id.startsWith('opposition.'))).toBe(false);
  });

  it('in opposition, they count the government\'s losses instead, so pressing the coalition scores as a gain', () => {
    const world = opposition().world!;
    const weights = adviserWeights(world, []);
    expect(weights['gov.approval']).toBeUndefined();
    expect(weights['coalition.stability']).toBeUndefined();
    expect(weights['opposition.disapproval']).toBeGreaterThan(0);
    expect(weights['opposition.pressure']).toBeGreaterThan(0);
    expect(weights['opposition.unrest.SPD']).toBeGreaterThan(0);
    const [court] = forecastAlternatives(world, 'GRUNE', [[{ kind: 'interact', target: 'SPD', interaction: 'cooperation', size: 2 }]]);
    const pressing = court.filter(item => item.metric.startsWith('opposition.') && item.metric !== 'opposition.disapproval');
    expect(value(weights, pressing)).toBeGreaterThan(0);
  });

  it('a goal on the government\'s approval turns the opposition\'s count around: the player decides, not the model', () => {
    const world = opposition().world!;
    const prop = adviserWeights(world, [{ condition: { measure: { kind: 'variable', variable: 'gov.approval' }, op: '>=', target: 50 } }]);
    const topple = adviserWeights(world, [{ condition: { measure: { kind: 'variable', variable: 'gov.approval' }, op: '<=', target: 20 } }]);
    expect(prop['opposition.disapproval']).toBeLessThan(0);
    expect(topple['opposition.disapproval']).toBeGreaterThan(adviserWeights(world, [])['opposition.disapproval']);
  });
});

describe('the opposition\'s own moves from the first month (persona run 10)', () => {
  const ids = (state: GameState) => actionMenu(state).government.map(entry => entry.card.id);

  it('opens the parliament\'s deck with a wedge motion, a debate and an offer to the junior partner, computed from the world', () => {
    const state = opposition();
    const menu = actionMenu(state).government;
    expect(menu.slice(0, 3).map(entry => entry.card.id)).toEqual(['opposition-wedge', 'opposition-debate', 'opposition-offer']);
    for (const entry of menu.slice(0, 3)) expect(entry.blocked).toBeNull();
    expect(menu[0].card.name).toBe(`Einen Antrag stellen, den auch die SPD will: ${state.world!.institutions[findWedge(state.world!)!.institution].label}`);
    expect(menu[2].card.name).toBe('Mit der SPD ins Gespräch kommen');
  });

  it('the wedge motion splits the coalition over the months that follow, and the month report shows the quarrel', () => {
    let base = opposition();
    let state = loop.resolveAction(base, findCard('opposition-wedge', base.world)!);
    const motion = state.world!.proposals!.find(proposal => proposal.author === 'GRUNE' && proposal.status === 'pending')!;
    expect(motion).toBeDefined();
    const quarrels: string[] = [];
    for (let month = 0; month < 4; month++) {
      state = loop.advanceRound({ ...state, campaign: { ...state.campaign, pendingDilemma: null } });
      base = loop.advanceRound({ ...base, campaign: { ...base.campaign, pendingDilemma: null } });
      quarrels.push(...monthReport(state)!.coalition.map(line => line.text));
      checkInvariants(state.world!);
    }
    expect(state.world!.proposals!.find(proposal => proposal.id === motion.id)!.status).toBe('failed');
    expect(state.world!.variables['coalition.stability']).toBeLessThan(base.world!.variables['coalition.stability'] - 1);
    expect(state.world!.variables['satisfaction.SPD']).toBeLessThan(base.world!.variables['satisfaction.SPD'] - 1);
    expect(quarrels.some(text => text.startsWith('Koalitionszwang: Die SPD stimmt gegen den eigenen Wunsch'))).toBe(true);
    expect(quarrels.some(text => /^Die Koalition bröckelt \(Stabilität −/.test(plainNumbers(text)))).toBe(true);
  });

  it('sends the team to the group that wants the motion, never to the player\'s own party (quick check, December 23)', () => {
    const base = opposition();
    const state = loop.resolveAction(base, findCard('opposition-wedge', base.world)!);
    const world = state.world!;
    const motion = world.proposals!.find(proposal => proposal.author === 'GRUNE' && proposal.status === 'pending')!;
    const targets = talkTargets(world, motion);
    expect(targets.slice(0, 2).map(target => [target.actor, target.why])).toEqual([
      ['SPD', 'Regierungsfraktion, will den Antrag: stimmt sie mit dir, bricht sie die Koalitionsdisziplin'],
      ['CDU', 'Regierungsfraktion, lehnt den Antrag ab'],
    ]);
    expect(targets.some(target => target.actor === 'GRUNE')).toBe(false);
    // One talk weighs less than the SPD lacks to break ranks (0.15 against 0.8): the team suggests none, since it would change
    // nothing, and no Land's party either, since the motion never reaches the Bundesrat.
    expect(talkPreview(world, motion, 'SPD', teamOffices(world).find(entry => entry.person)!.person!)).toMatchObject({ bound: true, before: { vote: 'no' }, after: { vote: 'no' } });
    expect(suggestedTalk(world)).toBeNull();
    // Where one talk tips it, the team sends its best negotiator to the SPD.
    const near = { ...world, settings: { ...world.settings, 'parties.breakRanks': 0.8 } };
    const talk = suggestedTalk(near);
    expect(talk).toMatchObject({ actor: 'SPD', proposal: { id: motion.id }, risk: undefined });
    // The bill's title stands beside the suggestion (card and briefing title); its reason does not repeat it.
    expect(talk!.reasons[0]).toBe('SPD sagt heute Nein – die Koalition lehnt Anträge der Opposition gemeinsam ab');
  });

  it('where two talks tip the SPD, suggests the first and names the second, and the report tells the vote (December 23)', () => {
    const base = loop.formOpposition(openingState(createInitialState(), 'LINKE', 42));
    let state = loop.resolveAction({ ...base, campaign: { ...base.campaign, pendingDilemma: null } }, findCard('opposition-wedge', base.world)!);
    const motion = state.world!.proposals!.find(proposal => proposal.author === 'LINKE' && proposal.status === 'pending')!;
    const edge = () => {
      const now = state.world!.proposals!.find(proposal => proposal.id === motion.id)!;
      const reading = motionReading(state.world!, now, previewProcedure(state.world!, now))!;
      return [reading.outcome, edgePercent(reading.rift!)];
    };
    // The SPD at 87 % of its edge: one talk brings it to 99 %, a second (at half weight) over it.
    expect(edge()).toEqual(['bound', 87]);
    const first = suggestedTalk(state.world!)!;
    expect(first).toMatchObject({ actor: 'SPD', proposal: { id: motion.id }, person: { name: 'Kerstin Hartung' } });
    expect(first.risk).toBe('Ein Gespräch allein reicht noch nicht; nach einem zweiten mit Jana Lehmann stimmt die SPD mit dir');
    state = loop.assignTask(state, first.person.id, { kind: 'talk', proposal: motion.id, actor: 'SPD' });
    expect(edge()).toEqual(['bound', 99]);
    // The report tells the Bundestag's vote, coalition discipline included (quick check: „SPD trägt … mit“ stood there).
    expect(state.events.at(-1)).toMatchObject({ type: 'neutral', description: 'Die SPD will deinen Antrag, stimmt nach heutigem Stand aber mit der Koalition dagegen. Das Gespräch rückt sie näher an die Bruchkante.' });
    const second = suggestedTalk(state.world!)!;
    expect(second).toMatchObject({ actor: 'SPD', person: { name: 'Jana Lehmann' }, risk: undefined });
    state = loop.assignTask(state, second.person.id, { kind: 'talk', proposal: motion.id, actor: 'SPD' });
    expect(edge()).toEqual(['split', 103]);
    expect(state.events.at(-1)).toMatchObject({ type: 'opportunity', description: 'Nach heutigem Stand stimmt die SPD für deinen Antrag, gegen die Koalitionsdisziplin.' });
    expect(suggestedTalk(state.world!)).toBeNull();
  });

  it('the debate and the offer wait out the card cooldown like any card', () => {
    const state = loop.resolveAction(opposition(), findCard('opposition-debate', opposition().world)!);
    const later = month({ ...state, campaign: { ...state.campaign, pendingDilemma: null } });
    expect(actionMenu(later).government.find(entry => entry.card.id === 'opposition-debate')!.blocked).toMatch(/wieder verfügbar/);
  });

  it('the debate takes the topic the player picks among the sorest few, and each topic weighs differently (December 23)', () => {
    const state = opposition();
    const world = state.world!;
    const topics = debateTopics(world);
    expect(topics.map(topic => topic.issue)).toEqual(soreIssues(world).slice(0, DEBATE_TOPICS));
    expect(topics).toHaveLength(DEBATE_TOPICS);
    // The first is the card's own topic, word for word.
    expect(topics[0].issue).toBe(sorestIssue(world));
    expect(topics[0].card).toEqual(findCard('opposition-debate', world));
    const other = topics[1];
    expect(other.card.id).toBe('opposition-debate');
    expect(other.card.name).toBe(`Die Regierung zur Rede stellen: ${world.issues[other.issue].label}`);
    expect(other.card.description).toContain(`Bei ${world.issues[other.issue].label} liegt ihr Kurs weit von deinem entfernt`);

    const held = loop.holdDebate(state, other.issue);
    expect(held.actionPlayed).toBe(true);
    expect(held.events.at(-1)).toMatchObject({ title: `Debatte im Bundestag: ${world.issues[other.issue].label}`, sourceActionId: 'opposition-debate' });
    const story = held.world!.narratives.find(narrative => narrative.frame === 'accountability' && narrative.subject === 'government' && narrative.round === world.meta.round);
    expect(story?.issue).toBe(other.issue);
    // One card, one cooldown, whichever topic it took.
    const later = month({ ...held, campaign: { ...held.campaign, pendingDilemma: null } });
    expect(actionMenu(later).government.find(entry => entry.card.id === 'opposition-debate')!.blocked).toMatch(/wieder verfügbar/);
    expect(loop.holdDebate(later, debateTopics(later.world!)[0].issue)).toBe(later);
    // Only today's topics, only once a month, only in opposition.
    const outside = Object.keys(world.issues).find(issue => !topics.some(topic => topic.issue === issue))!;
    expect(loop.holdDebate(state, outside)).toBe(state);
    expect(loop.holdDebate(held, topics[0].issue)).toBe(held);
    const governing = governmentState(4, 4);
    expect(debateTopics(governing.world)).toEqual([]);
    expect(loop.holdDebate(governing, Object.keys(governing.world!.issues)[0])).toBe(governing);

    // Whom it serves differs by topic: the forecasts are not one number with three labels.
    const forecasts = debateForecasts(world);
    expect(forecasts.map(entry => entry.issue)).toEqual(topics.map(topic => topic.issue));
    const pressure = forecasts.map(entry => entry.items.find(item => item.metric === 'opposition.pressure')!.delta);
    const poll = forecasts.map(entry => entry.items.find(item => item.metric === 'poll.GRUNE')!.delta);
    expect(Math.max(...pressure) - Math.min(...pressure)).toBeGreaterThan(0.3);
    expect(Math.max(...poll) - Math.min(...poll)).toBeGreaterThan(0.1);
    // The card's own topic is forecast as the advisers forecast the card.
    const card = findCard('opposition-debate', world)!;
    const [own] = forecastAlternatives(world, 'GRUNE', [card.execution.kind === 'immediate' ? card.execution.outcome.acts ?? [] : []]);
    expect(forecasts[0].items).toEqual(own);
  });

  it('behind every firewall the AfD takes the chancellor\'s party at its word; nobody takes its offer', () => {
    const state = loop.formOpposition(openingState(createInitialState(), 'AFD', 42));
    expect(ids(state).slice(0, 2)).toEqual(['opposition-wedge', 'opposition-debate']);
    expect(ids(state)).not.toContain('opposition-offer');
    expect(actionMenu(state).government[0].card.name).toMatch(/^Die CDU\/CSU beim Wort nehmen: /);
  });

  it('a government has none of them, and the cards need the world they are computed from', () => {
    const government = loop.formOpposition(openingState(createInitialState(), 'GRUNE', 42));
    expect(findCard('opposition-debate')).toBeNull();
    expect(findCard('opposition-debate', government.world)).not.toBeNull();
    const governing = governmentState(4, 4);
    expect(ids(governing).some(id => id.startsWith('opposition-'))).toBe(false);
    expect(monthReport(month(governing))!.coalition).toEqual([]);
  });

  it('the advisers weigh them: a motion that fails is no risk in opposition, and the role\'s own moves are forecast first (quick check 11)', () => {
    const state = opposition();
    const advice = recommendations({ ...state, campaign: { ...state.campaign, pendingDilemma: null } }, 3);
    expect(advice.filter(entry => entry.id.startsWith('opposition-')).length).toBeGreaterThanOrEqual(2);
    const wedge = advice.find(entry => entry.id === 'opposition-wedge')!;
    expect(wedge.promising).toBe(true);
    expect(wedge.forecast.some(chip => chip.startsWith('Druck auf die Koalition +'))).toBe(true);
  });

  it('shows the junior partner\'s mood in the cockpit, without a judgement', () => {
    const kpi = cockpitKpis(opposition()).find(entry => entry.id === 'satisfaction.SPD')!;
    expect(kpi.label).toBe('SPD zufrieden');
    expect(kpi.rival).toBe(true);
  });
});

describe('the chain from small levers to a coalition break (persona run 12)', () => {
  it('reads the junior partner\'s mood, the stability and both thresholds from the world; a government has none', () => {
    const state = opposition();
    const chain = breakChain(state.world!)!;
    expect(chain.junior).toBe('SPD');
    expect(chain.chancellor).toBe('CDU');
    expect(chain.satisfaction).toBe(state.world!.variables['satisfaction.SPD']);
    expect(chain.stability).toBe(state.world!.variables['coalition.stability']);
    expect(chain.exit).toBe(exitLine(state.world!, 'SPD').value);
    expect(chain.line.base).toBe(state.world!.actors.SPD.traits.exitThreshold);
    expect(chain.closed).toBe(false);
    expect(breakChain(governmentState(4, 4).world!)).toBeNull();
  });

  it('names what the opposition\'s moves press on, month by month: offers and forced votes weigh on the partner', () => {
    let state = opposition();
    const pressing = new Set<string>();
    for (const id of ['opposition-offer', 'opposition-wedge', null, null, 'opposition-offer', null]) {
      const card = id ? findCard(id, state.world) : null;
      if (card && !actionMenu(state).government.find(entry => entry.card.id === id)?.blocked) state = loop.resolveAction(state, card);
      state = month(state);
      checkInvariants(state.world!);
      for (const entry of breakChain(state.world!)?.pressing ?? []) pressing.add(entry.label);
    }
    expect(pressing).toContain('Angebote der Opposition');
    expect(pressing).toContain('Streit und Koalitionszwang');
    const chain = breakChain(state.world!)!;
    expect(chain.pressing.length).toBeLessThanOrEqual(3);
  });

  it('names the nearest pressure when nothing presses yet, and only then (quick check 13)', () => {
    const state = opposition();
    const world = { ...state.world!, termCache: { ...state.world!.termCache, coalition: { 'pol:climate': [-0.01], partnerOffers: [0.02] } } };
    const chain = breakChain(world)!;
    expect(chain.pressing).toEqual([]);
    expect(chain.nearest?.id).toBe('pol:climate');
    const pressed = breakChain({ ...world, termCache: { ...world.termCache, coalition: { 'pol:climate': [-0.05] } } })!;
    expect(pressed.pressing.map(entry => entry.id)).toEqual(['pol:climate']);
    expect(pressed.nearest).toBeNull();
  });

  it('each move says which lever it pulls', () => {
    const cards = actionMenu(opposition()).government.slice(0, 3).map(entry => entry.card);
    expect(cards.map(card => card.preview.find(line => line.startsWith('Hebel: ')))).toEqual([
      'Hebel: Streit und Koalitionszwang', 'Hebel: Schlagzeilen und Umfragen der Regierung', 'Hebel: Angebote der Opposition',
    ]);
    // The motion says what it binds of the faction's capacity before it is played (quick check 14).
    expect(cards[0].preview).toContainEqual(expect.stringMatching(/^Bindet \d+ von \d+ Gestaltungskraft, bis abgestimmt ist$/));
  });
});

describe('an opposition motion binds half of what a government bill binds (quick check 14)', () => {
  it('leaves room for the faction\'s own bill after a wedge motion, over the months it is pending', () => {
    let state = opposition();
    state = loop.resolveAction(state, findCard('opposition-wedge', state.world)!);
    const motion = state.world!.proposals!.find(proposal => proposal.author === 'GRUNE' && proposal.status === 'pending')!;
    const free = capacity(state.world!);
    expect(free.pending.find(entry => entry.id === motion.id)!.cost).toBeLessThanOrEqual(30);
    expect(free.free).toBeGreaterThanOrEqual(30);
    // A second motion on another rule can still be tabled, and the capacity frees again once the wedge is decided.
    const bill = { changes: [{ institution: 'minimum_wage', parameter: 'hourlyEur', value: 14 }] };
    expect(billBlockReason(state, bill)).toBeNull();
    for (let month = 0; month < 4; month++) state = loop.advanceRound({ ...state, campaign: { ...state.campaign, pendingDilemma: null } });
    expect(state.world!.proposals!.find(proposal => proposal.id === motion.id)!.status).not.toBe('pending');
    expect(capacity(state.world!).free).toBeGreaterThan(free.free);
  });
});

describe('which situation choice presses the coalition most, compared (quick check 15)', () => {
  const item = (delta: number) => [{ metric: 'opposition.pressure', label: 'Druck auf die Koalition', delta }];
  it('marks the choice whose pressure clearly leads, and none when they are close, negative or missing', () => {
    expect(strongestPressure([item(0.083), item(0.032), item(0.028)])).toBe(0);
    expect(strongestPressure([item(0.03), item(0.025)])).toBeNull();
    expect(strongestPressure([item(-0.007), item(-0.047), item(0)])).toBeNull();
    expect(strongestPressure([item(0.2), []])).toBeNull();
  });

  it('marks „Dagegen – und laut“ on the budget in a real opposition world', () => {
    let state = opposition();
    for (let round = 0; round < 8 && !state.campaign.pendingDilemma?.dilemmaId.startsWith('opposition:'); round++) {
      const waiting = state.campaign.pendingDilemma;
      if (waiting) state = loop.resolveDilemma(state, waiting.instanceId, dilemmaFor(waiting, state.world)!.choices[0].id);
      state = loop.advanceRound(state);
    }
    const pending = state.campaign.pendingDilemma!;
    expect(pending.dilemmaId).toMatch(/^opposition:/);
    const dilemma = dilemmaFor(pending, state.world)!;
    const index = strongestPressure(forecastAlternatives(state.world!, state.world!.meta.player, dilemma.choices.map(choice => choice.acts)));
    expect(index === null ? null : dilemma.choices[index].title).toBe('Dagegen – und laut');
  });
});

describe('the government answers the opposition\'s moves (December 7: every move sets off a reaction)', () => {
  const play = (state: GameState, id: string) => loop.resolveAction(state, findCard(id, state.world)!);
  const responses = (state: GameState) => state.world!.log.filter((entry): entry is Extract<World['log'][number], { kind: 'decision' }> => entry.kind === 'decision' && entry.round === state.world!.meta.round && /:respond$/.test(entry.id));

  it('the SPD answers an offer by its mood, the Union strikes back at an Aktuelle Stunde, and the report shows who reacted', () => {
    let state = opposition();
    state = play(state, 'opposition-offer');
    expect(moveConsequences(state.world!, 'opposition-offer').join(' ')).toMatch(/Wer antwortet: Die SPD wird nächsten Monat antworten, nach heutigem Stand mit einem Nein/);
    state = month(state);
    checkInvariants(state.world!);
    expect(responses(state).map(entry => entry.title)).toEqual(['Die SPD weist dein Gesprächsangebot zurück']);
    expect(monthReport(state)!.coalition.map(line => line.text)).toContain('Die SPD weist dein Gesprächsangebot zurück');

    state = play(state, 'opposition-debate');
    expect(moveConsequences(state.world!, 'opposition-debate').join(' ')).toMatch(/Wer antwortet: Die CDU\/CSU wird nächsten Monat zurückschlagen/);
    state = month(state);
    checkInvariants(state.world!);
    expect(responses(state).map(entry => entry.title)).toEqual(['Die CDU/CSU schlägt zurück: Klima & Energie']);
    // Answered once: nothing more the month after.
    state = month(state);
    expect(responses(state)).toEqual([]);
  });

  it('an unhappy SPD leaves the door open, and the Union holds it against her: a grudge the coalition mechanic reads', () => {
    let state = opposition();
    state = { ...state, world: { ...state.world!, variables: { ...state.world!.variables, 'satisfaction.SPD': 40 } } };
    state = play(state, 'opposition-offer');
    const options = responseOptions(state.world!, state.world!.meta.round + 1, 'SPD');
    expect(options.map(option => option.ref)).toEqual(['respond:offer:open', 'respond:offer:rebuff']);
    expect(options[0].motive).toBeGreaterThan(options[1].motive);
    state = month(state);
    checkInvariants(state.world!);
    expect(responses(state)[0]?.title).toBe('Die SPD lässt die Tür offen für die Grünen');
    expect(state.world!.actors.CDU.memory.some(entry => entry.from === 'SPD' && entry.kind === 'unilateral' && entry.round === state.world!.meta.round)).toBe(true);
  });

  it('before the vote on a wedge motion the SPD shows sympathy when unhappy, and closes ranks when content', () => {
    for (const [mood, title] of [[40, 'Die SPD zeigt Sympathie für deinen Antrag'], [60, 'Die SPD stellt sich gegen deinen Antrag']] as const) {
      let state = opposition();
      state = { ...state, world: { ...state.world!, variables: { ...state.world!.variables, 'satisfaction.SPD': mood } } };
      state = play(state, 'opposition-wedge');
      expect(moveConsequences(state.world!, 'opposition-wedge').join(' ')).toMatch(/Wer antwortet: Die SPD wird/);
      state = month(state);
      checkInvariants(state.world!);
      expect(responses(state).map(entry => entry.title)).toEqual([title]);
    }
  });

  it('nobody answers a governing player this way', () => {
    const world = governmentState(4, 4).world!;
    expect(Object.keys(world.actors).flatMap(party => responseOptions(world, world.meta.round + 1, party))).toEqual([]);
  });
});

describe('one month for a motion\'s vote on every screen (December 23, 2026)', () => {
  // The outlook on Lage said „im Mai“ for the vote the Kalender and the locked wedge card put at the end of April.
  it('names the same month on Lage, on the locked card and in the Kalender', () => {
    const base = opposition();
    const state = loop.resolveAction(base, findCard('opposition-wedge', base.world)!);
    const world = state.world!;
    const motion = world.proposals!.find(proposal => proposal.author === world.meta.player && proposal.status === 'pending')!;
    const round = stageRound(world, motion);
    expect(round).toBeGreaterThan(world.meta.round);
    const named = monthLabel(world, round);
    expect(lineOutlook(world, [{ kind: 'line', proposal: motion.id, vote: 'yes' }])[0]).toMatch(new RegExp(`^Abstimmung Ende ${named}: `));
    expect(actionMenu(state).government.find(entry => entry.card.id === 'opposition-wedge')!.blocked).toMatch(new RegExp(`abgestimmt wird Ende ${named}\\.$`));
    expect(upcoming(state).filter(entry => entry.proposal === motion.id).map(entry => entry.round)).toContain(round);
    // The month turn decides it as that month ends.
    let later = state;
    while (later.world!.meta.round <= round) later = month(later);
    expect(later.world!.proposals!.find(proposal => proposal.id === motion.id)!.record.map(entry => voteRound(entry))).toContain(round);
  });
});

describe('a move\'s push on the coalition\'s gauges (Jonas\'s quick check, December 23, 2026)', () => {
  it('says the share of the way to the line in words, in tenths as the pips light them, the forecast\'s number behind it', () => {
    expect(pushWords(55, -1.74, 45)).toBe('Dein Zug: etwa ein Fünftel des Wegs bis zur Schwelle (−1,7 in 6 Monaten, Prognose).');
    expect(pushTenths(55, -1.74, 45)).toBe(2);
    expect(pushWords(56.4, -1.7, 45)).toBe('Dein Zug: etwa ein Zehntel des Wegs bis zur Schwelle (−1,7 in 6 Monaten, Prognose).');
    expect(pushWords(55, -5, 45)).toBe('Dein Zug: etwa die Hälfte des Wegs bis zur Schwelle (−5 in 6 Monaten, Prognose).');
    expect(pushWords(60, -2.31, 18.5)).toBe('Dein Zug: etwa ein Zehntel des Wegs bis zur Schwelle (−2,3 in 6 Monaten, Prognose).');
    expect(pushWords(60, -1.5, 18.5)).toBe('Dein Zug: ein kleines Stück des Wegs bis zur Schwelle (−1,5 in 6 Monaten, Prognose).');
    expect(pushTenths(60, -1.5, 18.5)).toBe(0);
    expect(pushWords(50, -4.8, 45)).toBe('Dein Zug: fast den ganzen Weg bis zur Schwelle (−4,8 in 6 Monaten, Prognose).');
    expect(pushTenths(50, -4.8, 45)).toBe(9);
    expect(pushWords(48, -4, 45)).toBe('Dein Zug: unter die Schwelle (−4 in 6 Monaten, Prognose).');
    expect(pushTenths(48, -4, 45)).toBe(10);
    expect(pushWords(40, -1.2, 45)).toBe('Dein Zug: noch tiefer unter der Schwelle (−1,2 in 6 Monaten, Prognose).');
    expect(pushTenths(40, -1.2, 45)).toBeNull();
    expect(pushWords(55, 0.8, 45)).toBe('Dein Zug: weg von der Schwelle (+0,8 in 6 Monaten, Prognose).');
    expect(pushWords(55, -0.2, 45)).toBe('Dein Zug: kaum Bewegung (−0,2 in 6 Monaten, Prognose).');
    expect(pushWords(55, 0, 45)).toBe('Dein Zug: keine messbare Bewegung (Prognose für 6 Monate).');
    // In the last months nobody leaves: the number alone, no way to light.
    expect(pushWords(30, -2.3, null)).toBe('Dein Zug: −2,3 in 6 Monaten, Prognose.');
    expect(pushTenths(30, -2.3, null)).toBeNull();
  });

  it('reads the advisers\' forecast of the moves: a wedge presses the SPD more than an offer, both as numbers on the recommendation', () => {
    const state = new GameLoop().formOpposition(openingState(createInitialState(), 'GRUNE', 42));
    const advice = recommendations({ ...state, campaign: { ...state.campaign, pendingDilemma: null } }, 10);
    const unrest = (id: string) => advice.find(entry => entry.id === id)?.effects?.find(item => item.metric === 'opposition.unrest.SPD')?.delta ?? 0;
    expect(unrest('opposition-wedge')).toBeGreaterThan(unrest('opposition-offer'));
    expect(unrest('opposition-offer')).toBeGreaterThan(0);
    // The chips are the same forecast in words.
    const wedge = advice.find(entry => entry.id === 'opposition-wedge')!;
    expect(wedge.forecast).toEqual(formatForecast(wedge.effects!));
  }, 60_000);
});
