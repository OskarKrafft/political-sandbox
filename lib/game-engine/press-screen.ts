/**
 * The press screen (concept art round 5, "Was über dich berichtet wird"):
 * read-only projections of `world.narratives`, the outlets and the party's
 * people. What the papers say comes from the stories the world computed and
 * their tones per outlet; the interview's options are the lines the engine
 * knows (`answerLine`), and their hints are the outlets' and wings' own
 * judgement of each stance. Nothing here writes the world.
 */

import type { Actor, InterviewAnswer, IssueId, Narrative, NarrativeFrame, Person, PersonId, World } from '@/lib/types/world';
import { actorsOfKind, segmentReading, wingsOf } from './world/model';
import { coverageTone, exclusion } from './world/media-norm';
import { audienceOf, userVoiceOf } from './world/platforms';
import { withArticle } from './world/party-names';
import { answerCounterpart, answerLine, assign, assignmentBlockReason, billIssue } from './world/people';
import { freeSlots, ministryFields, officesOf } from './world/people-core';
import { model } from './world/settings';
import { listed } from '../text/list';
import { toneWord, type ToneWord } from '@/lib/text/tone';
import { ownPending } from './team-screen';
import { logIndex, outletHeadlines } from './press-headlines';

/** The fictional prime-time interview and its host (owner's decision of December 15: no real people). */
export const TV_SHOW = { name: 'Klartext', accent: 'um zehn', host: 'Nina Brückner', time: '21:45' } as const;

export const FRAME_WORDS: Record<NarrativeFrame, string> = {
  profile: 'Profil', promise: 'Versprechen', achievement: 'Erfolg', conflict: 'Konflikt', unity: 'Geschlossenheit',
  accountability: 'Rechenschaft', listening: 'Zuhören', crisis: 'Krise', mobilisation: 'Mobilisierung',
};

/** How each outlet sounds at a tone (a presentation of the computed tone, in the outlet's voice). */
const VOICES: Record<string, Record<ToneWord, string>> = {
  bild: { kritisch: 'aufgeregt', neutral: 'laut', positiv: 'jubelnd' },
  taz: { kritisch: 'spöttisch', neutral: 'gemischt', positiv: 'wohlwollend' },
  faz: { kritisch: 'skeptisch', neutral: 'nüchtern', positiv: 'anerkennend' },
  oer: { kritisch: 'kritisch', neutral: 'sachlich', positiv: 'freundlich' },
  social: { kritisch: 'empört', neutral: 'gespalten', positiv: 'begeistert' },
};
export const outletVoice = (outlet: string, tone: number): string => VOICES[outlet]?.[toneWord(tone)] ?? toneWord(tone);

/** An outlet as the subject or object of a sentence („die sozialen Medien“), else its name. */
const OUTLET_IN_SENTENCE: Record<string, string> = { social: 'die sozialen Medien' };

/**
 * Why the newsrooms keep their distance to this party, in a sentence for the
 * press screen („Alle anderen Parteien schließen eine Zusammenarbeit mit der
 * AfD aus. …“), or '' where they do not: the party is not excluded, the
 * assumption `media_firewall` treats it like any party, or no outlet keeps
 * the boundary (`toneCeiling` in `world/media-norm.ts`).
 */
export function distanceWords(world: World, party: string): string {
  const excluded = exclusion(world, party);
  const assumption = world.assumptions?.media_firewall;
  const option = assumption?.options.find(candidate => candidate.id === assumption.current) ?? assumption?.options.find(candidate => candidate.id === assumption.defaultOption);
  const outlets = actorsOfKind(world, 'media_outlet');
  if (!excluded || !option || option.value >= 1 || !outlets.some(outlet => (outlet.traits.gatekeeping ?? 0) > 0)) return '';
  const name = world.actors[party]?.displayName ?? party;
  const dative = withArticle(name, 'dative');
  const to = /^der /.test(dative) ? dative.replace(/^der /, 'zur ') : /^dem /.test(dative) ? dative.replace(/^dem /, 'zum ') : `zu ${dative}`;
  // A firewall that bends in parliament (assumption „Hält die Brandmauer?“) leaves the parties' distance, and the papers', incomplete.
  const parties = excluded >= 0.99 ? `Alle anderen Parteien schließen eine Zusammenarbeit mit ${dative} aus.` : `Die anderen Parteien halten Abstand ${to}, wenn auch nicht ganz.`;
  const how = excluded < 0.99 ? `berichten deshalb zurückhaltender über ${withArticle(name, 'accusative')} als über andere Parteien`
    : option.value <= -0.5 ? `warnen deshalb in jeder Meldung vor ${dative}` : `berichten deshalb nie wohlwollend über ${withArticle(name, 'accusative')}`;
  const open = outlets.filter(outlet => !((outlet.traits.gatekeeping ?? 0) > 0)).map(outlet => OUTLET_IN_SENTENCE[outlet.id] ?? outlet.displayName);
  return `${parties} Zeitungen und Sender ${how}${open.length ? `, anders als ${open.join(' und ')}` : ''} (Annahme „${option.label}“).`;
}

