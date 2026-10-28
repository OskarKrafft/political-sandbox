import { describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import { placeInTeam, fitVerdict } from '@/lib/game-engine/team';
import { PEOPLE_2025 } from '@/lib/game-data/scenario-2025/people';

vi.mock('@/lib/game-data/portraits', () => ({
  portraitOf: (id: string) => (id === 'spd-photo' ? { file: 'spd-photo.jpg', author: 'Jane Doe', license: 'CC BY-SA 4.0', source: 'https://commons.wikimedia.org/wiki/File:X.jpg' } : null),
}));

const { Portrait } = await import('./Portrait');

describe('portraits: a licensed photo, a monogram for real people, an illustration for talents', () => {
  it('never draws a made-up likeness of a real person', () => {
    const { container } = render(<Portrait person={{ id: 'spd-klingbeil', name: 'Lars Klingbeil', party: 'SPD', real: true }} size="lg" />);
    // A monogram with the initials in the party's colour (background and ring only), no face, hair or glasses.
    expect(container.querySelectorAll('circle')).toHaveLength(2);
    expect(container.querySelector('text')?.textContent).toBe('LK');
  });

  it('draws talents deterministically from their id and marks them as fictional', () => {
    const draw = (id: string) => render(<Portrait person={{ id, name: 'Lena Hartwig', party: 'SPD', real: false }} />).container.innerHTML;
    expect(draw('talent-hartwig')).toBe(draw('talent-hartwig'));
    const looks = new Set(['talent-a', 'talent-b', 'talent-c', 'talent-d', 'talent-e', 'talent-f'].map(draw));
    expect(looks.size).toBeGreaterThan(3);
    expect(draw('talent-hartwig')).toContain('outline-dashed');
  });

  it('shows a listed photo with its author and licence', () => {
    const { container } = render(<Portrait person={{ id: 'spd-photo', name: 'Foto Person', party: 'SPD', real: true }} />);
    expect(container.querySelector('img')?.getAttribute('src')).toBe('/portraits/spd-photo.jpg');
    expect(container.firstElementChild?.getAttribute('title')).toBe('Foto: Jane Doe, CC BY-SA 4.0');
  });
});

describe('placing people in offices by drag and drop', () => {
  it('seats a person, swaps with the holder, and frees an office on the bench', () => {
    const team = { finance: 'a', defence: 'b' };
    expect(placeInTeam(team, 'c', 'finance')).toEqual({ finance: 'c', defence: 'b' });
    expect(placeInTeam(team, 'a', 'defence')).toEqual({ finance: 'b', defence: 'a' });
    expect(placeInTeam(team, 'a', 'housing')).toEqual({ housing: 'a', defence: 'b' });
    expect(placeInTeam(team, 'b', 'bench')).toEqual({ finance: 'a' });
    expect(placeInTeam(team, 'a', 'finance')).toEqual(team);
  });

  it('says in words how well someone fits an office', () => {
    const pistorius = PEOPLE_2025.find(person => person.id === 'spd-pistorius')!;
    const defence = { id: 'minister:Verteidigung', kind: 'minister' as const, ministry: 'Verteidigung' as const };
    expect(fitVerdict(pistorius, defence)).toMatchObject({ tone: 'good' });
    expect(fitVerdict(pistorius, defence).text).toContain('kennt das Amt');
    expect(fitVerdict(pistorius, defence).text).toContain('kennt das Fachgebiet');
    const finance = { id: 'minister:Finanzen', kind: 'minister' as const, ministry: 'Finanzen' as const };
    expect(fitVerdict(pistorius, finance)).toMatchObject({ tone: 'weak' });
  });
});
