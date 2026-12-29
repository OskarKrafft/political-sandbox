import type { ActionCard } from '../types/game-state';
import type { ActorAct, Person, Proposal, World } from '../types/world';
import { subjectName, verbFor, withArticle } from '../game-engine/world/party-names';
import { refusesCooperation } from '../game-engine/world/legislation';
import { DEBATE_TOPICS, findFirewallWedge, findWedge, ownIssues, pressedCoalition, soreIssues, sorestIssue } from '../game-engine/opposition';
import { firewallDilemma, wedgeDilemma } from './opposition-events';
import { lineOutlook } from '../game-engine/motions';
import { capacity, draftCost } from '../game-engine/bills';
import { responseOptions } from '../game-engine/world/parties';
import { model } from '../game-engine/world/settings';
import { numbers } from '../text/model-numbers';
import { describeChanges } from '../game-engine/world/people';
import { alternativeFor, alternativeWords, type Alternative } from '../game-engine/world/coalition-mood';
import { voicesAhead, type VoiceAhead } from '../game-engine/world/persons';
import { forecastAlternatives, type ForecastItem } from '../game-engine/world/forecast';

/**
 * The opposition's own moves, from the first month (persona run 10, December
 * 2026: Selin wanted "Anträge, Debattenzuspitzung … mit klar erkennbaren
 * Effekten" early, not only when a situation arises). Each card is computed
 * from the world as it stands, never authored per party: the motion that
 * would split the government most (the wedge the situations use), a debate on
 * the issue where the government's course lies furthest from the player's,
 * and an offer to the junior partner. They are ordinary cards (one per month,
 * then the card cooldown); what follows is the world's: votes by motives and
 * procedures, coalition strain by the coalition mechanic, public effects
 * through narratives. Nothing here sets a number.
 */
export const OPPOSITION_CARD_IDS = ['opposition-wedge', 'opposition-debate', 'opposition-offer'] as const;

/**
 * Which of the coalition mechanic's groups each move feeds (the chain to a
 * coalition break, `breakChain` in opposition.ts): a forced vote against its
 * own wish is remembered as a grudge, an offer from outside is the courting
 * group, a debate reaches the partner through headlines and polls.
 */
export const LEVER: Record<(typeof OPPOSITION_CARD_IDS)[number], string> = {
  'opposition-wedge': 'Hebel: Streit und Koalitionszwang',
  'opposition-debate': 'Hebel: Schlagzeilen und Umfragen der Regierung',
  'opposition-offer': 'Hebel: Angebote der Opposition',
};

/** "Bindet 42 von 60 Gestaltungskraft, bis abgestimmt ist", for a move that tables a motion. */
function bindsLine(world: World, acts: ActorAct[]): string[] {
  const changes = acts.flatMap(act => (act.kind === 'propose' ? act.changes : []));
  if (!changes.length) return [];
  const cost = Math.round(draftCost(world, changes));
  const total = Math.round(capacity(world).total.value);
  return cost > 0 ? [`Bindet ${cost} von ${total} Gestaltungskraft, bis abgestimmt ist`] : [];
}

const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const name = (world: World, party: string) => world.actors[party]?.displayName ?? party;

const makeCard = (id: (typeof OPPOSITION_CARD_IDS)[number], cardName: string, description: string, preview: string[], acts: ActorAct[], event: { title: string; description: string }, category: ActionCard['category']): ActionCard => ({
  id, name: cardName, category, description, preview,
  execution: { kind: 'immediate', outcome: { acts, event: { ...event, type: 'opportunity' } } },
});

/**
 * The wedge card for one motion: the situation's own "motion" choice (the
 * motion and the message that goes with it), as the card the month plays.
 * The card search picks the motion that splits most; the wedge builder
 * (December 14) lets the player pick another one (`GameLoop.tableWedge`).
 */
