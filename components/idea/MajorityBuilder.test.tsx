import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import { useIdeaStore } from '@/lib/store/ideaStore';
import { dailyChallenge } from '@/lib/game-engine/daily';
import { startIdea } from '@/lib/game-engine/idea';
import { quickGovernment } from '@/lib/game-engine/quick-start';
import { adoptBuilderAhead, bestBoard, offersFor, prepareBuilder, talksFor } from '@/lib/game-engine/majority';
import { IDEA_EXAMPLES } from '@/lib/game-data/idea-examples';
import { DAILY_IDEAS } from '@/lib/game-data/daily-challenges';
import { MajorityBuilder } from './MajorityBuilder';

// Whether an engine worker takes the day's search (jsdom has none): the builder asks, the test answers.
const prepare = vi.hoisted(() => ({ worker: false, asked: [] as number[] }));
vi.mock('@/lib/idea-prepare', async importOriginal => {
  const actual = await importOriginal<typeof import('@/lib/idea-prepare')>();
  return { ...actual, searchDailyBest: (number: number) => { prepare.asked.push(number); return prepare.worker || actual.searchDailyBest(number); } };
});

const EMPTY = { open: true, phase: 'routes' as const, run: null, reading: null, busy: null, pending: null, problem: null, unruled: null, paused: false, narrations: {}, narrating: null, epilogue: null, plan: null, daily: null };

