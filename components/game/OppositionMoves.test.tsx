import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import type { GameState } from '@/lib/types/game-state';
import { createInitialState } from '@/lib/game-engine/GameState';
import { GameLoop } from '@/lib/game-engine/GameLoop';
import { openingState } from '@/lib/game-engine/government';
import { governmentState } from '@/lib/game-engine/test-helpers';
import { findCard } from '@/lib/game-engine/action-availability';
import { debateForecasts, debateTopics } from '@/lib/game-data/opposition-cards';
import { formatForecast } from '@/lib/game-engine/world/forecast';
import { OppositionMoves } from './OppositionMoves';
import { DecidedCard } from './CampaignPanel';
import { WedgeOverlay } from './WedgeOverlay';

const opposition = (): GameState => {
  const state = new GameLoop().formOpposition(openingState(createInitialState(), 'GRUNE', 42));
  return { ...state, campaign: { ...state.campaign, pendingDilemma: null } };
};

describe('the opposition\'s moves at the top of the month\'s move (persona run 12)', () => {
  it('shows the chain to a coalition break and the three moves as big buttons, each with its lever', () => {
    const state = opposition();
    const onPlay = vi.fn();
    renderWithI18n(<OppositionMoves state={state} onPlay={onPlay} />);
    const panel = screen.getByRole('region', { name: 'Druck auf die Koalition' });
    const chain = within(panel).getByRole('list', { name: 'Der Weg zum Koalitionsbruch' });
    expect(chain).toHaveTextContent('SPD zufrieden');
    expect(chain).toHaveTextContent('Unter 45 kommt die CDU/CSU der SPD im Koalitionsausschuss entgegen.');
    expect(chain).toHaveTextContent(/Unter \d+ steigt die SPD aus: Die Regierung verliert ihre Mehrheit, es gibt Neuwahlen\./);
    // Where the offers lead (December 22): SPD, Greens and Left have no majority, so offers count little.
    expect(chain).toHaveTextContent('Andere Mehrheit: keine (SPD, Grüne, Linke und SSW: 270 von 316 nötigen Sitzen). Angebote verunsichern die SPD deshalb nur wenig; stärker wirken Anträge, gegen die sie stimmen muss.');
    const moves = within(panel).getByRole('list', { name: 'Deine Oppositionszüge' });
    expect(within(moves).getAllByRole('button')).toHaveLength(3);
    const offer = within(moves).getByRole('button', { name: 'Spielen: Gesprächsangebot an die SPD' });
    expect(offer).toHaveTextContent('Hebel: Angebote der Opposition');
    expect(offer).toHaveTextContent('Andere Mehrheit: keine (270 von 316 Sitzen)');
    fireEvent.click(offer);
    expect(onPlay).toHaveBeenCalledWith(expect.objectContaining({ id: 'opposition-offer' }));
  });

  it('opens the wedge builder from the wedge card when the cockpit offers it (December 14); the overlay tables the built motion', () => {
    const state = opposition();
    const onPlay = vi.fn();
    const onWedge = vi.fn();
    renderWithI18n(<OppositionMoves state={state} onPlay={onPlay} onWedge={onWedge} />);
    const build = screen.getByRole('button', { name: 'Spaltantrag bauen' });
    expect(build).toHaveTextContent('Im Baukasten: welcher Antrag, wie weit, wen du zur Fraktion schickst');
    fireEvent.click(build);
    expect(onWedge).toHaveBeenCalled();
    expect(onPlay).not.toHaveBeenCalled();
  });

  it('builds the motion in the overlay: two talks tip the SPD, and the tabled motion carries the talks', () => {
    const state = opposition();
    const onTable = vi.fn();
    const onClose = vi.fn();
    renderWithI18n(<WedgeOverlay state={state} onTable={onTable} onClose={onClose} />);
    expect(screen.getByRole('dialog', { name: 'Spaltantrag bauen' })).toBeInTheDocument();
    expect(screen.queryByText('So zählen die Punkte')).not.toBeInTheDocument();
    const talks = screen.getAllByRole('button', { name: /Gespräch mit der SPD-Fraktion/ });
    fireEvent.click(talks[0]);
    fireEvent.click(talks[1]);
    expect(screen.getAllByText('Wechselnde Mehrheit').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'Antrag stellen' }));
    expect(onTable).toHaveBeenCalledWith({ institution: 'minimum_wage', parameter: 'hourlyEur', value: 18.8 }, expect.arrayContaining([expect.any(String)]));
    expect(onTable.mock.calls[0][1]).toHaveLength(2);
    expect(onClose).toHaveBeenCalled();
  });

  it('closes the moves while a decision waits, says it once, and folds them away once the month\'s card is played', () => {
    const state = opposition();
    const { rerender } = renderWithI18n(<OppositionMoves state={{ ...state, campaign: { ...state.campaign, pendingDilemma: { instanceId: 'x', dilemmaId: 'y', round: 1 } as never } }} onPlay={vi.fn()} />);
    expect(screen.getByText('Erst die Entscheidung oben, dann dein Zug.')).toBeInTheDocument();
    for (const button of screen.getAllByRole('button')) expect(button).toBeDisabled();
    rerender(<OppositionMoves state={{ ...state, actionPlayed: true }} onPlay={vi.fn()} />);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(screen.getByRole('region', { name: 'Druck auf die Koalition' })).toHaveTextContent('Dein Zug für diesen Monat ist gespielt.');
  });

  // Persona quick check, December 23: a closed move's reason stood dimmed at the card's foot and named no month.
  it('says under a closed move\'s name why, and when it opens again', () => {
    const loop = new GameLoop();
    const base = opposition();
    const wedged = loop.resolveAction(base, findCard('opposition-wedge', base.world)!);
    const next = loop.advanceRound(wedged);
    renderWithI18n(<OppositionMoves state={{ ...next, campaign: { ...next.campaign, pendingDilemma: null } }} onPlay={vi.fn()} />);
    const moves = screen.getByRole('list', { name: 'Deine Oppositionszüge' });
    const wedge = within(moves).getAllByRole('button').find(button => /^Spielen: Spaltantrag: /.test(button.getAttribute('aria-label') ?? ''))!;
    expect(wedge).toBeDisabled();
    const reason = within(wedge).getByText(/liegt noch im Bundestag; abgestimmt wird zum Monatsende\.$/);
    expect(reason.previousElementSibling).toHaveTextContent(/^Spaltantrag: /);
    expect(reason).toHaveClass('text-warning');
    // The open moves stay open.
    expect(within(moves).getByRole('button', { name: 'Spielen: Gesprächsangebot an die SPD' })).toBeEnabled();
  });

  it('says right after a move what it sets off in the coalition: the vote today and the Koalitionszwang (quick checks 9–13)', () => {
    const base = opposition();
    const played = new GameLoop().resolveAction(base, findCard('opposition-wedge', base.world)!);
    renderWithI18n(<OppositionMoves state={played} onPlay={vi.fn()} />);
    const list = screen.getByRole('list', { name: 'Was dein Zug auslöst' });
    expect(list).toHaveTextContent(/Abstimmung Ende (dieses Monats|\S+ \d{4}): heute abgelehnt/);
    expect(list).toHaveTextContent('Die SPD will den Antrag. Stimmt die SPD trotzdem mit der CDU/CSU dagegen (Koalitionszwang), merkt sie sich das');
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(screen.getByRole('region', { name: 'Druck auf die Koalition' })).toHaveTextContent('Andere Mehrheit: keine');
  });

  // Persona quick check, December 23: „Wenn ich einen Antrag stelle, will ich direkt sehen, wie SPD, Union oder Medien
  // reagieren“ (Selin). The voices a motion draws this month, by the persons' own rule, with their faces.
  it('shows who speaks up on the motion right after it is tabled, and who crosses their party\'s line', () => {
    const base = opposition();
    const played = new GameLoop().resolveAction(base, findCard('opposition-wedge', base.world)!);
    renderWithI18n(<OppositionMoves state={played} onPlay={vi.fn()} />);
    const voices = screen.getByRole('list', { name: 'Wer sich meldet' });
    const items = within(voices).getAllByRole('listitem');
    expect(items.length).toBeGreaterThan(0);
    const becker = items.find(item => /Torsten Becker/.test(item.textContent ?? ''))!;
    expect(becker).toHaveTextContent('Torsten Becker');
    expect(becker).toHaveTextContent('Torsten Becker · SPDBundesminister der Verteidigung');
    expect(becker).toHaveTextContent('wirbt für deinen Antrag – gegen die Linie der SPD');
    expect(items.find(item => /Jana Lehmann/.test(item.textContent ?? ''))).toHaveTextContent('wirbt für deinen Antrag');
    // A forecast, said as one: the month decides who really speaks.
    expect(screen.getByText('Wer sich nach heutigem Stand meldet')).toBeInTheDocument();
  });

  // Selin's quick check, December 23: „Wenn ich einen Antrag stelle, will ich direkt sehen, wie SPD, Union oder Medien
  // reagieren.“ After a debate the papers' headlines stand at once, and who answers next month has a face.
  it('shows how the papers print a debate right away, and who answers it, with a face', () => {
    const base = opposition();
    const played = new GameLoop().resolveAction(base, findCard('opposition-debate', base.world)!);
    renderWithI18n(<OppositionMoves state={played} onPlay={vi.fn()} />);
    const papers = within(screen.getByRole('list', { name: 'So berichten die Zeitungen' })).getAllByRole('listitem');
    expect(papers.map(paper => paper.textContent)).toEqual([
      expect.stringMatching(/^BILDKLIMA-[A-ZÄÖÜ]+! Grüne stellen die Regierung beim Klima zur Rede$/),
      expect.stringMatching(/^taz.+: Grüne stellen die Regierung beim Klima zur Rede$/),
      expect.stringMatching(/^FAZ(Viel Lärm um wenig|Wohlfeile Kritik|Durchsichtig): Grüne stellen die Regierung beim Klima zur Rede$/),
    ]);
    const answer = screen.getByRole('group', { name: 'Wer antwortet' });
    expect(answer).toHaveTextContent('Konrad Berger · CDU/CSU');
    expect(answer).toHaveTextContent('Vorsitzender der CDU');
    expect(answer).toHaveTextContent('Die CDU/CSU wird nächsten Monat zurückschlagen.');
    // Said once: with the face, not again among the consequences.
    expect(screen.getByRole('list', { name: 'Was dein Zug auslöst' })).not.toHaveTextContent('Wer antwortet');
  });

  it('gives the SPD\'s answer to an offer its leader\'s face; an offer behind closed doors makes no headline', () => {
    const base = opposition();
    const played = new GameLoop().resolveAction(base, findCard('opposition-offer', base.world)!);
    renderWithI18n(<OppositionMoves state={played} onPlay={vi.fn()} />);
    const answer = screen.getByRole('group', { name: 'Wer antwortet' });
    expect(answer).toHaveTextContent('Stefan Lorenz · SPD');
    expect(answer).toHaveTextContent('Die SPD wird nächsten Monat antworten, nach heutigem Stand mit einem Nein');
    expect(screen.queryByRole('list', { name: 'So berichten die Zeitungen' })).not.toBeInTheDocument();
  });

  it('says why a weak SPD holds on longer: an early election would cost it seats (G13, December 22)', () => {
    const state = opposition();
    // A fifth of the SPD's voters gone to the Union (all eight parties' polls, scaled to 100).
    const polls: Record<string, number> = { CDU: 31.8, AFD: 20.8, SPD: 13.1, GRUNE: 11.6, LINKE: 8.8, BSW: 4.4, FDP: 4.3, SSW: 0.2 };
    const total = Object.values(polls).reduce((sum, value) => sum + value, 0);
    const world = { ...state.world!, variables: { ...state.world!.variables, ...Object.fromEntries(Object.entries(polls).map(([party, value]) => [`poll.${party}`, value * 100 / total])) } };
    renderWithI18n(<OppositionMoves state={{ ...state, world }} onPlay={vi.fn()} />);
    const chain = screen.getByRole('list', { name: 'Der Weg zum Koalitionsbruch' });
    expect(chain).toHaveTextContent('Unter 14 steigt die SPD aus: Die Regierung verliert ihre Mehrheit, es gibt Neuwahlen. Die SPD hält mehr aus als sonst (sonst ginge sie unter 20): Eine Neuwahl kostete sie nach heutigen Umfragen 24 ihrer 120 Sitze.');
  });

  it('says after an offer once where it leads: no other majority, so it counts little (December 22)', () => {
    const base = opposition();
    const played = new GameLoop().resolveAction(base, findCard('opposition-offer', base.world)!);
    renderWithI18n(<OppositionMoves state={played} onPlay={vi.fn()} />);
    const list = screen.getByRole('list', { name: 'Was dein Zug auslöst' });
    expect(list).toHaveTextContent('Die SPD sieht kaum einen Ausweg. Eine andere Mehrheit gibt es nicht: SPD, Grüne, Linke und SSW kämen auf 270 von 316 nötigen Sitzen, auch nach heutigen Umfragen reicht es nicht. Das Angebot verunsichert die SPD deshalb nur wenig.');
    // The break chain below does not repeat it.
    expect(screen.getByRole('region', { name: 'Druck auf die Koalition' })).not.toHaveTextContent('Andere Mehrheit: keine');
  });

  it('puts the advisers\' forecast on the moves before they are played (December 7), and after a move on the gauges (December 23)', async () => {
    const base = opposition();
    // Plain render: the i18n wrapper's rerender would mount the panel anew and lose the forecast it holds.
    const { rerender } = render(<OppositionMoves state={base} onPlay={vi.fn()} />);
    expect((await screen.findAllByText(/^Gewinn und Preis für \d+ Monate/, {}, { timeout: 15_000 })).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('region', { name: 'Druck auf die Koalition' })).toHaveTextContent(/Druck auf die Koalition \+/);
    expect(screen.queryByTestId('gauge-push')).not.toBeInTheDocument();
    // Jonas's quick check: „ob die SPD daran wirklich zerschellt oder nur kurz murrt“. After the wedge the gauges show
    // how far it pushes the SPD and the coalition by the same forecast; the chips keep only the rest.
    const played = new GameLoop().resolveAction(base, findCard('opposition-wedge', base.world)!);
    rerender(<OppositionMoves state={played} onPlay={vi.fn()} />);
    const chain = screen.getByRole('list', { name: 'Der Weg zum Koalitionsbruch' });
    expect(chain).toHaveTextContent('Dein Zug: etwa ein Fünftel des Wegs bis zur Schwelle (−1,7 in 6 Monaten, Prognose).');
    expect(chain).toHaveTextContent('Dein Zug: etwa ein Zehntel des Wegs bis zur Schwelle (−2,3 in 6 Monaten, Prognose).');
    expect(within(chain).getAllByTestId('gauge-push')).toHaveLength(2);
    // Ten pips for the way to each line: a fifth lights two, a tenth one.
    expect(within(chain).getAllByTestId('gauge-way').map(pips => pips.dataset.lit)).toEqual(['2', '1']);
    const after = screen.getByRole('list', { name: 'Was dein Zug auslöst' }).parentElement!;
    expect(after).toHaveTextContent('Parteibasis +0,5');
    expect(after).not.toHaveTextContent('Druck auf die Koalition +');
    expect(after).not.toHaveTextContent('Unmut der SPD');
  }, 30_000);

  it('lets the player pick the debate\'s topic among the sorest few, each with its own gain and price (December 23)', async () => {
    const base = opposition();
    const topics = debateTopics(base.world);
    const forecasts = debateForecasts(base.world!);
    const onDebate = vi.fn();
    const { rerender } = render(<OppositionMoves state={base} onPlay={vi.fn()} onDebate={onDebate} />);
    const radios = () => within(screen.getByRole('radiogroup', { name: 'Thema der Aktuellen Stunde' })).getAllByRole('radio');
    expect(radios().map(radio => radio.textContent)).toEqual(topics.map(topic => topic.label));
    expect(radios()[0]).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(radios()[1]);
    expect(radios()[1]).toHaveAttribute('aria-checked', 'true');
    const card = screen.getByRole('button', { name: `Spielen: Aktuelle Stunde: ${topics[1].label}` });
    expect(card).toHaveTextContent('Streit mit der CDU/CSU');
    expect(card).not.toHaveTextContent('Thema:');
    // The topic's own forecast, not the card's: its gain and its price.
    const own = formatForecast(forecasts[1].items);
    const price = own.filter(chip => chip.includes('−')).sort((a, b) => Number(b.match(/[\d,]+/)![0].replace(',', '.')) - Number(a.match(/[\d,]+/)![0].replace(',', '.')))[0];
    expect(price).toBeDefined();
    expect(await within(card.parentElement!).findByText(price, {}, { timeout: 15_000 })).toBeInTheDocument();
    fireEvent.click(card);
    expect(onDebate).toHaveBeenCalledWith(topics[1].issue);
    // After it, the box says what this topic sets off, by its own forecast.
    rerender(<OppositionMoves state={new GameLoop().holdDebate(base, topics[1].issue)} onPlay={vi.fn()} onDebate={onDebate} />);
    const after = screen.getByRole('list', { name: 'Was dein Zug auslöst' }).parentElement!;
    expect(after).toHaveTextContent(price);
    expect(screen.queryByRole('radiogroup', { name: 'Thema der Aktuellen Stunde' })).not.toBeInTheDocument();
  }, 30_000);

  it('keeps the debate on its own topic where no topic can be picked', () => {
    render(<OppositionMoves state={opposition()} onPlay={vi.fn()} />);
    expect(screen.queryByRole('radiogroup', { name: 'Thema der Aktuellen Stunde' })).not.toBeInTheDocument();
  });

  it('is not there for a government', () => {
    const { container } = renderWithI18n(<OppositionMoves state={governmentState(4, 4)} onPlay={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('says after a situation decision where the coalition stands and leads to the open move (quick check 15)', () => {
    const state = opposition();
    const onToMove = vi.fn();
    const decided = { round: state.round.number, title: 'Die Linke beantragt: Vermögensteuer', choiceTitle: 'Gemeinsam mit der Linken zustimmen', outlook: [], estimate: [] };
    renderWithI18n(<DecidedCard decided={decided} world={state.world} onToMove={onToMove} />);
    const now = screen.getByLabelText('Die Koalition jetzt');
    expect(now).toHaveTextContent(/Sie hält mit \d+ von 100, unter \d+ steigt die SPD aus\. SPD zufrieden: \d+ von 100\./);
    expect(screen.getByText(/Eine einzelne Abstimmung bewegt die Koalition wenig/)).toBeInTheDocument();
    fireEvent.click(within(now).getByRole('button', { name: /Jetzt Druck machen/ }));
    expect(onToMove).toHaveBeenCalled();
  });

  it('adds no coalition line for a government', () => {
    const decided = { round: 1, title: 'x', choiceTitle: 'y', outlook: [], estimate: [] };
    renderWithI18n(<DecidedCard decided={decided} world={governmentState(4, 4).world} />);
    expect(screen.queryByLabelText('Die Koalition jetzt')).toBeNull();
    expect(screen.getByText('Kaum messbare Wirkung erwartet.')).toBeInTheDocument();
  });
});
