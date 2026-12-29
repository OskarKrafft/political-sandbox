import { describe, expect, it } from 'vitest';
import type { GameState } from '../types/game-state';
import { createInitialState } from './GameState';
import { GameLoop } from './GameLoop';
import { openingState } from './government';
import { changeImpact, draftProposal, policyGain, previewProcedure } from './world/legislation';
import { model } from './world/settings';
import { coverageTone } from './world/media-norm';
import { talkTargets } from './world/people';
import { bestWedge, buildWedge, edgePercent, motionReading, scoreWedge, valueChip, wedgeMenu, wedgeTalks, LAW_POINTS, WING_COST } from './wedge';
import { findCard } from './action-availability';
import { governmentState } from './test-helpers';
import { teamOffices } from './team';
import { playWedge, wedgeChallenge, wedgeNumber, wedgeShareText, wedgeWorld, type WedgeResult } from './wedge-daily';

/*
 * The wedge builder (December 14, 2026): the opposition's side of the
 * majority builder. These tests hold the board to the world: its menu is
 * what the parties' preferences make a wedge, its forecast is the
 * Bundestag's own decision, a talk moves the junior partner as it does in
 * play, and the daily's score comes from the vote the world actually held.
 */

const loop = new GameLoop();
const opposition = (party: 'GRUNE' | 'LINKE' = 'GRUNE', seed = 7): GameState => loop.formOpposition(openingState(createInitialState(), party, seed));
const weight = (state: GameState) => model(state.world!).legislation.policyWeight;

describe('the wedge menu', () => {
  it('offers rules the player wants and the chancellor\'s party rejects, the strongest split first', () => {
    const state = opposition();
    const world = state.world!;
    const menu = wedgeMenu(world);
    expect(menu.length).toBeGreaterThan(2);
    expect(menu[0].id).toBe('minimum_wage.hourlyEur');
    for (const rule of menu) {
      expect(rule.values).toContain(rule.best);
      expect(rule.values).not.toContain(rule.current);
      for (const value of rule.values) {
        const impact = changeImpact(world, [{ kind: 'set_parameter', institution: rule.institution, parameter: rule.parameter, value }]);
        expect(weight(state) * policyGain(world, world.actors.GRUNE, impact)).toBeGreaterThan(0);
        expect(weight(state) * policyGain(world, world.actors.CDU, impact)).toBeLessThan(0);
      }
    }
    expect(valueChip(world, menu[0], 15)).toBe('15 €/h');
    // An index is said in words: today's level, and a value against it (second audit: "heute 0,4 (Index 0–1)").
    const rent = { institution: 'rent_regulation', parameter: 'strictness' };
    const today = world.institutions.rent_regulation.parameters.strictness;
    expect(valueChip(world, rent, today)).toMatch(/^(sehr gering|gering|mittel|hoch|sehr hoch)$/);
    expect(valueChip(world, rent, Math.min(1, today + 0.3))).toMatch(/^(etwas|deutlich|viel) höher$/);
  });

  it('is empty for a government (no coalition to press)', () => {
    const government = loop.formOpposition(openingState(createInitialState(), 'GRUNE', 7));
    expect(wedgeMenu({ ...government.world!, meta: { ...government.world!.meta, player: 'CDU' } })).toEqual([]);
  });
});

describe('the wedge board', () => {
  it('forecasts the Bundestag\'s own vote: without talks the SPD stays bound, two talks tip it into a split', () => {
    const state = opposition();
    const world = state.world!;
    const rule = wedgeMenu(world)[0];
    const talks = wedgeTalks(world);
    expect(talks.length).toBeGreaterThanOrEqual(2);
    const alone = buildWedge(world, rule, rule.best)!;
    expect(alone.junior).toBe('SPD');
    expect(alone.chancellor).toBe('CDU');
    expect(alone.outcome).toBe('bound');
    expect(alone.want).toBeLessThan(alone.breakRanks);
    expect(alone.juniorWish).toBeGreaterThanOrEqual(alone.stake);
    const talked = buildWedge(world, rule, rule.best, talks.slice(0, 2))!;
    expect(talked.want).toBeGreaterThan(alone.want);
    expect(talked.outcome).toBe('split');
    expect(edgePercent(talked)).toBeGreaterThanOrEqual(100);
    expect(talked.gate.seats.some(seat => seat.id === 'SPD:yes')).toBe(true);
    expect(talked.gate.kind).toBe('bundestag');
  });

  it('names the governing groups as talk targets on an opposition motion', () => {
    const world = opposition().world!;
    const rule = wedgeMenu(world)[0];
    const drafted = draftProposal(world, 'GRUNE', [{ kind: 'set_parameter', institution: rule.institution, parameter: rule.parameter, value: rule.best }], 'Antrag')!;
    const targets = talkTargets(world, drafted).map(target => target.actor);
    expect(targets).toEqual(expect.arrayContaining(['SPD', 'CDU']));
  });

  it('scores a split above a bound vote above a coalition that stands; law, talks and own wings count', () => {
    expect(scoreWedge('split', false, []).total).toBe(70);
    expect(scoreWedge('bound', false, []).total).toBe(40);
    expect(scoreWedge('holds', false, []).total).toBe(0);
    expect(scoreWedge('split', true, ['Realos'], [{ personName: 'A', cost: 3 }]).total).toBe(70 + LAW_POINTS - 3 - WING_COST);
  });
});

