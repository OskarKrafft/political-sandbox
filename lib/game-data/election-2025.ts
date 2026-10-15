/**
 * 2025 Bundestagswahl Data.
 * Canonical source. See docs/ai_context/data_model.md.
 */

import type { ElectionResult } from '../types/static-data';

export const ELECTION_2025: ElectionResult = {
  totalSeats: 630,
  majorityThreshold: 316,
  // Second-vote shares of the preliminary official result (Bundeswahlleiterin,
  // press release 27/25 of 24 February 2025); CDU 22.6 % and CSU 6.0 % together.
  // Earlier versions held the seat shares here, which made CDU/CSU 33 % and the
  // SPD 19 % and calibrated the world to them.
  results: {
    CDU: { seats: 208, percentage: 28.6 },
    AFD: { seats: 152, percentage: 20.8 },
    SPD: { seats: 120, percentage: 16.4 },
    GRUNE: { seats: 85, percentage: 11.6 },
    LINKE: { seats: 64, percentage: 8.8 },
    SSW: { seats: 1, percentage: 0.2 },
    FDP: { seats: 0, percentage: 4.3 },
    BSW: { seats: 0, percentage: 4.97 },
    Sonstige: { seats: 0, percentage: 4.4 },
  },
};

/**
 * Second-vote shares at the previous Bundestag election (26 September 2021,
 * final official result, Bundeswahlleiter); CDU 18.9 % and CSU 5.2 % together.
 * The BSW did not stand. For the changes on election night.
 */
export const PREVIOUS_ELECTION_2021: Record<string, number> = {
  SPD: 25.7, CDU: 24.1, GRUNE: 14.8, FDP: 11.5, AFD: 10.3, LINKE: 4.9, SSW: 0.1,
};

/**
 * The strongest party by second votes in each Land on 23 February 2025
 * (Bundeszentrale für politische Bildung, "Wählerstimmen in Ländern und
 * Wahlkreisen"; Konrad-Adenauer-Stiftung, "Bundestagswahl in Deutschland
 * 2025"): the Union in the eight western Flächenländer (the CSU in Bavaria),
 * the AfD in the five eastern Flächenländer, the SPD in Bremen and Hamburg,
 * Die Linke in Berlin. Keys are the map's Land ids. For election night.
 */
export const STRONGEST_BY_LAND_2025: Record<string, { party: string; label: string }> = {
  bw: { party: 'CDU', label: 'CDU' }, by: { party: 'CDU', label: 'CSU' }, he: { party: 'CDU', label: 'CDU' }, ni: { party: 'CDU', label: 'CDU' },
  nw: { party: 'CDU', label: 'CDU' }, rp: { party: 'CDU', label: 'CDU' }, sl: { party: 'CDU', label: 'CDU' }, sh: { party: 'CDU', label: 'CDU' },
  bb: { party: 'AFD', label: 'AfD' }, mv: { party: 'AFD', label: 'AfD' }, sn: { party: 'AFD', label: 'AfD' }, st: { party: 'AFD', label: 'AfD' }, th: { party: 'AFD', label: 'AfD' },
  hb: { party: 'SPD', label: 'SPD' }, hh: { party: 'SPD', label: 'SPD' },
  be: { party: 'LINKE', label: 'Die Linke' },
};

/** Turnout on 23 February 2025: 82.5 %, the highest since reunification (Bundeswahlleiterin; KAS analysis). */
export const TURNOUT_2025 = 82.5;

/** The SPD's lowest Bundestag result before 2025: 20.5 % in 2017 (Bundeswahlleiter). 2025 set a new low at 16.4 %. */
export const SPD_LOWEST_BEFORE_2025 = 20.5;
