import type { ParameterDefinition } from '@/lib/types/world';
import { budgetWords, draftCapacityWords, settingName, settingWords } from './plain-words';
import { describe, expect, it } from 'vitest';
import { createInitialState } from './GameState';
import { GameLoop } from './GameLoop';
import { openingState } from './government';
import { governmentState } from './test-helpers';
import { findCard } from './action-availability';
import { breakChain } from './opposition';
import { forecastAlternatives, type ForecastItem } from './world/forecast';
import { billContent, billOrigin, capacityWords, coalitionWords, forecastWords, howMuch, whoReacts } from './plain-words';
import type { GameState } from '../types/game-state';

const loop = new GameLoop();
const opposition = (): GameState => {
  const state = loop.formOpposition(openingState(createInitialState(), 'LINKE', 42));
  return { ...state, campaign: { ...state.campaign, pendingDilemma: null } };
};
const item = (metric: string, delta: number, rest: Partial<ForecastItem> = {}): ForecastItem => ({ metric, label: metric, delta, ...rest });
/** A model number: a signed or decimal figure, or an index of 100. Money keeps its amount. */
const MODEL_NUMBER = /[+−]\d|\d,\d|von 100/;

describe('the world in words, for „Einfach“ (owner\'s playtest, December 27, 2026)', () => {
  it('says a forecast as what would happen, larger effects in stronger words, and leaves out what is too small', () => {
    const world = opposition().world!;
    const words = forecastWords(world, [
      item('opposition.pressure', 3.2), item('opposition.unrest.SPD', 1.7), item('members.LINKE', 0.5), item('poll.LINKE', -0.2), item('opposition.disapproval', 0.1),
    ]);
    expect(words.map(line => [line.tone, line.text])).toEqual([
      ['rival', 'Die Spannungen in der Regierung dürften deutlich zunehmen.'],
      ['positive', 'Deine Mitglieder dürften das gern sehen.'],
      ['negative', 'In den Umfragen dürftest du etwas verlieren.'],
    ]);
    // The trade-off: the largest gain and the largest cost, and what it does most to the government.
    expect(forecastWords(world, [item('opposition.pressure', 3.2), item('members.LINKE', 0.5), item('poll.LINKE', -0.2)], true).map(line => line.metric)).toEqual(['members.LINKE', 'poll.LINKE', 'opposition.pressure']);
    expect(forecastWords(world, [item('opposition.pressure', 0.1)])).toEqual([]);
    // Money is counted in real life: it keeps its number, and is neither a gain nor a cost.
    expect(forecastWords(world, [item('budget.borrowing', 12.4, { unit: 'Mrd. €' })])).toEqual([expect.objectContaining({ tone: 'neutral', text: 'Der Bund macht 12,4 Mrd. € mehr neue Schulden.' })]);
  });

  it('has a sentence without model numbers for every metric the forecasts carry, in opposition and in government', () => {
    for (const state of [opposition(), governmentState(4, 4)]) {
      const world = state.world!;
      const items = forecastAlternatives(world, world.meta.player, [[]])[0];
      expect(items.length).toBeGreaterThan(0);
      for (const entry of items) {
        if (entry.metric === 'budget.borrowing') continue;
        for (const delta of [5, -5]) {
          const [line] = forecastWords(world, [{ ...entry, delta, threshold: undefined }]);
          expect(line?.text, entry.metric).toBeDefined();
          expect(line.text).not.toMatch(MODEL_NUMBER);
          expect(line.tone).toBe(entry.metric.startsWith('opposition.') ? 'rival' : delta > 0 ? 'positive' : 'negative');
        }
      }
    }
  });

  it('names who reacts once: the partner stands for the coalition\'s cohesion', () => {
    const world = opposition().world!;
    const all = ['poll.LINKE', 'members.LINKE', 'opposition.disapproval', 'opposition.pressure', 'opposition.unrest.SPD'];
    expect(all.map(metric => whoReacts(world, metric, all))).toEqual(['Wählerinnen und Wähler', 'Deine Mitglieder', null, null, 'Unmut bei der SPD']);
    expect(whoReacts(world, 'opposition.pressure', ['opposition.pressure'])).toBe('Streit in der Regierung');
    expect([0.05, 0.2, 0.8, 2].map(delta => howMuch('poll.LINKE', delta))).toEqual([null, 'etwas', 'spürbar', 'deutlich']);
  });

  it('describes the government by the bands of its key numbers, and how near a break is', () => {
    const world = opposition().world!;
    const chain = breakChain(world)!;
    const at = (stability: number, satisfaction: number, closed = false) => coalitionWords(world, { ...chain, stability, satisfaction, exit: 20, closed })!;
    expect(at(75, 70).standing).toBe('Die Regierung aus CDU/CSU und SPD steht fest zusammen.');
    expect(at(60, 55).standing).toBe('Die Regierung aus CDU/CSU und SPD hält.');
    expect(at(40, 40).standing).toBe('Die Regierung aus CDU/CSU und SPD wackelt.');
    expect(at(25, 30).standing).toBe('Die Regierung aus CDU/CSU und SPD steht kurz vor dem Bruch.');
    expect(at(25, 30).partner).toMatch(/^Die SPD geht auf Konfrontation/);
    expect(at(25, 30).outlook).toBe('Ein Bruch ist jetzt möglich. Steigt die SPD aus, wird neu gewählt.');
    expect(at(25, 30, true).outlook).toBe('So kurz vor der Wahl steigt niemand mehr aus.');
    expect(coalitionWords(governmentState(4, 4).world!)).toBeNull();
    expect(capacityWords(world)).toBe('Deine Fraktion hat viel Kraft für neue Entwürfe.');
  });

  it('tells where a bill comes from and what it would change, also over the months and after it is decided', () => {
    const state = opposition();
    let next = loop.resolveAction(state, findCard('opposition-wedge', state.world)!);
    const motion = () => next.world!.proposals!.find(proposal => proposal.author === 'LINKE')!;
    const origin = billOrigin(next.world!, motion());
    expect(origin).toBe('Dein Monatszug im Februar 2025: ein Antrag, der die Regierung zur Abstimmung zwingt.');
    expect(billContent(next.world!, motion())).toBeTruthy();
    for (let month = 0; month < 4; month++) next = loop.advanceRound({ ...next, campaign: { ...next.campaign, pendingDilemma: null } });
    expect(motion().status).not.toBe('pending');
    expect(billOrigin(next.world!, motion())).toBe(origin);
    expect(billContent(next.world!, motion())).toBeNull();
    for (const proposal of next.world!.proposals!.filter(entry => entry.author !== 'LINKE')) expect(billOrigin(next.world!, proposal)).toMatch(/ (hat|haben) das im \S+ \d{4} eingebracht\.$/);
  });

  it('says of a drafted bill that the player wrote it in the workshop', () => {
    const state = governmentState(4, 4);
    const next = loop.introduceBill(state, { title: '', changes: [{ institution: 'minimum_wage', parameter: 'hourlyEur', value: 15 }] });
    const bill = next.world!.proposals!.at(-1)!;
    expect(billOrigin(next.world!, bill)).toMatch(/^Du hast den Entwurf im \S+ \d{4} selbst in der Werkstatt geschrieben\.$/);
  });
});