/** The least share of a platform's audience each side needs before the press screen calls its users split: a tenth. */
const SPLIT_SHARE = 0.1;

/**
 * Who cheers and who rages about a story on a platform that speaks with its
 * users' voice („Soziale Medien: Junge Erwachsene begeistert, Selbstständige
 * & Mittelstand empört.“): the largest group on each side by audience
 * (`world/platforms.ts`), each group reading the story by its own view. ''
 * when the story has no stance, or fewer than a tenth of the users stand on
 * one of the sides.
 */
export function usersSplit(world: World, story: Pick<Narrative, 'issue' | 'stance' | 'frame' | 'from' | 'toneRule'>): string {
  if (!story.issue || story.stance === null) return '';
  const platform = actorsOfKind(world, 'media_outlet').find(outlet => userVoiceOf(outlet) > 0);
  if (!platform) return '';
  const readings = audienceOf(world, platform).map(entry => ({ ...entry, tone: segmentReading(platform, entry.segment, story) }));
  const total = readings.reduce((sum, entry) => sum + entry.weight, 0);
  const side = (word: ToneWord) => readings.filter(entry => toneWord(entry.tone) === word).sort((a, b) => b.weight - a.weight || a.segment.id.localeCompare(b.segment.id));
  const pro = side('positiv');
  const contra = side('kritisch');
  const share = (entries: typeof readings) => entries.reduce((sum, entry) => sum + entry.weight, 0) / (total || 1);
  if (!pro.length || !contra.length || share(pro) < SPLIT_SHARE || share(contra) < SPLIT_SHARE) return '';
  return `${platform.displayName}: ${pro[0].segment.displayName} ${outletVoice(platform.id, 1)}, ${contra[0].segment.displayName} ${outletVoice(platform.id, -1)}.`;
}

/** Stories still running (attention left). */
const LIVE = 0.02;
const live = (world: World): Narrative[] => (world.narratives ?? []).filter(story => story.intensity > LIVE);

const subjectName = (world: World, subject: string): string =>
  subject === 'government' ? 'Bundesregierung' : world.actors[subject]?.displayName ?? subject;

/** The player's side in the papers: the party, and the government while the party governs. */
export function playerSubjects(world: World): Set<string> {
  const governing = (world.meta.governingParties as string[]).includes(world.meta.player);
  return new Set<string>([world.meta.player, ...(governing ? ['government'] : [])]);
}

export interface PressTopic { issue: IssueId | null; label: string; share: number }

/** The share of all running coverage by issue, largest first (stories on no issue count as "Allgemein"). */
export function pressTopics(world: World, limit = 4): PressTopic[] {
  const totals = new Map<IssueId | null, number>();
  for (const story of live(world)) totals.set(story.issue, (totals.get(story.issue) ?? 0) + story.intensity);
  const sum = [...totals.values()].reduce((a, b) => a + b, 0);
  if (!sum) return [];
  return [...totals.entries()]
    .map(([issue, value]) => ({ issue, label: issue ? world.issues[issue]?.label ?? issue : 'Allgemein', share: value / sum }))
    .sort((a, b) => b.share - a.share || a.label.localeCompare(b.label))
    .slice(0, limit);
}

export interface OutletReading { id: string; name: string; tone: number; voice: string }
/** An outlet's reading of a story with its headline in the outlet's voice (`press-headlines.ts`). */
export interface PressReading extends OutletReading { headline: string }

