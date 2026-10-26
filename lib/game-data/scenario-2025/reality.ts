import type { Party } from '@/lib/types/enums';

/*
 * The real world after the scenario's start (G14, vision 9.2: "a comparison
 * between your world and the real one"). Not an input: the world never reads
 * it. Polls are averages of published polls (percent of all votes, others
 * included); Landtag results are second votes. Where only some parties are
 * reported, only those are listed. `status` says how firm a figure is.
 * Collected October 26, 2026.
 */

export type RealityStatus = 'official' | 'preliminary' | 'average' | 'secondary';

export interface RealPoll {
  /** Game round: 0 is January 2025. */
  round: number;
  label: string;
  shares: Partial<Record<Party, number>>;
  status: RealityStatus;
  source: string;
}

export interface RealLandElection {
  land: string;
  round: number;
  label: string;
  shares: Partial<Record<Party, number>>;
  status: RealityStatus;
  source: string;
}

export const REAL_POLLS_2025: RealPoll[] = [
  {
    round: 1, label: 'Bundestagswahl, 23. Februar 2025', status: 'official', source: 'Bundeswahlleiterin, amtliches Endergebnis',
    shares: { CDU: 28.5, AFD: 20.8, SPD: 16.4, GRUNE: 11.6, LINKE: 8.8, BSW: 5.0, FDP: 4.3 },
  },
  {
    round: 2, label: 'Umfragen, März 2025', status: 'secondary', source: 'bundestagswahl-2029.com, Mittel der Institute',
    shares: { CDU: 27.8, AFD: 22.2 },
  },
  {
    round: 18, label: 'Umfragen, Juli 2026', status: 'average', source: 'DAWUM-Wahltrend vom 20. Juli 2026 (nach statistiken-aktuell.de)',
    shares: { AFD: 27.5, CDU: 21.9, GRUNE: 14.1, SPD: 12.1, LINKE: 11.4 },
  },
  {
    round: 21, label: 'Umfragen, Oktober 2026', status: 'average', source: 'Mittel aus INSA (24.10.), Verian (23.10.), YouGov (20.10.) und pollytix (20.10.), nach DAWUM',
    shares: { AFD: 28.75, CDU: 18.75, GRUNE: 15.0, SPD: 14.0, LINKE: 10.5, FDP: 4.25, BSW: 3.25 },
  },
];

export const REAL_LANDTAG_2026: RealLandElection[] = [
  {
    land: 'land.bw', round: 14, label: 'Baden-Württemberg, 8. März 2026', status: 'preliminary', source: 'Vorläufiges amtliches Endergebnis (landtagswahl-bw.de)',
    shares: { GRUNE: 30.2, CDU: 29.7, AFD: 18.8, SPD: 5.5 },
  },
  {
    land: 'land.rp', round: 14, label: 'Rheinland-Pfalz, 22. März 2026', status: 'secondary', source: 'bundestagswahl-2029.com',
    shares: { CDU: 31.0, SPD: 25.9, AFD: 19.5, GRUNE: 7.9 },
  },
  {
    land: 'land.st', round: 20, label: 'Sachsen-Anhalt, 6. September 2026', status: 'secondary', source: 'bundestagswahl-2029.com',
    shares: { AFD: 43.8, CDU: 17.2, SPD: 9.3, GRUNE: 8.9, LINKE: 8.6, BSW: 5.3 },
  },
  {
    land: 'land.mv', round: 20, label: 'Mecklenburg-Vorpommern, 20. September 2026', status: 'preliminary', source: 'Landtag Mecklenburg-Vorpommern, vorläufiges amtliches Endergebnis',
    shares: { AFD: 38.2, SPD: 35.5, LINKE: 6.5, GRUNE: 5.7, CDU: 4.9, BSW: 4.8, FDP: 1.0 },
  },
  {
    land: 'land.be', round: 20, label: 'Berlin, 20. September 2026', status: 'secondary', source: 'bundestagwahlumfrage.de, vorläufiges Ergebnis',
    shares: { LINKE: 25.7, CDU: 18.8, AFD: 16.3, GRUNE: 14.3, SPD: 12.1 },
  },
];
