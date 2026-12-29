/**
 * The world in words, for the simple level (owner's playtest, December 27, 2026, as the Left in opposition: he did not
 * know what his actions do, and „+3,2 Druck Koalition“ read as the model's arithmetic, not as politics). What people
 * count in real life stays a number (votes, seats, polls, euros); the model's own indices (0–100) and their differences
 * become a sentence, and the numbers wait at „Fortgeschritten“. Projections only: nothing here sets or judges anything.
 */

import type { ParameterDefinition, Proposal, World } from '@/lib/types/world';
import { aboutRival, type ForecastItem } from './world/forecast';
import { breakChain, type BreakChain } from './opposition';
import { describeChanges } from './world/people';
import { blockSentence, partWords } from './reason-words';
import { subjectName, verbFor, withArticle } from './world/party-names';
import { monthLabel } from './world/fiscal';
import { formatParameter, levelWord, scaleRange } from './world/changes';
import { asSentence } from './world/legislation';
import { capacity, type BillPreview } from './bills';

const nameOf = (world: World, party: string) => world.actors[party]?.displayName ?? party;
const euros = (value: number) => `${Math.abs(value).toLocaleString('de-DE', { maximumFractionDigits: 1 })} Mrd. €`;

/** Below this an expected change is not worth a sentence: a tenth of a poll point, a third of a point on an index. */
const WORTH_SAYING = { poll: 0.1, index: 0.3 };
/** From here a change is felt, and from here it is large (poll points; points of an index). */
const FELT = { poll: [0.5, 1.5], index: [1, 3] };

export interface PlainForecast {
  metric: string;
  text: string;
  /** For the player: a gain, a cost, a fact about money, or what it does to the other side (theirs to judge). */
  tone: 'positive' | 'negative' | 'neutral' | 'rival';
  /** How large, in steps (1 slight, 2 felt, 3 large): the order for a trade-off. */
  size: 1 | 2 | 3;
}

type Scale = keyof typeof WORTH_SAYING;
const sizeOf = (delta: number, scale: Scale): 1 | 2 | 3 => (Math.abs(delta) >= FELT[scale][1] ? 3 : Math.abs(delta) >= FELT[scale][0] ? 2 : 1);
const HOW = { 1: 'etwas', 2: 'spürbar', 3: 'deutlich' } as const;

/** One forecast item as a sentence, or null where the change is too small to speak of. */
function sentence(world: World, item: ForecastItem): PlainForecast | null {
  const { metric, delta } = item;
  if (item.threshold === Number.POSITIVE_INFINITY || item.threshold === null) return null;
  if (metric === 'budget.borrowing') {
    if (Math.abs(delta) < (item.threshold ?? 0.5)) return null;
    return { metric, text: `Der Bund macht ${euros(delta)} ${delta > 0 ? 'mehr' : 'weniger'} neue Schulden.`, tone: 'neutral', size: 1 };
  }
  const scale: Scale = metric.startsWith('poll.') ? 'poll' : 'index';
  if (Math.abs(delta) < WORTH_SAYING[scale]) return null;
  const size = sizeOf(delta, scale);
  const how = HOW[size];
  const up = delta > 0;
  const say = (gain: string, cost: string): PlainForecast => ({ metric, text: up ? gain : cost, tone: aboutRival(metric) ? 'rival' : up ? 'positive' : 'negative', size });
  if (metric.startsWith('poll.')) return say(`In den Umfragen dürftest du ${how} zulegen.`, `In den Umfragen dürftest du ${how} verlieren.`);
  if (metric.startsWith('members.')) return say(size === 1 ? 'Deine Mitglieder dürften das gern sehen.' : `Deine Mitglieder dürften ${how} zufriedener werden.`, size === 1 ? 'Einige deiner Mitglieder dürften murren.' : `Deine Mitglieder dürften ${how} unzufriedener werden.`);
  if (metric === 'gov.approval') return say(`Die Regierung dürfte ${how} an Zustimmung gewinnen.`, `Die Regierung dürfte ${how} an Zustimmung verlieren.`);
  if (metric === 'coalition.stability') return say(`Die Koalition dürfte ${how} enger zusammenrücken.`, `Die Spannungen in der Koalition dürften ${how} zunehmen.`);
  if (metric === 'opposition.disapproval') return say(`Die Regierung dürfte ${how} an Zustimmung verlieren.`, `Die Regierung dürfte davon ${how} profitieren.`);
  if (metric === 'opposition.pressure') return say(`Die Spannungen in der Regierung dürften ${how} zunehmen.`, `Die Regierung dürfte dadurch ${how} enger zusammenrücken.`);
  if (metric.startsWith('opposition.unrest.')) {
    const party = nameOf(world, metric.slice('opposition.unrest.'.length));
    const may = verbFor(party, 'dürfte', 'dürften');
    return say(`${subjectName(party)} ${may} mit der Koalition ${how} unzufriedener werden.`, `${subjectName(party)} ${may} sich in der Koalition ${how} wohler fühlen.`);
  }
  return null;
}

