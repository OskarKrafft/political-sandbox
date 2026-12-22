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

// Persona run, December 22, 2026: three of six players could not tell which concession was enough, which opened the
// way and which only cost points. Each card now says what it does to the package before it is chosen.
describe('the concession cards', () => {
  beforeEach(() => useIdeaStore.setState(EMPTY));
  const MINIMUM_WAGE = [{ kind: 'set_parameter' as const, institution: 'minimum_wage', parameter: 'hourlyEur', value: 15 }];
  const card = (name: RegExp) => screen.getByRole('button', { name });

  it('say whether a price carries, what a further one would change, and which offer would fail the package', () => {
    const run = startIdea(quickGovernment(42), 'Ich möchte den Mindestlohn auf 15 Euro erhöhen.', MINIMUM_WAGE);
    useIdeaStore.setState({ ...EMPTY, run });
    renderWithI18n(<MajorityBuilder run={run} />);
    const asylum = card(/Preis der CDU\/CSU.*Asyl/);
    expect(asylum).toHaveTextContent('Damit trägt es – mit Puffer');
    expect(asylum.querySelector('[data-effect]')).toHaveAttribute('data-effect', 'carries');
    fireEvent.click(asylum);
    // The partner is won: a second price of the same party would only cost points, and the chosen one says what it carries.
    expect(card(/Preis der CDU\/CSU.*Verteidigung/)).toHaveTextContent('Ändert heute an keiner Station etwas');
    expect(card(/Preis der CDU\/CSU.*Asyl/)).toHaveTextContent('Damit trägt es – mit Puffer');
    // An offer that buys an association's quiet would turn the partner: the card warns before the tap.
    const group = card(/Angebot an die Wirtschaftsverbände/);
    expect(group).toHaveTextContent('Dann scheitert es im Koalitionsausschuss');
    expect(group.querySelector('[data-effect]')).toHaveAttribute('data-effect', 'hurts');
  });

  it('say that a price brings the partner closer where no single one is enough', () => {
    const WEALTH_TAX = [{ kind: 'set_parameter' as const, institution: 'wealth_tax', parameter: 'ratePct', value: 1 }];
    const run = startIdea(quickGovernment(42), 'Ich möchte die Vermögensteuer wieder einführen.', WEALTH_TAX);
    useIdeaStore.setState({ ...EMPTY, run });
    renderWithI18n(<MajorityBuilder run={run} />);
    for (const price of screen.getAllByRole('button', { name: /^Preis der CDU\/CSU/ })) expect(price).toHaveTextContent(/rückt (deutlich |ein Stück )?näher – allein reicht es nicht/);
    expect(card(/Preis der Grünen/)).toHaveTextContent('Ändert heute an keiner Station etwas');
  });
});
