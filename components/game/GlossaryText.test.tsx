import { describe, expect, it } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import { GlossaryText } from './GlossaryText';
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
  });
});