export interface PressItem {
  id: string;
  /** The story's title as the world wrote it. */
  title: string;
  /** What it says, in a neutral register ("SPD will höhere Beiträge großer Vermögen fordern"). */
  fact: string;
  /** Who is for and who against, when several groups campaign on one bill. */
  sides?: string;
  issue: IssueId | null;
  issueLabel: string;
  subject: string;
  subjectName: string;
  about: 'player' | 'other';
  /** The player started it with an own act (`ownMessage`). */
  own: boolean;
  frame: string;
  round: number;
  intensity: number;
  /** The outlet that writes it loudest (the largest tone either way), with its headline. */
  lead: PressReading;
  readings: PressReading[];
  /** A headline the narrator wrote for this outlet this month, when there is one. */
  headline?: string;
  /** Why the newsrooms keep their distance to the story's party (`distanceWords`), when they do. */
  distance?: string;
  /** Which users cheer and which rage on a platform without a newsroom (`usersSplit`), when they are split. */
  users?: string;
}

/** A group's campaign on a bill, as the lobby mechanic titles its story ("Gewerkschaften für „…“"). */
const CAMPAIGN_STORY = /^(.+) (für|gegen) „(.+)“$/;
function campaignOf(story: Narrative): { name: string; side: 'für' | 'gegen'; bill: string } | null {
  const match = story.id.startsWith('campaign:') ? story.title.match(CAMPAIGN_STORY) : null;
  return match ? { name: match[1], side: match[2] as 'für' | 'gegen', bill: match[3] } : null;
}

/**
 * The running stories, loudest first, each with the outlet that writes it
 * most strongly and every outlet's reading. Headlines the narrator wrote for
 * the month are matched to stories about the player's side by outlet name.
 * The groups' campaigns on one bill are one story (second audit: four
 * campaigns on one motion filled the list), read as their attention-weighted
 * mean, which is what they add up to for the readers.
 */