export function motionCard(world: World, motion: { institution: string; parameter: string; value: number }, kind: 'wedge' | 'firewall' = 'wedge'): ActionCard | null {
  const pressed = pressedCoalition(world);
  if (!pressed) return null;
  const pending = { instanceId: `card:${kind}`, dilemmaId: `${kind}:${motion.institution}:${motion.parameter}`, round: world.meta.round, params: { value: motion.value } };
  const dilemma = kind === 'wedge' ? wedgeDilemma(world, pending) : firewallDilemma(world, pending);
  const choice = dilemma?.choices.find(entry => entry.id === 'motion');
  if (!dilemma || !choice) return null;
  const label = world.institutions[motion.institution]?.label ?? motion.institution;
  const junior = name(world, pressed.junior);
  const chancellor = name(world, pressed.chancellor);
  return makeCard('opposition-wedge', kind === 'wedge' ? `Einen Antrag stellen, den auch ${withArticle(junior, 'nominative')} ${verbFor(junior, 'will', 'wollen')}: ${label}` : `${capitalise(withArticle(chancellor, 'accusative'))} beim Wort nehmen: ${label}`, dilemma.description, [
    kind === 'wedge' ? `${subjectName(junior)} ${verbFor(junior, 'will', 'wollen')} das, ${withArticle(chancellor, 'nominative')} nicht` : `${subjectName(chancellor)} ${verbFor(chancellor, 'fordert', 'fordern')} das selbst`,
    'Antrag im Bundestag',
    // What the motion binds of the faction's capacity until it is decided (quick check 14: it blocked her own bill afterwards).
    ...bindsLine(world, choice.acts),
    LEVER['opposition-wedge'],
  ], choice.acts, { title: `Antrag gestellt: ${label}`, description: choice.description }, 'legislative');
}

/**
 * The Aktuelle Stunde on one issue: the player holds the government to account
 * there (a story about the government in the accountability frame, judged by
 * each paper's view of the step the player demands, `criticTone`) and quarrels
 * with the chancellor's party on it. The card's id stays the debate's (one
 * cooldown, one consequence), whichever topic it takes.
 */
export function debateCard(world: World, issue: string): ActionCard | null {
  const pressed = pressedCoalition(world);
  if (!pressed || !world.issues[issue]) return null;
  const label = world.issues[issue]?.label ?? issue;
  const chancellor = name(world, pressed.chancellor);
  const sorest = sorestIssue(world) === issue;
  return makeCard('opposition-debate', `Die Regierung zur Rede stellen: ${label}`, `Du beantragst eine Aktuelle Stunde, eine Debatte im Bundestag, in der sich die Regierung erklären muss. Bei ${label} liegt ihr Kurs ${sorest ? 'am weitesten' : 'weit'} von deinem entfernt. Das bringt Schlagzeilen und Streit mit ${withArticle(chancellor, 'dative')}.`, [
    `Thema: ${label}`, `Streit mit ${withArticle(chancellor, 'dative')}`, LEVER['opposition-debate'],
  ], [
    { kind: 'communicate', issues: [issue], stance: 'platform', frame: 'accountability', intensity: 'high', channel: 'tv', subject: 'government' },
    { kind: 'interact', target: pressed.chancellor, interaction: 'public_conflict', size: 1, issue },
  ], { title: `Debatte im Bundestag: ${label}`, description: 'Die Opposition stellt die Regierung im Bundestag zur Rede.' }, 'media');
}

/**
 * The topics an Aktuelle Stunde may take today, sorest first (December 23,
 * 2026): which one decides whom the debate serves, the player's own profile,
 * the government's standing or the coalition's unity, and the papers judge
 * each by their own view of it. The first is the card's own topic.
 */
export function debateTopics(world: World | null | undefined): { issue: string; label: string; card: ActionCard }[] {
  if (!world || (world.meta.governingParties as string[]).includes(world.meta.player)) return [];
  return soreIssues(world).slice(0, DEBATE_TOPICS).flatMap(issue => {
    const card = debateCard(world, issue);
    return card ? [{ issue, label: world.issues[issue]?.label ?? issue, card }] : [];
  });
}

/** One debate topic's forecast for six months against doing nothing. */
export interface DebateForecast { issue: string; items: ForecastItem[] }

/**
 * Each topic's forecast (the advisers' own computation, against one shared
 * baseline): what the choice weighs, e.g. for the Greens in March 2025 climate
 * sharpens their profile, migration presses the coalition and costs their
 * base, education costs the government most.
 */
export function debateForecasts(world: World): DebateForecast[] {
  const topics = debateTopics(world);
  if (!topics.length) return [];
  const forecasts = forecastAlternatives(world, world.meta.player, topics.map(topic => (topic.card.execution.kind === 'immediate' ? topic.card.execution.outcome.acts ?? [] : [])));
  return topics.map((topic, index) => ({ issue: topic.issue, items: forecasts[index] }));
}

