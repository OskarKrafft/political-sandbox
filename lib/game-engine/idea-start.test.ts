import { describe, expect, it } from 'vitest';
import type { GmReading } from '../types/world';
import { OPENING_IDEAS } from '../game-data/opening-ideas';
import { beginIdea, dailyStart, exampleAnswer, exampleStart } from './idea-start';
import { dailyChallenge } from './daily';
import { startIdea } from './idea';
import { choose, nextFork, stepMonth, type IdeaRun } from './idea';
import { quickGovernment } from './quick-start';

const [wealthTax] = OPENING_IDEAS;

/** Months of the idea's story as the autopilot plays them: the first route, then every stage's default. */
function play(run: IdeaRun, months: number): IdeaRun {
  let stepped = 0;
  for (let guard = 0; guard < 80 && run.outcome === 'running' && stepped < months; guard++) {
    if (run.fork) { run = choose(run, run.fork.options.find(option => option.id === 'proceed')?.id ?? run.fork.options[0].id); continue; }
    const fork = nextFork(run);
    if (fork) { run = { ...run, fork }; continue; }
    run = stepMonth(run);
    stepped++;
  }
  return run;
}

describe('the start of an idea, the same on either thread (December 23, 2026)', () => {
  it('starts an example on its own rule and logs the words as read, without a model', () => {
    const start = exampleStart(42, wealthTax.text, wealthTax.changes);
    if (start.kind !== 'run') throw new Error('the example has a rule');
    expect(start.run.changes).toEqual(wealthTax.changes);
    expect(start.run.intent?.text).toBe(wealthTax.text);
    expect(start.reading).toMatchObject({ text: wealthTax.text, source: 'local' });
    expect(start.reading.fallback).toBeUndefined();
    expect(start.run.state.world!.log.filter(entry => entry.kind === 'intent').at(-1)).toMatchObject({ text: wealthTax.text, model: 'local' });
  });

  it('plays on alike from the copy the engine worker sends', () => {
    // The worker posts its start to the screen's thread as a structured clone: the copy must be the run, month by month.
    const start = exampleStart(42, wealthTax.text, wealthTax.changes);
    if (start.kind !== 'run') throw new Error('the example has a rule');
    const copy = structuredClone(start);
    expect(copy).toEqual(start);
    if (copy.kind !== 'run') throw new Error('the copy has a run');
    const played = play(start.run, 6);
    expect(played.state.world!.meta.round).toBeGreaterThan(start.run.state.world!.meta.round + 3);
    expect(JSON.stringify(play(copy.run, 6))).toBe(JSON.stringify(played));
  });

  it('starts where the words draft no bill only once the rule smith has drafted one', () => {
    const state = quickGovernment(42);
    const words = 'Mehr Sonnenschein im Sommer';
    const reading: GmReading = { summary: 'Mehr Sonne', level: 'Bundesgesetz', anchors: [], moves: [], gaps: ['Das Wetter'], note: '' };
    const start = beginIdea(state, words, { ...exampleAnswer(state, words), reading });
    if (start.kind !== 'unruled') throw new Error('no rule for the weather');
    expect(start.gm).toBe(reading);
    expect(start.intent.text).toBe(words);
    expect(start.state.world!.log.at(-1)).toMatchObject({ kind: 'intent', id: start.intent.id, text: words });
    // An example's own rule stands in where its words draft nothing.
    const preset = beginIdea(state, words, { ...exampleAnswer(state, words), reading }, wealthTax.changes);
    expect(preset.kind === 'run' && preset.run.changes).toEqual(wealthTax.changes);
  });

  // Persona quick check, December 23, 2026: the model read „das Wahlalter auf 14 senken“ as the amendment majority from 2/3
  // to 0.67, and the story played a constitutional amendment „0,67 → 0,67“ to the law. A bill no one can see is no bill.
  it('sends words whose bill changes nothing players can see to the rule smith', () => {
    const state = quickGovernment(42);
    const words = 'das Wahlalter auf 14 senken und eine Bürgerversammlung mit Losverfahren einführen';
    const reading: GmReading = {
      summary: 'Wahlalter 14', level: 'Grundgesetz', anchors: [], gaps: ['Wahlalter'], note: '',
      moves: [{ kind: 'bill', label: 'Wahlalter 14', rationale: 'Das Wahlalter steht im Grundgesetz.', title: 'Wahlalter 14', changes: [{ institution: 'amendment_majority', parameter: 'share', value: 0.67 }] }],
    };
    const start = beginIdea(state, words, { ...exampleAnswer(state, words), reading });
    expect(start.kind).toBe('unruled');
  });
});

describe('the day\'s challenge, the same on either thread (December 23, 2026)', () => {
  it('starts on the day\'s own world as the tap always did, and plays on alike from the worker\'s copy (multi-round)', () => {
    const challenge = dailyChallenge(11);
    const run = dailyStart(challenge);
    // What the store computed on the tap before: the same government by the day's seed, the idea on its own rule.
    expect(JSON.stringify(run)).toBe(JSON.stringify(startIdea(quickGovernment(challenge.seed), challenge.idea.text, challenge.idea.changes)));
    expect(run.changes).toEqual(challenge.idea.changes);
    const copy = structuredClone(run);
    const played = play(run, 6);
    expect(played.state.world!.meta.round).toBeGreaterThan(run.state.world!.meta.round + 3);
    expect(JSON.stringify(play(copy, 6))).toBe(JSON.stringify(played));
  });
});
