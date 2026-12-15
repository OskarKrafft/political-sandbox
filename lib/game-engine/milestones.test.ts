import { describe, expect, it } from 'vitest';
import type { GameState } from '../types/game-state';
import { GameLoop } from './GameLoop';
import { adviserMoves } from './delegation';
import { dilemmaFor } from '../game-data/campaign-events';
import { quickGovernment } from './quick-start';
import { legacyPoints, milestones, MILESTONE_COUNT, nextMilestones, RANKS, rankFor, TIER_POINTS } from './milestones';
import { archetypeOf, eraBalance, eraVoices } from './legacy';

const loop = new GameLoop();

/** Plays months the way the advisers would, answering every situation with its first choice. */
function play(state: GameState, months: number): GameState {
  let current = state;
  for (let month = 0; month < months && !current.campaign.result; month++) {
    let guard = 0;
    while (current.campaign.pendingDilemma && guard++ < 4) {
      const pending = current.campaign.pendingDilemma;
      const choice = dilemmaFor(pending, current.world!)!.choices[0];
      current = loop.resolveDilemma(current, pending.instanceId, choice.id);
    }
    const { state: moved } = adviserMoves(current, { bills: true });
    current = loop.advanceRound(moved);
  }
  return current;
}

describe('milestones (a lens over the record)', () => {
  const start = quickGovernment(7);
  const later = play(start, 12);

  it('starts with nothing reached and names the closest steps', () => {
    const statuses = milestones(start);
    expect(statuses).toHaveLength(MILESTONE_COUNT);
    expect(statuses.filter(status => status.done && status.group === 'laws')).toHaveLength(0);
    const next = nextMilestones(start, statuses);
    expect(next).toHaveLength(3);
    expect(next.every(status => !status.done && status.hint.length > 0)).toBe(true);
  });

  it('reaches the first law in a simulated year, with the month it happened', () => {
    const statuses = milestones(later);
    const first = statuses.find(status => status.id === 'first-law')!;
    expect(first.done).toBe(true);
    expect(first.round).toBeGreaterThan(1);
    expect(first.round).toBeLessThanOrEqual(later.round.number);
    expect(legacyPoints(statuses)).toBeGreaterThanOrEqual(TIER_POINTS.bronze);
  });

  it('never changes the game and gives the same answer twice (determinism)', () => {
    const before = JSON.stringify(later);
    const once = milestones(later);
    const twice = milestones(later);
    expect(JSON.stringify(later)).toBe(before);
    expect(twice).toEqual(once);
    expect(eraBalance(later)).toEqual(eraBalance(later));
    expect(JSON.stringify(later)).toBe(before);
  });

  it('ranks by bands, the last one open-ended', () => {
    expect(rankFor(0).rank.id).toBe(RANKS[0].id);
    expect(rankFor(RANKS[2].min).rank.id).toBe(RANKS[2].id);
    expect(rankFor(RANKS[2].min - 1).rank.id).toBe(RANKS[1].id);
    expect(rankFor(RANKS[2].min - 1).toNext).toBe(1);
    expect(rankFor(10_000).next).toBeNull();
  });

  it('counts an opposition motion in opposition only', () => {
    const statuses = milestones(later);
    expect(statuses.find(status => status.id === 'motion')!.done).toBe(false);
  });
});