describe('a rule\'s setting in words', () => {
  const definition = (label: string, unit: string, min = 0, max = 1) => ({ label, unit, min, max }) as ParameterDefinition;
  it('keeps quantities people know, and says an index, a share and a switch in words', () => {
    expect(settingWords(definition('Mindestlohn', '€/h', 10, 20), 12.82, 15)).toEqual({ kind: 'quantity', value: '15 €/h', change: 'heute: 12,82' });
    expect(settingWords(definition('Restriktivität', 'Index 0–1'), 0.5, 0.54)).toEqual({ kind: 'level', value: 'mittel', change: 'etwas höher als heute' });
    expect(settingWords(definition('Restriktivität', 'Index 0–1'), 0.5, 0)).toMatchObject({ value: 'so gering wie möglich', change: 'viel niedriger als heute' });
    expect(settingWords(definition('Verschonung', 'Anteil 0–1'), 0.5, 0.25)).toEqual({ kind: 'level', value: '25 %', change: 'heute: 50 %' });
    expect(settingWords(definition('In Kraft', '0/1'), 1, 0)).toEqual({ kind: 'switch', value: 'nein', change: 'heute: ja' });
  });
  it('reads the ends a label explains, and leaves the coding out of its name', () => {
    const valuation = definition('Bewertung (0 = alte Einheitswerte, 1 = Verkehrswerte)', 'Index 0–1');
    expect(settingName(valuation.label)).toBe('Bewertung');
    expect(settingWords(valuation, 1, 0).value).toBe('alte Einheitswerte');
    const vote = definition('Volksentscheid (1 = eingeführt)', '0/1');
    expect([settingWords(vote, 0, 1).value, settingWords(vote, 0, 0).value]).toEqual(['eingeführt', 'nicht eingeführt']);
    expect(settingName('Wahl mit Zweidrittelmehrheit (1) statt einfacher Mehrheit (0)')).toBe('Wahl mit Zweidrittelmehrheit statt einfacher Mehrheit');
  });
});

describe('a draft in words', () => {
  it('names the strength it takes as a part, and says when it is too much', () => {
    const available = { free: 60, total: { value: 100 } };
    expect(draftCapacityWords(0, available)).toBeNull();
    expect(draftCapacityWords(34, available)).toBe('Dieser Entwurf braucht etwa ein Drittel davon, bis er entschieden ist.');
    expect(draftCapacityWords(70, available)).toBe('Für diesen Entwurf reicht die Kraft gerade nicht.');
  });
  it('says the budget as money and what follows from it', () => {
    const fiscal = (counted: number, borrowing = counted, laenderRevenue = 0) => ({ counted, borrowing, laenderRevenue, allowance: 0 }) as Parameters<typeof budgetWords>[0];
    expect(budgetWords(fiscal(5.2))).toEqual(['Den Bund kostet das 5,2 Mrd. €. Wegen der Schuldenbremse musst du das Geld an anderer Stelle einsparen oder einnehmen.']);
    expect(budgetWords(fiscal(0, 0, -1.5))).toEqual(['Für den Bundeshaushalt ändert sich kaum etwas.', 'Länder und Gemeinden nehmen 1,5 Mrd. € weniger ein.']);
    expect(budgetWords(fiscal(0, 10))).toEqual(['Der Bund macht 10 Mrd. € neue Schulden, die die Schuldenbremse erlaubt.']);
  });
});
