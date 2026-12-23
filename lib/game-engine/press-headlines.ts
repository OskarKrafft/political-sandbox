/**
 * Headlines without a model (second audit, Presse): what a running story says
 * as a headline, and how each outlet writes it at the tone the world computed.
 *
 * A presentation of `world.narratives`; nothing here writes the world. The
 * facts come from the story (its subject, issue, frame and title, and for a
 * player's move the log entry it came from); the voice from the outlet
 * (BILD's capitals, the taz's irony, the FAZ's sobriety, ARD/ZDF's topic
 * first, the networks' reactions); the tone from `story.tones`. Stories the
 * engine titles with an option's label ("Beim bisherigen Pfad bleiben") or a
 * bill's name are told as what someone does ("SPD will beim bisherigen Pfad
 * bleiben", "AfD bringt „Asyl- und Grenzpolitik“ ein"). The narrator's
 * headlines (`lib/modules/game-master.ts`) replace these when a model wrote
 * them.
 */

import type { IssueId, LogEntry, Narrative, World } from '@/lib/types/world';
import { ACTION_DECKS } from '@/lib/game-data/action-cards';
import { PARTNER_AGENDA } from '@/lib/game-data/campaign-events';
import { toneWord, type ToneWord } from '@/lib/text/tone';
import { pluralName, verbFor } from './world/party-names';

/** A headline's facts: what happened, as a sentence a paper could print, and what it is about. */
export interface StoryFact {
  /** The subject area in one or two words ("Mieten"), or null. */
  topic: string | null;
  /** The headline in a neutral register ("SPD will höhere Beiträge großer Vermögen fordern"). */
  text: string;
  /** Who stands on which side, when the story is several groups' campaigns on one bill. */
  sides?: string;
  /**
   * The story is about the government, set off by a party outside it (an opposition's debate or attack): its tone is
   * how the government comes off, so a paper's verdict speaks of that, not of the critic.
   */
  scrutiny?: boolean;
}

/** How a headline names an issue: a word, a phrase with „bei“, BILD's compound stem. */
const ISSUE_WORDS: Record<string, { word: string; at: string; bild: string }> = {
  labour: { word: 'Löhne', at: 'bei den Löhnen', bild: 'LOHN' },
  pensions_social: { word: 'Rente', at: 'bei der Rente', bild: 'RENTEN' },
  housing: { word: 'Mieten', at: 'bei den Mieten', bild: 'MIET' },
  climate_energy: { word: 'Klima', at: 'beim Klima', bild: 'KLIMA' },
  economy_industry: { word: 'Wirtschaft', at: 'bei der Wirtschaft', bild: 'JOB' },
  budget_taxes: { word: 'Steuern', at: 'bei den Steuern', bild: 'STEUER' },
  infrastructure: { word: 'Verkehr', at: 'beim Verkehr', bild: 'BAHN' },
  migration: { word: 'Migration', at: 'bei der Migration', bild: 'ASYL' },
  security_defence: { word: 'Sicherheit', at: 'bei der Sicherheit', bild: 'SICHERHEITS' },
  education: { word: 'Bildung', at: 'bei der Bildung', bild: 'SCHUL' },
  care_health: { word: 'Pflege', at: 'bei der Pflege', bild: 'PFLEGE' },
  democracy_society: { word: 'Demokratie', at: 'beim Thema Demokratie', bild: 'DEMOKRATIE' },
  money: { word: 'Preise', at: 'bei den Preisen', bild: 'PREIS' },
  ukraine_russia: { word: 'Ukraine', at: 'beim Thema Ukraine', bild: 'UKRAINE' },
};

/** An issue's word in a headline; an issue the scenario does not know is called by its label's first part. */
function issueWords(world: World, issue: IssueId | null): { word: string; at: string; bild: string } | null {
  if (!issue) return null;
  const known = ISSUE_WORDS[issue];
  if (known) return known;
  const word = (world.issues[issue]?.label ?? issue).split(' & ')[0];
  return { word, at: `beim Thema ${word}`, bild: word.toUpperCase() };
}

