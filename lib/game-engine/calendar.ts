/**
 * The calendar (concept art round 5, the Kalender tab): the game's months laid on the real sitting calendar. Read-only:
 * a projection of the world for the screen, never game state. The world decides in months; the calendar places each
 * decision on the day its body sits that month (the Bundesrat's plenary Friday, the Bundestag's sitting week, the
 * cabinet's Wednesday), and says so where the day is only the usual rhythm.
 */

import type { GameState } from '../types/game-state';
import type { Proposal, StageKind, StageRecord, World } from '../types/world';
import { calendarMonth, calendarYear, monthLabel } from './world/fiscal';
import { upcomingLandElections } from './world/laender';
import { nextElectionRound } from './Campaign';
import { stageVoteRound, voteRound } from './world/legislation';
import { TV_SHOW } from './press-screen';
import { EU_SUMMITS, LAND_ELECTION_DAYS, bundesratDays, isoDate, sittingWeeks, weekdaysOf, type Week } from '../game-data/parliament-calendar';

export type CalendarKind = 'parliament' | 'government' | 'party' | 'media' | 'eu_land' | 'election';

export interface CalendarEntry {
  /** ISO date, or null when the world knows only the month. */
  date: string | null;
  round: number;
  title: string;
  note?: string;
  kind: CalendarKind;
  /** The player's own business (their bill, their party's election). */
  own?: boolean;
  /** The day follows the usual rhythm, not a published calendar. */
  approximate?: boolean;
  /** The proposal this entry decides, and at which stage of its procedure. */
  proposal?: string;
  stage?: number;
  /** The vote that settles the proposal: its last stage, or the one that ended it. */
  final?: boolean;
  /** A later stage of a pending proposal, in the month it is due if every stage before it passes. */
  expected?: boolean;
  /** It is over: how it went. */
  result?: 'passed' | 'failed' | 'done';
  /** The vote as recorded, for a proposal's past stage. */
  record?: StageRecord;
  /** A few letters where there is no room for the title („BW“). */
  short?: string;
  /** Part of the background (the weekly cabinet, a public holiday): on the grid, not in the lists of what to prepare. */
  background?: boolean;
}

export interface MonthCalendar {
  round: number;
  year: number;
  /** 1–12. */
  month: number;
  label: string;
  entries: CalendarEntry[];
  weeks: Week[];
  /** Some dates of this month follow the usual rhythm, not a published calendar. */
  approximate: boolean;
}

const STAGE_KIND: Partial<Record<StageKind, CalendarKind>> = {
  coalition: 'government', cabinet: 'government', bundestag: 'parliament', bundesrat: 'parliament',
  party_conference: 'party', member_states: 'eu_land', commission: 'eu_land',
};

/**
 * The round in which a pending proposal's current stage is expected to be decided. The world decides a stage in the step
 * that reaches `stageStartedRound + months`, i.e. as the month before ends (screen audit 2: the calendar put opposition
 * motions a month later than the Lage said). A suspensive veto's delay is already in `stageStartedRound` (mechanics:
 * legislation). One rule for every screen: the Kalender, a locked card and the motion's outlook on Lage.
 */
export const stageRound = (world: World, proposal: Proposal): number => stageVoteRound(world, proposal);

/** „land.bw“ as the calendar writes it: „BW“. */
const landCode = (land: string) => land.replace(/^land\./, '').toUpperCase();

/** The day a stage of this kind sits in a month, from the calendar; null where the world knows only the month. */
function stageDay(kind: StageKind, year: number, month: number): { date: string | null; approximate: boolean } {
  if (kind === 'bundesrat') {
    const { days, approximate } = bundesratDays(year, month);
    return { date: days.at(-1) ?? null, approximate };
  }
  if (kind === 'bundestag') {
    const { weeks, approximate } = sittingWeeks(year, month);
    return { date: weeks.at(-1)?.[1] ?? null, approximate };
  }
  if (kind === 'cabinet') {
    const wednesday = weekdaysOf(year, month, 3)[1];
    return { date: wednesday ? isoDate(year, month, wednesday) : null, approximate: true };
  }
  if (kind === 'coalition') {
    const tuesday = weekdaysOf(year, month, 2).at(-1);
    return { date: tuesday ? isoDate(year, month, tuesday) : null, approximate: true };
  }
  if (kind === 'party_conference') {
    const saturday = weekdaysOf(year, month, 6).at(-1);
    return { date: saturday ? isoDate(year, month, saturday) : null, approximate: true };
  }
  return { date: null, approximate: false };
}