export function pressItems(world: World, narrated: { outlet: string; text: string }[] = [], limit = 6): PressItem[] {
  const outlets = actorsOfKind(world, 'media_outlet');
  const mine = playerSubjects(world);
  const sorted = live(world).sort((a, b) => b.round - a.round || b.intensity - a.intensity || a.id.localeCompare(b.id));
  const campaigns = new Map<string, Narrative[]>();
  for (const story of sorted) {
    const campaign = campaignOf(story);
    if (campaign) campaigns.set(`${campaign.bill}|${story.subject}`, [...(campaigns.get(`${campaign.bill}|${story.subject}`) ?? []), story]);
  }
  const stories = sorted.map(story => {
    const campaign = campaignOf(story);
    const group = campaign ? campaigns.get(`${campaign.bill}|${story.subject}`)! : [];
    if (!campaign || group.length < 2) return story;
    const names = (side: 'für' | 'gegen') => [...new Set(group.map(campaignOf).filter(entry => entry?.side === side).map(entry => entry!.name))];
    const sides = [names('für').length ? `dafür ${listed(names('für'))}` : '', names('gegen').length ? `dagegen ${listed(names('gegen'))}` : ''].filter(Boolean).join(', ');
    const weight = group.reduce((sum, entry) => sum + entry.intensity, 0);
    const tones = Object.fromEntries(outlets.filter(outlet => group.some(entry => entry.tones[outlet.id] !== undefined)).map(outlet => [outlet.id,
      Math.round(group.reduce((sum, entry) => sum + entry.intensity * (entry.tones[outlet.id] ?? 0), 0) / weight * 100) / 100]));
    return { ...story, title: `Verbände zu „${campaign.bill}“: ${sides}`, intensity: Math.min(1, weight), tones };
  });
  // One story per title and subject: a repeated card is one story, not two, and so is one message on several issues
  // (second audit: „Parteitag fordert ein sichtbares Profil“ stood three times); the loudest issue carries it.
  const seen = new Set<string>();
  const unique = stories.filter(story => {
    const key = `${story.title}|${story.subject}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).sort((a, b) => b.intensity - a.intensity || b.round - a.round || a.id.localeCompare(b.id)).slice(0, limit);
  const used = new Set<string>();
  const log = logIndex(world);
  return unique.map(story => {
    const { fact, headlines } = outletHeadlines(world, story, log);
    const readings = outlets.filter(outlet => story.tones[outlet.id] !== undefined)
      .map(outlet => ({ id: outlet.id, name: outlet.displayName, tone: story.tones[outlet.id], voice: outletVoice(outlet.id, story.tones[outlet.id]), headline: headlines[outlet.id] }));
    const lead = [...readings].sort((a, b) => Math.abs(b.tone) - Math.abs(a.tone) || a.name.localeCompare(b.name))[0]
      ?? { id: 'oer', name: 'ARD/ZDF', tone: 0, voice: 'sachlich', headline: fact.topic ? `${fact.topic}: ${fact.text}` : fact.text };
    const about = mine.has(story.subject) ? 'player' as const : 'other' as const;
    const match = about === 'player' && story.round === world.meta.round
      ? narrated.find(entry => !used.has(entry.outlet) && entry.outlet.toLowerCase() === lead.name.toLowerCase()) : undefined;
    if (match) used.add(match.outlet);
    const distance = distanceWords(world, story.subject);
    const users = usersSplit(world, story);
    return {
      id: story.id, title: story.title, fact: fact.text, ...(fact.sides ? { sides: fact.sides } : {}), ...(distance ? { distance } : {}), ...(users ? { users } : {}),
      issue: story.issue, issueLabel: story.issue ? world.issues[story.issue]?.label ?? story.issue : 'Allgemein',
      subject: story.subject, subjectName: subjectName(world, story.subject), about, own: ownMessage(world, story), frame: FRAME_WORDS[story.frame], round: story.round,
      intensity: story.intensity, lead, readings, ...(match ? { headline: match.text } : {}),
    };
  });
}

export interface OutletClimate { id: string; name: string; tone: number | null; voice: string; spread: [number, number] | null }

/** Every outlet's running tone towards the player's side (intensity-weighted), with the range of its stories. */
export function mediaClimate(world: World): OutletClimate[] {
  const mine = playerSubjects(world);
  const stories = live(world).filter(story => mine.has(story.subject));
  return actorsOfKind(world, 'media_outlet').map(outlet => {
    let weight = 0;
    let sum = 0;
    let low = Infinity;
    let high = -Infinity;
    for (const story of stories) {
      const tone = story.tones[outlet.id];
      if (tone === undefined) continue;
      weight += story.intensity;
      sum += story.intensity * tone;
      low = Math.min(low, tone);
      high = Math.max(high, tone);
    }
    const tone = weight ? Math.round((sum / weight) * 100) / 100 : null;
    return { id: outlet.id, name: outlet.displayName, tone, voice: tone === null ? 'still' : outletVoice(outlet.id, tone), spread: weight ? [low, high] as [number, number] : null };
  });
}

/**
 * How the papers report a move the player made this month, right after it (persona quick check, December 23, 2026:
 * Selin wanted to see at once how the media react): the loudest story the act set off, as the outlets print it. The
 * stories exist the moment the act is made (`applyActs`), so this is the coverage itself, not a forecast. Null when the
 * move set off no story (an offer behind closed doors) or was not made this month.
 */
export function moveCoverage(world: World, sourceId: string, outlets: string[] = ['bild', 'taz', 'faz']): { fact: string; readings: PressReading[] } | null {
  let act: World['log'][number] | undefined;
  for (let index = world.log.length - 1; index >= 0 && !act; index--) {
    const entry = world.log[index];
    if (entry.kind === 'action' && entry.round === world.meta.round && entry.actor === world.meta.player && entry.sourceId === sourceId) act = entry;
  }
  if (!act) return null;
  const story = (world.narratives ?? []).filter(entry => entry.sourceLogId === act.id).sort((a, b) => b.intensity - a.intensity || a.id.localeCompare(b.id))[0];
  if (!story) return null;
  const { fact, headlines } = outletHeadlines(world, story, new Map([[act.id, act]]));
  const names = new Map(actorsOfKind(world, 'media_outlet').map(outlet => [outlet.id, outlet.displayName]));
  const readings = outlets.filter(id => story.tones[id] !== undefined && headlines[id])
    .map(id => ({ id, name: names.get(id) ?? id, tone: story.tones[id], voice: outletVoice(id, story.tones[id]), headline: headlines[id] }));
  return readings.length ? { fact: fact.text, readings } : null;
}

/** The player's own loudest story of the month and how the outlets read it, or null. */
export function lineOfTheWeek(world: World): { title: string; issueLabel: string; frame: string; best: OutletReading | null; worst: OutletReading | null } | null {
  const own = (world.narratives ?? []).filter(story => story.round === world.meta.round && ownMessage(world, story))
    .sort((a, b) => b.intensity - a.intensity || a.id.localeCompare(b.id))[0];
  if (!own) return null;
  const readings = actorsOfKind(world, 'media_outlet').filter(outlet => own.tones[outlet.id] !== undefined)
    .map(outlet => ({ id: outlet.id, name: outlet.displayName, tone: own.tones[outlet.id], voice: outletVoice(outlet.id, own.tones[outlet.id]) }))
    .sort((a, b) => b.tone - a.tone || a.name.localeCompare(b.name));
  return {
    title: own.title, issueLabel: own.issue ? world.issues[own.issue]?.label ?? own.issue : 'Allgemein', frame: FRAME_WORDS[own.frame],
    best: readings[0] ?? null, worst: readings.length > 1 ? readings[readings.length - 1] : null,
  };
}

/**
 * A story the player started with an own act — a card, a course, a statement or an interview of the team — not one a
 * wing's motion or a person's own word made about the party (screen audit 2: "Dein Satz der Woche" quoted the Jusos'
 * motion against the leadership).
 */
export function ownMessage(world: World, story: Narrative): boolean {
  return story.subject === world.meta.player && story.channel !== 'party' && !!story.sourceLogId?.startsWith('action:');
}

/**
 * The party's appearances and statements so far, latest first: the team's (assignments) and the player's own public
 * messages from cards and courses (screen audit 2: a TV interview played as a card was missing here).
 */
export function ownAppearances(world: World, limit = 8) {
  const assigned = (world.people?.assignments ?? [])
    .filter(entry => entry.task.kind === 'appearance' || entry.task.kind === 'statement')
    .map(entry => ({ id: entry.id, round: entry.round, person: world.people!.persons[entry.person]?.name ?? entry.person, outcome: entry.outcome, tone: entry.tone, tv: entry.task.kind === 'appearance' }));
  // One line per act, however many issues its message touched; the team's acts are listed above already.
  const played = new Map<string, { id: string; round: number; person: string; outcome: string; tone: 'positive' | 'neutral' | 'negative'; tv: boolean }>();
  for (const story of world.narratives ?? []) {
    if (!ownMessage(world, story) || story.sourceLogId!.startsWith('action:assignment:') || played.has(story.sourceLogId!)) continue;
    played.set(story.sourceLogId!, { id: story.sourceLogId!, round: story.round, person: '', outcome: story.title, tone: 'neutral', tv: story.channel === 'tv' });
  }
  // Latest first (the sort is stable, so within a month the later act stays in front).
  return [...assigned.reverse(), ...[...played.values()].reverse()].sort((a, b) => b.round - a.round).slice(0, limit);
}

// ------------------------------------------------------------------
// Who speaks: the TV slot and statements
// ------------------------------------------------------------------

/** People in office who could still take on something this month, best on camera first. */
export function speakers(world: World): Person[] {
  const people = world.people;
  if (!people) return [];
  return Object.values(people.persons)
    .filter(person => !person.left && officesOf(people, person.id).some(office => freeSlots(world, office) > 0))
    .sort((a, b) => b.skills.media - a.skills.media || a.name.localeCompare(b.name));
}

export interface TvSlot {
  /** Who already used the month's slot, if anyone. */
  usedBy: string | null;
  chair: Person | null;
  /** The best on camera among those with a free assignment, when it is not the chair. */
  best: Person | null;
  /** Why the chair cannot go, or null. */
  chairBlocked: string | null;
}

/** The month's prime-time slot: who could take it and whether it is gone. */
export function tvSlot(world: World): TvSlot {
  const people = world.people;
  if (!people) return { usedBy: null, chair: null, best: null, chairBlocked: 'In diesem älteren Spielstand nicht verfügbar.' };
  const used = people.assignments.find(entry => entry.round === world.meta.round && entry.task.kind === 'appearance');
  const chairId = Object.values(people.offices).find(office => office.kind === 'party_chair')?.holder ?? null;
  const chair = chairId ? people.persons[chairId] : null;
  const anyIssue = Object.keys(world.issues)[0];
  const chairBlocked = chair ? assignmentBlockReason(world, chair.id, { kind: 'appearance', issue: anyIssue }) : 'Die Partei hat gerade keinen Vorsitz.';
  const best = speakers(world).find(person => person.id !== chairId && !assignmentBlockReason(world, person.id, { kind: 'appearance', issue: anyIssue })) ?? null;
  return { usedBy: used ? people.persons[used.person]?.name ?? used.person : null, chair, best, chairBlocked };
}

/** The strength a person brings on camera, in words. */
export function mediaStrength(world: World, person: Person): 'stark' | 'solide' | 'schwach' {
  const p = model(world).people;
  return person.skills.media >= p.appearanceHigh ? 'stark' : person.skills.media >= p.appearanceMedium ? 'solide' : 'schwach';
}

// ------------------------------------------------------------------
// The interview
// ------------------------------------------------------------------

export interface InterviewOption {
  line: InterviewAnswer['line'];
  title: string;
  /** One word for the line, for a tally of the answers given ("Gesetz, Brücke"). */
  short: string;
  quote: string;
  /** What the world's actors make of this stance, in a few words. */
  hints: string[];
  stance: number;
  frame: NarrativeFrame;
  /** A score for the adviser's note (higher is better; see `adviserNote`). */
  score: number;
}

export interface InterviewQuestion {
  issue: IssueId;
  label: string;
  /** The question up to the addressee's name. */
  lead: string;
  options: InterviewOption[];
}

const pole = (world: World, issue: IssueId, stance: number): string =>
  stance >= 0.5 ? world.issues[issue].highPole : world.issues[issue].lowPole;

/** The pole a bill moves the course toward: its direction, not where the course ends up. */
export const billPole = (world: World, issue: IssueId, direction: 1 | -1): string =>
  direction > 0 ? world.issues[issue].highPole : world.issues[issue].lowPole;

/** The question's subject matter, in order: the party's own pending bills, the loudest running stories, the party's most salient issues. */
function interviewIssues(world: World, count: number): { issue: IssueId; bill?: { title: string; bundesrat: boolean } ; conflict?: boolean }[] {
  const picked: { issue: IssueId; bill?: { title: string; bundesrat: boolean }; conflict?: boolean }[] = [];
  const has = (issue: IssueId) => picked.some(entry => entry.issue === issue);
  for (const proposal of ownPending(world)) {
    // What the bill is about: the issue it moves most (the same rule decides which bill an answer stands by).
    const issue = billIssue(world, proposal);
    if (!issue || has(issue)) continue;
    // "Braucht noch die Länder" only where the Länder must consent (screen audit 2: it was asked of a budget law, which they can only delay).
    const consent = !!world.procedures?.[proposal.procedure]?.stages.slice(proposal.stage).some(entry => entry.kind === 'bundesrat' && (entry.rule === 'consent' || entry.rule === 'two_thirds_votes'));
    picked.push({ issue, bill: { title: proposal.title, bundesrat: consent } });
    if (picked.length >= count) return picked;
  }
  for (const topic of pressTopics(world, 8)) {
    if (!topic.issue || !world.issues[topic.issue] || has(topic.issue)) continue;
    const conflict = live(world).some(story => story.issue === topic.issue && story.frame === 'conflict' && story.subject === 'government');
    picked.push({ issue: topic.issue, conflict });
    if (picked.length >= count) return picked;
  }
  const salience = world.actors[world.meta.player].preferences.salience;
  for (const issue of Object.keys(world.issues).sort((a, b) => (salience[b] ?? 0) - (salience[a] ?? 0) || a.localeCompare(b))) {
    if (has(issue) || world.issues[issue].level === 'eu' || world.issues[issue].provenance === 'generated') continue;
    picked.push({ issue });
    if (picked.length >= count) break;
  }
  return picked;
}

function optionHints(world: World, issue: IssueId, stance: number, frame: NarrativeFrame, counterpart: string | null, from?: number): { hints: string[]; score: number } {
  const readings = actorsOfKind(world, 'media_outlet').map(outlet => ({ name: outlet.displayName, tone: coverageTone(world, outlet, { issue, stance, frame, from, subject: world.meta.player }) }))
    .sort((a, b) => b.tone - a.tone || a.name.localeCompare(b.name));
  const hints: string[] = [];
  const best = readings[0];
  const worst = readings[readings.length - 1];
  if (best && best.tone >= 0.2) hints.push(`${best.name} wohlwollend`);
  if (worst && worst.tone <= -0.2) hints.push(`${worst.name} kritisch`);
  const wings = wingsOf(world, world.meta.player).map(wing => ({ wing, distance: Math.abs((wing.preferences.ideal[issue] ?? 0.5) - stance) }))
    .sort((a, b) => a.distance - b.distance || a.wing.id.localeCompare(b.wing.id));
  const close = wings[0];
  const far = wings[wings.length - 1];
  if (far && far.distance > 0.25) hints.push(`Unmut bei ${shortWing(far.wing)}`);
  else if (close && close.distance < 0.08) hints.push(`${shortWing(close.wing)} zufrieden`);
  let counterpartScore = 0;
  if (counterpart) {
    const distance = Math.abs((world.actors[counterpart].preferences.ideal[issue] ?? 0.5) - stance);
    const name = world.actors[counterpart].displayName;
    if (distance < 0.15) hints.push(`${name} kann mitgehen`);
    else if (distance > 0.3) hints.push(`${name}: zu weit weg`);
    counterpartScore = 0.5 - distance;
  }
  const meanTone = readings.reduce((sum, entry) => sum + entry.tone, 0) / Math.max(1, readings.length);
  const wingScore = -wings.reduce((sum, entry) => sum + entry.distance * entry.wing.weight, 0);
  return { hints: hints.slice(0, 3), score: meanTone + wingScore + counterpartScore };
}

const shortWing = (wing: Actor): string => wing.displayName.replace(/ Kreis$/, '');

/** An issue as someone would say it on air: "Steuern und Haushalt", not "Steuern & Haushalt". */
const spoken = (label: string): string => label.replace(/\s*&\s*/g, ' und ');

/** The lines the engine knows on an issue, each as it would be said and with what the outlets, the wings and the counterpart make of it. */
function linesOn(world: World, issue: IssueId): InterviewOption[] {
  const counterpart = answerCounterpart(world);
  const counterpartName = counterpart ? world.actors[counterpart].displayName : null;
  const governing = (world.meta.governingParties as string[]).includes(world.meta.player);
  const said = spoken(world.issues[issue].label);
  const lines: InterviewAnswer['line'][] = counterpart ? ['course', 'bridge', 'sharpen'] : ['course', 'sharpen'];
  return lines.map(line => {
    const { stance, frame, counterpart: other, bill: own, from } = answerLine(world, { issue, line });
    const { hints, score } = optionHints(world, issue, stance, frame, counterpart, from);
    // With the player's own bill on the issue, holding course is standing by the bill, in the direction it moves.
    const title = line === 'course' ? (own ? 'Zum Gesetz stehen' : 'Kurs halten') : line === 'bridge' ? `Brücke zu ${counterpartName}` : 'Zuspitzen';
    const quote = line === 'course'
      ? own
        ? `Zu ‚${own.title}‘ stehen wir: Bei ${said} geht es damit Richtung ${billPole(world, issue, own.direction)}.`
        : `Bei ${said} bleiben wir klar: ${pole(world, issue, stance)}.`
      : line === 'bridge'
        ? `${governing ? 'Wir regieren zusammen' : 'Wir reichen die Hand'}: Bei ${said} gibt es einen Weg, den ${other ? world.actors[other].displayName : 'alle'} und wir tragen können.`
        : `Wer bei ${said} bremst, muss es den Leuten erklären. Wir geben da nicht nach.`;
    const short = line === 'course' ? (own ? 'Gesetz' : 'Kurs') : line === 'bridge' ? 'Brücke' : 'Zuspitzen';
    return { line, title, short, quote, hints, stance, frame, score };
  });
}

/** The questions of an interview with this person, each with the three lines the engine knows. */
export function interviewQuestions(world: World, personId: PersonId, count = 3): InterviewQuestion[] {
  void personId;
  return interviewIssues(world, count).map(({ issue, bill, conflict }) => {
    const label = world.issues[issue].label;
    const said = spoken(label);
    // The question is quoted on screen, so a title inside it takes the inner quotes.
    const lead = bill
      ? bill.bundesrat
        ? `Ihr Gesetz ‚${bill.title}‘ braucht noch die Länder. Wer zahlt am Ende`
        : `‚${bill.title}‘ liegt im Verfahren. Was sagen Sie denen, die das für falsch halten`
      : conflict
        ? `Die Koalition streitet über ${said}. Wer setzt sich durch`
        : `Viele Menschen sorgen sich um ${world.issues[issue].problemLabel}. Was ist Ihre Antwort`;
    return { issue, label, lead, options: linesOn(world, issue) };
  });
}

/** The general secretary's (or chair's) whispered advice: the option that scores best on the outlets, the wings and the counterpart together. */
export function adviserNote(world: World, interviewee: PersonId, question: InterviewQuestion): { by: Person | null; text: string } {
  const people = world.people;
  const offices = people ? Object.values(people.offices) : [];
  const byId = offices.find(office => office.kind === 'general_secretary' && office.holder && office.holder !== interviewee)?.holder
    ?? offices.find(office => office.kind === 'party_chair' && office.holder && office.holder !== interviewee)?.holder ?? null;
  const by = byId && people ? people.persons[byId] : null;
  const best = [...question.options].sort((a, b) => b.score - a.score)[0];
  const why = best.hints[0] ? ` Das trägt: ${best.hints.slice(0, 2).join(', ')}.` : '';
  return { by, text: `Bei ${spoken(question.label)}: ${best.title}.${why}` };
}

/** A line a statement can take on an issue: what is said, and what the wings and the partner make of it. */
export interface StatementLine { line: InterviewAnswer['line']; title: string; quote: string; hints: string[] }

/** The lines a statement can take on this issue, from the bridge to the sharpest. */
export function statementLines(world: World, issue: IssueId): StatementLine[] {
  const outlets = new Set(actorsOfKind(world, 'media_outlet').map(outlet => outlet.displayName));
  const order: InterviewAnswer['line'][] = ['bridge', 'course', 'sharpen'];
  return linesOn(world, issue).sort((a, b) => order.indexOf(a.line) - order.indexOf(b.line))
    // What the papers write is shown as such (`tryStatement`); the rest is said in words.
    .map(({ line, title, quote, hints }) => ({ line, title, quote, hints: hints.filter(hint => ![...outlets].some(name => hint.startsWith(name))) }));
}

/**
 * A statement tried before it is made: the engine's own `assign` on a copy of the world, and how every outlet writes
 * about it. Null when the person cannot make it. Nothing here writes the world.
 */
export function tryStatement(world: World, person: PersonId, issue: IssueId, line: InterviewAnswer['line']): PressReading[] | null {
  const next = assign(world, person, { kind: 'statement', issue, line });
  const known = new Set((world.narratives ?? []).map(story => story.id));
  const story = (next.narratives ?? []).find(candidate => !known.has(candidate.id) && candidate.issue === issue);
  if (next === world || !story) return null;
  const { headlines } = outletHeadlines(next, story, logIndex(next));
  return actorsOfKind(next, 'media_outlet').filter(outlet => story.tones[outlet.id] !== undefined)
    .map(outlet => ({ id: outlet.id, name: outlet.displayName, tone: story.tones[outlet.id], voice: outletVoice(outlet.id, story.tones[outlet.id]), headline: headlines[outlet.id] }));
}

export interface Responder { person: Person; blocked: string | null; role: string }

/**
 * Who can answer a story with a statement: the general secretary (the
 * party's voice) and the minister in charge of the issue (else one whose
 * ministry works in its field), else the best free speaker. Each with the
 * reason it cannot, if any.
 */
export function responders(world: World, issue: IssueId): { voice: Responder | null; expert: Responder | null } {
  const people = world.people;
  if (!people || !world.issues[issue]) return { voice: null, expert: null };
  const offices = Object.values(people.offices);
  const make = (personId: PersonId | null | undefined, role: string): Responder | null => {
    const person = personId ? people.persons[personId] : null;
    if (!person || person.left) return null;
    return { person, role, blocked: assignmentBlockReason(world, person.id, { kind: 'statement', issue, line: 'course' }) };
  };
  const definition = world.issues[issue];
  const voice = make(offices.find(office => office.kind === 'general_secretary')?.holder, 'Generalsekretariat')
    ?? make(offices.find(office => office.kind === 'party_chair')?.holder, 'Vorsitz');
  // The ministry in charge of the issue first, only then one of the same field (a housing story went to the transport
  // minister because both work on infrastructure and the transport ministry came first, December 22, 2026).
  const ministers = offices.filter(office => office.kind === 'minister' && office.holder && office.holder !== voice?.person.id);
  const minister = ministers.find(office => office.ministry === definition.ministry)
    ?? ministers.find(office => ministryFields(office.ministry ?? '').includes(definition.cluster));
  const expert = (minister ? make(minister.holder, minister.label) : null)
    ?? (() => { const best = speakers(world).find(person => person.id !== voice?.person.id); return best ? make(best.id, 'beste Stimme vor der Kamera') : null; })();
  return { voice, expert };
}