/** How a headline names a party: without article, as papers do („Union will …“, „Grüne wollen …“). */
const HEAD_NAMES: Record<string, string> = { 'CDU/CSU': 'Union', 'Die Linke': 'Linke' };
const headName = (world: World, actor: string): string => {
  if (actor === 'government') return 'Regierung';
  const name = world.actors[actor]?.displayName ?? actor;
  return HEAD_NAMES[name] ?? name;
};
const verb = (world: World, actor: string, singular: string, plural: string) => verbFor(world.actors[actor]?.displayName ?? actor, singular, plural);

/** A colon outside quotation marks: the text already has a topic, so it takes no second one. */
const hasColon = (text: string): boolean => /: /.test(text.replace(/„[^“]*“/g, '„“'));
const capitalised = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Words that open an option's label and stand lower-case inside a sentence (articles, prepositions, adverbs). */
const LOWER_FIRST = new Set([
  'der', 'die', 'das', 'den', 'dem', 'des', 'ein', 'eine', 'einen', 'einem', 'einer', 'eines', 'kein', 'keine', 'keinen', 'mehr', 'weniger',
  'beim', 'im', 'am', 'vom', 'zum', 'zur', 'ins', 'für', 'mit', 'auf', 'an', 'in', 'bei', 'aus', 'von', 'vor', 'nach', 'über', 'unter',
  'gegen', 'ohne', 'um', 'durch', 'statt', 'zu', 'bis', 'nicht', 'nur', 'auch', 'noch', 'sofort', 'endlich', 'gemeinsam', 'öffentlich',
  'offen', 'gezielt', 'schnell', 'besonnen', 'staatstragend', 'klar', 'laut', 'weiter', 'stärker', 'schneller', 'langsamer', 'selbst',
  'alle', 'jede', 'jeden', 'sich', 'eigene', 'eigenen', 'eigenes', 'neue', 'neuen', 'neues',
]);

/**
 * An option's label as what its actor wants: „Höhere Beiträge großer Vermögen
 * fordern“ → „höhere Beiträge großer Vermögen fordern“, for „SPD will …“.
 * Only a plain infinitive phrase (no colon, comma or dash; a lower-case verb
 * last) reads that way; anything else returns null.
 */
export function wantPhrase(label: string): string | null {
  const words = label.trim().split(/\s+/);
  if (/[:;,–—?!]/.test(label) || !words.length) return null;
  const last = words.at(-1)!;
  if (words.length === 1) return /^[A-ZÄÖÜ][a-zäöüß]+(?:en|ern|eln)$/.test(last) ? last.toLowerCase() : null;
  if (!/^[a-zäöüß]+(?:en|ern|eln|n)$/.test(last)) return null;
  const [first, next] = words;
  const lower = first.toLowerCase();
  // An adjective before a noun ("Höhere Beiträge", "Kommunalen Wohnungsbau"); a noun before a verb or a preposition keeps its capital.
  const adjective = /(?:e|en|er|es|em)$/.test(lower) && /^[A-ZÄÖÜ][a-zäöüß]/.test(next ?? '') && !/^[A-ZÄÖÜ]{2,}/.test(first);
  const head = LOWER_FIRST.has(lower) || adjective ? lower : first;
  return [head, ...words.slice(1)].join(' ');
}

const CARD_IDS = new Set(Object.values(ACTION_DECKS).flat().map(card => card.id));
type ActionEntry = Extract<LogEntry, { kind: 'action' }>;

/** The papers' strip of a bill's name: „Antrag der Linken: Vermögensteuer“ → „Vermögensteuer“. */
const billName = (title: string): string => title.replace(/^(?:Antrag|Initiative|Gesetzentwurf) (?:der|des) [^:]+: /, '');

/** A party in a compound („Linken-Antrag“, „Unions-Initiative“); acronyms stand as they are („SPD-Antrag“). */
const COMPOUNDS: Record<string, string> = { 'CDU/CSU': 'Unions', Union: 'Unions', Linken: 'Linken', Grünen: 'Grünen' };
const BILL_TITLE = /^(Antrag|Initiative|Gesetzentwurf) (der|des) ([^:„“]+): (.+)$/;

