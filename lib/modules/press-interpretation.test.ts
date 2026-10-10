import { describe, expect, it } from 'vitest';
import { parseInterpretation, pressReleaseActs } from './press-interpretation';

describe('press release interpretation', () => {
  it('accepts a valid reading and clamps the stance to the issue scale', () => {
    expect(parseInterpretation({ issue: 'housing', stance: 0.7, frame: 'promise' })).toEqual({ issue: 'housing', stance: 0.7, frame: 'promise' });
    expect(parseInterpretation({ issue: 'housing', stance: -3, frame: 'promise' }).stance).toBe(0);
    expect(parseInterpretation(null)).toEqual({ issue: 'democracy_society', stance: 0.5, frame: 'profile' });
  });

  it('turns a reading into acts; conflict frames also become an interaction with the partner', () => {
    const profile = pressReleaseActs({ issue: 'labour', stance: 0.9, frame: 'profile' }, 'CDU');
    expect(profile).toEqual([{ kind: 'communicate', issues: ['labour'], stance: 0.9, frame: 'profile', intensity: 'medium', channel: 'press', subject: 'self' }]);
    const conflict = pressReleaseActs({ issue: 'budget_taxes', stance: 0.9, frame: 'conflict' }, 'CDU');
    expect(conflict[1]).toMatchObject({ kind: 'interact', target: 'CDU', interaction: 'public_conflict' });
    expect(pressReleaseActs({ issue: 'budget_taxes', stance: 0.9, frame: 'conflict' }, null)).toHaveLength(1);
  });
});