export function oppositionCards(world: World | null | undefined): ActionCard[] {
  if (!world || (world.meta.governingParties as string[]).includes(world.meta.player)) return [];
  const pressed = pressedCoalition(world);
  const cards: ActionCard[] = [];
  const card = makeCard;

  // The motion that splits the government (or, behind every firewall, takes the chancellor's party at its word).
  if (pressed) {
    const wedge = findWedge(world);
    const firewall = wedge ? null : findFirewallWedge(world);
    const found = wedge ?? firewall;
    const played = found ? motionCard(world, found, wedge ? 'wedge' : 'firewall') : null;
    if (played) cards.push(played);
  }

  // A debate on the government's weakest point (Aktuelle Stunde); the player may pick another sore point (`debateTopics`).
  const sore = sorestIssue(world);
  const debate = sore ? debateCard(world, sore) : null;
  if (debate) cards.push(debate);

  // An offer to the junior partner: who finds partners outside leans less on its coalition.
  if (pressed && !refusesCooperation(world, pressed.junior, world.meta.player)) {
    const junior = name(world, pressed.junior);
    const chancellor = name(world, pressed.chancellor);
    const issue = ownIssues(world, pressed.junior, 1)[0];
    const label = issue ? world.issues[issue]?.label ?? issue : null;
    cards.push(card('opposition-offer', `Mit ${withArticle(junior, 'dative')} ins Gespräch kommen`, `Vertrauliche Gespräche${label ? ` über ${label}` : ''}: ${subjectName(junior)} ${verbFor(junior, 'sieht', 'sehen')}, dass es auch ohne ${withArticle(chancellor, 'accusative')} ginge. ${subjectName(chancellor)} ${verbFor(chancellor, 'wird', 'werden')} das bemerken – und deine Basis auch.`, [
      `Partner: ${junior}`, ...(label ? [`Thema: ${label}`] : []), alternativeFact(world, pressed.junior, pressed.chancellor), LEVER['opposition-offer'],
    ], [
      { kind: 'interact', target: pressed.junior, interaction: 'cooperation', size: 1, ...(issue ? { issue } : {}) },
    ], { title: `Gesprächsangebot an ${withArticle(junior, 'accusative')}`, description: `Die Opposition sucht das Gespräch mit ${withArticle(junior, 'dative')}.` }, 'coalition'));
  }
  return cards;
}

/**
 * What an opposition move sets off in the coalition, said right after it is
 * played (Selin's wish from quick checks 9–13). Each line follows a mechanic:
 * the motion's vote as it stands today (the procedure), the Koalitionszwang a
 * split vote forces on the junior partner (its memory), an offer from outside
 * (the courting group), headlines (the polls). Projection only.
 */
/** The card's short fact on the majority behind an offer: "Andere Mehrheit: keine (270 von 316 Sitzen)". */
function alternativeFact(world: World, junior: string, chancellor: string): string {
  const alternative = alternativeFor(world, junior, world.meta.player, chancellor);
  return alternative.when === 'now' ? `Andere Mehrheit: im Bundestag (${alternative.seats} Sitze)`
    : alternative.when === 'polls' ? `Andere Mehrheit: erst nach einer Neuwahl (${alternative.seats} Sitze nach Umfragen)`
    : `Andere Mehrheit: keine (${alternative.seats} von ${alternative.majority} Sitzen)`;
}