describe('the era’s balance', () => {
  const later = play(quickGovernment(7), 12);

  it('reads what changed, for whom and at what cost from the world', () => {
    const era = eraBalance(later)!;
    expect(era.ending).toBe('ongoing');
    expect(era.partyName).toBe('SPD');
    expect(era.from).toBe(2025);
    expect(era.months).toBe(later.world!.meta.round - later.world!.meta.startRound);
    expect(era.monthsGoverning).toBe(era.months);
    // Every change named on screen is a rule that ends away from where it began.
    for (const change of era.changes) {
      const [institution, parameter] = change.id.split('.');
      const rule = later.world!.institutions[institution];
      expect(rule.parameters[parameter]).not.toBe(rule.parameterDefinitions[parameter].reference);
    }
    expect(era.price.length).toBeGreaterThan(0);
    expect(era.voices.map(voice => voice.paper)).toEqual(['BILD', 'taz', 'FAZ']);
    expect(era.voices[0].headline).toBe(era.voices[0].headline.toUpperCase());
    expect(era.share).toContain('Mehrheiten · Meine Ära');
    expect(era.share).toContain(era.rank.title);
    // The moments are in order.
    expect(era.moments.map(moment => moment.round)).toEqual([...era.moments.map(moment => moment.round)].sort((a, b) => a - b));
  });

  it('counts a second term only once its government is formed, not on election night', () => {
    const term = { number: 1, from: 1, election: { round: 55, early: false }, government: ['CDU/CSU', 'SPD'], chancellor: 'CDU/CSU', governing: true, goals: [] } as unknown as NonNullable<GameState['campaign']['terms']>[number];
    const withTerm = (formationPending: boolean): GameState => ({
      ...later,
      campaign: { ...later.campaign, terms: [term] },
      world: { ...later.world!, meta: { ...later.world!.meta, formationPending } },
    });
    const twoTerms = (state: GameState) => milestones(state).find(status => status.id === 'two-terms')!;
    expect(twoTerms(withTerm(true)).done).toBe(false);
    expect(twoTerms(withTerm(false)).done).toBe(true);
  });

  it('ends with the player stepping down, mid-term', () => {
    const ended = loop.resign(later);
    expect(ended.campaign.result?.reason).toBe('resignation');
    expect(loop.advanceRound(ended)).toBe(ended);
    expect(loop.resign(ended)).toBe(ended);
    const era = eraBalance(ended)!;
    expect(era.ending).toBe('resignation');
    expect(era.moments.at(-1)!.text).toBe('Auf eigenen Wunsch abgetreten.');
  });

  it('names the era for its years, never for an ideology', () => {
    const base = { ending: 'election' as const, monthsGoverning: 40, months: 40, toppled: false, constitution: false, enacted: 6, failed: 1, rules: 5, chancellery: false };
    expect(archetypeOf({ ...base, ending: 'party_revolt' }).id).toBe('fall');
    expect(archetypeOf({ ...base, monthsGoverning: 0, toppled: true }).id).toBe('resistance');
    expect(archetypeOf({ ...base, monthsGoverning: 0 }).id).toBe('bench');
    expect(archetypeOf({ ...base, constitution: true }).id).toBe('constitution');
    expect(archetypeOf({ ...base, rules: 12 }).id).toBe('rebuild');
    expect(archetypeOf({ ...base, enacted: 3, failed: 5 }).id).toBe('blockade');
    expect(archetypeOf({ ...base, chancellery: true }).id).toBe('chancellery');
    expect(archetypeOf({ ...base, enacted: 1 }).id).toBe('quiet');
    expect(archetypeOf(base).id).toBe('steps');
  });

  it('lets each paper speak in its register over the same facts', () => {
    const archetype = archetypeOf({ ending: 'election', monthsGoverning: 40, months: 40, toppled: false, constitution: false, enacted: 6, failed: 1, rules: 5, chancellery: false });
    const voices = eraVoices({
      winners: [{ id: 'precarious', label: 'Prekär Beschäftigte & Geringverdienende', euros: 120, percent: 6 }],
      losers: [{ id: 'self_employed', label: 'Selbstständige & Mittelstand', euros: -300, percent: -5 }],
      signature: null, debt: { from: 60, to: 70 }, archetype, years: 4, governing: true,
    });
    expect(voices[0].headline).toBe('SELBSTSTÄNDIGE ZAHLEN DIE ZECHE: 300 € WENIGER IM MONAT!');
    expect(voices[1].headline).toBe('Ein bisschen Umverteilung. Immerhin.');
    expect(voices[2].headline).toContain('70 Prozent');
  });
});
