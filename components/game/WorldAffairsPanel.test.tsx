import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import { governmentState } from '@/lib/game-engine/test-helpers';
import { stepWorld } from '@/lib/game-engine/world/engine';
import type { World } from '@/lib/types/world';
import { WorldAffairsPanel, WorldGlance } from './WorldAffairsPanel';

describe('the world outside on screen', () => {
  it('shows the four powers, the gauges, the levers and the contested assumptions', () => {
    const onAssumption = vi.fn();
    renderWithI18n(<WorldAffairsPanel world={governmentState(3).world!} onAssumption={onAssumption} />);
    const panel = screen.getByRole('region', { name: 'Welt und Sicherheit' });
    for (const name of ['USA', 'Russland', 'China', 'Ukraine']) expect(within(panel).getByRole('heading', { name })).toBeInTheDocument();
    expect(panel).toHaveTextContent('Lage der Ukraine');
    expect(panel).toHaveTextContent('Druck aus Washington');
    expect(panel).toHaveTextContent('Taurus für die Ukraine');
    expect(panel).toHaveTextContent(/die NATO verlangt 3,5 %/);
    expect(panel).toHaveTextContent('Bisher ruhig');
    fireEvent.click(within(panel).getAllByRole('button', { pressed: false })[0]);
    expect(onAssumption).toHaveBeenCalledTimes(1);
  });

  it('shows the war as people live it, three accounts per country and each side\'s answer to the terms (T5)', () => {
    const world = governmentState(3).world!;
    const { rerender } = renderWithI18n(<WorldAffairsPanel world={world} />);
    const card = () => screen.getByRole('region', { name: 'Krieg und Menschen' });
    expect(card()).toHaveTextContent('Unter russischer Besatzung19 %');
    expect(within(card()).getByRole('row', { name: /Russland ±0 ±0 ±0/ })).toBeInTheDocument();
    expect(card()).not.toHaveTextContent('verhandelt');
    const talking: World = { ...world, war: { ...world.war!, table: { round: world.meta.round, by: 'usa', terms: { line: 'front', guarantee: false, relief: true } } }, variables: { ...world.variables, 'abroad.state.russia': 104, 'abroad.people.russia': 92 } };
    rerender(<WorldAffairsPanel world={talking} />);
    expect(card()).toHaveTextContent(/Es wird verhandelt.*die Front als Linie, ohne Garantie, Sanktionen fallen.*Kyjiw lehnt ab \(.*Moskau stimmt zu/);
    // The grip tightens while the people live worse: two numbers, no sum.
    expect(within(card()).getByRole('row', { name: /Russland \+4 ±0 −8/ })).toBeInTheDocument();
  });

  it('shows how likely a Russian attack is and what is ready; once it has come, civilians, evacuated and occupied apart (T5)', () => {
    const world = governmentState(3).world!;
    const { rerender } = renderWithI18n(<WorldAffairsPanel world={world} />);
    const card = () => screen.getByRole('region', { name: 'Möglicher Angriff im Baltikum' });
    expect(card()).toHaveTextContent(/Risiko innerhalb eines Jahres, geschätzt1,\d %/);
    expect(card()).toHaveTextContent('Zivilschutz, der steht15 von 100');
    const under: World = { ...world, attack: { since: world.meta.round, course: 'negotiate' }, variables: { ...world.variables, 'attack.occupied': 28, 'attack.toll': 3140, 'attack.harm': 900, 'attack.evacuated': 0.2 } };
    rerender(<WorldAffairsPanel world={under} />);
    expect(card()).toHaveTextContent(/seit dem Angriff3\.100.*im Monat900.*geholt200\.000.*besetzt28 %/);
    expect(card()).toHaveTextContent(/Berlins Kurs: verhandeln\. Stand heute: Das angegriffene Land (stimmt zu|lehnt ab) \(.*Moskau/);
  });

  it('sets what cheap goods from China save beside the jobs they cost, and says that suppliers being built protect nobody yet (T5)', () => {
    const world = governmentState(3).world!;
    const { rerender } = renderWithI18n(<WorldAffairsPanel world={world} />);
    const card = () => screen.getByRole('region', { name: 'Handel mit China' });
    expect(card()).toHaveTextContent('unverändert');
    expect(within(card()).queryByRole('list')).toBeNull();
    let hit: World = { ...world, shocks: [], crises: [], variables: { ...world.variables, 'geo.chinaSurge': 0.9 }, suppliers: [{ capacity: 0.4, due: world.meta.round + 20 }] };
    for (let month = 0; month < 12; month++) hit = stepWorld(hit);
    rerender(<WorldAffairsPanel world={hit} />);
    expect(card()).toHaveTextContent(/Ein Haushalt spart\d+ € im Monat/);
    expect(card()).toHaveTextContent(/Industriestellen seit dem Start−\d+\.000/);
    expect(within(card()).getAllByRole('listitem')[0]).toHaveTextContent('Elektronik und Optik');
    expect(card()).toHaveTextContent(/Weitere 40 % sind im Aufbau.*bis dahin schützen sie nicht/);
  });

  it('lists a crisis and names it at a glance', () => {
    const world = governmentState(3).world!;
    const withCrisis: World = { ...world, log: [...world.log, { id: `crisis:sabotage:${world.meta.round}`, round: world.meta.round, kind: 'shock', issue: 'security_defence', title: 'Sabotage an einer Bahnstrecke', description: '…', magnitude: 0.2, crisis: 'sabotage', power: 'russia' }] };
    renderWithI18n(<WorldGlance world={withCrisis} onOpen={() => {}} />);
    expect(screen.getByRole('region', { name: 'Weltlage' })).toHaveTextContent('Zuletzt: Sabotage an einer Bahnstrecke');
  });
});