describe('the Antrag des Tages', () => {
  it('numbers the days from December 14, 2026 and alternates the party', () => {
    expect(wedgeNumber(2026, 12, 14)).toBe(1);
    expect(wedgeNumber(2026, 12, 20)).toBe(7);
    expect(wedgeChallenge(1).party).toBe('GRUNE');
    expect(wedgeChallenge(2).party).toBe('LINKE');
    expect(new Set(Array.from({ length: 14 }, (_, index) => `${wedgeChallenge(index + 1).party}:${wedgeChallenge(index + 1).months}`)).size).toBe(14);
  });

  it('plays the motion through the world: the vote, the scene and the coalition\'s memory match the board (multi-round)', () => {
    const state = wedgeWorld(wedgeChallenge(1));
    const world = state.world!;
    const rule = wedgeMenu(world)[0];
    const talks = wedgeTalks(world).slice(0, 2);
    const board = buildWedge(world, rule, rule.best, talks)!;
    expect(board.outcome).toBe('split');
    const play = playWedge(state, board, talks);
    expect(play.record?.kind).toBe('bundestag');
    expect(play.outcome).toBe(board.outcome);
    expect(play.record!.votes!.byActor.SPD.vote).toBe('yes');
    expect(play.scene?.title).toMatch(/Wechselnde Mehrheit/);
    expect(play.score.total).toBe(board.score.total);
    expect(play.state.round.number).toBeGreaterThan(state.round.number);
    // The chancellor's party remembers the vote (the coalition mechanic, not the builder).
    expect(play.state.world!.actors.CDU.memory?.some(entry => entry.from === 'SPD' && entry.round >= world.meta.round)).toBe(true);
    // Replay: the same motion in the same world gives the same vote.
    const again = playWedge(wedgeWorld(wedgeChallenge(1)), board, talks);
    expect(again.record!.votes).toEqual(play.record!.votes);
  });

  it('every day of a cycle has a wedge worth tabling, and the best board\'s forecast holds in play', () => {
    for (let number = 1; number <= 14; number++) {
      const challenge = wedgeChallenge(number);
      const state = wedgeWorld(challenge);
      const world = state.world!;
      const menu = wedgeMenu(world);
      expect(menu.length, `day ${number}`).toBeGreaterThan(0);
      const talks = wedgeTalks(world);
      const best = bestWedge(world, menu, talks)!;
      expect(best.score.total, `day ${number}`).toBeGreaterThan(0);
      const play = playWedge(state, best, talks);
      expect(play.outcome, `day ${number}`).toBe(best.outcome);
    }
  }, 120_000);

  it('shares the shape of the fight without the motion', () => {
    const result: WedgeResult = { number: 3, party: 'GRUNE', outcome: 'split', passes: false, score: 49, talks: 2, wings: 1 };
    const text = wedgeShareText(wedgeChallenge(3), result, 4);
    expect(text).toContain('Antrag des Tages #3');
    expect(text).toContain('🟩 Wechselnde Mehrheit');
    expect(text).toContain('🌻 Grüne in der Opposition');
    expect(text).toContain('2 Gespräche · 1 Flügel dagegen · 49 Punkte');
    expect(text).toContain('🔥 4 Tage in Folge');
    expect(text).not.toMatch(/Mindestlohn/);
  });
});