/**
 * How the papers name another party's bill: „Antrag der Linken: Vermögensteuer“
 * becomes Linken-Antrag „Vermögensteuer“, „Initiative der CDU/CSU: …“ a
 * Unions-Initiative; a party without a short form keeps its genitive after the
 * name, any other bill its plain name in quotation marks.
 */
export function billRef(title: string): string {
  const match = title.match(BILL_TITLE);
  if (!match) return `„${title}“`;
  const [, kind, article, party, label] = match;
  const prefix = COMPOUNDS[party] ?? (/^[A-ZÄÖÜ][A-Za-zÄÖÜäöü]*[A-ZÄÖÜ]$/.test(party) ? party : null);
  return prefix ? `${prefix}-${kind} „${label}“` : `„${label}“ (${kind} ${article} ${party})`;
}

/** Every quoted party bill in a text, named as the papers do (a person's story quotes the bill's full title). */
const billRefs = (text: string): string => text.replace(/„([^„“]+)“/g, (quoted, title: string) => (BILL_TITLE.test(title) ? billRef(title) : quoted));

/** Whether a story's actor governs today (stories run a few months, so today's government is the one meant). */
const governs = (world: World, actor: string): boolean => actor === 'government' || (world.meta.governingParties as string[]).includes(actor);

/** A move of the player or another party, told as what its actor does. */
function actionFact(world: World, story: Narrative, entry: ActionEntry | undefined): string {
  const actor = entry?.actor ?? story.subject;
  const name = headName(world, actor);
  const source = entry?.sourceId ?? '';
  const title = story.title;
  // A card's story was written as a headline; a team member's task names its person.
  if (CARD_IDS.has(source)) return title;
  // The opposition's own moves (`opposition-cards.ts`, titled like cards, „Aktuelle Stunde: Klima & Energie“): a debate
  // holds the government to account, a wedge tables the party's motion (December 23, 2026: the papers printed the
  // card's label, every outlet alike).
  const at = issueWords(world, story.issue)?.at;
  if (source === 'opposition-debate' && story.frame === 'accountability') {
    return `${name} ${verb(world, actor, 'stellt', 'stellen')} die Regierung${at ? ` ${at}` : ''} zur Rede`;
  }
  const motion = source === 'opposition-wedge' ? entry?.acts.find(act => act.kind === 'propose')?.title : undefined;
  if (motion) return `${name} ${verb(world, actor, 'bringt', 'bringen')} „${billName(motion)}“ ein`;
  // A public conflict a party outside the government picks with a governing one is its attack, no coalition quarrel.
  const attacked = story.frame === 'conflict' && story.subject === 'government' && !governs(world, actor)
    ? entry?.acts.find(act => act.kind === 'interact' && act.interaction === 'public_conflict') : undefined;
  if (attacked?.kind === 'interact' && attacked.target !== 'wings') {
    return `${name} ${verb(world, actor, 'greift', 'greifen')} ${headName(world, attacked.target)}${at ? ` ${at}` : ''} an`;
  }
  if (source.startsWith('assignment:')) {
    // A statement says what the line was: at the player's own bill, a bridge, a sharper word, or the course.
    const statement = title.match(/^(.+?): Erklärung zu /);
    if (statement) {
      const at = issueWords(world, story.issue)?.at ?? 'im Streit';
      return story.frame === 'unity' ? `${statement[1]} sucht ${at} den Kompromiss`
        : story.frame === 'mobilisation' ? `${statement[1]} legt ${at} nach`
          : story.from !== undefined ? `${statement[1]} verteidigt ${at} das eigene Gesetz` : `${statement[1]} bleibt ${at} auf Kurs`;
    }
    const task = title.match(/^(.+?): (Kleine Anfrage zu|Gespräch mit|Mitglieder mobilisieren)(.*)$/);
    if (!task) return title;
    const [, person, what, rest] = task;
    return what === 'Kleine Anfrage zu' ? `${person} stellt Kleine Anfrage zu${rest}`
      : what === 'Gespräch mit' ? `${person} spricht mit${rest}` : `${person} mobilisiert die Mitglieder`;
  }
  if (source.startsWith('bill:') || source.startsWith('gm:')) return `${name} ${verb(world, actor, 'bringt', 'bringen')} „${billName(title)}“ ein`;
  if (source.startsWith('budget:')) return `${name} ${verb(world, actor, 'legt', 'legen')} den ${title} vor`;
  // A partner's initiative or a government bill the player answers: the answer names the bill.
  const answer = source.match(/^(initiative|opposition):(.+):([a-z-]+)$/);
  const bill = answer ? world.proposals?.find(proposal => proposal.id === answer[2])?.title ?? PARTNER_AGENDA.find(item => item.id === answer[2])?.proposal : undefined;
  if (answer && bill) {
    const quoted = billRef(bill);
    const said: Record<string, string> = {
      agree: `${name} ${verb(world, actor, 'trägt', 'tragen')} ${quoted} mit`,
      soften: story.frame === 'unity' ? `Koalition einigt sich auf Kompromiss bei ${quoted}` : `${name} ${verb(world, actor, 'will', 'wollen')} ${quoted} abschwächen`,
      block: `${name} ${verb(world, actor, 'blockiert', 'blockieren')} ${quoted}`,
      oppose: `${name} ${verb(world, actor, 'macht', 'machen')} Front gegen ${quoted}`,
      support: `${name} ${verb(world, actor, 'stimmt', 'stimmen')} für ${quoted}`,
      free: `${name} ${verb(world, actor, 'gibt', 'geben')} Abstimmung über ${quoted} frei`,
    };
    if (said[answer[3]]) return said[answer[3]];
  }
  // A situation's option: what the actor wants. A government's message is the coalition's, a quarrel its actor's; a
  // message about the government from outside it is its actor's (before: „Koalition will Neuwahlen fordern“).
  const coalition = story.subject === 'government' && story.frame !== 'conflict' && governs(world, actor);
  const subject = coalition ? ((world.meta.governingParties as string[]).length > 1 ? 'Koalition' : 'Regierung') : name;
  const plural = !coalition && pluralName(world.actors[actor]?.displayName ?? actor);
  const want = wantPhrase(title);
  return want ? `${subject} ${plural ? 'wollen' : 'will'} ${want}` : `${subject}: ${title}`;
}

