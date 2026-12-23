import { describe, expect, it } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import { governmentState } from '@/lib/game-engine/test-helpers';
import { applyActs, enactChanges, stepWorld } from '@/lib/game-engine/world/engine';
import type { World } from '@/lib/types/world';
import { BudgetPanel } from './BudgetPanel';

const months = (world: World, count: number) => { let current = world; for (let i = 0; i < count; i++) current = stepWorld(current); return current; };

describe('the budget panel', () => {
  it('shows the economy, the debt brake with its components, and next year\'s projection', () => {
    renderWithI18n(<BudgetPanel world={governmentState(5).world!} />);
    const panel = screen.getByRole('region', { name: 'Haushalt und Konjunktur' });
    expect(panel).toHaveTextContent('Vorläufige Haushaltsführung: kein Haushalt für 2025');
    expect(panel).toHaveTextContent('Arbeitslosenquote');
    expect(panel).toHaveTextContent('Zinsausgaben');
    const brake = within(panel).getByRole('region', { name: 'Schuldenbremse' });
    expect(brake).toHaveTextContent('Schuldenbremse 2025');
    expect(brake).toHaveTextContent('Verteidigung über der Schwelle');
    expect(brake).toHaveTextContent('Sondervermögen (Art. 143h GG)');
    expect(brake).toHaveTextContent(/Projektion für 2026 bei beschlossenen Regeln: Lücke von [\d,]+ Mrd\. €/);
    expect(within(panel).getByRole('region', { name: 'Wer gewinnt, wer verliert' })).toHaveTextContent('Noch hat keine umgesetzte Regel die Einkommen einer Gruppe spürbar verändert.');
  });

  it('shows what enacted rules add to the budget lines and when a budget is in force', () => {
    const enacted = enactChanges(governmentState(5).world!, [
      { kind: 'set_parameter', institution: 'budget_law', parameter: 'enactedForYear', value: 2028 },
      { kind: 'adjust_parameter', institution: 'rail_investment', parameter: 'bnPerYear', by: 4 },
    ], { id: 'test', title: 'Test' }).world;
    renderWithI18n(<BudgetPanel world={months(enacted, 20)} />);
    const panel = screen.getByRole('region', { name: 'Haushalt und Konjunktur' });
    expect(panel).toHaveTextContent('Haushalt beschlossen bis 2028');
    fireEvent.click(within(panel).getByText(/Haushaltsposten des Bundes/));
    expect(within(panel).getByTitle(/Investitionen \(Kernhaushalt\): .*davon \+4,0 Mrd\. € durch beschlossene Regeln/)).toBeInTheDocument();
  });

  it('shows who wins and who loses from the rules in force, per household and month', () => {
    const enacted = enactChanges(governmentState(5).world!, [
      { kind: 'set_parameter', institution: 'budget_law', parameter: 'enactedForYear', value: 2028 },
      { kind: 'set_parameter', institution: 'minimum_wage', parameter: 'hourlyEur', value: 15 },
    ], { id: 'test', title: 'Test' }).world;
    renderWithI18n(<BudgetPanel world={months(enacted, 12)} />);
    const region = screen.getByRole('region', { name: 'Wer gewinnt, wer verliert' });
    const rows = within(region).getAllByRole('listitem');
    expect(rows).toHaveLength(8);
    // Sorted from the biggest winner down: low-wage households gain most from a higher minimum wage.
    expect(rows[0]).toHaveTextContent(/^Prekär Beschäftigte & Geringverdienende\+\d+,\d €/);
    expect(rows[0]).toHaveAttribute('title', expect.stringMatching(/pro Monat \(\+[\d,]+ % des Nettoeinkommens von rund 1\.900 €\)/));
  });

  it('shows who owns the rented homes and what a housing programme has finished (L10, T2)', () => {
    const ready = stepWorld(enactChanges(governmentState(5).world!, [{ kind: 'set_parameter', institution: 'budget_law', parameter: 'enactedForYear', value: 2028 }], { id: 'budget', title: 'Haushalt' }).world);
    const { unmount } = renderWithI18n(<BudgetPanel world={ready} />);
    const before = screen.getByRole('region', { name: 'Mietwohnungen in Deutschland' });
    expect(before).toHaveTextContent('Kommunen, Länder und Bund2,69 Mio.');
    expect(before).not.toHaveTextContent('Aus neuen Mitteln');
    unmount();
    const funded = enactChanges(ready, [{ kind: 'set_parameter', institution: 'public_housing', parameter: 'bnPerYear', value: 5 }], { id: 'homes', title: 'Wohnungsbau' }).world;
    renderWithI18n(<BudgetPanel world={months(funded, 20)} />);
    // 50,000 homes a year: three months' worth finished, two of them lived in, 17 under construction.
    expect(screen.getByRole('region', { name: 'Mietwohnungen in Deutschland' })).toHaveTextContent('Aus neuen Mitteln: 12.500 fertig, davon 8.300 bezogen; 70.800 im Bau.');
  });

  it('sets homes lived in against homes announced, and says what people make of it (L10, T3)', () => {
    const law = (institution: string, parameter: string, value: number) => ({ kind: 'set_parameter' as const, institution, parameter, value });
    const ready = stepWorld(enactChanges(governmentState(5).world!, [law('budget_law', 'enactedForYear', 2028)], { id: 'budget', title: 'Haushalt' }).world);
    const funded = enactChanges(ready, [law('public_housing', 'bnPerYear', 5)], { id: 'homes', title: 'Wohnungsbau' }).world;
    const region = () => screen.getByRole('region', { name: 'Mietwohnungen in Deutschland' });
    const waiting = renderWithI18n(<BudgetPanel world={months(funded, 12)} />);
    expect(region()).not.toHaveTextContent('Bis heute sollten');
    waiting.unmount();
    const kept = renderWithI18n(<BudgetPanel world={months(funded, 30)} />);
    expect(region()).toHaveTextContent('Bis heute sollten 50.000 neue Wohnungen bezogen sein, 50.000 sind es. Wer zur Miete wohnt, traut dem öffentlichen Bauen mehr zu als zum Start');
    kept.unmount();
    const stopped = enactChanges(months(funded, 3), [law('public_housing', 'bnPerYear', 0)], { id: 'stop', title: 'Baustopp' }).world;
    renderWithI18n(<BudgetPanel world={months(stopped, 30)} />);
    expect(region()).toHaveTextContent(/traut dem öffentlichen Bauen weniger zu als zum Start und wünscht es sich seltener/);
  });

  it('shows which homes changed owner, and how many tenants have a council and an association (L10, T2)', () => {
    const law = (institution: string, parameter: string, value: number) => ({ kind: 'set_parameter' as const, institution, parameter, value });
    const ready = stepWorld(enactChanges(governmentState(5).world!, [law('budget_law', 'enactedForYear', 2028)], { id: 'budget', title: 'Haushalt' }).world);
    const { unmount } = renderWithI18n(<BudgetPanel world={ready} />);
    expect(screen.getByRole('region', { name: 'Mietwohnungen in Deutschland' })).not.toHaveTextContent(/Eigentümer gewechselt|Mieterräte/);
    unmount();
    const changed = enactChanges(ready, [law('public_home_trade', 'purchaseBn', 6), law('tenant_councils', 'say', 1)], { id: 'homes', title: 'Wohnen' }).world;
    renderWithI18n(<BudgetPanel world={months(changed, 18)} />);
    const region = screen.getByRole('region', { name: 'Mietwohnungen in Deutschland' });
    expect(region).toHaveTextContent(/Eigentümer gewechselt: 4\d\.\d00 von der öffentlichen Hand gekauft, 0 von ihr verkauft\./);
    expect(region).toHaveTextContent(/Mieterräte gibt es in 2,7\d Mio\. Wohnungen\./);
    const groups = screen.getByRole('region', { name: 'Wer sich organisiert' });
    // The group that changed most comes first, with what it chose to do.
    expect(within(groups).getAllByRole('listitem')[0]).toHaveTextContent(/^Deutscher Mieterbund1\.[23]\d\d\.\d00 Haushalte \(\+\d,\d %\)Die Kasse reicht für 3 Kampagnen\. Wirbt gezielt in Häusern mit Mieterrat\./);
    expect(groups).toHaveTextContent(/Gewerkschaften5\.\d{3}\.\d00 Personen/);
  });

  it('says where a group recruits and whose councils have more of a say than at the start (L10, T5)', () => {
    const changed = enactChanges(governmentState(5).world!, [{ kind: 'set_parameter', institution: 'works_councils', parameter: 'say', value: 0.9 }], { id: 'work', title: 'Mitbestimmung' }).world;
    renderWithI18n(<BudgetPanel world={months(changed, 18)} />);
    const unions = within(screen.getByRole('region', { name: 'Wer sich organisiert' })).getAllByRole('listitem').find(item => /^Gewerkschaften/.test(item.textContent ?? ''));
    expect(unions).toHaveTextContent(/Betriebsräte: mehr Mitsprache als zum Start\. Wirbt gezielt in Betrieben mit Betriebsrat\./);
  });

  it('names the party a group is allied with, a rival as well as one\'s own (L10, T3)', () => {
    const world = governmentState(2).world!;
    const demand = { institution: 'wealth_tax', parameter: 'ratePct', value: 1, from: 0 };
    renderWithI18n(<BudgetPanel world={{ ...world, alliances: [{ id: 'a', party: 'LINKE', group: 'gewerkschaften', demand, round: world.meta.round, until: world.meta.round + 12, effort: 0.3, status: 'running' }] }} />);
    expect(screen.getByRole('region', { name: 'Wer sich organisiert' })).toHaveTextContent(/Im Bündnis mit der Linken bis \p{L}+ 2026: wirbt mehr und spart an Kampagnen\./u);
  });

  it('shows the ECB\'s policy, its mandate and doubts about its independence', () => {
    const world = governmentState(4).world!;
    const { unmount } = renderWithI18n(<BudgetPanel world={world} />);
    const ecb = screen.getByRole('region', { name: 'Geldpolitik der EZB' });
    expect(ecb).toHaveTextContent('unabhängig · Preisstabilität vorrangig');
    expect(ecb).toHaveTextContent(/Einlagesatz\s*2,25 %/);
    expect(ecb).toHaveTextContent('Glaubwürdigkeit der EZB90 %');
    expect(ecb).not.toHaveTextContent('Zweifel an der Unabhängigkeit');
    unmount();
    const attacked = applyActs(world, 'SPD', [{ kind: 'propose', title: 'EZB-Gesetz', changes: [{ kind: 'set_parameter', institution: 'ecb_mandate', parameter: 'independence', value: 0.5 }] }], { id: 'x', title: 'x' }).world;
    renderWithI18n(<BudgetPanel world={months(attacked, 2)} />);
    const after = screen.getByRole('region', { name: 'Geldpolitik der EZB' });
    expect(after).toHaveTextContent(/Einlagesatz\s*2,00 %\s*Start: 2,25 %/);
    expect(after).toHaveTextContent(/Zweifel an der Unabhängigkeit der EZB: Anleger verlangen höhere Inflationsaufschläge/);
  });
});

