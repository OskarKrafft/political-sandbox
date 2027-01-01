/**
 * The Game Master in the game (vision Section 5; M3, first slice).
 *
 * The model contract lives in lib/modules/game-master.ts; this module is the
 * game's side of it:
 * - the vocabulary: a projection of the world the GM may refer to (rules in
 *   force with their ranges, the action menu, the team, pending bills and
 *   their deciders, issues, the wings);
 * - resolving a reading into moves the player can take now, each validated by
 *   the same checks a hand-made move faces;
 * - a local search for when no model is available (owner, October 2026: the
 *   game must not stall; it says plainly that it read keywords only);
 * - judgements of red lines: which crossings are worth a judgement ("wann es
 *   Sinn ergibt": when the judgement could change a decision, or how much a
 *   crossing the partner carries rankles), and the request for the judge;
 * - the persons' month (G29): the actions the engine offers each person, as a
 *   request for the model, and its answer turned back into choices.
 *
 * Nothing here decides an outcome. Bills go through their procedures, cards
 * and assignments through the world's mechanics.
 */

import type { Actor, ActorId, ActorVote, AssignmentTask, GmMove, GmReading, PartyChoice, Person, PersonChoice, PersonId, Proposal, ProcedureStage, RedLineJudgement, World, WorldChange } from '../types/world';
import type { ActionCard, GameState } from '../types/game-state';
import { POLICY_CLUSTER_DISPLAY_NAMES } from '../types/enums';
import { citations, type GmJudgeRequest, type GmPersonsRequest, type GmVocabulary, type ParsedPartyChoice, type ParsedPersonChoice } from '../modules/game-master';
import { actionMenu, findCard, getCardBlockReason } from './action-availability';
import { billBlockReason, billTitle, capacity, draftableInstitutions, draftableParameters, draftChanges, monthLabel, parameterStep, type BillDraft } from './bills';
import { briefing } from './briefing';
import { teamBlockReason } from './GameLoop';
import { assignmentTitle, strengths } from './team';
import { changeImpact, decideStage, draftProposal, isCourtCase, judgeProposal, lineCrossings, procedureFor, TAX_LIMIT_LINE, withProcedure } from './world/legislation';
import { freeSlots, officeOf, officesOf, officesTitle, officeTitle } from './world/people-core';
import { allianceDemands, alliablePartners } from './world/alliances';
import { groupDative } from './world/party-names';
import { appointmentBlockReason, assignmentBlockReason, describeChanges, groupBlockReason, talkTargets } from './world/people';
import { budgetGapShare, formatFactors, judgementFor, monthsToElection, recentCrisis } from './world/situation';
import { euDeficit, hasEuRules } from './world/eu-fiscal';
import { CLIMATE_LAW, hasEmissions } from './world/emissions';
import { model } from './world/settings';
import { partyIds, wingsOf } from './world/model';
import { pressedCoalition, sorestIssue } from './opposition';
import { directGetter } from './world/fiscal';
import { judgementKey, loggedPersons } from './world/gm-records';
import { baseActor, limitOf, personIdeal, personOptions, personsLimits, salientIssues, talentsWithoutConvictions, type PersonOption } from './world/persons';
import { isGoverning, partiesLimit, partyOptions, playerRole, type PartyOption } from './world/parties';

// ------------------------------------------------------------------
// The vocabulary
// ------------------------------------------------------------------

const pct = (value: number) => value.toLocaleString('de-DE', { maximumFractionDigits: 1 });

const DECK_LABELS: Record<string, string> = { government: 'Regierung', party: 'Partei', media: 'Medien', economy: 'Wirtschaft' };

/** The situation in a few lines, as the advisers would brief the GM. */
export function gmSituation(state: GameState): string {
  const world = state.world;
  if (!world) return '';
  const lines: string[] = [];
  const brief = briefing(state);
  lines.push(`${brief?.month ?? ''} · ${brief?.clock ?? ''}`.trim());
  lines.push(`Rolle: ${playerRole(world)}`);
  const polls = Object.keys(world.variables).filter(id => id.startsWith('poll.')).map(id => `${world.actors[id.slice(5)]?.displayName ?? id.slice(5)} ${pct(world.variables[id])} %`);
  if (polls.length) lines.push(`Umfragen: ${polls.join(', ')}.`);
  if (world.variables['coalition.stability'] !== undefined) lines.push(`Koalitionsstabilität ${Math.round(world.variables['coalition.stability'])} von 100.`);
  lines.push(state.actionPlayed ? 'Die Hauptaktion (Karte) dieses Monats ist schon gespielt.' : 'Die Hauptaktion (Karte) dieses Monats ist noch frei.');
  if (world.procedures) {
    const free = capacity(world);
    lines.push(`Gestaltungskraft für Gesetzentwürfe: ${Math.round(free.free)} von ${Math.round(free.total.value)} frei.`);
  }
  for (const line of [...(brief?.agenda ?? []), ...(brief?.watch ?? [])].slice(0, 8)) lines.push(`- ${line.text}${line.detail ? `: ${line.detail}` : ''}`);
  const goals = (world.goals ?? []).map(goal => goal.summary || goal.text);
  if (goals.length) lines.push(`Ziele des Spielers: ${goals.join('; ')}.`);
  return lines.join('\n');
}

