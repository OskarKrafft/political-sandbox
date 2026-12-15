/**
 * The real sitting calendar the game's months fall on (concept art round 5, the Kalender tab). Dates where they are
 * published; for later years a schema of the usual rhythm, marked as such (`approximate`), so the calendar never
 * pretends to know a session that is not scheduled yet.
 *
 * Sources: Bundestag, Sitzungskalender 2025 and 2026 (bundestag.de); Bundesrat, Plenarsitzungen 2025 (bundesrat.de,
 * Landesvertretungen); Europäischer Rat, Tagungen 2025; Landtagswahlen 2026 as set by the Länder.
 */

/** A sitting week of the Bundestag: Monday to Friday, as ISO dates (yyyy-mm-dd). */
export type Week = [start: string, end: string];

export const BUNDESTAG_WEEKS: Record<number, Week[]> = {
  2025: [
    ['2025-01-27', '2025-01-31'], ['2025-02-10', '2025-02-11'], ['2025-03-24', '2025-03-28'],
    ['2025-05-12', '2025-05-16'], ['2025-05-19', '2025-05-23'], ['2025-06-02', '2025-06-06'], ['2025-06-23', '2025-06-27'],
    ['2025-07-07', '2025-07-11'], ['2025-09-08', '2025-09-12'], ['2025-09-15', '2025-09-18'], ['2025-09-22', '2025-09-26'],
    ['2025-10-06', '2025-10-10'], ['2025-10-13', '2025-10-17'], ['2025-11-03', '2025-11-07'], ['2025-11-10', '2025-11-14'],
    ['2025-11-24', '2025-11-28'], ['2025-12-01', '2025-12-05'], ['2025-12-15', '2025-12-19'],
  ],
  2026: [
    ['2026-01-12', '2026-01-16'], ['2026-01-26', '2026-01-30'], ['2026-02-23', '2026-02-27'], ['2026-03-02', '2026-03-06'],
    ['2026-03-16', '2026-03-20'], ['2026-03-23', '2026-03-27'], ['2026-04-13', '2026-04-17'], ['2026-04-20', '2026-04-24'],
    ['2026-05-04', '2026-05-08'], ['2026-05-18', '2026-05-22'], ['2026-06-08', '2026-06-12'], ['2026-06-22', '2026-06-26'],
    ['2026-07-06', '2026-07-10'], ['2026-09-07', '2026-09-11'], ['2026-09-21', '2026-09-25'], ['2026-10-05', '2026-10-09'],
    ['2026-10-12', '2026-10-16'], ['2026-11-02', '2026-11-06'], ['2026-11-09', '2026-11-13'], ['2026-11-23', '2026-11-27'],
    ['2026-12-07', '2026-12-11'], ['2026-12-14', '2026-12-18'],
  ],
};

/** Plenary sessions of the Bundesrat (Fridays). */
export const BUNDESRAT_SESSIONS: Record<number, string[]> = {
  2025: ['2025-02-14', '2025-03-14', '2025-03-21', '2025-04-11', '2025-05-23', '2025-06-13', '2025-07-11', '2025-09-26', '2025-10-17', '2025-11-21', '2025-12-19'],
};

/** Meetings of the European Council (the summit's first day). */
export const EU_SUMMITS: Record<number, { date: string; days: number }[]> = {
  2025: [{ date: '2025-03-20', days: 2 }, { date: '2025-06-26', days: 2 }, { date: '2025-10-23', days: 2 }, { date: '2025-12-18', days: 2 }],
};

/** Landtag elections whose date is set (the engine knows the month; the day comes from here). */
export const LAND_ELECTION_DAYS: Record<string, string[]> = {
  BW: ['2026-03-08'], RP: ['2026-03-22'], ST: ['2026-09-06'], MV: ['2026-09-20'], BE: ['2026-09-20'],
};

const pad = (value: number) => String(value).padStart(2, '0');
export const isoDate = (year: number, month: number, day: number): string => `${year}-${pad(month)}-${pad(day)}`;

/** The dates of a weekday (0 Sunday … 6 Saturday) in a month. */
export function weekdaysOf(year: number, month: number, weekday: number): number[] {
  const days: number[] = [];
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  for (let day = 1; day <= last; day++) if (new Date(Date.UTC(year, month - 1, day)).getUTCDay() === weekday) days.push(day);
  return days;
}

/**
 * The Bundestag's sitting weeks in a month: published ones, else the usual rhythm (the second and third full week,
 * none in August), marked approximate.
 */
export function sittingWeeks(year: number, month: number): { weeks: Week[]; approximate: boolean } {
  const known = BUNDESTAG_WEEKS[year];
  if (known) return { weeks: known.filter(([start]) => Number(start.slice(5, 7)) === month), approximate: false };
  if (month === 8) return { weeks: [], approximate: true };
  const mondays = weekdaysOf(year, month, 1).filter(day => day + 4 <= new Date(Date.UTC(year, month, 0)).getUTCDate());
  return { weeks: mondays.slice(1, 3).map(day => [isoDate(year, month, day), isoDate(year, month, day + 4)] as Week), approximate: true };
}

/** The Bundesrat's plenary days in a month: published ones, else the third Friday (none in August), approximate. */
export function bundesratDays(year: number, month: number): { days: string[]; approximate: boolean } {
  const known = BUNDESRAT_SESSIONS[year];
  if (known) return { days: known.filter(date => Number(date.slice(5, 7)) === month), approximate: false };
  if (month === 8) return { days: [], approximate: true };
  const friday = weekdaysOf(year, month, 5)[2];
  return { days: friday ? [isoDate(year, month, friday)] : [], approximate: true };
}
