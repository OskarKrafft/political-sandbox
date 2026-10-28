import type { EmissionsSector, EmissionsSetup } from '@/lib/types/world';

/*
 * Germany's greenhouse gas emissions at the start of the 2025 scenario, by
 * the sectors of the Climate Protection Act (Mt CO₂-equivalents a year,
 * without land use).
 *
 * 2025 as the Umweltbundesamt estimated it in March 2026 (Emissionsdaten 2025,
 * confirmed by the Expertenrat für Klimafragen): about 649 Mt in all, 0.1 %
 * below 2024 — energy 189.1, industry 144.1, transport 146.3, buildings 103.4;
 * agriculture (61) and waste and other (5) as in 2024. 2023: 673 Mt, 2024:
 * 649 Mt (UBA, March 2025). 1990: 1,251 Mt.
 *
 * Each sector falls towards what the UBA projects for 2030 with the measures
 * in force (Projektionsdaten 2026: −62.6 % against 1990, about 468 Mt, a gap of
 * about 30 Mt to the 65 % target; energy and industry overachieve, transport
 * and buildings miss). The split of the 2030 total across sectors is an
 * authored estimate. The start month's rate is set so that the year 2025
 * averages the UBA's estimate.
 */
const sector = (id: string, label: string, mt2025: number, mt2030: number, activity?: number): EmissionsSector => ({
  id, label,
  trendPctPerYear: (Math.pow(mt2030 / mt2025, 1 / 5) - 1) * 100,
  // The rate in January 2025, half a year of trend before the year's middle.
  startMt: mt2025 * Math.pow(mt2030 / mt2025, -0.1),
  ...(activity !== undefined ? { activity } : {}),
});

export const EMISSIONS_2025: EmissionsSetup = {
  baseYearMt: 1251,
  before: [673, 649],
  sectors: [
    // Power and heat follow demand a little; industry emits as it produces (2025: −3.8 % with weak output).
    sector('energy', 'Energiewirtschaft', 189.1, 90, 0.5),
    sector('industry', 'Industrie', 144.1, 118, 1),
    sector('buildings', 'Gebäude', 103.4, 84),
    sector('transport', 'Verkehr', 146.3, 117),
    sector('agriculture', 'Landwirtschaft', 61, 55),
    sector('other', 'Abfall und Sonstiges', 5, 4),
  ],
};
