import type { FiscalSetup } from '@/lib/types/world';

/*
 * The federal budget and the economy at the start of the 2025 scenario.
 *
 * "Bund" means the core budget plus the special funds for the Bundeswehr and
 * for infrastructure and climate neutrality. Lines are a simplified
 * functional breakdown that adds up to the 2025 budget; growth rates are
 * authored estimates. Sources: Haushaltsausschuss des Bundestages, hib
 * 385/2025 (Ausgaben 502,55 Mrd. €, Steuern 386,84 Mrd. €, sonstige
 * Einnahmen 33,92 Mrd. €, Nettokreditaufnahme 81,87 Mrd. €, Investitionen
 * 62,73 Mrd. €); Jahres- und Herbstprojektion 2025 der Bundesregierung
 * (Wachstum 0,2 %, Inflation 2,2 %, Arbeitslosenquote 6,3 %); Bundesbank
 * (Maastricht-Schulden Ende 2024: 2,69 Bio. €, 62,5 % des BIP); IW Köln
 * (Zinsausgaben des Bundes 2024 rund 37 Mrd. €). Federal debt, interest
 * 2025 and the output gap are authored estimates from these figures.
 */
export const FISCAL_2025: FiscalSetup = {
  calendarYear: 2025,
  gdpBn: 4430,
  potentialGrowthPct: 0.4,
  growthPct: 0.2,
  outputGapPct: -1,
  inflationPct: 2.2,
  unemploymentPct: 6.3,
  bondYieldPct: 2.7,
  debtBn: 1720,
  interestBn: 33,
  // Mikrozensus 2023: about 41.3 million private households.
  householdsMillion: 41.3,
  lines: [
    { id: 'social', label: 'Rente und soziale Sicherung', kind: 'spending', start: 190, growth: 4, debtBrake: 'counted' },
    // 2.1 % of GDP (NATO definition): core budget, Bundeswehr special fund and other defence-related items.
    { id: 'defence', label: 'Verteidigung und Sicherheit', kind: 'spending', start: 93, growth: 'gdp', debtBrake: 'counted' },
    { id: 'interest', label: 'Zinsen', kind: 'spending', start: 33, growth: 0, debtBrake: 'counted', computed: true },
    { id: 'investment', label: 'Investitionen (Kernhaushalt)', kind: 'spending', start: 62.7, growth: 2, debtBrake: 'counted', discretionary: true },
    { id: 'special_fund', label: 'Sondervermögen Infrastruktur und Klimaneutralität', kind: 'spending', start: 37.2, growth: 3, debtBrake: 'special_fund', discretionary: true },
    { id: 'education', label: 'Bildung und Forschung', kind: 'spending', start: 22, growth: 3, debtBrake: 'counted', discretionary: true },
    { id: 'other', label: 'Übrige Ausgaben', kind: 'spending', start: 132.5, growth: 2, debtBrake: 'counted', discretionary: true },
    { id: 'taxes', label: 'Steuern (Anteil des Bundes)', kind: 'revenue', start: 386.8, growth: 'gdp' },
    { id: 'other_revenue', label: 'Sonstige Einnahmen', kind: 'revenue', start: 33.9, growth: 0 },
  ],
};
