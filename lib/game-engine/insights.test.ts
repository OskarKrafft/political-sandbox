// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { GameState } from '../types/game-state';
import { GameLoop } from './GameLoop';
import { governmentState } from './test-helpers';
import { findCard } from './action-availability';
import { goalSuggestions, setGoals } from './goals';
import { adoptCardForecasts, assess, insights, issueStandings, knownCardForecasts, leverFor } from './insights';
import { withoutNumbers } from '../text/model-numbers';
import { exitLine } from './world/coalition-mood';
import { latestExplanation } from './world/explain';

/*
 * The situation assessment (owner, October 28: "the analysis is actually
 * pointing you towards a certain political action"): findings read from the
 * world, each ending in moves the game offers. Read-only.
 */

const loop = new GameLoop();
const month = (state: GameState): GameState => { const next = loop.advanceRound(state); return { ...next, campaign: { ...next.campaign, pendingDilemma: null } }; };
const withGoals = (state: GameState): GameState => ({ ...state, world: setGoals(state.world!, goalSuggestions(state.world!).slice(0, 4), state.round.number) });

describe('the situation assessment', () => {
  it('measures each goal against the pace it takes, and finds the card that moves it by the forecast', () => {
    let state = withGoals(governmentState(2, 42));
    for (let index = 0; index < 6; index++) state = month(state);
    const before = JSON.stringify(state);
    const found = insights(state);
    // Nothing in the world changes by reading it.
    expect(JSON.stringify(state)).toBe(before);
    const poll = found.find(entry => entry.id.startsWith('goal:') && entry.metric === 'poll.SPD')!;
    expect(poll.title).toMatch(/^„Die SPD wird bei der Wahl 2029 deutlich stärker“: 1\d(,\d)? %, Ziel mindestens 21 %/);
    expect(poll.detail).toMatch(/Bis zur Wahl braucht es \+0,\d+ Punkte im Monat, zuletzt waren es [+−]0,\d+ Punkte\./);
    expect(poll.visual).toMatchObject({ kind: 'track', target: 21 });
    const card = poll.actions.find(action => action.kind === 'card');
    expect(card).toMatchObject({ label: expect.stringMatching(/^Spielen: /), expected: expect.stringMatching(/^laut Prognose \+\d,\d Punkte in sechs Monaten$/) });
    // A rule the player wants changed: only a law gets there.
    expect(found.find(entry => entry.title.includes('Mindestlohn'))?.actions).toEqual([{ kind: 'workshop', label: 'Gesetzentwurf schreiben' }]);
    // A problem goal hands the Game Master a sentence to start from.
    const housing = found.find(entry => entry.title.includes('Wohnen'))!;
    expect(housing.actions.some(action => action.kind === 'intent')).toBe(true);
    // It is said in words, the model's numbers on tap (owner's ballot, December 3); the track uses the 0–100 scale.
    expect(withoutNumbers(housing.title)).toMatch(/^„Wohnen wird wieder bezahlbar“(?: ist auf Kurs)?: Druck bei Mietbelastung und Wohnungsmangel heute (?:gering|mäßig|spürbar|hoch|sehr hoch)\b/);
    expect(withoutNumbers(housing.detail)).toMatch(/^Ziel: Druck deutlich geringer als zu Beginn\. Dafür müsste der Druck bis zur Wahl stetig sinken/);
    expect(withoutNumbers(`${housing.title} ${housing.detail}`)).not.toMatch(/\b0,\d/);
    expect(housing.visual).toMatchObject({ kind: 'track', target: 50, digits: 0 });
  }, 60_000);

  it('warns before the coalition reaches the line at which the partner leaves, with the trend and the strongest pull', () => {
    const state = governmentState(4, 42);
    const world = state.world!;
    const falling = { ...world, variables: { ...world.variables, 'coalition.stability': 31 }, history: { ...world.history, 'coalition.stability': [45, 40, 36, 31] } };
    const found = insights({ ...state, world: falling });
    const danger = found.find(entry => entry.id === 'danger:coalition.stability')!;
    // The partner's line, lower while an early election would cost it seats by today's polls (G13, December 22, 2026).
    const line = Math.round(exitLine(falling, 'CDU').value);
    expect(danger).toMatchObject({ tone: 'danger', rank: expect.any(Number), visual: { kind: 'line', value: 31, line } });
    expect(danger.title).toMatch(/^Koalition 31 – im Tempo der letzten Monate in etwa \d Monaten an der Grenze\.$/);
    expect(danger.detail).toContain(`Unter ${line} verlässt CDU/CSU die Koalition`);
    // The most urgent finding comes first.
    expect(found[0].id).toBe('danger:coalition.stability');
  }, 60_000);

  it('says where an own bill fails today and offers the talk that could save it', () => {
    const state = governmentState(3, 42);
    const introduced = loop.introduceBill(state, { changes: [{ institution: 'wealth_tax', parameter: 'ratePct', value: 1.5 }] });
    const bill = insights(introduced).find(entry => entry.id.startsWith('bill:'))!;
    expect(bill.area).toBe('legislation');
    expect(bill.title).toMatch(/^„.+“ scheitert nach heutigem Stand /);
    expect(bill.actions.map(action => action.kind)).toEqual(expect.arrayContaining(['area']));
    if (bill.actions[0].kind === 'talk') expect(bill.actions[0].label).toMatch(/^Gespräch: .+ mit /);
  }, 60_000);

  it('still warns once a bill is past its first stage: the preview holds only the stages to come (December 23)', () => {
    const state = loop.resolveAction(governmentState(4), findCard('gov-minimum-wage', governmentState(4).world)!);
    const world = state.world!;
    const bill = world.proposals!.find(proposal => proposal.status === 'pending' && proposal.author === world.meta.player)!;
    const stages = world.procedures![bill.procedure].stages;
    const at = stages.findIndex(stage => stage.kind === 'bundestag');
    // In the Bundestag, the stages before it decided, and the partner's leadership against it: it fails at the stage it is in.
    const partner = world.meta.governingParties.find(party => party !== world.meta.player)!;
    const record = stages.slice(0, at).map((stage, index) => ({ stage: index, kind: stage.kind, round: world.meta.round, passed: true, note: '' }));
    const there = { ...bill, stage: at, record, lines: { [partner]: 'no' as const } };
    const failing = { ...state, world: { ...world, proposals: world.proposals!.map(proposal => (proposal.id === bill.id ? there : proposal)) } };
    expect(insights(failing).find(entry => entry.id === `bill:${bill.id}`)?.title).toMatch(/^„.+“ scheitert nach heutigem Stand im Bundestag: \d+ von \d+ nötigen Stimmen\.$/);
  }, 60_000);

  it('reads the budget, the Bundesrat and the issues voters care about into moves', () => {
    let state = governmentState(2, 42);
    for (let index = 0; index < 3; index++) state = month(state);
    const found = insights(state);
    const budget = found.find(entry => entry.area === 'budget');
    if (budget) expect(budget.actions.some(action => action.kind === 'workshop')).toBe(true);
    const bundesrat = found.find(entry => entry.id === 'laender:bundesrat')!;
    expect(bundesrat.title).toBe('Im Bundesrat fehlen dir 13 sichere Stimmen für Zustimmungsgesetze.');
    expect(bundesrat.visual).toEqual({ kind: 'votes', yes: 22, required: 35, total: 69, body: 'Bundesrat' });
    const issue = found.find(entry => entry.area === 'situation')!;
    expect(issue.title).toMatch(/ (die|der|den|das) /);
    expect(issue.actions.length).toBeGreaterThan(0);
  }, 60_000);

  it('names, for a key number, what pulled it last month and the card that would lift it most', () => {
    // A month in which something pulled the SPD's poll by more than 0.05 points: a quiet month has nothing to name, and which months are quiet moves with the model.
    let state = month(month(governmentState(2, 42)));
    while (state.world!.meta.round < 12 && !latestExplanation(state.world!, 'poll.SPD')?.drivers.some(driver => Math.abs(driver.value) > 0.05)) state = month(state);
    const before = JSON.stringify(state);
    const lever = leverFor(state, 'poll.SPD')!;
    expect(JSON.stringify(state)).toBe(before);
    expect(lever.metric).toBe('poll.SPD');
    expect(lever.detail).toMatch(/(Dafür|Dagegen)/);
    expect(lever.detail).toContain('Die Prognose spielt jede Karte sechs Monate weiter');
    if (lever.tone === 'opportunity') {
      expect(lever.title).toMatch(/^Am meisten hebt diese Zahl in diesem Monat: .+\.$/);
      expect(lever.actions[0]).toMatchObject({ kind: 'card', expected: expect.stringMatching(/^laut Prognose \+\d,\d Punkte in sechs Monaten$/) });
    }
    // After the month's move is played, the lever says so instead of offering a card.
    expect(leverFor({ ...state, actionPlayed: true }, 'poll.SPD')!.title).toMatch(/^Dein Zug für diesen Monat ist gespielt/);
    // Before the first month there is no trace to read.
    expect(leverFor(governmentState(2, 42), 'poll.SPD')).toBeNull();
  }, 60_000);

  it('compares the party with the rival voters trust most on each issue', () => {
    const world = governmentState(2, 42).world!;
    const standings = issueStandings(world);
    expect(standings).toHaveLength(Object.keys(world.issues).length);
    for (const row of standings) {
      expect(row.rival).not.toBe('SPD');
      if (row.rival) expect(row.rivalValue).toBe(world.variables[`competence.${row.rival}.${row.issue}`]);
      expect(row.own).toBe(world.variables[`competence.SPD.${row.issue}`]);
    }
  });

  it('can be made one forecast at a time, ending where the full assessment ends', () => {
    let state = withGoals(governmentState(2, 42));
    for (let index = 0; index < 4; index++) state = month(state);
    const first = assess(state);
    // At once: every finding, but no card yet (the forecasts are still to be made).
    expect(first.next).not.toBeNull();
    expect(first.items.flatMap(item => item.actions).some(action => action.kind === 'card' && action.expected)).toBe(false);
    let steps = 0;
    let current = first;
    while (current.next) { current.next(); current = assess(state); steps++; }
    expect(steps).toBeGreaterThan(1);
    expect(steps).toBeLessThanOrEqual(7);
    // A world's forecasts are kept: the full assessment of a fresh copy matches step by step.
    const fresh = structuredClone(state);
    expect(JSON.stringify(current.items)).toBe(JSON.stringify(insights(fresh)));
  }, 60_000);

  it('hands the forecasts made for a copy of the world to the screen\'s world, which makes none of them again (December 23, 2026)', () => {
    let state = withGoals(governmentState(2, 42));
    for (let index = 0; index < 4; index++) state = month(state);
    // The engine worker's side: the full assessment of its copy, and the cards' forecasts it made for it.
    const copy = structuredClone(state);
    const made = assess(copy, { compute: true }).items;
    const forecasts = structuredClone(knownCardForecasts(copy.world!));
    expect(forecasts.length).toBeGreaterThan(0);
    // The screen's side: its world takes them, and its assessment is complete at once, the same as the worker's.
    expect(assess(state).next).not.toBeNull();
    adoptCardForecasts(state.world!, forecasts);
    const taken = assess(state);
    expect(taken.next).toBeNull();
    expect(JSON.stringify(taken.items)).toBe(JSON.stringify(made));
    expect(made.flatMap(item => item.actions).some(action => action.kind === 'card' && action.expected)).toBe(true);
    // A forecast made here stays: a second hand-over changes nothing.
    adoptCardForecasts(state.world!, forecasts.map(([key, items]) => [key, items.map(item => ({ ...item, delta: 99 }))]));
    expect(JSON.stringify(assess(state).items)).toBe(JSON.stringify(made));
  }, 60_000);
});
