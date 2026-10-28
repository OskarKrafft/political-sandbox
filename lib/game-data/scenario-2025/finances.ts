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
  // The euro area in spring 2025: ECB deposit facility rate 2.25 % from 23 April 2025 (ECB key rates); euro-area
  // HICP 2.2 % in April 2025 (Eurostat flash estimate, 2 May 2025); long-term expectations at the 2 % target (ECB Survey
  // of Professional Forecasters). Germany's share of euro-area GDP about 28 % (Eurostat national accounts 2024).
  // The neutral real rate follows ECB staff estimates around zero (range about −0.5 to 0.5 %); with it the ECB's rule
  // calls for the cut to 2 % that the ECB made in June 2025. The euro-area output gap and the starting credibility are
  // authored estimates.
  monetary: { policyRatePct: 2.25, euroInflationPct: 2.2, euroOutputGapPct: -0.5, expectationsPct: 2, germanyShare: 0.28, credibility: 0.9, neutralRealRatePct: 0 },
  // The average US tariff on EU goods before 2025 (est.) and the euro in January 2025 (ECB reference rate about 1.04 US$).
  trade: { usTariffPct: 1.5, eurUsd: 1.04 },
  // 2024, all Länder (core and extra budgets) and all municipalities (core budgets), Destatis: the Länder spent 562.4 bn €
  // with a deficit of about 18.2 bn € (revenue derived); the municipalities spent 362.7 bn € (social benefits 84.5 bn €)
  // and took in 338.5 bn € — the largest deficit since 1990 (press release of April 2025, preliminary).
  subnational: { laender: { revenueBn: 544.2, spendingBn: 562.4 }, kommunen: { revenueBn: 338.5, spendingBn: 362.7, socialBn: 84.5 } },
  // The general pension insurance in 2024 (Bundesrechnungshof 2025): contributions 305.34 bn €, the three federal grants
  // 87.78 bn €, spending 397.38 bn €, the sustainability reserve at the end of the year 43.85 bn € (1.55 months); the rate 18.6 %.
  pensions: { contributionsBn: 305.34, federalGrantsBn: 87.78, spendingBn: 397.38, reserveBn: 43.85, ratePct: 18.6 },
  // Maastricht debt at the end of 2024, Bundesbank: 2.69 trillion € (62.5 % of GDP). The general government's deficit in
  // 2025 was 119.1 bn €, 2.7 % of GDP (Destatis, preliminary, February 2026: Bund 79.6, Länder 9.8 bn €) — well below what
  // the budgets borrow, since the special funds paid out less than they were allowed and equity for Deutsche Bahn is a
  // financial transaction, not a deficit.
  eu: { generalDebtBn: 2690, startDeficitPct: 2.7 },
  // 2025, Bundesgesundheitsministerium: the health insurance funds spent 352.4 bn € (revenue 355.9 bn € with a federal
  // loan of 2.3 bn €); the federal grant is 14.5 bn €; the general rate 14.6 %, the average additional contribution actually
  // charged 2.94 % (GKV-Spitzenverband). The care insurance spent 73.82 bn € and took in 73.33 bn € including a federal loan
  // of 0.5 bn €; its rate 3.6 % since January 2025; its reserve at the start is an estimate (under a month's spending). The
  // unemployment insurance's rate 2.6 %.
  health: {
    health: { spendingBn: 352.4, federalGrantBn: 14.5, generalRatePct: 14.6, addOnPct: 2.94 },
    care: { spendingBn: 73.82, contributionsBn: 72.83, ratePct: 3.6, reserveBn: 5.5 },
    unemploymentRatePct: 2.6,
  },
};