/** Where a bill fails, as a headline says it (by the procedure stage's kind). */
const STAGE_WHERE: Record<string, string> = {
  coalition: 'im Koalitionsausschuss', cabinet: 'im Kabinett', bundestag: 'im Bundestag', bundesrat: 'im Bundesrat',
  party_conference: 'auf dem Parteitag', member_states: 'bei den EU-Staaten', commission: 'in Brüssel',
  european_parliament: 'im Europaparlament', council: 'im EU-Ministerrat',
};

/** What a story says, in a neutral register (the facts every outlet starts from). */
export function storyFact(world: World, story: Narrative, log?: Map<string, LogEntry>): StoryFact {
  const fact = factOf(world, story, log);
  return { ...fact, text: billRefs(fact.text) };
}

function factOf(world: World, story: Narrative, log?: Map<string, LogEntry>): StoryFact {
  const words = issueWords(world, story.issue);
  const kind = story.id.split(':')[0];
  const topic = words?.word ?? null;
  if (kind === 'action') {
    const found = (log?.get(story.sourceLogId ?? '') ?? world.log.find(candidate => candidate.id === story.sourceLogId)) as LogEntry | undefined;
    const entry = found?.kind === 'action' ? found : undefined;
    // About the government: a quarrel inside it is the coalition's; from outside it, a story of how the government comes off.
    const inside = governs(world, entry?.actor ?? story.subject);
    const quarrel = story.frame === 'conflict' && story.subject === 'government' && inside;
    return { topic: quarrel ? 'Koalitionsstreit' : topic, text: actionFact(world, story, entry), ...(story.subject === 'government' && !inside ? { scrutiny: true } : {}) };
  }
  if (kind === 'party') {
    const name = headName(world, story.subject);
    if (story.id.endsWith(':bill')) {
      const bill = story.title.includes(': ') ? story.title.slice(story.title.indexOf(': ') + 2) : story.title;
      return { topic, text: `${name} ${verb(world, story.subject, 'bringt', 'bringen')} „${billName(bill)}“ ein` };
    }
    if (story.id.endsWith(':campaign') && words) {
      const against = story.title.match(/sich gegen (.+): /);
      if (/die Regierung an: /.test(story.title)) return { topic, text: `${name} ${verb(world, story.subject, 'greift', 'greifen')} die Regierung ${words.at} an` };
      if (/ sich/.test(story.title)) return { topic, text: `${name} ${verb(world, story.subject, 'profiliert', 'profilieren')} sich ${words.at}${against ? ` gegen ${against[1]}` : ''}` };
    }
    return { topic, text: story.title };
  }
  if (kind === 'campaign') {
    // Several groups' campaigns on one bill (pressItems folds them): who is for and against stays as the detail.
    const merged = story.title.match(/^Verbände zu „(.+)“: (.+)$/);
    if (merged) {
      const [, bill, sides] = merged;
      const ref = billRef(bill);
      const text = !sides.includes('dagegen') ? `Verbände machen mobil für ${ref}`
        : !sides.includes('dafür') ? `Verbände laufen Sturm gegen ${ref}` : `Verbände streiten über ${ref}`;
      return { topic, text, sides: capitalised(sides) };
    }
    return { topic, text: story.title };
  }
  if (kind === 'law' || kind === 'defeat') {
    // The bill's fate (`world/law-stories.ts`): „SPD setzt „Mietpreisbremse“ durch“, „SPD scheitert mit „…“ im Bundesrat“.
    const parts = story.id.match(kind === 'law' ? /^law:(.+):\d+$/ : /^defeat:(.+):\d+:([a-z_]+)$/);
    const bill = world.proposals?.find(proposal => proposal.id === parts?.[1])?.title ?? story.title.replace(/^(?:Beschlossen|Gescheitert \(.*\)): /, '');
    const name = headName(world, story.subject);
    if (kind === 'law') return { topic, text: `${name} ${verb(world, story.subject, 'setzt', 'setzen')} „${billName(bill)}“ durch` };
    const where = STAGE_WHERE[parts?.[2] ?? ''];
    return { topic, text: `${name} ${verb(world, story.subject, 'scheitert', 'scheitern')} mit „${billName(bill)}“${where ? ` ${where}` : ''}` };
  }
  // Papers drop the article: „Linke gewinnt Berlin“, „Grüne verteidigen Baden-Württemberg“.
  if (kind === 'landtag-story') return { topic: 'Landtagswahl', text: story.title.replace(/^Die Grünen /, 'Grüne ').replace(/^(?:Die|Das) /, '') };
  return { topic, text: story.title };
}