/** Everything the GM may refer to, with the references it must use. */
export function gmVocabulary(state: GameState): GmVocabulary {
  const world = state.world!;
  // The law table already names each covered rule and procedure once.
  // The prompt restores both labels when expanding each parameter.
  const law = gmLaw(world);
  const covered = new Set(law.laws?.map(entry => entry.ref));
  const rules = world.procedures ? draftableInstitutions(world).flatMap(institution => draftableParameters(institution).map(parameter => {
    const definition = institution.parameterDefinitions[parameter];
    return {
      ref: `rule:${institution.id}.${parameter}`, label: covered.has(`rule:${institution.id}`) ? definition.label : `${institution.label}: ${definition.label}`, unit: definition.unit,
      min: definition.min, max: definition.max, current: institution.parameters[parameter],
      issue: world.issues[institution.issue]?.label ?? institution.issue,
      ...(covered.has(`rule:${institution.id}`) ? {} : { procedure: world.procedures?.[institution.amendment ?? '']?.label ?? '' }),
    };
  })) : [];
  const menu = actionMenu(state);
  // What a card's bill sets exactly („Mindestlohn +1 €/h“), so that the model never takes it for another value the player named.
  const exact = (card: ActionCard) => (card.execution.kind === 'immediate' && card.execution.outcome.acts?.some(act => act.kind === 'propose') && card.preview[0] ? ` Genau: ${card.preview[0]}.` : '');
  const cards = Object.values(menu).flat().map(entry => ({
    ref: `card:${entry.card.id}`, name: entry.card.name, description: `${entry.card.description}${exact(entry.card)}`, deck: DECK_LABELS[entry.deck] ?? entry.deck,
    ...(entry.blocked ? { blocked: entry.blocked } : {}),
    ...(entry.card.execution.kind === 'module' && entry.card.execution.moduleId === 'press_release' ? { press: true } : {}),
  }));
  const people = world.people;
  const inquiryIssue = sorestIssue(world) ?? Object.keys(world.issues)[0];
  const persons = people ? Object.values(people.persons).map(person => {
    const office = officeOf(people, person.id);
    return {
      ref: `person:${person.id}`, name: person.name,
      ...(office ? { office: `office:${office.id}`, officeLabel: officesTitle(people, person.id) } : {}),
      free: officesOf(people, person.id).reduce((sum, held) => sum + freeSlots(world, held), 0),
      ...(!assignmentBlockReason(world, person.id, { kind: 'ministry' }) ? { ministry: true } : {}),
      ...(inquiryIssue && !assignmentBlockReason(world, person.id, { kind: 'inquiry', issue: inquiryIssue }) ? { inquiry: true } : {}),
      skills: strengths(person).join(' · '),
      fields: person.fields.map(field => POLICY_CLUSTER_DISPLAY_NAMES[field] ?? field).join(', '),
      ...(person.wing ? { wing: world.actors[person.wing]?.displayName ?? person.wing } : {}),
    };
  }) : [];
  const offices = people ? Object.values(people.offices).map(office => ({
    ref: `office:${office.id}`, label: officeTitle(office), ...(office.holder ? { holder: people.persons[office.holder]?.name ?? office.holder } : {}),
  })) : [];
  const bills = (world.proposals ?? [])
    .filter(proposal => proposal.status === 'pending' && proposal.author === world.meta.player && !isCourtCase(world, proposal))
    .map(proposal => ({
      ref: `bill:${proposal.id}`, title: proposal.title,
      stage: world.procedures?.[proposal.procedure]?.stages[proposal.stage]?.label ?? '',
      deciders: talkTargets(world, proposal).map(target => ({ ref: `actor:${target.actor}`, name: target.label })),
    }));
  const issues = Object.values(world.issues).map(issue => ({ ref: `issue:${issue.id}`, label: issue.label }));
  const bases = [...wingsOf(world, world.meta.player).map(wing => ({ ref: `wing:${wing.id}`, label: wing.displayName })), { ref: 'members', label: 'Mitglieder' }];
  // In opposition: the groups the team can talk to (December 2026); a person who could talk to none is not offered.
  const junior = pressedCoalition(world)?.junior;
  const groups = people ? partyIds(world).filter(party => !groupBlockReason(world, party))
    .map(party => ({ ref: `actor:${party}`, label: `${world.actors[party]?.displayName ?? party}${party === junior ? ' (Juniorpartner der Regierung)' : ''}` })) : [];
  const allies = people ? alliablePartners(world).map(group => ({ ref: `actor:${group.id}`, label: group.displayName })) : [];
  return { situation: gmSituation(state), rules, cards, persons, offices, bills, issues, bases, ...(groups.length ? { groups } : {}), ...(allies.length ? { allies } : {}), ...law };
}

/**
 * The law as the world holds it, for the GM to read with (M3, fourth slice):
 * the procedures the draftable rules need, with their stages and legal basis,
 * and for each rule with a legal basis of its own or a review standard of the
 * Constitutional Court that basis and standard. Measured live on October 22,
 * 2026: without it the model named anchors from memory (the ECB without
 * Art. 127 and 130 AEUV) and reported as missing what the world models (the
 * member states' unanimity, the court's review, the Bundesrat).
 */
export function gmLaw(world: World): Pick<GmVocabulary, 'procedures' | 'laws' | 'world'> {
  if (!world.procedures) return {};
  const institutions = draftableInstitutions(world);
  const used = new Set(institutions.map(institution => institution.amendment ?? ''));
  const procedures = Object.values(world.procedures).filter(procedure => used.has(procedure.id)).map(procedure => ({
    ref: `proc:${procedure.id}`, label: procedure.label, basis: procedure.legalBasis.slice(0, 400),
    stages: procedure.stages.map(stage => `${stage.label}${stage.rule === 'unanimity' && !/einstimmig/i.test(stage.label) ? ' (einstimmig)' : ''}`).join(' → ').slice(0, 800),
  }));
  const laws = institutions
    .filter(institution => institution.amendmentBasis || institution.review?.length)
    .map(institution => ({
      ref: `rule:${institution.id}`, label: institution.label, procedure: `proc:${institution.amendment ?? ''}`,
      ...(institution.amendmentBasis ? { basis: institution.amendmentBasis.slice(0, 600) } : {}),
      ...(institution.review?.length ? { review: institution.review.slice(0, 4).map(rule => `${rule.basis}: ${rule.precedent}`.slice(0, 700)) } : {}),
    }));
  return { procedures, laws, world: worldModels(world) };
}

/** "Art. 127, 130 AEUV" → AEUV 127 and AEUV 130: the articles a citation names, without paragraphs. */
function articles(citation: string): string[] {
  const code = citation.split(' ').at(-1) ?? '';
  const numbers = citation.replace(/^Art\.\s?/, '').split(/\s(?:Abs\.|Nr\.|Satz\b|GG\b|AEUV\b|EUV\b)/)[0];
  return numbers.split(',').map(number => `${code} ${number.trim()}`).filter(entry => /\d/.test(entry));
}

/**
 * Which anchors of a reading the world's law holds (an article cited in a
 * procedure's or rule's legal basis) and which only the model names (G11:
 * those are its voice, unchecked). The player sees the difference.
 */
export function anchorSources(world: World, anchors: string[]): { held: string[]; named: string[] } {
  const law = gmLaw(world);
  const known = new Set([...(law.procedures ?? []).map(procedure => procedure.basis), ...(law.laws ?? []).flatMap(entry => [entry.basis ?? '', ...(entry.review ?? [])])].flatMap(citations).flatMap(articles));
  const held: string[] = [];
  const named: string[] = [];
  for (const anchor of anchors) {
    const cited = citations(anchor).flatMap(articles);
    (cited.length && cited.every(article => known.has(article)) ? held : named).push(anchor);
  }
  return { held, named };
}