describe('the wedge builder in the full game', () => {
  it('plays the wedge card with the motion and talks the player built; the Bundestag votes it the month after (multi-round)', () => {
    const start = opposition();
    const state = { ...start, campaign: { ...start.campaign, pendingDilemma: null } };
    const world = state.world!;
    const rule = wedgeMenu(world)[0];
    const talks = wedgeTalks(world).slice(0, 2).map(talk => talk.person);
    // Not a wedge value: refused.
    expect(loop.tableWedge(state, { institution: rule.institution, parameter: rule.parameter, value: rule.current }, talks)).toBe(state);
    const value = rule.values.at(-1)!;
    const tabled = loop.tableWedge(state, { institution: rule.institution, parameter: rule.parameter, value }, talks);
    expect(tabled.actionPlayed).toBe(true);
    expect(tabled.discardedActionIds).toContain('opposition-wedge');
    const bill = tabled.world!.proposals!.at(-1)!;
    expect(bill.author).toBe('GRUNE');
    expect(bill.changes[0]).toMatchObject({ institution: rule.institution, parameter: rule.parameter, value });
    expect(tabled.world!.people!.assignments.filter(entry => entry.task.kind === 'talk' && entry.task.proposal === bill.id)).toHaveLength(2);
    // One card a month.
    expect(loop.tableWedge(tabled, { institution: rule.institution, parameter: rule.parameter, value }, [])).toBe(tabled);
    let next = tabled;
    for (let month = 0; month < 3; month++) {
      next = loop.advanceRound({ ...next, campaign: { ...next.campaign, pendingDilemma: null } });
      if (next.world!.proposals!.find(proposal => proposal.id === bill.id)!.record.some(entry => entry.kind === 'bundestag')) break;
    }
    const record = next.world!.proposals!.find(proposal => proposal.id === bill.id)!.record.find(entry => entry.kind === 'bundestag')!;
    expect(record.votes!.byActor.SPD.vote).toBe('yes');
    // The rule just tabled is off the menu for a while (the same motion again wears out).
    expect(wedgeMenu(next.world!).some(entry => entry.id === rule.id)).toBe(false);
  });

  it('tells the motion as the change it asks for: the papers read its course, not the party\'s programme (G55, December 23)', () => {
    // Persona quick check: on a Greens' minimum wage motion the FAZ printed „Solide“ and „Mit Augenmaß“, because the
    // message carried the Greens' programme on labour, which ends near enough to the FAZ's ideal to please it.
    const start = opposition();
    const state = { ...start, campaign: { ...start.campaign, pendingDilemma: null } };
    const rule = wedgeMenu(state.world!).find(entry => entry.id === 'minimum_wage.hourlyEur')!;
    const before = state.world!.variables['policy.labour'];
    const tabled = loop.tableWedge(state, { institution: rule.institution, parameter: rule.parameter, value: rule.best }, []);
    const world = tabled.world!;
    const message = world.narratives.find(entry => entry.sourceLogId?.startsWith('action:opposition-wedge') && entry.frame === 'profile')!;
    expect(message).toMatchObject({ subject: 'GRUNE', issue: 'labour', from: before });
    expect(message.stance!).toBeGreaterThan(before);
    // A step to the left: the FAZ criticises it, the taz welcomes it.
    expect(coverageTone(world, world.actors.faz, message)).toBeLessThan(-0.3);
    expect(coverageTone(world, world.actors.taz, message)).toBeGreaterThan(0.5);
    // The party's image stays its programme: its profile moves toward the Greens' ideal, not toward the motion's figure.
    const ideal = world.actors.GRUNE.preferences.ideal.labour;
    expect(message.stance).not.toBeCloseTo(ideal, 2);
    const strength = state.world!.variables['profileStrength.GRUNE.labour'];
    const shift = model(world).profileShift.medium;
    expect(world.variables['profile.GRUNE.labour']).toBeCloseTo((state.world!.variables['profile.GRUNE.labour'] * strength + ideal * shift) / (strength + shift), 9);
  });
});


