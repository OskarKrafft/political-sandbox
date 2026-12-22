import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import { governmentState } from '@/lib/game-engine/test-helpers';
import { stepWorld } from '@/lib/game-engine/world/engine';
import { pressItems } from '@/lib/game-engine/press-screen';
import { PresseScreen } from './PresseScreen';

describe('the press screen (concept art round 5, "Was über dich berichtet wird")', () => {
  it('shows the theme of the week, the stories with every outlet and a statement as a reaction', () => {
    const world = stepWorld(governmentState(2, 4).world!);
    const onAssign = vi.fn();
    const onOwnMove = vi.fn();
    renderWithI18n(<PresseScreen world={world} actions={{ onAssign, onOwnMove }} />);
    expect(screen.getByRole('heading', { name: 'Was über dich berichtet wird' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Thema der Woche' })).toBeInTheDocument();
    expect(within(screen.getByRole('list', { name: 'Ton der Medien gegenüber deiner Seite' })).getAllByRole('listitem')).toHaveLength(5);
    const stories = screen.getByRole('region', { name: 'Schlagzeilen' });
    // The first story is open: its headline in the lead outlet's voice, then how the other papers title it.
    const first = pressItems(world)[0];
    expect(within(stories).getByText(first.headline ?? first.lead.headline, { selector: 'p' })).toBeInTheDocument();
    expect(within(stories).getByText('So titeln die anderen')).toBeInTheDocument();
    for (const reading of first.readings.filter(entry => entry.id !== first.lead.id)) expect(within(stories).getAllByText(reading.headline).length).toBeGreaterThan(0);
    const statement = within(stories).queryByRole('button', { name: /^01\s*Statement/ });
    if (statement && !(statement as HTMLButtonElement).disabled) {
      fireEvent.click(statement);
      expect(onAssign).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ kind: 'statement', line: 'course' }));
    }
    fireEvent.click(within(stories).getByRole('button', { name: /^03\s*Nicht reagieren/ }));
    expect(within(stories).queryByRole('button', { name: /^03\s*Nicht reagieren/ })).toBeNull();
  });

  it('runs the TV interview: three questions, a line or an own answer each, then one appearance and a move for the Game Master', () => {
    const world = governmentState(2, 4).world!;
    const onAssign = vi.fn();
    const onOwnMove = vi.fn();
    renderWithI18n(<PresseScreen world={world} actions={{ onAssign, onOwnMove }} />);
    fireEvent.click(within(screen.getByRole('region', { name: 'Anfragen' })).getByRole('button', { name: 'Zusagen' }));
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
    expect(within(requests).getByRole('button', { name: 'Zusagen' })).toBeDisabled();
    expect(requests).toHaveTextContent(blocked);
    const stories = screen.getByRole('region', { name: 'Schlagzeilen' });
    const statement = within(stories).queryByRole('button', { name: /^01\s*Statement/ });
    if (statement) {
      expect(statement).toBeDisabled();
      expect(statement).toHaveTextContent('Erst entscheidest du');
    }
    expect(onAssign).not.toHaveBeenCalled();
  });
});
