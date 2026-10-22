import type { PressFrame, PressInterpretation } from '@/lib/types/ai-contracts';
import type { ActorAct } from '@/lib/types/world';
import { ISSUE_IDS } from '@/lib/game-data/scenario-2025/issues';

const FRAMES: PressFrame[] = ['profile', 'promise', 'achievement', 'conflict', 'unity', 'accountability', 'listening'];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * Validates the Game Master's reading against the data-model contract:
 * a known issue, a position on its 0–1 scale and a known frame. Anything
 * else falls back to a neutral reading instead of inventing effects.
 */
export function parseInterpretation(value: unknown): PressInterpretation {
  const record = isRecord(value) ? value : {};
  const issue = typeof record.issue === 'string' && ISSUE_IDS.includes(record.issue) ? record.issue : 'democracy_society';
  const stance = typeof record.stance === 'number' && Number.isFinite(record.stance) ? Math.min(1, Math.max(0, record.stance)) : 0.5;
  const frame = FRAMES.includes(record.frame as PressFrame) ? record.frame as PressFrame : 'profile';
  return { issue, stance, frame };
}

/** Turns the reading of a press release into the acts the world applies. */
export function pressReleaseActs(interpretation: PressInterpretation, partner: string | null): ActorAct[] {
  const acts: ActorAct[] = [{
    kind: 'communicate', issues: [interpretation.issue], stance: interpretation.stance,
    frame: interpretation.frame, intensity: 'medium', channel: 'press',
    subject: interpretation.frame === 'unity' || interpretation.frame === 'achievement' ? 'government' : 'self',
  }];
  if (interpretation.frame === 'conflict' && partner) {
    acts.push({ kind: 'interact', target: partner, interaction: 'public_conflict', size: 1, issue: interpretation.issue });
  }
  return acts;
}
