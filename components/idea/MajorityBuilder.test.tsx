import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import { useIdeaStore } from '@/lib/store/ideaStore';
import { dailyChallenge } from '@/lib/game-engine/daily';
import { startIdea } from '@/lib/game-engine/idea';
import { quickGovernment } from '@/lib/game-engine/quick-start';
import { bestBoard, offersFor, talksFor } from '@/lib/game-engine/majority';
import { IDEA_EXAMPLES } from '@/lib/game-data/idea-examples';
import { MajorityBuilder } from './MajorityBuilder';

const EMPTY = { open: true, phase: 'routes' as const, run: null, reading: null, busy: null, pending: null, problem: null, unruled: null, paused: false, narrations: {}, narrating: null, epilogue: null, plan: null, daily: null };

// Persona run, December 22, 2026: "Einbringen" searched every package first, some three seconds of boards for the
// wealth tax, and the phone froze. Only the daily's result uses the best package.
describe('the best package behind the builder', () => {
  beforeEach(() => useIdeaStore.setState(EMPTY));

  it('is searched for the daily in slices while the player builds, and kept with the plan', async () => {
    useIdeaStore.getState().startDaily(dailyChallenge(1));
    const run = useIdeaStore.getState().run!;
    const world = run.state.world!;
    const best = bestBoard(world, run.changes, offersFor(world, run.changes), talksFor(world, run.changes))!;
    renderWithI18n(<MajorityBuilder run={run} />);
    // The search runs in slices after the screen renders; a tap before its end finishes the rest.
    await new Promise(resolve => setTimeout(resolve, 30));
    fireEvent.click(screen.getByRole('button', { name: 'Einbringen' }));
    expect(useIdeaStore.getState().plan?.best).toEqual({ score: best.score.total, share: best.share, offers: best.offers, chance: best.chance, talks: best.talks });
  });

  it('is not searched for an idea of the player\'s own', () => {
    const idea = IDEA_EXAMPLES[1];
    const run = startIdea(quickGovernment(42), idea.text, idea.changes);
    useIdeaStore.setState({ ...EMPTY, run });
    renderWithI18n(<MajorityBuilder run={run} />);
    fireEvent.click(screen.getByRole('button', { name: 'Einbringen' }));
    const plan = useIdeaStore.getState().plan;
    expect(plan).not.toBeNull();
    expect(plan!.best).toBeNull();
  });
});