/** Which actors and processes the world models, from the world itself (no authored list of capabilities). */
function worldModels(world: World): string {
  const names = (kind: Actor['kind'], count = 8) => {
    const actors = Object.values(world.actors).filter(actor => actor.kind === kind);
    return { count: actors.length, list: actors.slice(0, count).map(actor => actor.displayName).join(', ') + (actors.length > count ? ', …' : '') };
  };
  const lines: string[] = [];
  const parties = names('party', 12);
  if (parties.count) lines.push(`Parteien als Akteure (${parties.list}): Sitze im Bundestag, Umfragen, rote Linien, Gedächtnis; sie bringen Anträge ein und machen Kampagnen.`);
  const wings = wingsOf(world, world.meta.player);
  if (wings.length) lines.push(`Flügel der ${world.actors[world.meta.player]?.displayName ?? world.meta.player} (${wings.map(wing => wing.displayName).join(', ')}), Mitglieder und ein Parteitag.`);
  if (world.people) lines.push('Personen der Parteien mit Ämtern, Überzeugungen und Ehrgeiz: Stellungnahmen, Abweichungen bei Abstimmungen, Kritik, Rücktritte, Kampfkandidaturen, Parteiwechsel.');
  const lands = names('land_government', 3);
  if (lands.count) lines.push(`Bundesrat: ${lands.count} Landesregierungen, die nach ihren Parteien und ihren Einnahmen stimmen.`);
  if (names('court').count) lines.push('Bundesverfassungsgericht: prüft beschlossene Gesetze auf Antrag oder Vorlage nach den unter „Recht – Regeln“ genannten Maßstäben.');
  const states = names('member_state', 4);
  if (names('central_bank').count) lines.push(`Europa: die EZB mit einer Reaktionsfunktion nach ihrem Mandat${states.count ? `; ${states.count} weitere Mitgliedstaaten (${states.list}) in Regierungskonferenz und Ratifikation` : ''}.`);
  const groups = names('interest_group');
  if (groups.count) lines.push(`Interessengruppen (${groups.list}): Kampagnen für und gegen Entwürfe.`);
  const media = names('media_outlet');
  if (media.count) lines.push(`Medien (${media.list}) und ihre Berichterstattung.`);
  const segments = names('voter_segment');
  if (segments.count) lines.push(`${segments.count} Wählergruppen, aus denen Umfragen und Zustimmung entstehen; Gewinner und Verlierer nach Haushaltsgruppen.`);
  if (world.fiscal) lines.push('Wirtschaft und Bundeshaushalt: Wachstum, Inflation, Arbeitslosigkeit, Zinsen, Schulden, Schuldenbremse, Haushaltsaufstellung, vorläufige Haushaltsführung.');
  return lines.join('\n').slice(0, 2_000);
}

// ------------------------------------------------------------------
// Moves in the live game
// ------------------------------------------------------------------

export interface ResolvedMove {
  move: GmMove;
  /** "Gesetzentwurf", "Aktion", "Auftrag", "Personalentscheidung" */
  kindLabel: string;
  title: string;
  /** Why the player cannot take it now, or null. */
  block: string | null;
  /** For bills: the draft as the workshop would hold it. */
  draft?: BillDraft;
}

const KIND_LABELS: Record<GmMove['kind'], string> = { bill: 'Gesetzentwurf', card: 'Aktion', assignment: 'Auftrag', appointment: 'Personalentscheidung' };

/** A move checked against the game as it is now, by the same rules a hand-made move faces. */
export function resolveMove(state: GameState, move: GmMove): ResolvedMove {
  const world = state.world!;
  const base = { move, kindLabel: KIND_LABELS[move.kind] };
  if (move.kind === 'bill') {
    const draft: BillDraft = { ...(move.title ? { title: move.title } : {}), changes: move.changes.map(change => ({ ...change })) };
    const changes = world.procedures ? draftChanges(world, draft) : [];
    return { ...base, draft, title: move.title || (changes.length ? billTitle(world, changes) : 'Gesetzentwurf'), block: world.procedures ? billBlockReason(state, draft) : 'In diesem älteren Spielstand nicht verfügbar.' };
  }
  if (move.kind === 'card') {
    const card = findCard(move.card, world);
    if (!card) return { ...base, title: move.card, block: 'Diese Aktion gibt es nicht mehr.' };
    return { ...base, title: card.name, block: getCardBlockReason(state, card) ?? (state.actionPlayed ? 'Diesen Monat hast du schon eine Karte gespielt.' : null) };
  }
  if (move.kind === 'assignment') {
    return { ...base, title: assignmentTitle(world, move.person, move.task), block: teamBlockReason(state) ?? assignmentBlockReason(world, move.person, move.task) };
  }
  const person = world.people?.persons[move.person];
  const office = world.people?.offices[move.office];
  return {
    ...base, title: person && office ? `${person.name}: ${officeTitle(office)}` : 'Umbesetzung',
    block: teamBlockReason(state) ?? appointmentBlockReason(world, move.office, move.person),
  };
}

export const resolveReading = (state: GameState, reading: GmReading): ResolvedMove[] => reading.moves.map(move => resolveMove(state, move));

// ------------------------------------------------------------------
// The local search (no model available)
// ------------------------------------------------------------------

const STOPWORDS = new Set(('ich möchte moechte will wollen wir die der das den dem des ein eine einen einer eines einem und oder für fuer mit von zu zur zum im in ins auf an am aus bei nach über ueber unter um als auch endlich bitte soll sollen sollte muss müssen wird werden sehr so dass es sie er man alle jetzt schnell deutlich gegen ohne durch kann können machen haben sein ist sind gibt mal noch schon nicht kein keine unsere unser meine mein damit wieder neue neuen neues bis ab dann aber wie was wer wenn weil diese dieser dieses euro prozent mehr weniger höher hoeher niedriger stärker schwächer besser').split(' '));

/** Lower-case word stems: short German suffixes removed, stopwords dropped. */
export function stems(text: string): string[] {
  return (text.toLowerCase().match(/[a-zäöüß]+/g) ?? [])
    .filter(word => word.length >= 4 && !STOPWORDS.has(word))
    .map(word => (word.length > 5 ? word.replace(/(ungen|ung|en|er|es|e|n|s)$/, '') : word));
}

const matches = (a: string, b: string) => {
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  return short.length >= 4 && long.startsWith(short);
};

function score(query: string[], text: string, weight: number): { score: number; hits: string[] } {
  const words = stems(text);
  const hits = query.filter(stem => words.some(word => matches(stem, word)));
  return { score: hits.length * weight, hits };
}

const UP = /(erhöh|erhoeh|anheb|höher|hoeher|\bmehr\b|ausbau|verdoppel|einführ|einfuehr|wiedereinführ|stärk|staerk|aufstock|steiger|investier)/;
const DOWN = /(senk|kürz|kuerz|weniger|abschaff|streich|abbau|reduzier|halbier|ausset|lockern|entlast)/;
const MEDIA = /(talkshow|fernseh|interview|auftritt|medien|\btv\b|sendung|kamera)/;
const ALLIANCE = /(bündnis|buendnis|verbünde|verbuende|organisier|zusammen mit|gemeinsam mit)/;
const BASE = /(basis|mitglieder|flügel|fluegel|parteitag|ortsverein)/;