// Persona run, December 22, 2026: "Einbringen" searched every package first, some three seconds of boards for the
// wealth tax, and the phone froze. Only the daily's result uses the best package.
describe('the best package behind the builder', () => {
  beforeEach(() => {
    useIdeaStore.setState(EMPTY);
    prepare.worker = false;
    prepare.asked = [];
  });

  it('is searched for the daily in slices while the player builds, and kept with the plan', async () => {
    useIdeaStore.getState().startDaily(dailyChallenge(1));
    const run = useIdeaStore.getState().run!;
    const world = run.state.world!;
    const best = bestBoard(world, run.changes, offersFor(world, run.changes), talksFor(world, run.changes))!;
    renderWithI18n(<MajorityBuilder run={run} />);
    // The search runs in slices after the screen renders; a tap before its end finishes the rest. The day's idea as it
    // stands fails in the coalition committee: the bar's button sets what carries it, and the package goes in anyway.
    await new Promise(resolve => setTimeout(resolve, 30));
    fireEvent.click(screen.getByRole('button', { name: 'Trotzdem einbringen' }));
    expect(useIdeaStore.getState().plan?.best).toEqual({ score: best.score.total, share: best.share, offers: best.offers, chance: best.chance, talks: best.talks });
    // It asked for the engine worker first: none runs here.
    expect(prepare.asked).toEqual([1]);
  });

  it('is left to the engine worker where one runs: "Einbringen" finishes no search on this thread (December 23, 2026)', async () => {
    prepare.worker = true;
    useIdeaStore.getState().startDaily(dailyChallenge(1));
    const run = useIdeaStore.getState().run!;
    renderWithI18n(<MajorityBuilder run={run} />);
    await new Promise(resolve => setTimeout(resolve, 30));
    fireEvent.click(screen.getByRole('button', { name: 'Trotzdem einbringen' }));
    expect(prepare.asked).toEqual([1]);
    // The package went in at once; the result card takes the worker's best once it is found.
    expect(useIdeaStore.getState().plan).toMatchObject({ best: null, daily: { number: 1 } });
  });

  it('is not searched for an idea of the player\'s own', () => {
    const idea = IDEA_EXAMPLES[1];
    const run = startIdea(quickGovernment(42), idea.text, idea.changes);
    useIdeaStore.setState({ ...EMPTY, run });
    renderWithI18n(<MajorityBuilder run={run} />);
    fireEvent.click(screen.getByRole('button', { name: 'Trotzdem einbringen' }));
    const plan = useIdeaStore.getState().plan;
    expect(plan).not.toBeNull();
    expect(plan!.best).toBeNull();
    expect(prepare.asked).toEqual([]);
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

// Persona quick check, December 23, 2026: the office's package for the wealth tax doubled the defence budget and cost
// the Bund about 93 bn € a year; nothing said so before „Beschlossen“ (vision 3, meaningful agency).
describe('where the track leads', () => {
  beforeEach(() => useIdeaStore.setState(EMPTY));
  const WEALTH_TAX = [{ kind: 'set_parameter' as const, institution: 'wealth_tax', parameter: 'ratePct', value: 1 }];

  it('says what the package would do once it works, and every concession\'s cost lands there', () => {
    const run = startIdea(quickGovernment(42), 'Ich möchte die Vermögensteuer wieder einführen.', WEALTH_TAX);
    useIdeaStore.setState({ ...EMPTY, run });
    renderWithI18n(<MajorityBuilder run={run} />);
    const effects = screen.getByRole('group', { name: 'Was dein Paket bewirkt' });
    expect(screen.getByRole('region', { name: /^Der Weg/ })).toContainElement(effects);
    expect(effects).toHaveTextContent(/Wenn es voll wirkt/);
    expect(effects).toHaveTextContent(/Länderhaushalte\s*bringt 11 Mrd\. € im Jahr/);
    expect(effects).toHaveTextContent(/Selbstständige & Mittelstand\s*−116 € im Monat/);
    expect(effects).toHaveTextContent('Voll wirksam rund ein Jahr nach dem Beschluss. Gerechnet mit den Zahlen von heute.');
    expect(effects).not.toHaveTextContent('Bundeshaushalt');
    // Doubling the defence budget for the Union: the Bund's bill stands where the track leads.
    fireEvent.click(screen.getByRole('button', { name: /Preis der CDU\/CSU.*Verteidigung/ }));
    expect(effects).toHaveTextContent(/Bundeshaushalt\s*kostet \d+ Mrd\. € im Jahr/);
    // Every household group, one tap deeper, for the package on screen.
    const more = within(effects).getByText('Alle Wirkungen, wer gewinnt, wer zahlt').closest('details')!;
    expect(within(more).getAllByRole('listitem').length).toBeGreaterThan(1);
    expect(more).toHaveTextContent('Euro pro Haushalt und Monat');
  });
});

// Persona quick check, December 23, 2026: a package that failed for certain offered „Einbringen“ in the bar while the
// gate's remedy stood out of view; both players brought it in, lost, and looped through defeats.
describe('the bar beneath the builder', () => {
  beforeEach(() => useIdeaStore.setState(EMPTY));
  const MINIMUM_WAGE = [{ kind: 'set_parameter' as const, institution: 'minimum_wage', parameter: 'hourlyEur', value: 15 }];

  it('offers what carries a package that fails for certain, one tap away, and bringing it in anyway as a quiet second tap', () => {
    const run = startIdea(quickGovernment(42), 'Ich möchte den Mindestlohn auf 15 Euro erhöhen.', MINIMUM_WAGE);
    useIdeaStore.setState({ ...EMPTY, run });
    renderWithI18n(<MajorityBuilder run={run} />);
    const bar = screen.getByRole('region', { name: 'Dein Paket' });
    expect(bar).toHaveTextContent('Scheitert im Koalitionsausschuss');
    expect(bar).toHaveTextContent('Was hilft: Preis der CDU/CSU – Asyl- und Grenzpolitik · 95 Punkte');
    expect(within(bar).queryByRole('button', { name: 'Einbringen' })).toBeNull();
    expect(within(bar).getByRole('button', { name: 'Trotzdem einbringen' })).toBeEnabled();
    // The bar's button sets the gate's remedy: the card is chosen, the package carries, and the bar's button puts it in.
    fireEvent.click(within(bar).getByRole('button', { name: 'Übernehmen' }));
    expect(screen.getByRole('button', { name: /Preis der CDU\/CSU.*Asyl/ })).toHaveAttribute('aria-pressed', 'true');
    expect(bar).toHaveTextContent(/Trägt heute/);
    expect(bar).toHaveTextContent('95 Punkte, wenn es so Gesetz wird');
    expect(within(bar).queryByRole('button', { name: 'Übernehmen' })).toBeNull();
    fireEvent.click(within(bar).getByRole('button', { name: 'Einbringen' }));
    expect(useIdeaStore.getState().run!.proposals).toHaveLength(1);
  });

  it('holds a lever that would not carry for certain while the office searches, and then offers the package worth more (persona quick check after PR 112)', async () => {
    // The pension level: the best single lever keeps a quarter of the idea at a long shot; two concessions carry all of it.
    const pension = DAILY_IDEAS.find(entry => entry.id === 'pension-level')!;
    const run = startIdea(quickGovernment(42), pension.text, pension.changes);
    useIdeaStore.setState({ ...EMPTY, run });
    renderWithI18n(<MajorityBuilder run={run} />);
    const bar = screen.getByRole('region', { name: 'Dein Paket' });
    expect(bar).toHaveTextContent('Deine Büroleiterin sucht ein Paket …');
    expect(within(bar).getByRole('button', { name: 'Übernehmen' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: '25 % nehmen' })).toBeNull();
    expect(await within(bar).findByText(/^das Paket deiner Büroleiterin/, {}, { timeout: 10_000 })).toBeInTheDocument();
    expect(bar).toHaveTextContent('Was hilft: das Paket deiner Büroleiterin · 75 Punkte');
    fireEvent.click(within(bar).getByRole('button', { name: 'Übernehmen' }));
    expect(bar).toHaveTextContent(/Trägt heute/);
    expect(bar).toHaveTextContent('75 Punkte, wenn es so Gesetz wird');
    expect(screen.getByRole('radio', { name: '100 %' })).toHaveAttribute('aria-checked', 'true');
  }, 20_000);

  it('names the office\'s package at once where the engine worker found it ahead (December 23, 2026)', () => {
    const pension = DAILY_IDEAS.find(entry => entry.id === 'pension-level')!;
    const run = startIdea(quickGovernment(42), pension.text, pension.changes);
    adoptBuilderAhead(run.state.world!, prepareBuilder(run, { carrier: true })!);
    useIdeaStore.setState({ ...EMPTY, run });
    renderWithI18n(<MajorityBuilder run={run} />);
    const bar = screen.getByRole('region', { name: 'Dein Paket' });
    expect(bar).not.toHaveTextContent('sucht');
    expect(bar).toHaveTextContent('Was hilft: das Paket deiner Büroleiterin · 75 Punkte');
    expect(within(bar).getByRole('button', { name: 'Übernehmen' })).toBeEnabled();
  });

  it('puts a package that fails in when the player wants the defeat', () => {
    const run = startIdea(quickGovernment(42), 'Ich möchte den Mindestlohn auf 15 Euro erhöhen.', MINIMUM_WAGE);
    useIdeaStore.setState({ ...EMPTY, run });
    renderWithI18n(<MajorityBuilder run={run} />);
    fireEvent.click(within(screen.getByRole('region', { name: 'Dein Paket' })).getByRole('button', { name: 'Trotzdem einbringen' }));
    const after = useIdeaStore.getState().run!;
    expect(after.proposals).toHaveLength(1);
    expect(after.decisions.at(-1)?.label).toMatch(/^Dein Paket: 100 % deiner Idee/);
  });
});

// Persona quick check after PR 112: the Bundesrat's row opened beneath the bar at the foot of the screen, and the tap
// seemed to do nothing.
describe('a gate opened for its reasons', () => {
  const scroll = vi.fn();
  beforeEach(() => { useIdeaStore.setState(EMPTY); Element.prototype.scrollIntoView = scroll; });
  afterEach(() => { scroll.mockReset(); delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView; });

  it('comes into view above the bar', () => {
    const run = startIdea(quickGovernment(42), 'Ich möchte den Mindestlohn auf 15 Euro erhöhen.', [{ kind: 'set_parameter', institution: 'minimum_wage', parameter: 'hourlyEur', value: 15 }]);
    useIdeaStore.setState({ ...EMPTY, run });
    renderWithI18n(<MajorityBuilder run={run} />);
    const gate = screen.getByRole('button', { name: /^Koalitionsausschuss/ });
    expect(gate).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(gate);
    expect(gate).toHaveAttribute('aria-expanded', 'true');
    expect(scroll).toHaveBeenCalledWith({ block: 'nearest', behavior: 'smooth' });
    const reasons = scroll.mock.contexts.at(-1) as HTMLElement;
    expect(reasons.tagName).toBe('UL');
    expect(reasons.className).toContain('scroll-mb-40');
  });
});