export function moveConsequences(world: World, cardId: string, withAnswer = true): string[] {
  const pressed = pressedCoalition(world);
  if (!pressed || !(OPPOSITION_CARD_IDS as readonly string[]).includes(cardId)) return [];
  const answer = withAnswer ? moveAnswer(world, cardId) : null;
  const answerLine = answer ? [`Wer antwortet: ${answer.text}`] : [];
  const junior = name(world, pressed.junior);
  const chancellor = name(world, pressed.chancellor);
  const juniorSubject = subjectName(junior);
  if (cardId === 'opposition-wedge') {
    const motion = tabledMotion(world);
    const vote = motion ? lineOutlook(world, [{ kind: 'line', proposal: motion.id, vote: 'yes' }]) : [];
    return [
      ...vote,
      `${juniorSubject} ${verbFor(junior, 'will', 'wollen')} den Antrag. ${verbFor(junior, 'Stimmt', 'Stimmen')} ${withArticle(junior, 'nominative')} trotzdem mit ${withArticle(chancellor, 'dative')} dagegen (Koalitionszwang), ${verbFor(junior, 'merkt', 'merken')} sie sich das: Ihre Zufriedenheit sinkt, die Koalition wird wackliger.`,
      ...answerLine,
    ];
  }
  if (cardId === 'opposition-offer') {
    // The offer counts by the majority behind it (December 22, 2026): in full, in part through an election, or little.
    const alternative = alternativeFor(world, pressed.junior, world.meta.player, pressed.chancellor);
    const words = alternativeWords(world, alternative);
    return [
      alternative.when === 'now'
        ? `${juniorSubject} ${verbFor(junior, 'sieht', 'sehen')} einen Ausweg. ${words} Die Zufriedenheit mit der Koalition sinkt in den nächsten Monaten, ein weiteres Angebot wirkt schwächer als das erste.`
        : alternative.when === 'polls'
          ? `${juniorSubject} ${verbFor(junior, 'sieht', 'sehen')} einen Ausweg, der nur zum Teil trägt. ${words} Die Zufriedenheit mit der Koalition sinkt etwas, ein weiteres Angebot wirkt schwächer als das erste.`
          : `${juniorSubject} ${verbFor(junior, 'sieht', 'sehen')} kaum einen Ausweg. ${words} Das Angebot verunsichert ${withArticle(junior, 'accusative')} deshalb nur wenig.`,
      ...answerLine,
    ];
  }
  return [
    // The papers' own headlines stand below it (`moveCoverage`): not every one is against the government (December 23,
    // 2026: the FAZ called a Green debate on the climate „Viel Lärm um wenig“).
    `Die Regierung muss sich im Bundestag erklären. So weit die Zeitungen gegen sie schreiben, kostet sie das Zustimmung; sinken dabei die Umfragen ${withArticle(junior, 'genitive')}, wächst dort der Unmut über die Koalition.`,
    ...answerLine,
  ];
}

/**
 * A move as a political aim, for the player who has to choose (owner's playtest, December 27, 2026: he did not know what
 * „Spaltantrag“ or „Aktuelle Stunde“ would do for him): what he wants to achieve, how it works, what he can win, and
 * what it will not do. The numbers behind it (levers, capacity, forecast) are the card's own `preview` and the advisers'.
 */
export interface MoveBrief {
  /** One line under the aim: why this is on offer now. */
  reason: string;
  /** What happens if the player does it. */
  what: string;
  /** What it can win. */
  hope: string;
  /** What it will not do, or what it costs. */
  limit: string;
  /** The button: the act by its name. */
  act: string;
}