function numbersIn(text: string): number[] {
  return (text.match(/\d+(?:[.,]\d+)?/g) ?? []).map(value => Number(value.replace(',', '.'))).filter(Number.isFinite);
}

function guessValue(text: string, current: number, min: number, max: number, unit: string, step: number): number | null {
  const lower = text.toLowerCase();
  const stated = numbersIn(text).find(value => value >= min && value <= max && Math.abs(value - current) > 1e-9);
  if (stated !== undefined && unit !== '0/1') return stated;
  const up = UP.test(lower);
  const down = DOWN.test(lower);
  if (up === down) return null;
  if (unit === '0/1') return up ? 1 : 0;
  let value: number;
  if (up) value = /verdoppel/.test(lower) && current > min ? current * 2 : current <= min + 1e-9 ? min + 0.25 * (max - min) : current + 0.25 * (max - current);
  else value = /(abschaff|streich)/.test(lower) ? min : /halbier/.test(lower) ? current / 2 : current - 0.25 * (current - min);
  const rounded = Math.round(value / step) * step;
  return Math.min(max, Math.max(min, Math.round(rounded * 1e6) / 1e6));
}

/**
 * Keyword search over the rules, the action menu and the team: the GM without
 * a model. It proposes what matches the words and says so; values are rough
 * guesses from words like "erhöhen" or a number in the text, to be checked in
 * the workshop.
 */
export function localReading(state: GameState, text: string): GmReading {
  const world = state.world!;
  const query = [...new Set(stems(text))];
  // The player's own words, for the reasons (the stems would read oddly).
  const words = new Map((text.match(/[A-Za-zÄÖÜäöüß]+/g) ?? []).map(word => [stems(word)[0], word] as const).filter(([stem]) => !!stem));
  const said = (hits: string[]) => `„${hits.map(hit => words.get(hit) ?? hit).join('“, „')}“`;
  const lower = text.toLowerCase();
  const moves: GmMove[] = [];
  const media = MEDIA.test(lower);

  // Rules: label counts most, then the description and the issue; among a rule's parameters the first is its main one.
  // A number in the words points to the parameters whose range holds it ("Rente bei 50 Prozent" is the level, not a switch).
  const stated = numbersIn(text);
  const rules = world.procedures ? draftableInstitutions(world).flatMap(institution => draftableParameters(institution).map((parameter, order) => {
    const definition = institution.parameterDefinitions[parameter];
    const label = score(query, `${institution.label} ${definition.label}`, 3);
    const description = score(query, institution.description, 1);
    const issue = score(query, world.issues[institution.issue]?.label ?? '', 1);
    const own = score(query, definition.label, 1);
    const fits = definition.unit !== '0/1' && stated.some(value => value >= definition.min && value <= definition.max) ? 3 : 0;
    const relevance = label.score + description.score + issue.score;
    return { institution, parameter, definition, order, own: own.score, relevance, score: relevance + (relevance >= 3 ? fits : 0), hits: [...new Set([...label.hits, ...description.hits, ...issue.hits])] };
  })).filter(entry => entry.relevance >= 3).sort((a, b) => b.score - a.score || a.order - b.order) : [];
  const chosen: typeof rules = [];
  for (const rule of rules) {
    if (chosen.length >= 2 || rule.score < rules[0].score - 2) break;
    // A second parameter of the same rule only if the words name it (not the exemption when asked for the tax).
    if (chosen.some(entry => entry.institution.id === rule.institution.id) && !rule.own) continue;
    chosen.push(rule);
  }
  const bills: GmMove[] = chosen.map(rule => {
    const current = rule.institution.parameters[rule.parameter];
    const value = guessValue(text, current, rule.definition.min, rule.definition.max, rule.definition.unit, parameterStep(rule.definition));
    return {
      kind: 'bill' as const, label: 'Stichwortsuche', changes: [{ institution: rule.institution.id, parameter: rule.parameter, value: value ?? current }],
      rationale: value === null
        ? `Gefunden über ${said(rule.hits)}. Den neuen Wert legst du in der Werkstatt fest.`
        : `Gefunden über ${said(rule.hits)}; der Wert ist aus deinen Worten grob geschätzt – prüf ihn in der Werkstatt.`,
    };
  });

  // The action menu.
  const cards = Object.values(actionMenu(state)).flat()
    .map(entry => ({ entry, ...(() => { const name = score(query, entry.card.name, 2); const description = score(query, entry.card.description, 1); return { score: name.score + description.score, hits: [...new Set([...name.hits, ...description.hits])] }; })() }))
    .filter(entry => entry.score >= 2).sort((a, b) => b.score - a.score);
  const card = cards[0] ? { kind: 'card' as const, card: cards[0].entry.card.id, rationale: `Passende Aktion zu ${said(cards[0].hits)}.` } : null;

  // The team: a person named in the text, sent on TV or to the base.
  const people = world.people;
  if (people) {
    const named = Object.values(people.persons).find(person => {
      const last = person.name.split(' ').at(-1)!.toLowerCase();
      return last.length >= 4 && lower.includes(last);
    });
    if (named && officeOf(people, named.id)) {
      if (media) {
        const issue = Object.values(world.issues).map(entry => ({ entry, score: score(query, `${entry.label} ${entry.problemLabel}`, 1).score })).sort((a, b) => b.score - a.score)[0];
        const target = issue && issue.score > 0 ? issue.entry.id : chosen[0] ? chosen[0].institution.issue : null;
        if (target) moves.push({ kind: 'assignment', person: named.id, task: { kind: 'appearance', issue: target }, rationale: `${named.name} in die Medien, zum Thema ${world.issues[target]?.label ?? target}.` });
      } else if (BASE.test(lower)) {
        const wing = wingsOf(world, world.meta.player).find(entry => stems(entry.displayName).some(stem => query.some(word => matches(word, stem))));
        const task: AssignmentTask = { kind: 'base', target: wing ? wing.id : 'members' };
        moves.push({ kind: 'assignment', person: named.id, task, rationale: wing ? `${named.name} spricht mit der ${wing.displayName}.` : `${named.name} mobilisiert die Mitglieder.` });
      }
    }
  }

  // An alliance with an interest group named in the text: the free person who organises best offers it the law asked for,
  // or, where the text names no rule, the one the group wants most (L10, T3).
  if (people && ALLIANCE.test(lower)) {
    const ally = alliablePartners(world).find(group => stems(group.displayName).some(stem => query.some(word => matches(word, stem))));
    const wish = ally && allianceDemands(world, world.meta.player, ally.id);
    const asked = wish?.find(entry => chosen.some(rule => rule.institution.id === entry.demand.institution && rule.parameter === entry.demand.parameter)) ?? wish?.[0];
    const task: AssignmentTask | null = ally && asked ? { kind: 'alliance', group: ally.id, demand: asked.demand } : null;
    const envoy = task && Object.values(people.persons).filter(person => !assignmentBlockReason(world, person.id, task)).sort((a, b) => b.skills.organisation - a.skills.organisation || a.id.localeCompare(b.id))[0];
    if (task && envoy) moves.push({ kind: 'assignment', person: envoy.id, task, rationale: `${envoy.name} bietet ${groupDative(ally!.displayName)} ein Bündnis an.` });
  }

  // A person sent somewhere or a card is the move; rules merely named alongside (no new value) would be noise then.
  const teamMoves = moves.length;
  moves.unshift(...bills.filter(bill => bill.kind !== 'bill' || !(teamMoves || card) || bill.changes.some(change => Math.abs(change.value - world.institutions[change.institution].parameters[change.parameter]) > 1e-9)));
  if (card && !(media && teamMoves)) moves.push(card);
  const found = moves.length > 0;
  return {
    summary: found ? 'Ohne KI: Stichwortsuche in den Regeln, Aktionen und Personen dieser Welt. Werte sind grob geschätzt.' : 'Ohne KI fand die Stichwortsuche nichts Passendes.',
    level: '', anchors: [], moves: moves.slice(0, 4),
    gaps: found ? [] : [`Zu „${text.trim().slice(0, 200)}“ fand die Stichwortsuche keine Regel, Aktion oder Person.`],
    note: found ? '' : 'Ohne KI versteht der Game Master nur Stichworte. Nenn eine Regel (etwa „Mindestlohn“ oder „Vermögensteuer“), eine Person mit „Talkshow“ oder öffne die Werkstatt.',
  };
}