/** The month of a round on the calendar: its sessions, the bills decided in it (or due), elections and summits. Works for months behind us too. */
export function monthCalendar(state: GameState, round: number): MonthCalendar {
  const world = state.world;
  const year = world ? calendarYear(world, round) : 2025 + Math.floor(round / 12);
  const month = calendarMonth(round);
  const entries: CalendarEntry[] = [];
  const weeks = sittingWeeks(year, month);
  const bundesrat = bundesratDays(year, month);
  let approximate = weeks.approximate || bundesrat.approximate;

  // The cabinet meets on Wednesdays (Bundesregierung, Geschäftsordnung: weekly), outside August's summer break.
  if (month !== 8) for (const day of weekdaysOf(year, month, 3)) entries.push({ date: isoDate(year, month, day), round, title: 'Kabinett', kind: 'government', background: true });
  for (const date of bundesrat.days) entries.push({ date, round, title: 'Bundesrat', note: 'Plenarsitzung', kind: 'parliament', ...(bundesrat.approximate ? { approximate: true } : {}) });
  for (const summit of EU_SUMMITS[year] ?? []) if (Number(summit.date.slice(5, 7)) === month) entries.push({ date: summit.date, round, title: 'EU-Gipfel', note: `Europäischer Rat, ${summit.days} Tage`, kind: 'eu_land' });
  if (month === 10) entries.push({ date: isoDate(year, 10, 3), round, title: 'Deutsche Einheit', note: 'Feiertag', kind: 'media', background: true });

  if (world) {
    // The bills on the day their body sits: the stage this month decides, the votes it took, and the stages still ahead.
    for (const proposal of world.proposals ?? []) {
      const stages = world.procedures?.[proposal.procedure]?.stages ?? [];
      const place = (at: number, more: Partial<CalendarEntry>) => {
        const stage = stages[at];
        if (!stage) return;
        const day = stageDay(stage.kind, year, month);
        if (day.approximate && day.date) approximate = true;
        entries.push({
          date: day.date, round, title: proposal.title, note: stage.label, kind: STAGE_KIND[stage.kind] ?? 'parliament',
          own: proposal.author === world.meta.player, proposal: proposal.id, stage: at, ...(day.approximate ? { approximate: true } : {}), ...more,
        });
      };
      for (const record of proposal.record) {
        if (voteRound(record) !== round) continue;
        const final = proposal.status !== 'pending' && record === proposal.record.at(-1);
        place(record.stage, { result: record.passed ? 'passed' : 'failed', record, ...(final ? { final } : {}) });
      }
      if (proposal.status !== 'pending') continue;
      let due = stageRound(world, proposal);
      for (let at = proposal.stage; at < stages.length && due <= round; due += stages[++at]?.months ?? 0) {
        if (due === round) place(at, { ...(at > proposal.stage ? { expected: true } : {}), ...(at === stages.length - 1 ? { final: true } : {}) });
      }
    }
    for (const state of Object.values(world.actors)) {
      if (state.election?.next !== round) continue;
      entries.push({ date: null, round, title: 'Wahl in ' + state.displayName, note: 'Modelltermin · neue Regierung im EU-Rat möglich', kind: 'eu_land', approximate: true });
    }
    const gaza = world.international?.gaza;
    if (gaza && !gaza.truce && gaza.next === round) entries.push({ date: null, round, title: 'Gaza · UN-Sicherheitsrat', note: 'Vermittlung und humanitärer Zugang', kind: 'eu_land', approximate: true });
    for (const land of upcomingLandElections(world)) {
      if (land.round !== round) continue;
      const known = (LAND_ELECTION_DAYS[landCode(land.land)] ?? []).find(date => Number(date.slice(0, 4)) === year && Number(date.slice(5, 7)) === month) ?? null;
      entries.push({ date: known, round, title: `Landtagswahl ${land.name}`, note: `${land.votes} Stimmen im Bundesrat`, kind: 'election', short: landCode(land.land) });
    }
    // Behind us: how the Länder voted, the party conferences and who took the month's slot in the studio.
    for (const event of world.log) {
      const [subject, land] = event.id.split(':');
      const title = event.kind === 'decision' ? event.title : '';
      if (event.round === round && (subject === 'member-election' || subject === 'un-gaza' || subject === 'un-break') && event.kind === 'decision') {
        entries.push({ date: null, round, title, note: event.description, kind: 'eu_land', result: 'done' });
      }
      if (subject === 'landtag' && event.round === round) {
        const known = (LAND_ELECTION_DAYS[landCode(land)] ?? []).find(date => Number(date.slice(0, 4)) === year && Number(date.slice(5, 7)) === month) ?? null;
        entries.push({ date: known, round, title: title.split(': ')[0].replace('Landtagswahl in ', 'Landtagswahl '), note: title.split(': ')[1], kind: 'election', result: 'done', short: landCode(land) });
      }
      if (subject === 'conference' && event.id.endsWith(':decided') && event.round - 1 === round) {
        entries.push({ date: null, round, title: 'Bundesparteitag', note: title.replace(/^Parteitag: /, ''), kind: 'party', own: true, result: 'done' });
      }
    }
    for (const election of world.meta.elections ?? []) if (election.round === round) entries.push({ date: null, round, title: 'Bundestagswahl', kind: 'election', result: 'done' });
    for (const entry of world.people?.assignments ?? []) {
      if (entry.round === round && entry.task.kind === 'appearance') entries.push({ date: null, round, title: `${TV_SHOW.name} ${TV_SHOW.accent}`, note: `${world.people!.persons[entry.person]?.name ?? 'Deine Partei'} im Studio`, kind: 'media', result: 'done' });
    }
    if (nextElectionRound(state) === round) entries.push({ date: null, round, title: 'Bundestagswahl', kind: 'election', own: true });
    // The party's own events (screen audit 2: the calendar left out what the player has to prepare most). The delegates
    // vote in the step of `decides`, i.e. as the month before it ends; the world knows the month, not the day.
    const people = world.people;
    const conferenceRound = (decides: number) => Math.max(world.meta.round, decides - 1);
    if (people?.motion && conferenceRound(people.motion.decides) === round) {
      entries.push({ date: null, round, title: 'Bundesparteitag', note: `Abstimmung: ${people.motion.title}${people.motion.response ? ' · deine Antwort steht' : ''}`, kind: 'party', own: true });
    }
    if (people?.contest && conferenceRound(people.contest.decides) === round) {
      const name = (id: string) => people.persons[id]?.name ?? id;
      entries.push({ date: null, round, title: 'Parteitag: Wahl des Vorsitzes', note: `${name(people.contest.challenger)} gegen ${name(people.contest.holder)}`, kind: 'party', own: true });
    }
    // The month's prime-time slot (Presse): only this month's, while nobody of the party has taken it.
    if (round === world.meta.round && people && !people.assignments.some(entry => entry.round === round && entry.task.kind === 'appearance')) {
      entries.push({ date: null, round, title: `${TV_SHOW.name} ${TV_SHOW.accent}`, note: `Live-Interview, ${TV_SHOW.time} · ein Platz für deine Partei`, kind: 'media' });
    }
  }

  entries.sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999') || Number(!!b.own) - Number(!!a.own));
  return { round, year, month, label: world ? monthLabel(world, round) : `${year}`, entries, weeks: weeks.weeks, approximate };
}

