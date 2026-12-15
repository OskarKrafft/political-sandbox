import { describe, expect, it } from 'vitest';
import { blockSentence, remedyOf } from './reason-words';

describe('blockSentence', () => {
  it('says who says no and why, in words', () => {
    expect(blockSentence('CDU/CSU', 'gegen ihre Linie, lockert die Schuldenbremse, offene Rechnungen'))
      .toBe('CDU/CSU sagt heute Nein – der Inhalt passt nicht zu ihr, es lockert die Schuldenbremse und es gibt offene Rechnungen.');
    expect(blockSentence('CDU/CSU', 'Rote Linie: Keine Steuererhöhungen (Festigkeit 0,9)', '')).toBe('CDU/CSU sagt Nein: „Keine Steuererhöhungen“ ist für sie eine rote Linie.');
    expect(blockSentence('SPD', '')).toBe('SPD sagt heute Nein.');
  });
});

describe('remedyOf', () => {
  it('names the lever for the weightiest reason, in the builder and in a running bill', () => {
    expect(remedyOf('nicht gegenfinanziert (6 Mrd. € über der Schuldenbremse)')).toMatch(/Weniger deiner Idee/);
    expect(remedyOf('gegen ihre Linie · greift in ihr Vertragsfeld ein')).toMatch(/aus ihrem Feld anbieten/);
    expect(remedyOf('gegen ihre Linie')).toMatch(/anbieten.*Gespräch/);
    expect(remedyOf('gegen ihre Linie', 'run')).toMatch(/Gespräch/);
    expect(remedyOf('Druck von Wirtschaftsverbände')).toMatch(/Wer macht mobil/);
    expect(remedyOf('Rote Linie: Keine Steuererhöhungen')).toMatch(/rote Linie/);
    expect(remedyOf('')).toBeNull();
    expect(remedyOf('etwas ganz anderes')).toBeNull();
  });
});