// ------------------------------------------------------------------
// Red lines: when a judgement makes sense
// ------------------------------------------------------------------

export interface CrossingInfo {
  actor: string;
  name: string;
  line: string;
  /** Firmness by the rules now, without the GM. */
  ruleFirmness: number;
  /** The situation's factors, in words. */
  factors: string;
  /** How the actor would vote if the line were soft (at the lower bound). */
  softVote: ActorVote['vote'] | null;
  judged: RedLineJudgement | null;
  /** No judgement yet, or the situation or the bill has moved since. */
  stale: boolean;
  /** Whether a judgement could change the decision at this stage, or how much a crossing the partner carries rankles (see `judgementMatters`). */
  matters?: boolean;
}

/** The deciders of a stage whose red lines a bill can cross. */
function stageDeciders(world: World, proposal: Proposal, stage: ProcedureStage): string[] {
  const governing: string[] = world.meta.governingParties;
  if (stage.kind === 'coalition') return governing.filter(party => party !== proposal.author && !proposal.agreedBy.includes(party));
  if (stage.kind === 'bundestag') return Object.keys(world.actors).filter(id => world.actors[id].kind === 'party' && !governing.includes(id) && (world.variables[`seats.${id}`] ?? 0) > 0);
  if (stage.kind === 'bundesrat') {
    const parties = new Set<string>();
    for (const land of Object.values(world.actors)) if (land.kind === 'land_government') for (const party of land.government ?? []) if (!governing.includes(party)) parties.add(party);
    return [...parties];
  }
  return [];
}

const amendedSince = (proposal: Proposal, round: number) => (proposal.amendments ?? []).some(amendment => amendment.round >= round);

/** The red lines a bill crosses at one stage, with the rule-based firmness and whether a judgement is due. */
export function stageCrossings(world: World, proposal: Proposal, stage: ProcedureStage): CrossingInfo[] {
  const impact = changeImpact(world, proposal.changes);
  const get = directGetter(world);
  const shift = model(world).gm.rejudgeShift;
  const soft = model(world).gm.minFactor;
  const result: CrossingInfo[] = [];
  for (const actorId of stageDeciders(world, proposal, stage)) {
    const actor = world.actors[actorId];
    if (!actor) continue;
    for (const crossing of lineCrossings(world, actor, impact, get)) {
      const judged = judgementFor(proposal.judgements, actorId, crossing.label);
      const ruleFirmness = crossing.firmness.value;
      const stale = !judged || amendedSince(proposal, judged.round) || Math.abs(ruleFirmness - judged.ruleFirmness) > shift * Math.max(1e-9, judged.ruleFirmness);
      const softened = [...(proposal.judgements ?? []), { actor: actorId, line: crossing.label, factor: soft, reason: '', round: world.meta.round, ruleFirmness, model: '' }];
      result.push({
        actor: actorId, name: actor.displayName, line: crossing.label, ruleFirmness,
        factors: formatFactors(crossing.firmness.factors), softVote: judgeProposal(world, { ...proposal, judgements: softened }, actorId)?.vote ?? null,
        judged, stale,
      });
    }
  }
  return result;
}

/**
 * Whether a judgement could matter at this stage: the stage's outcome differs
 * between soft and firm lines (every crossing at the lower and at the upper
 * bound), or the partner would carry a crossing in the coalition committee,
 * where its firmness sets how much the crossing rankles afterwards.
 */
export function judgementMatters(world: World, proposal: Proposal, stageIndex: number, crossings: CrossingInfo[]): boolean {
  if (!crossings.length) return false;
  const bounds = model(world).gm;
  const at = (factor: number) => decideStage(world, {
    ...proposal, stage: stageIndex,
    judgements: [...(proposal.judgements ?? []), ...crossings.map(crossing => ({ actor: crossing.actor, line: crossing.line, factor, reason: '', round: world.meta.round, ruleFirmness: crossing.ruleFirmness, model: '' }))],
  }).passed;
  const soft = at(bounds.minFactor);
  const firm = at(bounds.maxFactor);
  const stage = world.procedures?.[proposal.procedure]?.stages[stageIndex];
  return soft !== firm || (stage?.kind === 'coalition' && soft);
}

export interface DueJudgement {
  proposal: Proposal;
  /** The stages that will be decided when the month ends. */
  stages: ProcedureStage[];
  crossings: CrossingInfo[];
}

/** Whether the GM judges every crossed line (model value `gm.judgeAll`, the owner's "öfter fragen") or only where it can matter. */
export const judgesAll = (world: World): boolean => model(world).gm.judgeAll >= 0.5;

/**
 * The judgements worth asking for before the month ends: bills with a stage
 * decided in the next step whose red lines have no judgement yet, or one the
 * situation or an amendment has overtaken. By default every crossed line
 * (owner: "öfter fragen"); with `gm.judgeAll` at 0 only where a judgement
 * could change the decision (or its aftermath in the coalition).
 */
