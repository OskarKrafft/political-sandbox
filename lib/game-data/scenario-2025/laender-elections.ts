/**
 * The Länder at the polls (G32): each Land's party strength at the start and
 * its next Landtag election.
 *
 * Party strength is the Land's second-vote result at the Bundestag election of
 * 23 February 2025 — the same day the scenario starts, so every Land's
 * starting point is measured on one footing. During play the world swings it
 * with the national polls and adds the governing minister-president's bonus
 * (`lib/game-engine/world/laender.ts`); a Landtag election is not a Bundestag
 * election, and the swing is a stepping stone (gap register, G38).
 *
 * Sources: the Bundeswahlleiterin and the Länder's statistics offices and
 * returning officers (final results, March 2025). Values marked `est` were not
 * confirmed in this session (the official tables were not reachable from the
 * sandbox) and are the game's estimates within about a point; the others are
 * the official shares (Niedersachsen and the Saarland from tables whose
 * columns could not be checked, so marked as estimates throughout). Bavaria: the Freie Wähler (4.3 %) are counted with the
 * CSU, as the CSU's partner in government (the scenario's note on Bavaria).
 * Hamburg voted on 2 March 2025 (SPD and Greens continued); its next election
 * is in 2030.
 */

import type { Party } from '@/lib/types/enums';

export interface LandElectionData {
  /** The Land's actor id (`land.<id>`). */
  land: string;
  /** Second-vote shares (%) at the Bundestag election 2025. */
  shares: Partial<Record<Party, number>>;
  /** Shares not confirmed against the official table in this session. */
  est: Party[];
  /** The next regular Landtag election: year and month. */
  next: { year: number; month: number };
  /** Months between Landtag elections (Bremen four years, all others five). */
  termMonths: number;
}

export const LAENDER_ELECTIONS_2025: LandElectionData[] = [
  { land: 'land.bw', shares: { CDU: 31.6, AFD: 19.8, SPD: 14.2, GRUNE: 13.6, LINKE: 6.8, FDP: 5.6, BSW: 4.1 }, est: [], next: { year: 2026, month: 3 }, termMonths: 60 },
  { land: 'land.by', shares: { CDU: 41.5, AFD: 19.0, SPD: 11.6, GRUNE: 12.0, LINKE: 5.7, FDP: 2.8, BSW: 3.0 }, est: ['SPD', 'FDP', 'BSW'], next: { year: 2028, month: 10 }, termMonths: 60 },
  { land: 'land.be', shares: { LINKE: 19.9, CDU: 18.3, GRUNE: 16.8, AFD: 15.2, SPD: 15.1, BSW: 6.6, FDP: 3.6 }, est: ['BSW', 'FDP'], next: { year: 2026, month: 9 }, termMonths: 60 },
  { land: 'land.bb', shares: { AFD: 32.5, CDU: 18.1, SPD: 14.8, LINKE: 10.7, BSW: 10.7, GRUNE: 6.6, FDP: 3.2 }, est: [], next: { year: 2029, month: 9 }, termMonths: 60 },
  { land: 'land.hb', shares: { SPD: 23.1, CDU: 20.0, GRUNE: 14.6, LINKE: 14.3, AFD: 15.1, BSW: 4.6, FDP: 4.2 }, est: ['CDU', 'GRUNE', 'LINKE', 'AFD', 'BSW', 'FDP'], next: { year: 2027, month: 5 }, termMonths: 48 },
  { land: 'land.hh', shares: { SPD: 22.7, CDU: 20.7, GRUNE: 19.3, LINKE: 14.4, AFD: 10.9, BSW: 4.0, FDP: 4.7 }, est: ['SPD', 'CDU', 'LINKE', 'FDP'], next: { year: 2030, month: 3 }, termMonths: 60 },
  { land: 'land.he', shares: { CDU: 28.9, SPD: 18.4, AFD: 17.8, GRUNE: 12.6, LINKE: 8.7, FDP: 5.0, BSW: 3.8 }, est: ['BSW'], next: { year: 2028, month: 10 }, termMonths: 60 },
  { land: 'land.mv', shares: { AFD: 35.0, CDU: 17.8, SPD: 12.4, LINKE: 12.0, BSW: 10.6, GRUNE: 4.3, FDP: 3.0 }, est: ['BSW', 'GRUNE', 'FDP'], next: { year: 2026, month: 9 }, termMonths: 60 },
  { land: 'land.ni', shares: { CDU: 28.1, SPD: 23.0, AFD: 17.8, GRUNE: 11.5, LINKE: 8.1, FDP: 4.1, BSW: 3.8 }, est: ['CDU', 'SPD', 'AFD', 'GRUNE', 'LINKE', 'FDP', 'BSW'], next: { year: 2027, month: 10 }, termMonths: 60 },
  { land: 'land.nw', shares: { CDU: 30.1, SPD: 20.0, AFD: 16.8, GRUNE: 12.4, LINKE: 8.3, FDP: 4.4, BSW: 4.1 }, est: ['BSW'], next: { year: 2027, month: 5 }, termMonths: 60 },
  { land: 'land.rp', shares: { CDU: 30.6, AFD: 20.1, SPD: 18.6, GRUNE: 10.3, LINKE: 6.5, FDP: 4.6, BSW: 4.2 }, est: [], next: { year: 2026, month: 3 }, termMonths: 60 },
  { land: 'land.sl', shares: { CDU: 26.9, SPD: 21.9, AFD: 21.6, LINKE: 7.4, GRUNE: 7.2, FDP: 4.3, BSW: 6.0 }, est: ['CDU', 'SPD', 'AFD', 'LINKE', 'GRUNE', 'FDP', 'BSW'], next: { year: 2027, month: 3 }, termMonths: 60 },
  { land: 'land.sn', shares: { AFD: 37.3, CDU: 19.7, LINKE: 11.3, BSW: 9.0, SPD: 8.5, GRUNE: 6.5, FDP: 3.2 }, est: ['BSW'], next: { year: 2029, month: 9 }, termMonths: 60 },
  { land: 'land.st', shares: { AFD: 37.1, CDU: 19.2, BSW: 11.2, SPD: 11.0, LINKE: 10.8, GRUNE: 4.4, FDP: 3.1 }, est: [], next: { year: 2026, month: 9 }, termMonths: 60 },
  { land: 'land.sh', shares: { CDU: 29.0, SPD: 19.1, AFD: 16.3, GRUNE: 15.4, LINKE: 7.4, FDP: 4.4, SSW: 4.0, BSW: 3.0 }, est: ['CDU', 'SPD', 'AFD', 'GRUNE', 'LINKE', 'FDP', 'BSW'], next: { year: 2027, month: 5 }, termMonths: 60 },
  { land: 'land.th', shares: { AFD: 38.6, CDU: 18.6, LINKE: 15.2, BSW: 9.4, SPD: 8.8, GRUNE: 4.2, FDP: 2.8 }, est: ['BSW'], next: { year: 2029, month: 9 }, termMonths: 60 },
];