/** What is ahead: the decided-on days from this month on, the player's own business first within a day. */
export function upcoming(state: GameState, months = 3): CalendarEntry[] {
  const from = state.world?.meta.round ?? state.round.number;
  return Array.from({ length: months }, (_, at) => monthCalendar(state, from + at).entries).flat()
    .filter(entry => (!entry.background || entry.proposal) && !entry.result && !entry.expected);
}

export interface TermProgress {
  /** The month of the term, from 1. */
  month: number;
  of: number;
  startRound: number;
  electionRound: number;
  /** Landtag elections within the term, grouped by month. */
  markers: { round: number; label: string }[];
}

/** Where the term stands: month n of the term, and the Landtag elections along it. */
export function termProgress(state: GameState): TermProgress {
  const world = state.world;
  const round = world?.meta.round ?? state.round.number;
  const startRound = world?.meta.elections?.at(-1)?.round ?? 1;
  const electionRound = Math.max(round, nextElectionRound(state));
  const markers = new Map<number, string[]>();
  if (world) for (const land of upcomingLandElections(world)) if (land.round <= electionRound) markers.set(land.round, [...(markers.get(land.round) ?? []), landCode(land.land)]);
  return {
    month: round - startRound + 1, of: electionRound - startRound + 1, startRound, electionRound,
    markers: [...markers.entries()].sort(([a], [b]) => a - b).map(([at, lands]) => ({ round: at, label: lands.join(', ') })),
  };
}