export function dueJudgements(world: World): DueJudgement[] {
  if (!world.procedures || world.meta.formationPending) return [];
  const next = world.meta.round + 1;
  const due: DueJudgement[] = [];
  for (const proposal of world.proposals ?? []) {
    if (proposal.status !== 'pending' || isCourtCase(world, proposal)) continue;
    const stages = world.procedures[proposal.procedure]?.stages ?? [];
    const decided: { stage: ProcedureStage; index: number }[] = [];
    let index = proposal.stage;
    if (!stages[index] || next - proposal.stageStartedRound < stages[index].months) continue;
    // The due stage and any stage of 0 months that follows it in the same month.
    do { decided.push({ stage: stages[index], index }); index++; } while (stages[index] && stages[index].months === 0);
    const crossings: CrossingInfo[] = [];
    const all = judgesAll(world);
    for (const { stage, index: stageIndex } of decided) {
      const atStage = stageCrossings(world, proposal, stage);
      const matters = judgementMatters(world, proposal, stageIndex, atStage);
      if (!matters && !all) continue;
      for (const crossing of atStage) if (crossing.stale && !crossings.some(entry => entry.actor === crossing.actor && entry.line === crossing.line)) crossings.push({ ...crossing, matters });
    }
    if (crossings.length) due.push({ proposal, stages: decided.map(entry => entry.stage), crossings });
  }
  return due;
}

/**
 * The red lines a draft would cross on its way (every stage), each marked
 * with whether a judgement could matter somewhere. The player sees them all;
 * the GM is asked only about those that matter.
 */
export function draftCrossings(world: World, proposal: Proposal): CrossingInfo[] {
  const stages = world.procedures?.[proposal.procedure]?.stages ?? [];
  const crossings: CrossingInfo[] = [];
  stages.forEach((stage, index) => {
    const atStage = stageCrossings(world, proposal, stage);
    const matters = judgementMatters(world, proposal, index, atStage);
    for (const crossing of atStage) {
      const known = crossings.find(entry => entry.actor === crossing.actor && entry.line === crossing.line);
      if (known) known.matters = known.matters || matters;
      else crossings.push({ ...crossing, matters });
    }
  });
  return crossings;
}

/**
 * What the Game Master should read before a package goes in (December 22,
 * 2026): the red lines it crosses where a reading could decide a stage (or
 * all, `gm.judgeAll`), less the lines this idea already has a reading of
 * that still holds (`known`, which the draft carries as the bill will; the
 * month's judge's own test: the rule-based firmness has not moved since).
 * Null when the rules alone decide. Persona run, December 22: a package the builder called
 * "Trägt heute, mit Puffer" failed in the coalition committee because the
 * reading came only before the vote (the Union's line on the wealth tax ×1.3).
 */
export function readingsDue(world: World, changes: WorldChange[], title: string, known: RedLineJudgement[] = []): PackageCrossings | null {
  const found = packageCrossings(world, changes, title, known);
  if (!found) return null;
  const open = found.crossings.filter(crossing => crossing.stale);
  if (!open.some(crossing => crossing.matters)) return null;
  return { ...found, crossings: judgesAll(world) ? open : open.filter(crossing => crossing.matters) };
}

export interface PackageCrossings { proposal: Proposal; stages: ProcedureStage[]; crossings: CrossingInfo[] }

/** The red lines a package crosses on its way, as the bill it would go in as, each marked with whether a reading could decide a stage. */
export function packageCrossings(world: World, changes: WorldChange[], title: string, known: RedLineJudgement[] = []): PackageCrossings | null {
  const procedure = procedureFor(world, changes);
  if (!procedure) return null;
  const scope = withProcedure(world, procedure);
  const drafted = draftProposal(scope, world.meta.player, changes, title);
  if (!drafted) return null;
  const proposal = known.length ? { ...drafted, judgements: known } : drafted;
  return { proposal, stages: procedure.stages, crossings: draftCrossings(scope, proposal) };
}