/**
 * A forecast in sentences, the largest effects first. The junior partner's mood and the coalition's cohesion move
 * together: where both would say the same, the coalition's sentence stands for both. `tradeoff` keeps the largest gain
 * and the largest cost, as the chips do, and in opposition what the move does most to the government.
 */
export function forecastWords(world: World, items: ForecastItem[], tradeoff = false): PlainForecast[] {
  const said = items.flatMap(item => sentence(world, item) ?? []);
  const pressure = said.find(entry => entry.metric === 'opposition.pressure');
  const direction = (metric: string) => Math.sign(items.find(item => item.metric === metric)?.delta ?? 0);
  const lines = said
    .filter(entry => !(pressure && entry.metric.startsWith('opposition.unrest.') && direction(entry.metric) === direction(pressure.metric)))
    .sort((a, b) => b.size - a.size);
  if (!tradeoff) return lines;
  return [lines.find(entry => entry.tone === 'positive'), lines.find(entry => entry.tone === 'negative'), lines.find(entry => entry.tone === 'rival')].filter((entry): entry is PlainForecast => !!entry);
}

/** How much one forecast moves whoever it stands for, as a word; null where it is not worth one. */
export function howMuch(metric: string, delta: number): string | null {
  const scale: Scale = metric.startsWith('poll.') ? 'poll' : 'index';
  return Math.abs(delta) < WORTH_SAYING[scale] ? null : HOW[sizeOf(delta, scale)];
}

/**
 * Who stands behind a forecast metric, for a table of those who react. The government's cohesion is left to its junior
 * partner's row where there is one, and its loss of approval to the player's own poll: both would say the same twice.
 */
export function whoReacts(world: World, metric: string, all: string[]): string | null {
  const player = world.meta.player;
  if (metric.startsWith('poll.')) return 'Wählerinnen und Wähler';
  if (metric === `members.${player}`) return 'Deine Mitglieder';
  if (metric === 'coalition.stability') return 'Dein Koalitionspartner';
  if (metric === 'gov.approval') return 'Zustimmung im Land';
  if (metric.startsWith('opposition.unrest.')) return `Unmut bei ${withArticle(nameOf(world, metric.slice('opposition.unrest.'.length)), 'dative')}`;
  if (metric === 'opposition.pressure') return all.some(entry => entry.startsWith('opposition.unrest.')) ? null : 'Streit in der Regierung';
  if (metric === 'opposition.disapproval') return all.some(entry => entry.startsWith('poll.')) ? null : 'Unmut über die Regierung';
  return null;
}

/** Where the government stands, seen from the opposition: how firm it is, how its junior partner feels, whether it may break. */
export interface CoalitionInWords { standing: string; partner: string; outlook: string }

/**
 * The government the opposition presses, in three sentences. The bands are those of the key numbers (`cockpitKpis`):
 * the words and the figures behind them never disagree.
 */
export function coalitionWords(world: World, chain: BreakChain | null = breakChain(world)): CoalitionInWords | null {
  if (!chain) return null;
  const junior = nameOf(world, chain.junior);
  const chancellor = nameOf(world, chain.chancellor);
  const gap = chain.stability - chain.exit;
  const government = `Die Regierung aus ${chancellor} und ${junior}`;
  const standing = gap < 10 ? `${government} steht kurz vor dem Bruch.`
    : chain.stability >= 70 ? `${government} steht fest zusammen.`
      : chain.stability >= 52 ? `${government} hält.` : `${government} wackelt.`;
  const mood = chain.satisfaction >= 65 ? `${subjectName(junior)} ${verbFor(junior, 'ist', 'sind')} zufrieden damit`
    : chain.satisfaction >= 50 ? `${subjectName(junior)} ${verbFor(junior, 'trägt', 'tragen')} sie mit, aber ohne Begeisterung`
      : chain.satisfaction >= 35 ? `${subjectName(junior)} ${verbFor(junior, 'ist', 'sind')} verärgert` : `${subjectName(junior)} ${verbFor(junior, 'geht', 'gehen')} auf Konfrontation`;
  const partner = chain.pressing.length ? `${mood}. Das stört ${withArticle(junior, 'accusative')} gerade: ${chain.pressing.map(entry => entry.label).join(', ')}.` : `${mood}.`;
  const leaves = `${verbFor(junior, 'Steigt', 'Steigen')} ${withArticle(junior, 'nominative')} aus, wird neu gewählt.`;
  const outlook = chain.closed ? 'So kurz vor der Wahl steigt niemand mehr aus.'
    : gap < 10 ? `Ein Bruch ist jetzt möglich. ${leaves}`
      : gap <= 25 ? `Bei mehr Streit könnte sie zerbrechen. ${leaves}`
        : `Ein Bruch ist derzeit unwahrscheinlich. ${leaves}`;
  return { standing, partner, outlook };
}