// ------------------------------------------------------------------
// The outlets' voices
// ------------------------------------------------------------------

/** A stable choice among a voice's phrasings, by the story and the outlet (no game randomness: a projection). */
function pick<T>(options: T[], key: string): T {
  let hash = 2166136261;
  for (let index = 0; index < key.length; index++) hash = Math.imul(hash ^ key.charCodeAt(index), 16777619);
  return options[(hash >>> 0) % options.length];
}

/**
 * What a move is, for the words a paper judges it with: a claim (a promise,
 * a success, unity, listening) is doubted, an attack (on the government or
 * the partner) is called a hit or cheap, any other move (a bill, a line) is
 * sound or risky.
 */
type Move = 'claim' | 'attack' | 'move' | 'defeat' | 'scrutiny';
const CLAIMS = new Set(['promise', 'achievement', 'unity', 'listening']);
function moveOf(story: Narrative, fact: StoryFact): Move {
  // A law that passed is judged as a done move, not doubted as a claim; a bill that failed is its author's defeat.
  const kind = story.id.split(':')[0];
  if (kind === 'law') return 'move';
  if (kind === 'defeat') return 'defeat';
  // The government under fire from outside: its tone says how the government comes off, so the verdict is about that.
  if (fact.scrutiny) return 'scrutiny';
  if (story.frame === 'conflict' || story.id.endsWith(':campaign') || / (greift|greifen) die Regierung| Front gegen| (blockiert|blockieren) /.test(fact.text)) return 'attack';
  return CLAIMS.has(story.frame) ? 'claim' : 'move';
}