describe('trade and energy in the budget panel (L6)', () => {
  it('shows exports, US tariffs, the euro and energy prices, and how a tariff shock moves them', () => {
    const start = governmentState(3).world!;
    const hit = months({ ...start, shocks: [], crises: [], variables: { ...start.variables, 'trade.usTariff': start.variables['trade.usTariff'] + 15 } }, 6);
    renderWithI18n(<BudgetPanel world={hit} />);
    const trade = screen.getByRole('region', { name: 'Handel und Energie' });
    expect(trade).toHaveTextContent(/Exporte gegenüber dem Trend−\d+,\d %/);
    expect(trade).toHaveTextContent(/US-Zoll auf EU-Waren1[0-9],\d %/);
    expect(trade).toHaveTextContent('Euro in US-Dollar');
    expect(trade).toHaveTextContent('Energiepreise');
  });
});

describe('the Länder and the municipalities in the budget panel (G8)', () => {
  it('shows their balances against the 2024 accounts and the pressure on them', () => {
    const start = governmentState(3).world!;
    renderWithI18n(<BudgetPanel world={months({ ...start, shocks: [], crises: [] }, 1)} />);
    const calm = screen.getByRole('region', { name: 'Länder und Kommunen' });
    expect(calm).toHaveTextContent(/Saldo der Länder−1\d,\d Mrd\. €Start: −18,2 Mrd\. €/);
    expect(calm).toHaveTextContent(/Saldo der Kommunen−2\d,\d Mrd\. €Start: −24,2 Mrd\. €/);
    expect(calm).toHaveTextContent('Haushaltsdruckgering');
    expect(calm).toHaveTextContent(/Spielraum der Länder\d,\d Mrd\. €/);
  });

  it('shows the cuts their debt brake forces once a federal rule takes more than they may borrow', () => {
    const world = months({ ...governmentState(3).world!, shocks: [], crises: [] }, 1);
    renderWithI18n(<BudgetPanel world={{ ...world, variables: { ...world.variables, 'laender.cuts': 6.2 } }} />);
    expect(screen.getByRole('region', { name: 'Länder und Kommunen' })).toHaveTextContent('Kürzungen der Länder6,2 Mrd. €');
  });
});

