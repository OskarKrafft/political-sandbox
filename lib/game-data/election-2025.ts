/**
 * 2025 Bundestagswahl Data.
 * Canonical source. See docs/ai_context/data_model.md.
 */

import type { ElectionResult } from '../types/static-data';

export const ELECTION_2025: ElectionResult = {
  totalSeats: 630,
  majorityThreshold: 316,
  results: {
    CDU: { seats: 208, percentage: 33.0 },
    AFD: { seats: 152, percentage: 24.1 },
    SPD: { seats: 120, percentage: 19.0 },
    GRUNE: { seats: 85, percentage: 13.5 },
    LINKE: { seats: 64, percentage: 10.2 },
    SSW: { seats: 1, percentage: 0.2 },
    FDP: { seats: 0, percentage: 3.5 },
    BSW: { seats: 0, percentage: 3.7 },
  },
};