const BILD_WORDS: Record<Move, Record<ToneWord, string[]>> = {
  move: { kritisch: ['ZOFF', 'WIRBEL', 'ÄRGER', 'HAMMER'], neutral: ['KNALL', 'WIRBEL', 'DEBATTE'], positiv: ['JUBEL', 'ERFOLG', 'HOFFNUNG'] },
  claim: { kritisch: ['WIRBEL', 'ÄRGER', 'HAMMER'], neutral: ['KNALL', 'DEBATTE'], positiv: ['JUBEL', 'ERFOLG', 'HOFFNUNG'] },
  attack: { kritisch: ['ZOFF', 'KRACH', 'STREIT'], neutral: ['ATTACKE', 'ZOFF', 'KRACH'], positiv: ['ATTACKE', 'KAMPFANSAGE'] },
  defeat: { kritisch: ['PLEITE', 'KLATSCHE', 'SCHLAPPE'], neutral: ['PLEITE', 'SCHLAPPE'], positiv: ['SCHLAPPE'] },
  scrutiny: { kritisch: ['ZOFF', 'KRACH', 'ÄRGER'], neutral: ['DEBATTE', 'ZOFF'], positiv: ['DEBATTE', 'KNALL'] },
};
/** The kickers of the taz, the FAZ and the networks by what the move is and the tone it meets. */
const KICKERS: Record<'taz' | 'faz' | 'social', Record<Move, Record<ToneWord, string[]>>> = {
  taz: {
    move: { kritisch: ['Auch das noch', 'Na dann', 'Ach was'], neutral: ['Mal sehen', 'Nun also', 'Abwarten'], positiv: ['Geht doch', 'Immerhin', 'Na endlich', 'Schau an'] },
    claim: { kritisch: ['Wer’s glaubt', 'Schöne Worte', 'Na dann'], neutral: ['Mal sehen', 'Nun also', 'Abwarten'], positiv: ['Geht doch', 'Immerhin', 'Na endlich', 'Schau an'] },
    attack: { kritisch: ['Billig', 'Na dann', 'Ach was'], neutral: ['Mal sehen', 'Nun also'], positiv: ['Recht so', 'Gut so', 'Treffer'] },
    defeat: { kritisch: ['Das war wohl nix', 'Tja', 'Pech gehabt'], neutral: ['Schade eigentlich', 'Tja'], positiv: ['Schade eigentlich'] },
    scrutiny: { kritisch: ['Ungemütlich', 'Dicke Luft', 'Unter Druck'], neutral: ['Mal sehen', 'Nun also'], positiv: ['Viel Lärm', 'Ach was'] },
  },
  faz: {
    move: { kritisch: ['Fragwürdig', 'Mit Risiken', 'Zweifel am Kurs'], neutral: [], positiv: ['Mit Augenmaß', 'Ein vernünftiger Schritt', 'Solide'] },
    claim: { kritisch: ['Wenig Substanz', 'Fragwürdig', 'Zweifel am Kurs'], neutral: [], positiv: ['Mit Augenmaß', 'Ein vernünftiger Schritt', 'Solide'] },
    attack: { kritisch: ['Wohlfeile Kritik', 'Durchsichtig', 'Fragwürdig'], neutral: [], positiv: ['Berechtigte Kritik', 'Nicht ohne Grund', 'Ein Treffer'] },
    defeat: { kritisch: ['Eine Niederlage', 'Handwerklich schwach', 'Ein Rückschlag'], neutral: ['Ein Rückschlag'], positiv: ['Ein Rückschlag'] },
    scrutiny: { kritisch: ['Die Regierung unter Druck', 'In Erklärungsnot', 'Unbequeme Fragen'], neutral: [], positiv: ['Viel Lärm um wenig', 'Wohlfeile Kritik', 'Durchsichtig'] },
  },
  social: {
    move: { kritisch: ['Empörung im Netz', 'Sturm der Entrüstung', 'Viel Wut im Netz'], neutral: ['Das Netz streitet', 'Geteilte Reaktionen'], positiv: ['Viral', 'Im Netz gefeiert', 'Applaus im Netz'] },
    claim: { kritisch: ['Spott im Netz', 'Empörung im Netz'], neutral: ['Das Netz streitet', 'Geteilte Reaktionen'], positiv: ['Viral', 'Im Netz gefeiert', 'Applaus im Netz'] },
    attack: { kritisch: ['Empörung im Netz', 'Viel Wut im Netz'], neutral: ['Das Netz streitet'], positiv: ['Applaus im Netz', 'Viral'] },
    defeat: { kritisch: ['Spott im Netz', 'Häme im Netz'], neutral: ['Das Netz streitet', 'Geteilte Reaktionen'], positiv: ['Mitgefühl im Netz'] },
    scrutiny: { kritisch: ['Häme für die Regierung', 'Viel Wut im Netz'], neutral: ['Das Netz streitet', 'Geteilte Reaktionen'], positiv: ['Kaum Echo im Netz', 'Das Netz winkt ab'] },
  },
};