export function moveBrief(world: World, card: ActionCard): MoveBrief | null {
  const pressed = pressedCoalition(world);
  if (!pressed) return null;
  const junior = name(world, pressed.junior);
  const chancellor = name(world, pressed.chancellor);
  const acts = card.execution.kind === 'immediate' ? card.execution.outcome.acts ?? [] : [];
  if (card.id === 'opposition-wedge') {
    const changes = acts.flatMap(act => (act.kind === 'propose' ? act.changes : []));
    const what = `Deine Fraktion beantragt im Bundestag: ${describeChanges(world, changes)}. Dann müssen alle abstimmen.`;
    const limit = 'Gesetz wird das wohl nicht: Die Regierung hat die Mehrheit. Bis zur Abstimmung ist deine Fraktion mit dem Antrag beschäftigt.';
    // Behind every firewall the motion takes the chancellor's party at its word instead (`findFirewallWedge`).
    if (refusesCooperation(world, pressed.junior, world.meta.player)) return {
      reason: `${subjectName(chancellor)} ${verbFor(chancellor, 'fordert', 'fordern')} das selbst.`, what, limit, act: 'Antrag stellen',
      hope: `Mit dir stimmen ${verbFor(chancellor, 'will', 'wollen')} ${withArticle(chancellor, 'nominative')} nicht: Dann ${verbFor(chancellor, 'lehnt', 'lehnen')} ${withArticle(chancellor, 'nominative')} die eigene Forderung ab, und alle sehen es.`,
    };
    return {
      reason: `${subjectName(junior)} ${verbFor(junior, 'will', 'wollen')} das auch, ${withArticle(chancellor, 'nominative')} nicht.`, what, limit, act: 'Antrag stellen',
      hope: `Dein Anliegen kommt auf die Tagesordnung, und ${withArticle(junior, 'nominative')} ${verbFor(junior, 'muss', 'müssen')} sich entscheiden: für die eigene Überzeugung oder für den Koalitionspartner. Das kann Streit in der Regierung auslösen.`,
    };
  }
  if (card.id === 'opposition-debate') {
    const issue = acts.flatMap(act => (act.kind === 'communicate' ? act.issues : []))[0];
    const label = issue ? world.issues[issue]?.label ?? issue : 'diesem Thema';
    return {
      reason: `Bei ${label} liegt die Regierung ${sorestIssue(world) === issue ? 'am weitesten' : 'weit'} von deinem Programm entfernt.`,
      what: 'Du beantragst eine Aktuelle Stunde: eine Debatte im Bundestag, in der sich die Regierung erklären muss.',
      hope: 'Schlagzeilen für dein Thema und Aufmerksamkeit für deine Partei.',
      limit: `An den Gesetzen ändert eine Debatte nichts. ${subjectName(chancellor)} ${verbFor(chancellor, 'wird', 'werden')} dich dafür angreifen.`,
      act: 'Debatte beantragen',
    };
  }
  if (card.id === 'opposition-offer') {
    const alternative = alternativeFor(world, pressed.junior, world.meta.player, pressed.chancellor);
    const issue = acts.flatMap(act => (act.kind === 'interact' && act.issue ? [act.issue] : []))[0];
    const about = issue ? ` über ${world.issues[issue]?.label ?? issue}` : '';
    return {
      reason: alternative.when === 'now' ? `Gemeinsam ${withPartners(world, alternative)} hättet ihr schon heute eine Mehrheit.`
        : alternative.when === 'polls' ? `Nach heutigen Umfragen hättet ihr ${withPartners(world, alternative)} nach einer Neuwahl eine Mehrheit.`
          : `Such nach Gemeinsamkeiten. Ohne ${withArticle(junior, 'accusative')} hat die Regierung keine Mehrheit.`,
      what: `Du suchst ein vertrauliches Gespräch${about}.`,
      hope: alternative.when === null
        ? `Ein Draht für später. Und ${withArticle(junior, 'nominative')} ${verbFor(junior, 'merkt', 'merken')}, dass es Partner außerhalb der Koalition gibt.`
        : `${subjectName(junior)} ${verbFor(junior, 'sieht', 'sehen')} einen Ausweg aus der Koalition und ${verbFor(junior, 'hängt', 'hängen')} weniger an ihr.`,
      limit: `${alternative.when === null ? `Eine gemeinsame Regierung ist noch weit weg: Euch fehlen Stimmen (${alternative.seats} von ${alternative.majority} nötigen Sitzen). ` : ''}${subjectName(chancellor)} ${verbFor(chancellor, 'wird', 'werden')} das Gespräch bemerken, und deine Basis auch.`,
      act: 'Gespräch anbieten',
    };
  }
  return null;
}

/** Whether the wedge card presses the junior partner (the builder's kind of motion), rather than taking the chancellor's party at its word. */
export const pressesPartner = (world: World, card: ActionCard): boolean => {
  const pressed = pressedCoalition(world);
  return card.id === 'opposition-wedge' && !!pressed && !refusesCooperation(world, pressed.junior, world.meta.player);
};

/** "mit den Grünen und dem SSW": who else the majority behind an offer needs, besides the two who talk; empty where nobody. */
function withPartners(world: World, alternative: Pick<Alternative, 'parties'>): string {
  const pressed = pressedCoalition(world);
  const others = alternative.parties.filter(party => party !== world.meta.player && party !== pressed?.junior).map(party => withArticle(name(world, party), 'dative'));
  return others.length ? `mit ${others.join(', ').replace(/, ([^,]+)$/, ' und $1')}` : 'zu zweit';
}

