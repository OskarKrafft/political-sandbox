import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import { OPENING_IDEAS } from '@/lib/game-data/opening-ideas';
import { LandingPage } from './LandingPage';

// The test renders the English page; the ideas and the parties' names stay German.
describe('the start page', () => {
  beforeEach(() => localStorage.clear());

  it('puts an idea to the vote and leads into the game with what is missing', () => {
    const idea = vi.fn();
    renderWithI18n(<LandingPage onStartGame={vi.fn()} onStartIdea={idea} />);
    expect(screen.getByLabelText('Your idea')).toHaveValue('Eine Vermögensteuer einführen');
    // Nothing is told before the visitor calls the vote.
    expect(screen.queryByText(/votes short/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Call the vote' }));
    expect(idea).not.toHaveBeenCalled();
    expect(screen.getByText('46 votes short.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Go and get them' }));
    expect(idea).toHaveBeenCalledWith(OPENING_IDEAS[0].text, OPENING_IDEAS[0].changes);
  });

  it('turns to the next idea, votes again and says when it carries', () => {
    renderWithI18n(<LandingPage onStartGame={vi.fn()} onStartIdea={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Call the vote' }));
    fireEvent.click(screen.getByRole('button', { name: 'Next idea' }));
    expect(screen.getByLabelText('Your idea')).toHaveValue('Kohleausstieg 2030');
    expect(screen.getByText('Enough in the Bundestag.')).toBeInTheDocument();
    // The groups stand under the side they vote for.
    expect(screen.getByText('Abstain').closest('div')).toHaveTextContent(/Linke 64/);
    fireEvent.click(screen.getByRole('button', { name: 'Previous idea' }));
    fireEvent.click(screen.getByRole('button', { name: 'Previous idea' }));
    expect(screen.getByLabelText('Your idea')).toHaveValue('Sperrklausel auf 3 Prozent');
    expect(screen.getByText('195 votes short.')).toBeInTheDocument();
  });

  it('lets the visitor push the members to the vote and back to their seats', () => {
    renderWithI18n(<LandingPage onStartGame={vi.fn()} onStartIdea={vi.fn()} />);
    const handle = screen.getByRole('slider', { name: 'Move the members between their seats and the vote' });
    fireEvent.change(handle, { target: { value: '600' } });
    expect(screen.queryByText(/votes short/)).toBeNull();
    fireEvent.change(handle, { target: { value: '1000' } });
    expect(screen.getByText('46 votes short.')).toBeInTheDocument();
    fireEvent.change(handle, { target: { value: '0' } });
    expect(screen.queryByText(/votes short/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Call the vote' })).toBeInTheDocument();
  });

  it('takes the player\'s own words, and claims no vote on them', () => {
    const idea = vi.fn();
    renderWithI18n(<LandingPage onStartGame={vi.fn()} onStartIdea={idea} />);
    fireEvent.change(screen.getByLabelText('Your idea'), { target: { value: 'Wahlalter auf 16 senken' } });
    expect(screen.queryByText(/votes short/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Play it through' }));
    expect(idea).toHaveBeenCalledWith('Wahlalter auf 16 senken');
    // An emptied field cannot be submitted; leaving it brings the suggestion back.
    fireEvent.change(screen.getByLabelText('Your idea'), { target: { value: '' } });
    expect(screen.getByRole('button', { name: 'Play it through' })).toBeDisabled();
    fireEvent.blur(screen.getByLabelText('Your idea'));
    expect(screen.getByLabelText('Your idea')).toHaveValue('Eine Vermögensteuer einführen');
  });

  it('keeps the field while the visitor types: the same field, still focused (persona quick check after PR 112)', () => {
    renderWithI18n(<LandingPage onStartGame={vi.fn()} onStartIdea={vi.fn()} />);
    const field = screen.getByLabelText('Your idea');
    field.focus();
    fireEvent.change(field, { target: { value: 'B' } });
    expect(screen.getByLabelText('Your idea')).toBe(field);
    expect(field).toHaveFocus();
    fireEvent.change(field, { target: { value: 'Bus und Bahn' } });
    expect(screen.getByLabelText('Your idea')).toBe(field);
    expect(field).toHaveValue('Bus und Bahn');
  });

  it('starts the full term with one cross on the ballot paper', () => {
    const start = vi.fn();
    renderWithI18n(<LandingPage onStartGame={start} />);
    const ballot = screen.getByRole('radiogroup', { name: 'Your party' });
    fireEvent.click(within(ballot).getByRole('radio', { name: /Greens/ }));
    expect(within(ballot).getByRole('radio', { name: /Greens/ })).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Start as the Greens' }));
    expect(start).toHaveBeenCalledWith('GRUNE');
  });

  it('offers today\'s two challenges', () => {
    const daily = vi.fn(), wedge = vi.fn();
    renderWithI18n(<LandingPage onStartGame={vi.fn()} onStartIdea={vi.fn()} onStartDaily={daily} onStartWedge={wedge} />);
    fireEvent.click(screen.getByRole('button', { name: /Mehrheit des Tages · Nr\./ }));
    fireEvent.click(screen.getByRole('button', { name: /Antrag des Tages · Nr\./ }));
    expect(daily).toHaveBeenCalledOnce();
    expect(wedge).toHaveBeenCalledOnce();
  });
});