/** How many more bills the player's people can carry, in words (Gestaltungskraft). */
export function capacityWords(world: World): string {
  const { free, total } = capacity(world);
  const who = (world.meta.governingParties as string[]).includes(world.meta.player) ? 'Deine Ministerien' : 'Deine Fraktion';
  const plural = who === 'Deine Ministerien';
  const share = total.value > 0 ? free / total.value : 0;
  if (share >= 0.75) return `${who} ${plural ? 'haben' : 'hat'} viel Kraft für neue Entwürfe.`;
  if (share >= 0.35) return `${who} ${plural ? 'haben' : 'hat'} noch Kraft für einen weiteren Entwurf.`;
  return `${who} ${plural ? 'sind' : 'ist'} mit laufenden Entwürfen fast ausgelastet.`;
}

/**
 * Where a bill comes from (owner's playtest: „ich verstehe nicht, woher dieser Änderungsantrag Sondervermögen kommt“):
 * the player's own act that introduced it, or who else did, with the month.
 */
export function billOrigin(world: World, proposal: Proposal): string {
  const when = monthLabel(world, proposal.createdRound);
  if (proposal.author !== world.meta.player) return `${subjectName(nameOf(world, proposal.author))} ${verbFor(nameOf(world, proposal.author), 'hat', 'haben')} das im ${when} eingebracht.`;
  if (proposal.intent?.text) return `Dein eigener Zug im ${when}: „${proposal.intent.text}“`;
  const source = world.log.find(entry => entry.id === proposal.sourceLogId);
  const id = source?.kind === 'action' ? source.sourceId : '';
  if (id.startsWith('gm:')) return `Dein eigener Zug im ${when}: Der Game Master hat daraus einen Entwurf gemacht.`;
  if (id.startsWith('bill:')) return `Du hast den Entwurf im ${when} selbst in der Werkstatt geschrieben.`;
  if (id.startsWith('budget:')) return `Dein Haushaltsentwurf aus dem ${when}.`;
  if (id === 'opposition-wedge') return `Dein Monatszug im ${when}: ein Antrag, der die Regierung zur Abstimmung zwingt.`;
  // A situation's answer (`<situation>:<choice>`) or a card, by the name the player chose it under.
  if (source?.kind === 'action' && source.title) return `${/:/.test(id) ? 'Deine Entscheidung' : 'Dein Monatszug'} im ${when}: „${source.title}“`;
  return `Du hast das im ${when} eingebracht.`;
}

/** What a bill still in its procedure would change, against the rules in force today; null once it is decided. */
export const billContent = (world: World, proposal: Proposal): string | null =>
  proposal.status === 'pending' && proposal.changes.length ? describeChanges(world, proposal.changes) : null;

/** An act's facts without how the model frames a message („Botschaft (Profilierung): …“): the act's own name says what was done. */
export const plainFacts = (facts: string[]): string[] => facts.filter(fact => !fact.startsWith('Botschaft ('));

/** What a draft takes of the strength the player's people have for bills, in words (Gestaltungskraft); null for an empty draft. */
export function draftCapacityWords(cost: number, available: { free: number; total: { value: number } }): string | null {
  if (cost <= 0) return null;
  if (cost > available.free + 1e-9) return 'Für diesen Entwurf reicht die Kraft gerade nicht.';
  const share = cost / Math.max(1, available.total.value);
  return `Dieser Entwurf braucht ${share < 0.15 ? 'wenig' : partWords(share)} davon, bis er entschieden ist.`;
}

/** The two ends a label explains itself („Bewertung (0 = alte Einheitswerte, 1 = Verkehrswerte)“), by their value. */
const poles = (label: string): Map<number, string> => new Map(
  [...label.matchAll(/([01](?:,\d+)?) = ([^,;()]+)/g)].map(match => [Number(match[1].replace(',', '.')), match[2].trim()]));

/** A setting's name without the model's coding of its ends. */
export const settingName = (label: string): string => label.replace(/\s*\([^)]*[01](?:,\d+)? = [^)]*\)/g, '').replace(/\s*\([01]\)/g, '').trim();

export interface SettingInWords {
  /** A switch has two states; a level is an index or a share; anything else is a quantity people know and keeps its number. */
  kind: 'switch' | 'level' | 'quantity';
  value: string;
  /** How the draft moves it against the rule in force; null while it stands as today. */
  change: string | null;
}