describe('the pension insurance in the budget panel (G8)', () => {
  it('shows the rate against the start, the reserve, the federal grants and the retirement age in force', () => {
    const start = governmentState(3).world!;
    renderWithI18n(<BudgetPanel world={months({ ...start, shocks: [], crises: [] }, 1)} />);
    const fund = screen.getByRole('region', { name: 'Rentenversicherung' });
    expect(fund).toHaveTextContent('Beitragssatz18,6 %Start: 18,6 %');
    expect(fund).toHaveTextContent(/Rücklage1,\d Monate/);
    expect(fund).toHaveTextContent(/Bundeszuschüsse\d+,\d Mrd\. €Start: 87,8 Mrd\. €/);
    expect(fund).toHaveTextContent('Rentenalter, das gilt67,0 Jahre');
  });

  it('shows what a cap costs once the formula asks for more', () => {
    const world = months({ ...governmentState(3).world!, shocks: [], crises: [] }, 1);
    renderWithI18n(<BudgetPanel world={{ ...world, variables: { ...world.variables, 'pension.extraSubsidy': 7.4, 'pension.neededRate': 20.4, 'pension.rate': 20 } }} />);
    const fund = screen.getByRole('region', { name: 'Rentenversicherung' });
    expect(fund).toHaveTextContent('Über der Obergrenze7,4 Mrd. €');
    expect(fund).toHaveTextContent('Beitragssatz20,0 %');
  });

  it('shows the EU\'s fiscal rules: the whole state\'s deficit and debt, what counts, the procedure and the escape clause', () => {
    const armed = enactChanges(governmentState(2, 42).world!, [{ kind: 'set_parameter', institution: 'defence_budget', parameter: 'pctGdp', value: 3.5 }], { id: 'test', title: 'Test' }).world;
    renderWithI18n(<BudgetPanel world={months(armed, 16)} />);
    const rules = screen.getByRole('region', { name: 'EU-Fiskalregeln' });
    expect(rules).toHaveTextContent('Defizitverfahren läuft');
    expect(rules).toHaveTextContent('Defizit des Staates');
    expect(rules).toHaveTextContent('Start: 2,7 %');
    expect(rules).toHaveTextContent('Ausweichklausel Verteidigungnicht aktiviert');
  });

  it('shows the health and care insurance: the rates, the funds\' spending and the total of contributions', () => {
    renderWithI18n(<BudgetPanel world={governmentState(2, 42).world!} />);
    const funds = screen.getByRole('region', { name: 'Kranken- und Pflegeversicherung' });
    expect(funds).toHaveTextContent('Sozialabgaben zusammen 42,3 % des Bruttolohns');
    expect(funds).toHaveTextContent('Krankenversicherung17,5 %');
    expect(funds).toHaveTextContent('Pflegeversicherung3,6 %');
  });
});