describe('a motion in opposition read as the wedge it is (December 23, 2026)', () => {
  const loop = new GameLoop();
  const base = loop.formOpposition(openingState(createInitialState(), 'GRUNE', 42));
  const played = loop.resolveAction({ ...base, campaign: { ...base.campaign, pendingDilemma: null } }, findCard('opposition-wedge', base.world)!);
  const world = played.world!;
  const motion = world.proposals!.find(proposal => proposal.author === 'GRUNE' && proposal.status === 'pending')!;
  const read = (settings: Record<string, number> = {}) => {
    const changed = { ...world, settings: { ...world.settings, ...settings } };
    return motionReading(changed, motion, previewProcedure(changed, motion));
  };

  it('binds the SPD against its own wish: the opposition\'s win, though the motion fails', () => {
    expect(read()).toMatchObject({
      outcome: 'bound', word: 'Die SPD stimmt gegen den eigenen Wunsch',
      line: 'Nach heutigem Stand stimmt die SPD gegen den eigenen Wunsch: In ihrer Fraktion würden viele zustimmen, die CDU/CSU will es nicht. Das bleibt hängen, auch wenn der Antrag scheitert (150 Ja, 480 Nein).',
    });
  });

  it('splits the coalition where the SPD wants it more than its discipline, and holds where it does not want it enough', () => {
    expect(read({ 'parties.breakRanks': 0.5 })).toMatchObject({
      outcome: 'split', word: 'Die SPD stimmt mit dir',
      line: 'Nach heutigem Stand stimmt die SPD mit dir, gegen die CDU/CSU: Im Koalitionsausschuss wird es laut. Eine Mehrheit hat dein Antrag trotzdem nicht (270 Ja, 360 Nein).',
    });
    expect(read({ 'parties.disciplineStake': 5 })).toMatchObject({
      outcome: 'holds', word: 'Die Koalition hält zusammen',
      line: 'Nach heutigem Stand stimmt die SPD mit der CDU/CSU dagegen: Dein Antrag spaltet die Koalition nicht und scheitert (150 Ja, 480 Nein).',
    });
  });

  it('carries the coalition it presses for the picture: the SPD\'s want against its edge, which a talk moves', () => {
    const rift = read()!.rift!;
    expect(rift).toMatchObject({ junior: 'SPD', juniorName: 'SPD', chancellor: 'CDU', chancellorName: 'CDU/CSU', breakRanks: model(world).parties.breakRanks });
    expect(edgePercent(rift)).toBe(52);
    expect(edgePercent(read({ 'parties.breakRanks': 0.5 })!.rift!)).toBeGreaterThanOrEqual(100);
    // A talk with the SPD moves its want by the talk's weight: the picture on Lage shows the step.
    const person = teamOffices(world).find(entry => entry.person && entry.free > 0)!.person!;
    const talked = loop.assignTask(played, person.id, { kind: 'talk', proposal: motion.id, actor: 'SPD' }).world!;
    const after = talked.proposals!.find(proposal => proposal.id === motion.id)!;
    const moved = motionReading(talked, after, previewProcedure(talked, after))!;
    expect(moved.outcome).toBe('bound');
    expect(moved.rift!.want - rift.want).toBeCloseTo(after.talks![0].value, 6);
    expect(edgePercent(moved.rift!)).toBe(62);
  });

  it('behind the firewall takes the chancellor\'s party at its word, in the firewall scene\'s words', () => {
    const afd = loop.formOpposition(openingState(createInitialState(), 'AFD', 42));
    const played = loop.resolveAction({ ...afd, campaign: { ...afd.campaign, pendingDilemma: null } }, findCard('opposition-wedge', afd.world)!).world!;
    const own = played.proposals!.find(proposal => proposal.author === 'AFD' && proposal.status === 'pending')!;
    const readAfd = (settings: Record<string, number> = {}) => {
      const changed = { ...played, settings: { ...played.settings, ...settings } };
      return motionReading(changed, own, previewProcedure(changed, own));
    };
    expect(readAfd()).toEqual({
      outcome: 'bound', word: 'Brandmauer hält',
      line: 'Nach heutigem Stand stimmt die CDU/CSU gegen die eigene Forderung: Inhaltlich will sie dasselbe, aber nicht mit deinen Stimmen. Darüber wird gestritten, und das Thema bleibt oben (152 Ja, 478 Nein).',
    });
    expect(readAfd({ 'parties.disciplineStake': 5 })).toEqual({
      outcome: 'holds', word: 'Die Brandmauer steht', line: 'Nach heutigem Stand stimmen alle anderen Fraktionen gegen deinen Antrag (152 Ja, 478 Nein).',
    });
  });

  it('reads no bill of the government that way', () => {
    const state = governmentState(4);
    const bill = new GameLoop().resolveAction(state, findCard('gov-minimum-wage', state.world)!).world!;
    const own = bill.proposals!.find(proposal => proposal.author === bill.meta.player && proposal.status === 'pending')!;
    expect(motionReading(bill, own, previewProcedure(bill, own))).toBeNull();
  });
});