/** The motion the player tabled this month, still pending. */
function tabledMotion(world: World): Proposal | undefined {
  return [...(world.proposals ?? [])].reverse().find(proposal => proposal.author === world.meta.player && proposal.status === 'pending' && proposal.createdRound === world.meta.round);
}

/**
 * Who speaks up on the motion a wedge just tabled, with their faces on Lage (persona quick check, December 23, 2026:
 * Selin wanted to see right away how the SPD, the Union or the media react): the month's voices on it by the persons'
 * own rule, a forecast. A member of a governing party for the motion crosses the coalition's line: the crack the wedge
 * is for.
 */
export function moveVoices(world: World, cardId: string): VoiceAhead[] {
  if (cardId !== 'opposition-wedge') return [];
  const motion = tabledMotion(world);
  return motion ? voicesAhead(world, motion) : [];
}

/** Who answers a move, the party's face, and what it will say. */
export interface MoveAnswer {
  party: string;
  /** The party's leading figure, who speaks for it (as in the wedge vote's scene, `wedgeScene` in `world/parties.ts`), if the world knows one. */
  person: Person | null;
  text: string;
}

/**
 * Who will answer the move next month, as the rules would choose it today (`responseOptions`, persona check 16: "SPD
 * reagiert" right on the screen), with the face of the party's leading figure (persona quick check, December 23, 2026:
 * Selin wanted to see at once how the SPD or the Union react). The junior partner answers an offer and a wedge, the
 * chancellor's party a debate.
 */
export function moveAnswer(world: World, cardId: string): MoveAnswer | null {
  const pressed = pressedCoalition(world);
  if (!pressed || !(OPPOSITION_CARD_IDS as readonly string[]).includes(cardId)) return null;
  const party = cardId === 'opposition-debate' ? pressed.chancellor : pressed.junior;
  const text = expectedAnswer(world, party);
  if (!text) return null;
  const person = Object.values(world.people?.figures ?? {}).find(figure => figure.party === party && figure.leads) ?? null;
  return { party, person, text };
}

function expectedAnswer(world: World, party: string): string | null {
  const best = [...responseOptions(world, world.meta.round + 1, party)].sort((a, b) => b.motive - a.motive)[0];
  if (!best || best.action.kind !== 'respond') return null;
  const who = name(world, party);
  const satisfaction = Math.round(world.variables[`satisfaction.${pressedCoalition(world)?.junior ?? ''}`] ?? 50);
  const open = Math.round(model(world).parties.respondOpenBelow);
  const text = best.action.answer === 'open' && best.action.move === 'motion'
    ? `${subjectName(who)} ${verbFor(who, 'wird', 'werden')} sich nächsten Monat äußern, nach heutigem Stand mit Sympathie für den Antrag ${numbers(`zufrieden ${satisfaction} von 100, offen unter ${open}`)}. Das nimmt der Koalitionspartner übel.`
    : best.action.answer === 'open'
    ? `${subjectName(who)} ${verbFor(who, 'wird', 'werden')} nächsten Monat antworten, nach heutigem Stand mit offener Tür ${numbers(`zufrieden ${satisfaction} von 100, offen unter ${open}`)}. Das nimmt der Koalitionspartner übel.`
    : best.action.answer === 'rebuff' && refusesCooperation(world, party, world.meta.player)
      ? `${subjectName(who)} ${verbFor(who, 'wird', 'werden')} nächsten Monat antworten, mit einem Nein: ${withArticle(who, 'nominative')} ${verbFor(who, 'schließt', 'schließen')} jede Zusammenarbeit mit dir aus.`
    : best.action.answer === 'rebuff'
      ? `${subjectName(who)} ${verbFor(who, 'wird', 'werden')} nächsten Monat antworten, nach heutigem Stand mit einem Nein ${numbers(`zufrieden ${satisfaction} von 100, offen erst unter ${open}`)}.`
      : `${subjectName(who)} ${verbFor(who, 'wird', 'werden')} nächsten Monat zurückschlagen. ${satisfaction < open ? `Der Koalitionspartner ist unzufrieden ${numbers(`${satisfaction} von 100`)} und springt wohl nicht bei; das merkt sich ${withArticle(who, 'nominative')}.` : `Der Koalitionspartner stellt sich wohl dahinter ${numbers(`zufrieden ${satisfaction} von 100`)}.`}`;
  return text;
}
