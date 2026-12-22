import { describe, expect, it } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import { GlossaryText, ModelText } from './GlossaryText';
import { GLOSSARY } from '@/lib/game-data/glossary';
import { numbers } from '@/lib/text/model-numbers';

describe('political terms explained in context', () => {
  it('turns each known term into a focusable explanation, once per text, and leaves the text intact', async () => {
    const { container } = renderWithI18n(<p><GlossaryText text="Zustimmungsgesetz: scheitert heute im Bundesrat; ein Zustimmungsgesetz braucht die Länder." /></p>);
    expect(container).toHaveTextContent('Zustimmungsgesetz: scheitert heute im Bundesrat; ein Zustimmungsgesetz braucht die Länder.');
    const terms = container.querySelectorAll('[tabindex="0"]');
    expect([...terms].map(term => term.textContent)).toEqual(['Zustimmungsgesetz', 'Bundesrat']);
    await act(async () => { fireEvent.focus(terms[0]); });
    expect((await screen.findAllByText(/Mehrheit der Länderstimmen/)).length).toBeGreaterThan(0);
    // Plain text stays plain.
    const { container: plain } = renderWithI18n(<p><GlossaryText text="Kaum spürbar." /></p>);
    expect(plain.querySelectorAll('[tabindex="0"]')).toHaveLength(0);
    // Every explanation is short.
    for (const entry of GLOSSARY) expect(entry.text.length).toBeLessThan(220);
  });

  it('folds model numbers behind a tap: words first, numbers when asked', () => {
    const { container } = renderWithI18n(<p><GlossaryText text={`CDU/CSU blockiert: Rote Linie · wackelt ${numbers('Festigkeit 0,85: Lücke ×0,85')}.`} /></p>);
    expect(container).not.toHaveTextContent('0,85');
    fireEvent.click(screen.getByRole('button', { name: /Zahlen zeigen/ }));
    expect(container).toHaveTextContent('wackelt (Festigkeit 0,85: Lücke ×0,85).');
    // Opened, the numbers wrap like any text: on a phone a long line ran off the screen (persona run, December 22).
    const opened = screen.getByText(/Festigkeit 0,85/);
    expect(opened.closest('.whitespace-nowrap')).toBeNull();
  });

  it('keeps the full stop after a number on the tap target\'s line, also in short lines without the glossary', () => {
    const { container } = renderWithI18n(<p><ModelText text={`Dort liegt die FDP klar vorn ${numbers('Kompetenz 0,38 zu 0,55')}. Danach mehr.`} /></p>);
    expect(container).toHaveTextContent('Dort liegt die FDP klar vorn wie viel?. Danach mehr.');
    const button = screen.getByRole('button', { name: 'Zahlen zeigen: Kompetenz 0,38 zu 0,55' });
    expect(button.parentElement).toHaveClass('whitespace-nowrap');
    expect(button.parentElement).toHaveTextContent(/^wie viel\?\.$/);
  });
});