describe('the budget panel in parts (Analyse tabs Wirtschaft, Haushalt, Haushalte; concept board 2e)', () => {
  it('shows each subject on its own tab and nothing of the others', () => {
    const world = governmentState(5).world!;
    const { unmount } = renderWithI18n(<BudgetPanel world={world} part="economy" />);
    const economy = screen.getByRole('region', { name: 'Wirtschaft' });
    expect(economy).toHaveTextContent('Arbeitslosenquote');
    expect(economy).not.toHaveTextContent('Zinsausgaben');
    expect(within(economy).queryByRole('region', { name: 'Schuldenbremse' })).toBeNull();
    expect(within(economy).queryByRole('region', { name: 'Wer gewinnt, wer verliert' })).toBeNull();
    unmount();

    const second = renderWithI18n(<BudgetPanel world={world} part="budget" />);
    const budget = screen.getByRole('region', { name: 'Haushalt des Bundes' });
    expect(budget).toHaveTextContent('Vorläufige Haushaltsführung');
    expect(within(budget).getByRole('region', { name: 'Schuldenbremse' })).toBeInTheDocument();
    expect(budget).not.toHaveTextContent('Arbeitslosenquote');
    expect(within(budget).queryByRole('region', { name: 'Wer gewinnt, wer verliert' })).toBeNull();
    second.unmount();

    renderWithI18n(<BudgetPanel world={world} part="households" />);
    const households = screen.getByRole('region', { name: 'Haushalte' });
    expect(within(households).getByRole('region', { name: 'Wer gewinnt, wer verliert' })).toBeInTheDocument();
    expect(households).not.toHaveTextContent('Schuldenbremse');
  });
});