/**
 * A story's headline as an outlet writes it: BILD with a capital kicker
 * („MIET-ZOFF!“), the taz with a wink, the FAZ with a sober judgement,
 * ARD/ZDF with the topic first, the networks with their reaction. Only a
 * party's own move gets a judgement; a crisis, an election result, a group's
 * campaign or a person's statement is reported straight (BILD still shouts,
 * but without a verdict).
 */
export function outletHeadline(world: World, story: Narrative, fact: StoryFact, outlet: string, tone: number): string {
  const word = toneWord(tone);
  const key = `${story.id}|${outlet}`;
  const words = issueWords(world, story.issue);
  const text = fact.text;
  const topical = fact.topic && !hasColon(text) && !text.includes(fact.topic) ? `${fact.topic}: ${text}` : text;
  const election = story.id.startsWith('landtag-story:');
  const kind = story.id.split(':')[0];
  const straight = story.frame === 'crisis' || (kind !== 'action' && kind !== 'party' && kind !== 'law' && kind !== 'defeat');
  const move = moveOf(story, fact);
  if (outlet === 'bild') {
    const stem = election ? 'WAHL' : words?.bild ?? (story.frame === 'crisis' ? 'KRISEN' : story.subject === 'government' && story.frame === 'conflict' && !fact.scrutiny ? 'KOALITIONS' : null);
    // A result is shouted as what happened (a defeat, a defended Land, an upset), never as BILD's cheer for a party;
    // a group's or a person's story gets a shout without a verdict.
    const shout = election ? pick(story.id.endsWith(':lost') ? ['KLATSCHE', 'SCHLAPPE'] : /verteidig/.test(text) ? ['SIEG'] : ['BEBEN', 'HAMMER'], key)
      : story.frame === 'crisis' ? pick(['ALARM', 'SCHOCK'], key) : pick(BILD_WORDS[move][straight ? 'neutral' : word], key);
    const kicker = stem ? `${stem}-${shout}` : word === 'positiv' && move !== 'attack' && move !== 'scrutiny' && !straight ? 'ENDLICH' : shout;
    return `${kicker}! ${capitalised(text)}`;
  }
  if (outlet === 'oer') return topical;
  if (outlet === 'taz' || outlet === 'faz' || outlet === 'social') {
    const options = KICKERS[outlet][move][word];
    if (straight || hasColon(text) || !options.length) return outlet === 'faz' ? topical : text;
    return `${pick(options, key)}: ${text}`;
  }
  return topical;
}

/** Each outlet's headline for a story, keyed by outlet id, for the outlets that cover it. */
export function outletHeadlines(world: World, story: Narrative, log?: Map<string, LogEntry>): { fact: StoryFact; headlines: Record<string, string> } {
  const fact = storyFact(world, story, log);
  return { fact, headlines: Object.fromEntries(Object.entries(story.tones).map(([outlet, tone]) => [outlet, outletHeadline(world, story, fact, outlet, tone)])) };
}

/** The log by id, for many stories at once. */
export const logIndex = (world: World): Map<string, LogEntry> => new Map(world.log.map(entry => [entry.id, entry]));