/** The situation a judge needs: the calendar, crisis, the budget, the coalition. */
export function worldSituation(world: World): string {
  const get = directGetter(world);
  const months = monthsToElection(world);
  const lines = [`${monthLabel(world, world.meta.round)}${months !== null ? `; noch ${months} Monate bis zur Bundestagswahl` : ''}.`];
  if (world.fiscal) {
    lines.push(recentCrisis(world, get) ? 'Krise: ein schwerer Schock im letzten Jahr oder eine tiefe Rezession.' : 'Keine akute Krise.');
    const gap = budgetGapShare(world, get);
    lines.push(gap > 0.01 ? `Lücke unter der Schuldenbremse: ${gap.toLocaleString('de-DE', { maximumFractionDigits: 1 })} % des BIP.` : 'Der Haushalt hält die Schuldenbremse ein.');
    if (hasEuRules(world)) {
      const eu = euDeficit(world, get);
      const de = (value: number) => value.toLocaleString('de-DE', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
      lines.push(`Defizit des Staates nach EU-Regeln: ${de(eu.counted)} % des BIP (Grenze ${de(eu.limit)} %)${get('eu.excessiveDeficit') >= 0.5 ? '; ein EU-Defizitverfahren läuft' : ''}.`);
    }
  }
  if (world.variables['social.contributionRate'] !== undefined) {
    const de = (value: number) => value.toLocaleString('de-DE', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
    lines.push(`Sozialabgaben zusammen ${de(get('social.contributionRate'))} % (Krankenversicherung ${de(get('health.rate'))} %, Pflege ${de(get('care.rate'))} %)${get('care.loans') >= 0.5 ? `; die Pflegeversicherung lebt von ${de(get('care.loans'))} Mrd. € Darlehen des Bundes` : ''}.`);
  }
  if (hasEmissions(world)) {
    const mt = (value: number) => Math.round(value).toLocaleString('de-DE');
    const gap = get('emissions.gap');
    lines.push(`Treibhausgase: ${mt(get('emissions.total'))} Mio. t im Jahr${world.institutions[CLIMATE_LAW] ? `; Projektion für ${Math.round(get('emissions.targetYear'))} ${mt(get('emissions.projection'))} Mio. t, ${gap > 0.5 ? `${mt(gap)} Mio. t über dem Ziel des Klimaschutzgesetzes` : 'im Rahmen des Klimaschutzgesetzes'}` : ''}.`);
  }
  const partner = world.meta.partner;
  if (partner && world.variables[`satisfaction.${partner}`] !== undefined) lines.push(`Zufriedenheit von ${world.actors[partner]?.displayName ?? partner} in der Koalition: ${Math.round(world.variables[`satisfaction.${partner}`])} von 100.`);
  const polls = Object.keys(world.variables).filter(id => id.startsWith('poll.')).map(id => `${world.actors[id.slice(5)]?.displayName ?? id.slice(5)} ${pct(world.variables[id])} %`);
  if (polls.length) lines.push(`Umfragen: ${polls.join(', ')}.`);
  return lines.join('\n');
}

const VOTE_WORDS: Record<string, string> = { yes: 'dafür', no: 'dagegen', abstain: 'Enthaltung' };

/** The request for the judge: the bill, the situation, each crossing with its rule-based firmness. */
export function judgeRequest(world: World, proposal: Proposal, crossings: CrossingInfo[], stages: ProcedureStage[]): GmJudgeRequest {
  const bounds = model(world).gm;
  const procedure = world.procedures?.[proposal.procedure];
  return {
    task: 'judge',
    bill: {
      title: proposal.title,
      // One line per rule (a change in words carries a comma inside its numbers: „(0,5 → 0,75, Index 0–1)“).
      changes: proposal.changes.map(change => describeChanges(world, [change])).filter(Boolean).slice(0, 20),
      procedure: procedure?.label ?? proposal.procedure,
      stage: stages.map(stage => stage.label).join(', ') || procedure?.stages[proposal.stage]?.label || '',
    },
    situation: worldSituation(world),
    crossings: crossings.slice(0, 12).map(crossing => ({
      actor: crossing.actor, name: crossing.name, identity: (world.actors[crossing.actor]?.identity ?? '').slice(0, 1_500),
      line: crossing.line, ruleFirmness: Math.round(crossing.ruleFirmness * 100) / 100,
      factors: crossing.factors || (crossing.line === TAX_LIMIT_LINE ? 'Toleranz für Steuererhöhungen nach Lage' : ''),
      withoutLine: crossing.softVote ? `bei weicher Linie (×${bounds.minFactor.toLocaleString('de-DE')}): ${VOTE_WORDS[crossing.softVote]}` : 'unbekannt',
    })),
    bounds: { min: bounds.minFactor, max: bounds.maxFactor },
  };
}

/** The rule-based firmness of each crossing, keyed for `recordJudgements`. */
export function ruleFirmnessOf(crossings: CrossingInfo[]): Record<string, number> {
  return Object.fromEntries(crossings.map(crossing => [judgementKey(crossing.actor, crossing.line), crossing.ruleFirmness]));
}

// ------------------------------------------------------------------
// The persons' month (G29; owner: "immer KI")
// ------------------------------------------------------------------

const MAX_PERSONS = 40;
const MAX_OPTIONS = 12;

/** A person in a few German words for the model: role, wing, traits, where they stand apart, what they did lately. */
export function personProfile(world: World, person: Person): string {
  const office = person.party === world.meta.player && world.people ? officeOf(world.people, person.id) : null;
  const base = baseActor(world, person);
  const apart = Object.entries(person.convictions ?? {})
    .filter(([issue, offset]) => Math.abs(offset ?? 0) >= 0.05 && world.issues[issue])
    .map(([issue, offset]) => {
      const definition = world.issues[issue];
      return `${definition.label}: näher an „${offset! > 0 ? definition.highPole : definition.lowPole}“ als ${base?.kind === 'wing' ? 'der Flügel' : 'die Partei'}`;
    });
  const mood = person.wing ? world.variables[`wing.${person.wing}`] : undefined;
  return [
    office ? officesTitle(world.people!, person.id) : person.role ?? person.background,
    person.leads ? 'führt die Partei' : '',
    person.wing && world.actors[person.wing] ? `Flügel: ${world.actors[person.wing].displayName}${mood !== undefined ? ` (Stimmung ${Math.round(mood)}/100)` : ''}` : '',
    `Ehrgeiz ${Math.round(person.ambition)}/20, Loyalität ${Math.round(person.loyalty)}/20, Beliebtheit ${Math.round(person.popularity)}/100, Zufriedenheit ${Math.round(person.satisfaction)}/100`,
    person.real ? '' : 'Nachwuchs',
    apart.length ? `Überzeugungen: ${apart.join('; ')}` : '',
    person.history.length ? `Zuletzt: ${person.history.slice(-2).map(event => event.text).join('; ')}` : '',
  ].filter(Boolean).join('. ').slice(0, 1_200);
}

export interface PersonsAsk {
  request: GmPersonsRequest;
  /** The actions offered per person, to turn the model's refs back into actions. */
  options: Record<PersonId, PersonOption[]>;
  /** The actions offered per party (M3, third slice). */
  partyOptions: Record<ActorId, PartyOption[]>;
  /** `offerKey` of every option in the request, for this month's memory. */
  keys: string[];
  /** The talents whose convictions the request asks for. */
  talents: PersonId[];
}

const MAX_PARTY_OPTIONS = 5;

/** A party for the model: its self-image, its standing and its last acts. */
export function partyProfile(world: World, party: Actor): string {
  const poll = world.variables[`poll.${party.id}`];
  const seats = world.variables[`seats.${party.id}`];
  const satisfaction = world.variables[`satisfaction.${party.id}`];
  const recent = world.log.filter(entry => entry.kind === 'decision' && entry.actor === party.id && entry.id.startsWith('party:')).slice(-2).map(entry => (entry.kind === 'decision' ? entry.title : ''));
  return [
    (party.identity ?? '').slice(0, 400),
    poll !== undefined ? `Umfrage ${pct(poll)} %` : '',
    seats ? `${Math.round(seats)} Sitze` : 'nicht im Bundestag',
    satisfaction !== undefined ? `Zufriedenheit mit der Koalition ${Math.round(satisfaction)}/100` : '',
    recent.length ? `Zuletzt: ${recent.join('; ')}` : '',
  ].filter(Boolean).join('. ').slice(0, 800);
}

/**
 * What the model has been offered in this month already: the client's memory
 * of its calls. The Game Master is asked when the month opens and again when
 * the player's moves open options it has not seen (a bill introduced, an
 * office changed), so that the month end rarely waits for it (pillar 10).
 */
export interface AskedThisMonth {
  round: number;
  /** `offerKey(person or party, ref)` of every option sent this month. */
  offered: Set<string>;
  /** Talents whose convictions were asked for. */
  talents: Set<PersonId>;
  /** How many requests were sent this month. */
  calls: number;
  /** How many failed calls were forgotten so that the next attempt asks again. */
  failures: number;
}

export const offerKey = (who: string, ref: string): string => `${who}\u0000${ref}`;

/** A fresh memory for the month the world is in. */
export const askedThisMonth = (world: World): AskedThisMonth => ({ round: world.meta.round, offered: new Set(), talents: new Set(), calls: 0, failures: 0 });

const byMotive = <T extends { motive: number; ref: string }>(list: T[]): T[] => [...list].sort((a, b) => b.motive - a.motive || a.ref.localeCompare(b.ref));

/** The month's limits less what the choices already logged in it use (a hint for the model; the mechanic holds the limits). */
function remaining(limit: number, used: number): number {
  return Math.max(0, limit - used);
}

/**
 * What to ask the model for the coming step: every person with an action on
 * offer (the most motivated first) and the talents whose convictions are
 * open, and the other parties' options. Null when there is nothing to decide.
 *
 * With `asked` (this month's memory) only what the model has not been offered
 * yet is asked: persons and parties who already chose this month are left
 * out, so are options already offered (an option the model passed over stays
 * passed over), and the limits are what the month's logged choices leave. A
 * follow-up is worth a call only when something new would move someone by the
 * rules (a motive above zero) or a talent is open. Without a memory (a reload)
 * everyone who has not chosen yet is asked again, within the same limits.
 */
export function personsRequest(world: World, asked?: AskedThisMonth): PersonsAsk | null {
  if (!world.people) return null;
  const round = world.meta.round + 1;
  const memory = asked && asked.round === world.meta.round ? asked : null;
  const followUp = !!memory && memory.calls > 0;
  const logged = loggedPersons(world, world.meta.round);
  const acted = new Set((logged?.choices ?? []).map(choice => choice.person));
  const partiesActed = new Set((logged?.parties ?? []).map(choice => choice.party));
  const unseen = (who: string) => (option: { ref: string }) => !memory?.offered.has(offerKey(who, option.ref));
  const all = personOptions(world, round);
  // Ranked on the whole offer first, so that options cut from an earlier request do not count as new.
  const ranked = Object.entries(all)
    .filter(([id]) => !acted.has(id))
    .map(([id, list]) => ({ id, list: byMotive(list).slice(0, MAX_OPTIONS) }))
    .sort((a, b) => b.list[0].motive - a.list[0].motive || a.id.localeCompare(b.id))
    .slice(0, MAX_PERSONS)
    .map(entry => ({ id: entry.id, list: entry.list.filter(unseen(entry.id)) }))
    .filter(entry => entry.list.length);
  const p = model(world).persons;
  const limits = personsLimits(world, all);
  const convicted = logged?.convictions ?? {};
  const talents = p.talentsByGm >= 0.5 ? talentsWithoutConvictions(world).filter(talent => !convicted[talent.id] && !memory?.talents.has(talent.id)).slice(0, 12) : [];
  const offered = world.procedures ? partyOptions(world, round) : {};
  const parties = Object.entries(offered)
    .filter(([id]) => !partiesActed.has(id))
    .map(([id, list]) => ({ id, list: byMotive(list).slice(0, MAX_PARTY_OPTIONS).filter(unseen(id)) }))
    .filter(entry => entry.list.length)
    .sort((a, b) => a.id.localeCompare(b.id));
  if (!ranked.length && !talents.length && !parties.length) return null;
  if (followUp && !talents.length && ![...ranked, ...parties].some(entry => entry.list.some(option => option.motive > 0))) return null;
  const party = (id: string) => world.actors[id]?.displayName ?? id;
  const find = (id: string) => world.people!.persons[id] ?? world.people!.figures?.[id];
  const earlier = [
    ...(logged?.choices ?? []).map(choice => {
      const label = all[choice.person]?.find(option => choice.action && JSON.stringify(option.action) === JSON.stringify(choice.action))?.label;
      return `${find(choice.person)?.name ?? choice.person}: ${label ?? choice.action?.kind ?? 'nichts'}`;
    }),
    ...(logged?.parties ?? []).map(choice => {
      const label = offered[choice.party]?.find(option => JSON.stringify(option.action) === JSON.stringify(choice.action))?.label;
      return `${party(choice.party)}: ${label ?? choice.action?.kind ?? 'nichts'}`;
    }),
  ];
  const used = (kinds: string[]) => (logged?.choices ?? []).filter(choice => choice.action && kinds.includes(choice.action.kind === 'leadership' ? `leadership:${choice.action.stance}` : choice.action.kind)).length;
  const player = world.meta.player;
  const members = world.variables[`members.${player}`];
  const situation = [
    worldSituation(world),
    `Der Spieler führt die ${party(player)}${members !== undefined ? `; Zustimmung der Mitglieder zur Führung: ${Math.round(members)}/100` : ''}.`,
  ].join('\n');
  return {
    options: Object.fromEntries(ranked.map(entry => [entry.id, entry.list])),
    partyOptions: Object.fromEntries(parties.map(entry => [entry.id, entry.list])),
    keys: [...ranked, ...parties].flatMap(entry => entry.list.map(option => offerKey(entry.id, option.ref))),
    talents: talents.map(talent => talent.id),
    request: {
      task: 'persons',
      situation,
      persons: ranked.map(entry => {
        const person = find(entry.id)!;
        return {
          id: person.id, name: person.name, party: party(person.party), profile: personProfile(world, person),
          options: entry.list.map(option => ({ ref: option.ref, label: option.label, motive: Math.round(option.motive * 100) / 100 })),
        };
      }),
      talents: talents.map(talent => ({
        id: talent.id, name: talent.name, party: party(talent.party), profile: personProfile(world, talent),
        issues: salientIssues(world, talent, 6).map(issue => ({
          id: issue, label: world.issues[issue].label, lowPole: world.issues[issue].lowPole, highPole: world.issues[issue].highPole,
          wing: Math.round((personIdeal(world, { ...talent, convictions: {} }, issue) ?? 0.5) * 100) / 100,
        })),
      })),
      parties: parties.map(entry => {
        const actor = world.actors[entry.id];
        return {
          id: entry.id, name: actor.displayName, role: isGoverning(world, entry.id) ? 'Koalitionspartner' : 'Opposition', profile: partyProfile(world, actor),
          options: entry.list.map(option => ({ ref: option.ref, label: option.label, motive: Math.round(option.motive * 100) / 100 })),
        };
      }),
      limits: {
        statements: remaining(limitOf(limits.statements), used(['statement'])),
        dramatic: remaining(limitOf(limits.dramatic), used(['resign', 'challenge', 'defect', 'found'])),
        criticisms: remaining(limitOf(limits.criticisms), used(['leadership:criticise'])),
        spread: p.talentSpread,
        parties: remaining(limitOf(partiesLimit(world, round)), logged?.parties?.length ?? 0),
      },
      ...(earlier.length ? { earlier: earlier.slice(0, 60) } : {}),
    },
  };
}

/** The model's answer for the parties: each ref turned back into the action the engine offered. */
export function toPartyChoices(options: Record<ActorId, PartyOption[]>, parsed: ParsedPartyChoice[]): PartyChoice[] {
  return parsed.flatMap(choice => {
    const option = options[choice.party]?.find(entry => entry.ref === choice.ref);
    return option ? [{ party: choice.party, action: option.action, reason: choice.reason }] : [];
  });
}

/** The model's answer as choices: each ref turned back into the action the engine offered. */
export function toPersonChoices(options: Record<PersonId, PersonOption[]>, parsed: ParsedPersonChoice[]): PersonChoice[] {
  return parsed.flatMap(choice => {
    const option = options[choice.person]?.find(entry => entry.ref === choice.ref);
    return option ? [{ person: choice.person, action: option.action, reason: choice.reason }] : [];
  });
}
