/*
 * Reference facts about the world outside Germany for the Atlas's world level
 * (Analyse › Atlas › Welt): who Germany trades with and which clubs it shares
 * with whom. These are facts of the scenario's start, not simulated state —
 * the world models trade only as the US tariff, China's export controls and
 * the energy price (geopolitics mechanic). The Atlas labels them as figures
 * of 2024 (gap G54).
 *
 * Trade: goods exports to and imports from Germany's 20 largest partners in
 * 2024, billion euros, rounded (Statistisches Bundesamt, foreign trade 2024;
 * cross-checked against Destatis' 2025 release, which gives the change on
 * 2024 for China and the United States). Only partners that are in the top 20
 * both ways are listed, so every row has both numbers.
 *
 * Clubs: NATO's 32 members since Sweden joined in March 2024, the G7 and the
 * G20 (19 states plus the EU and the African Union). EU membership comes from
 * the world's member-state actors, not from this file.
 */

/** German names of the countries this file and the world level mention (ISO 3166 alpha-2, as in the map). */
export const COUNTRY_NAMES: Record<string, string> = {
  AL: 'Albanien', AR: 'Argentinien', AT: 'Österreich', AU: 'Australien', BE: 'Belgien', BG: 'Bulgarien', BR: 'Brasilien',
  CA: 'Kanada', CH: 'Schweiz', CN: 'China', CZ: 'Tschechien', DE: 'Deutschland', DK: 'Dänemark', EE: 'Estland', ES: 'Spanien',
  FI: 'Finnland', FR: 'Frankreich', GB: 'Vereinigtes Königreich', GR: 'Griechenland', HR: 'Kroatien', HU: 'Ungarn',
  ID: 'Indonesien', IN: 'Indien', IS: 'Island', IT: 'Italien', JP: 'Japan', KR: 'Südkorea', LT: 'Litauen', LU: 'Luxemburg',
  LV: 'Lettland', ME: 'Montenegro', MK: 'Nordmazedonien', MX: 'Mexiko', NL: 'Niederlande', NO: 'Norwegen', PL: 'Polen',
  PT: 'Portugal', RO: 'Rumänien', RU: 'Russland', SA: 'Saudi-Arabien', SE: 'Schweden', SI: 'Slowenien', SK: 'Slowakei',
  TR: 'Türkei', UA: 'Ukraine', US: 'Vereinigte Staaten', ZA: 'Südafrika',
};

/** Goods trade with Germany in 2024, billion euros, rounded: exports from Germany, imports into Germany. */
export const TRADE_2024: Record<string, { exports: number; imports: number }> = {
  US: { exports: 161, imports: 91 }, CN: { exports: 89, imports: 156 }, NL: { exports: 110, imports: 95 },
  FR: { exports: 116, imports: 67 }, PL: { exports: 93, imports: 78 }, IT: { exports: 81, imports: 68 },
  AT: { exports: 77, imports: 51 }, GB: { exports: 80, imports: 36 }, CH: { exports: 67, imports: 52 },
  CZ: { exports: 51, imports: 60 }, BE: { exports: 58, imports: 48 }, ES: { exports: 54, imports: 38 },
  HU: { exports: 32, imports: 35 }, TR: { exports: 28, imports: 23 }, SE: { exports: 28, imports: 18 },
  JP: { exports: 21, imports: 22 }, RO: { exports: 22, imports: 19 }, SK: { exports: 17, imports: 20 },
};

export const NATO = ['AL', 'BE', 'BG', 'CA', 'CZ', 'DE', 'DK', 'EE', 'ES', 'FI', 'FR', 'GB', 'GR', 'HR', 'HU', 'IS', 'IT', 'LT', 'LU', 'LV', 'ME', 'MK', 'NL', 'NO', 'PL', 'PT', 'RO', 'SE', 'SI', 'SK', 'TR', 'US'];
export const G7 = ['CA', 'DE', 'FR', 'GB', 'IT', 'JP', 'US'];
export const G20 = ['AR', 'AU', 'BR', 'CA', 'CN', 'DE', 'FR', 'GB', 'ID', 'IN', 'IT', 'JP', 'KR', 'MX', 'RU', 'SA', 'TR', 'US', 'ZA'];
