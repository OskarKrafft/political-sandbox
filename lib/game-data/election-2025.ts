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
