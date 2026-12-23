import { describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { fireEvent, screen, within } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import { governmentState } from '@/lib/game-engine/test-helpers';
import { stepWorld } from '@/lib/game-engine/world/engine';
import { pressItems, responders, tryStatement } from '@/lib/game-engine/press-screen';
import { assign } from '@/lib/game-engine/world/people';
import { PresseScreen } from './PresseScreen';

describe('the press screen (concept art round 5, "Was über dich berichtet wird")', () => {
  it('shows the theme of the week and the stories as front pages, with every outlet on the tone line', () => {
    const world = stepWorld(governmentState(2, 4).world!);
    renderWithI18n(<PresseScreen world={world} actions={{ onAssign: vi.fn(), onOwnMove: vi.fn() }} />);
    expect(screen.getByRole('heading', { name: 'Was über dich berichtet wird' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Thema der Woche' })).toBeInTheDocument();
    const first = pressItems(world)[0];
    const front = () => within(screen.getByRole('list', { name: 'Titelseiten' })).getAllByRole('listitem').find(card => card.getAttribute('aria-current'))!;
    expect(front()).toHaveTextContent(first.headline ?? first.lead.headline);
    // Every outlet stands on the line; a tap opens its paper with its own headline.
    const line = screen.getByRole('list', { name: 'Ton der Medien zu dieser Meldung' });
    for (const reading of first.readings) {
      fireEvent.click(within(line).getByRole('button', { name: new RegExp(`^${reading.name},`) }));
      expect(front()).toHaveTextContent(reading.headline);
    }
    fireEvent.click(screen.getByRole('radio', { name: 'Insgesamt' }));
    expect(within(screen.getByRole('list', { name: 'Ton der Medien gegenüber deiner Seite' })).getAllByRole('listitem')).toHaveLength(5);
  });

  it('tries a statement on the front page before it is made, and brings the new story to the front', () => {
    const world = stepWorld(governmentState(2, 4).world!);
    const before = JSON.stringify(world);
    const story = pressItems(world).find(entry => entry.issue && responders(world, entry.issue).voice)!;
    const { voice } = responders(world, story.issue!);
    const onAssign = vi.fn();
    const actions = { onAssign, onOwnMove: vi.fn() };
    const Game = () => {
      const [current, setCurrent] = useState(world);
      return <PresseScreen world={current} actions={{ ...actions, onAssign: (person, task) => { onAssign(person, task); setCurrent(assign(current, person, task)); } }} />;
    };
    renderWithI18n(<Game />);
    const cards = () => within(screen.getByRole('list', { name: 'Titelseiten' })).getAllByRole('listitem');
    const front = () => cards().find(card => card.getAttribute('aria-current'))!;
    fireEvent.click(cards()[pressItems(world).findIndex(entry => entry.id === story.id)]);
    const reaction = screen.getByRole('region', { name: 'Reaktion' });
    fireEvent.click(within(reaction).getByRole('button', { name: new RegExp(`^${voice!.person.name},`) }));
    const echo = tryStatement(world, voice!.person.id, story.issue!, 'sharpen')!;
    fireEvent.click(within(reaction).getByRole('radio', { name: 'Zuspitzen' }));
    expect(front()).toHaveTextContent(echo.find(reading => reading.id === story.lead.id)!.headline);
    expect(front()).toHaveTextContent('Entwurf');
    // Back: today's paper again. Nothing was said, and the world is untouched.
    fireEvent.click(within(reaction).getByRole('button', { name: 'Zurück' }));
    expect(front()).toHaveTextContent(story.headline ?? story.lead.headline);
    expect(onAssign).not.toHaveBeenCalled();
    expect(JSON.stringify(world)).toBe(before);
    fireEvent.click(within(reaction).getByRole('button', { name: new RegExp(`^${voice!.person.name},`) }));
    fireEvent.click(within(reaction).getByRole('radio', { name: 'Zuspitzen' }));
    fireEvent.click(within(reaction).getByRole('button', { name: 'Abschicken' }));
    expect(onAssign).toHaveBeenCalledWith(voice!.person.id, { kind: 'statement', issue: story.issue, line: 'sharpen' });
    // What was tried is what the papers write.
    expect(echo.map(reading => reading.headline)).toContain(within(front()).getByText(/./, { selector: 'p.font-serif, p.font-extrabold' }).textContent);
  });

  it('runs the TV interview: three questions, a line or an own answer each, then one appearance and a move for the Game Master', () => {
    const world = governmentState(2, 4).world!;
    const onAssign = vi.fn();
    const onOwnMove = vi.fn();
    renderWithI18n(<PresseScreen world={world} actions={{ onAssign, onOwnMove }} />);
    fireEvent.click(within(screen.getByRole('region', { name: 'Anfragen' })).getAllByRole('button', { name: /ins Studio/ }).find(button => !(button as HTMLButtonElement).disabled)!);
    const show = screen.getByRole('dialog', { name: /Klartext um zehn: Interview mit/ });
    expect(within(show).getByText(/Frage 1 von 3/)).toBeInTheDocument();
    expect(within(show).getByRole('complementary', { name: 'Notiz' })).toHaveTextContent('Notiz von');
    fireEvent.click(within(show).getByRole('button', { name: /^01\s*Kurs halten/ }));
    fireEvent.click(within(show).getByRole('button', { name: /^02\s*Brücke zu/ }));
    fireEvent.click(within(show).getByRole('button', { name: /Eigene Antwort/ }));
    fireEvent.change(within(show).getByLabelText('Eigene Antwort'), { target: { value: 'Wir laden alle an einen Tisch.' } });
    fireEvent.click(within(show).getByRole('button', { name: 'So antworten' }));
    expect(within(show).getByRole('region', { name: 'Sendung vorbei' })).toHaveTextContent('Brücke zu');
    fireEvent.click(within(show).getByRole('button', { name: 'Abschließen' }));
    expect(onAssign).toHaveBeenCalledTimes(1);
    const [, task] = onAssign.mock.calls[0];
    expect(task.kind).toBe('appearance');
    expect(task.answers.map((answer: { line: string }) => answer.line)).toEqual(['course', 'bridge']);
    expect(onOwnMove).toHaveBeenCalledWith(expect.stringContaining('„Wir laden alle an einen Tisch.“'));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  // Phone check, December 22: while a decision of the month waited, a statement did nothing and the studio took a whole
  // interview and dropped it. Now both say why they wait.
  it('says why statements and the studio wait while a decision of the month is open', () => {
    const world = stepWorld(governmentState(2, 4).world!);
    const onAssign = vi.fn();
    const blocked = 'Erst entscheidest du: „Streit um die Rente“ – die Karte steht oben im Monat.';
    renderWithI18n(<PresseScreen world={world} actions={{ onAssign, onOwnMove: vi.fn(), blocked }} />);
    const requests = screen.getByRole('region', { name: 'Anfragen' });
    for (const guest of within(requests).getAllByRole('button', { name: /ins Studio/ })) expect(guest).toBeDisabled();
    expect(requests).toHaveTextContent(blocked);
    const reaction = screen.getByRole('region', { name: 'Reaktion' });
    expect(reaction).toHaveTextContent('Erst entscheidest du');
    const voices = within(reaction).getAllByRole('button').filter(button => button.hasAttribute('aria-pressed'));
    expect(voices.length).toBeGreaterThan(0);
    for (const voice of voices) expect(voice).toBeDisabled();
    expect(onAssign).not.toHaveBeenCalled();
  });
});