/**
 * One rule's setting as the simple level reads it. Euros, years, seats and percentages are quantities people know; an
 * index from 0 to 1 is the model's own, and a switch is a yes or a no.
 */
export function settingWords(definition: ParameterDefinition, today: number, value: number): SettingInWords {
  const changed = Math.abs(value - today) > 1e-9;
  const ends = poles(definition.label);
  if (definition.unit === '0/1') {
    const say = (number: number) => {
      const on = number >= 0.5;
      return ends.get(on ? 1 : 0) ?? (ends.has(on ? 0 : 1) ? `nicht ${ends.get(on ? 0 : 1)}` : on ? 'ja' : 'nein');
    };
    return { kind: 'switch', value: say(value), change: changed ? `heute: ${say(today)}` : null };
  }
  if (/^Anteil/.test(definition.unit)) {
    const percent = (number: number) => `${Math.round(number * 100)} %`;
    return { kind: 'level', value: percent(value), change: changed ? `heute: ${percent(today)}` : null };
  }
  if (!scaleRange(definition.unit)) {
    return { kind: 'quantity', value: `${formatParameter(value, definition.unit)} ${definition.unit}`.replace(/ Jahr$/, ''), change: changed ? `heute: ${formatParameter(today, definition.unit)}` : null };
  }
  const place = (value - definition.min) / ((definition.max - definition.min) || 1);
  const pole = [...ends].find(([at]) => Math.abs(at - value) < 1e-9)?.[1];
  const step = Math.abs(value - today) / ((definition.max - definition.min) || 1);
  return {
    kind: 'level',
    value: pole ?? (place <= 1e-9 ? 'so gering wie möglich' : place >= 1 - 1e-9 ? 'so hoch wie möglich' : levelWord(place)),
    change: changed ? `${step < 0.1 ? 'etwas' : step < 0.3 ? 'deutlich' : 'viel'} ${value > today ? 'höher' : 'niedriger'} als heute` : null,
  };
}

/** Where a draft would fail, without the stage's rule in brackets: „im Bundesrat“, not „im Bundesrat (Zustimmung)“. */
export const bodyPhrase = (procedure: NonNullable<BillPreview['procedure']>): string => (procedure.failsAtPhrase ?? '').replace(/ \(.*\)$/, '');

/** Whether a draft would carry today, in one or two sentences, without the names of the procedures („Kommt das durch?“). */
export function draftVerdict(preview: BillPreview): { passes: boolean; text: string } | null {
  const { procedure } = preview;
  if (!procedure) return null;
  if (procedure.passes) return { passes: true, text: 'Nach heutigem Stand kommt der Entwurf durch.' };
  const blocker = procedure.note?.match(/^(.+?) blockiert: (.+?)\.?$/);
  if (blocker) return { passes: false, text: `Nach heutigem Stand scheitert der Entwurf ${bodyPhrase(procedure)}. ${blockSentence(blocker[1], blocker[2], '')}` };
  return { passes: false, text: `Nach heutigem Stand scheitert der Entwurf ${bodyPhrase(procedure)}: ${asSentence(procedure.note ?? 'Dort fehlt die Mehrheit')}` };
}

/** The bodies a draft passes on its way, in their order („Koalitionsausschuss, Kabinett, Bundestag, Bundesrat“). */
export function draftPath(world: World, preview: BillPreview): string | null {
  const procedure = Object.values(world.procedures ?? {}).find(entry => entry.label === preview.procedure?.procedure);
  const stages = [...new Set((procedure?.stages ?? []).map(stage => stage.label.replace(/ \(.*\)$/, '')))];
  return stages.length ? stages.join(', ') : null;
}

/** What a draft costs or brings the federal budget a year and what follows from it, in sentences. */
export function budgetWords(fiscal: NonNullable<BillPreview['fiscal']>): string[] {
  const exempt = fiscal.borrowing - fiscal.counted;
  return [
    fiscal.counted > 0.05 ? `Den Bund kostet das ${euros(fiscal.counted)}. Wegen der Schuldenbremse musst du das Geld an anderer Stelle einsparen oder einnehmen.`
      : fiscal.counted < -0.05 ? `Dem Bund bringt das ${euros(fiscal.counted)}.` : exempt > 0.5 ? '' : 'Für den Bundeshaushalt ändert sich kaum etwas.',
    exempt > 0.5 ? `Der Bund macht ${euros(exempt)} neue Schulden, die die Schuldenbremse erlaubt.` : '',
    Math.abs(fiscal.laenderRevenue) >= 0.05 ? `Länder und Gemeinden nehmen ${euros(fiscal.laenderRevenue)} ${fiscal.laenderRevenue > 0 ? 'mehr' : 'weniger'} ein.` : '',
  ].filter(Boolean);
}
