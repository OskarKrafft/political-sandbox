/**
 * The majority builder (Mehrheitsbaukasten; December 13, 2026). The game's
 * name as its core verb: the player assembles a package by hand — how much of
 * the idea, which concessions to which party — and sees every stage of the
 * procedure decide it today, live, as a board of gates.
 *
 * Nothing here writes game state and nothing is authored: the prices are what
 * the parties that withhold their votes would want, from their own
 * preferences (`priceMenu`, the bargain search's own asks); every gate is the
 * procedure's own stage decided today (`judgePackage`). The score is a lens on
 * the trade-off the player made — how much of the idea against what it cost
 * the party — and counts only what the world later enacts (vision 9.1:
 * success is never promised; 11.2: no metric deltas).
 *
 * Talks (December 14): the player can send people of the team to the
 * deciders before the vote; each talk adds what it would add in play
 * (`talkValue`, the same talk the fork offers), and the gates answer at once.
 *
 * Karlsruhe (December 14): a package that breaks a review rule of the
 * constitution gets one more gate after the last vote — who would sue and
 * whether the court, as it stands today, would void the law (`courtOutlook`,
 * the same test the court's stage applies once the law is in force). A law
 * Karlsruhe voids scores nothing, so the share control becomes the way to
 * stay within what the Basic Law allows.
 *
 * Stepping stone (gap G49): the builder covers the player's own bill in
 * government. Opposition motions and constitutional complaints as builder
 * moves are later slices.
 */

import type { ActorId, RedLineJudgement, StageRecord, World, WorldChange } from '../types/world';
import type { IdeaRoute, IdeaRun } from './idea';
import { PARTY_COLORS } from '../types/enums';
import { bargainCost, findBargains, judgePackage, priceMenu, type BargainAsk, type PackageJudgement } from './bargains';
import { describeBill, describeBillWords, partyGenitive } from './world/parties';
import { changeImpact, constitutionalRisk, courtOutlook, scaleChanges } from './world/legislation';
import { packageCrossings } from './game-master';
import { RULES_OF_COMPETITION, campaignStances, channelImpact, groupStake } from './world/distribution';
import { partyPronoun, subjectName, verbFor, withArticle } from './world/party-names';
import { percent } from './daily';
import { billTitle } from './bills';
import { model } from './world/settings';
import { teamOffices } from './team';
import { officeTitle } from './world/people-core';
import { numbers, withoutNumbers } from '@/lib/text/model-numbers';
import { listed } from '@/lib/text/list';
import { blockSentence, remedyOf } from './reason-words';

/** How much of the idea the player can push: the whole, three quarters, half, a quarter. */
export const SHARES = [1, 0.75, 0.5, 0.25] as const;
export type Share = (typeof SHARES)[number];

/** The most concessions in one package (the bargain search's own bound). */
export const maxOffers = (world: World): number => model(world).bargains.maxPrices;

export interface Offer {
  /** Stable id: party and rule. */
  id: string;
  party: ActorId;
  partyName: string;
  /** "Preis der CDU/CSU" */
  head: string;
  color: string;
  /** Where the party's vote is needed. */
  at: BargainAsk['at'];
  /** The price in words ("Verteidigungsausgaben: Anteil am BIP deutlich höher"); numbers on tap. */
  label: string;
  /** What it costs the player's party, as points in the builder's score (from 5). */
  cost: number;
  /** The same in words: the policy price, new debt, the wing that minds most. */
  costWord: string;
  ask: BargainAsk;
  /** An offer to an interest group (not a party): it buys the group's silence, not a vote. */
  group?: boolean;
}

/** A campaign the package draws: who, for or against, and the parties it pulls. */
export interface CampaignView { id: string; name: string; stance: 'for' | 'against'; pulls: string[] }

/** A talk the player can plan: one person of the team with one decider, before the package is decided. */
export interface TalkCard {
  /** Stable id: decider and person. */
  id: string;
  actor: ActorId;
  actorName: string;
  person: string;
  personName: string;
  /** "Fraktionsvorsitz" */
  office: string;
  color: string;
  /** Why this decider matters ("entscheidet im Koalitionsausschuss"). */
  why: string;
  /** What it costs in the score: the person's time and the party's goodwill spent. */
  cost: number;
}

/** The most talks in one package (each needs a free person; the team's month is short). */
export const MAX_TALKS = 2;
/** Points a talk costs in the score (lead's estimate, like the concessions' prices). */
export const TALK_COST = 3;

export interface GateSeat { id: string; name: string; color: string; vote: 'yes' | 'no' | 'abstain'; weight: number; reason: string }

export interface Gate {
  stage: number;
  kind: StageRecord['kind'];
  label: string;
  /** The label with its preposition ("im Koalitionsausschuss"). */
  phrase: string;
  /**
   * pass: passes for certain; tight: passes today, only just (in the
   * coalition committee: it can still tip on the day); long: fails today but
   * could tip the other way on the day; fail: fails for certain.
   */
  verdict: 'pass' | 'tight' | 'long' | 'fail';
  /** The chance that it passes when it is decided (the coalition partners' form on the day; elsewhere 1 or 0). */
  chance: number;
  /** Whether every earlier gate can pass (else the bill would never get here). */
  reached: boolean;
  yes: number;
  no: number;
  required: number;
  total: number;
  /** "mehr Ja als Nein", "zwei Drittel der Mitglieder" … from the stage's result line. */
  rule: string | null;
  seats: GateSeat[];
  /** The stage's result line. */
  note: string;
  /** Who blocks here, in one sentence, when the gate fails. */
  blocker: string | null;
  /** The lever that answers the weightiest no, in one sentence (null when none is clear). */
  remedy: string | null;
}

export interface Board {
  share: Share;
  offers: string[];
  /** The planned talks (ids of talk cards). */
  talks: string[];
  changes: WorldChange[];
  title: string;
  gates: Gate[];
  /** Passes every gate today. */
  today: boolean;
  /** … with a cushion at every gate. */
  secure: boolean;
  /** The chance that the whole procedure passes when its gates are decided. */
  chance: number;
  /** The score weighted by that chance (a failure scores 0): what the package is worth before the dice. */
  expected: number;
  /** The first gate that fails for certain. */
  failsAt: Gate | null;
  /** The procedure's name ("Zustimmungsgesetz", "Grundgesetzänderung"). */
  procedure: string;
  /** Typical months from introduction to the last decision. */
  months: number;
  score: Score;
  /** The party's own red lines the package crosses. */
  lines: string[];
  /** Share of delegates who would follow at a party conference today. */
  conference: number;
  /** The interest groups that campaign for or against the package (their pull is already in the gates). */
  campaigns: CampaignView[];
  /** Whose votes are missing and how far each is from a yes (`PackageJudgement.blockers`); absent on boards saved before December 22, 2026. */
  blockers?: PackageJudgement['blockers'];
  /** How far from passing over all stages (`PackageJudgement.distance`); the search for a package that carries follows it. */
  distance?: number;
}

export interface ScoreLine { label: string; points: number }
export interface Score { total: number; lines: ScoreLine[] }

const RULE = /nötig: [^.;]*?(\(([^)]+)\))?(?=[.;]|$)/;

function ruleOf(record: StageRecord): string | null {
  if (record.kind === 'coalition') return 'Beide Partner müssen zustimmen';
  if (record.kind === 'cabinet') return 'Das Kabinett beschließt';
  const named = RULE.exec(record.note)?.[2];
  if (named) return named.charAt(0).toUpperCase() + named.slice(1);
  if (record.kind === 'bundestag') return 'Mehr Ja als Nein';
  if (record.kind === 'bundesrat') return /Einspruch/.test(record.note) ? 'Kein Einspruch der Länder' : 'Mehrheit der Länderstimmen';
  return null;
}

function seatsOf(world: World, record: StageRecord): GateSeat[] {
  const byActor = record.votes?.byActor ?? {};
  const merged = new Map<string, GateSeat>();
  for (const [actor, vote] of Object.entries(byActor)) {
    const [kind, partyOf] = actor.split(':');
    // Free votes and dissenters count with their party; a party split in its vote shows as two seats.
    const party = kind === 'free' || kind === 'dissent' ? (kind === 'free' ? partyOf : world.people?.persons[partyOf]?.party ?? partyOf) : actor;
    const actorOf = world.actors[party];
    const id = `${party}:${vote.vote}`;
    const name = actorOf?.displayName ?? party;
    const colourParty = actorOf?.kind === 'party' ? party : actorOf?.party;
    const color = (colourParty && PARTY_COLORS[colourParty as keyof typeof PARTY_COLORS]) || 'var(--color-muted-foreground)';
    const known = merged.get(id);
    if (known) known.weight += vote.weight || 1;
    else merged.set(id, { id, name, color, vote: vote.vote, weight: record.kind === 'coalition' ? 1 : vote.weight || 1, reason: vote.reason });
  }
  const order = (vote: GateSeat['vote']) => (vote === 'yes' ? 0 : vote === 'abstain' ? 1 : 2);
  return [...merged.values()].sort((a, b) => order(a.vote) - order(b.vote) || b.weight - a.weight || a.name.localeCompare(b.name));
}

function blockerOf(world: World, record: StageRecord, seats: GateSeat[]): string | null {
  if (record.passed) return null;
  const against = seats.filter(seat => seat.vote !== 'yes' && seat.reason);
  // Plain words (persona run Dec 15): "CDU/CSU sagt Nein – der Inhalt passt nicht zu ihr", not the reason list.
  if (record.kind === 'coalition' && against[0]) return blockSentence(against[0].name, against[0].reason, '');
  if (record.kind === 'bundesrat') {
    const missing = record.votes ? record.votes.required - record.votes.yes : 0;
    return missing > 0 ? `Es fehlen ${missing} Stimmen der Länder.` : record.note;
  }
  if (record.votes) {
    const missing = record.votes.required - record.votes.yes;
    const weightiest = against.sort((a, b) => b.weight - a.weight)[0];
    return `Es fehlen ${missing} Stimmen${weightiest ? `; am meisten fehlen ${withArticle(weightiest.name, 'nominative')}` : ''}.`;
  }
  return record.note;
}

/** The lever against the weightiest no at a failing stage (the Bundesrat: the Länder's parties). */
function remedyOfGate(record: StageRecord, seats: GateSeat[]): string | null {
  if (record.passed) return null;
  if (record.kind === 'bundesrat') return 'Ein Angebot an eine Partei, die in den fehlenden Ländern mitregiert, oder weniger deiner Idee.';
  const weightiest = seats.filter(seat => seat.vote !== 'yes' && seat.reason).sort((a, b) => b.weight - a.weight)[0];
  return weightiest ? remedyOf(weightiest.reason) : null;
}

/** One stage's record as a gate (a stage decided with certainty unless a chance is given). */
export function recordGate(world: World, record: StageRecord, label: string, phrase: string, options: { chance?: number; tight?: boolean; reached?: boolean } = {}): Gate {
  const seats = seatsOf(world, record);
  const chance = options.chance ?? (record.passed ? 1 : 0);
  const verdict: Gate['verdict'] = !record.passed ? (chance > 0 ? 'long' : 'fail') : options.tight || chance < 1 ? 'tight' : 'pass';
  return {
    stage: record.stage, kind: record.kind, label, phrase, verdict, chance, reached: options.reached ?? true,
    yes: record.votes?.yes ?? 0, no: record.votes?.no ?? 0, required: record.votes?.required ?? 0, total: record.votes?.total ?? 0,
    rule: ruleOf(record), seats, note: record.note, blocker: blockerOf(world, record, seats), remedy: remedyOfGate(record, seats),
  };
}

/** The gates of a judged package: every stage, as decided today. */
export function gatesOf(world: World, judged: PackageJudgement): Gate[] {
  let reached = true;
  return judged.records.map(record => {
    const chance = judged.chances[record.stage] ?? (record.passed ? 1 : 0);
    const gate = recordGate(world, record, judged.procedure.stages[record.stage]?.label ?? record.kind, judged.procedure.stages[record.stage]?.phrase ?? record.kind, { chance, tight: judged.tight.includes(record.stage), reached });
    if (chance <= 0) reached = false;
    return gate;
  });
}

/**
 * The Karlsruhe gate after the last vote: shown only when the package breaks
 * a review rule. Fails when someone would bring it to the court and the court
 * would void it today; "tight" when it is open to attack but nobody would
 * apply today (a later Bundestag or Land government still can); passes when
 * the court would let it stand (a captured court, a recognised emergency).
 */
export function courtGate(world: World, changes: WorldChange[], stage: number, reached: boolean): Gate | null {
  const outlook = courtOutlook(world, changes)[0];
  if (!outlook) return null;
  const { rule, applicant, procedure, voids } = outlook;
  const sued = !!procedure;
  const verdict: Gate['verdict'] = sued && voids ? 'fail' : sued ? 'pass' : 'tight';
  const who = applicant && applicant !== 'bverfg' ? world.actors[applicant] : undefined;
  const whoName = who?.displayName ?? (procedure === 'concrete_review' ? 'Betroffene vor Gericht' : '');
  const colourParty = who?.kind === 'party' ? applicant : who?.party;
  const color = (colourParty && PARTY_COLORS[colourParty as keyof typeof PARTY_COLORS]) || 'var(--color-muted-foreground)';
  const basis = rule.basis.split(' (')[0];
  const label = procedure === 'abstract_review' ? `Klage: ${whoName}` : procedure === 'concrete_review' ? 'Klage: Betroffene, ein Gericht legt vor' : 'Angreifbar, doch heute klagt niemand';
  const seats: GateSeat[] = sued ? [{ id: `${applicant}:no`, name: whoName, color, vote: 'no', weight: 1, reason: procedure === 'abstract_review' ? `beantragt eine Normenkontrolle (${rule.basis})` : `klagen; ein Gericht legt das Gesetz in Karlsruhe vor (${rule.basis})` }] : [];
  const note = voids
    ? `${rule.basis}. ${rule.precedent}`
    : `${outlook.reason} ${rule.basis}.`.trim();
  return {
    stage, kind: 'court', label: 'Bundesverfassungsgericht', phrase: 'in Karlsruhe', verdict, chance: verdict === 'fail' ? 0 : 1, reached,
    yes: 0, no: 0, required: 0, total: 0, rule: label, seats,
    note: sued ? note : `Verstößt gegen ${rule.basis} – doch heute fehlt, wer klagt: kein Viertel des Bundestages, keine Landesregierung, kein Gericht, das vorlegen müsste. Nach einer Wahl kann sich das ändern.`,
    blocker: verdict === 'fail' ? `${procedure === 'abstract_review' ? `${whoName} klagt` : 'Betroffene klagen'} – und Karlsruhe kippt es: ${basis}.` : null,
    remedy: null,
  };
}

/** New borrowing a package adds each year (€ bn): what counts against the debt brake and what it exempts — debt either way. */
const debtOf = (cost: ReturnType<typeof bargainCost>): number => (cost.budget ? Math.max(0, cost.budget.counted) + cost.budget.exempt : 0);

/**
 * What a single concession costs the player's party, in the score's points,
 * measured against the idea alone: 5 for any concession (it binds the
 * coalition and the party's word), 5 more for a noticeable policy price, 10
 * more for a high one or a red line crossed, and a point per 3 bn € of new
 * debt a year (up to 20). The same quantities the bargain search weighs; the
 * points only add them up for the player.
 */
function offerPrice(world: World, idea: WorldChange[], ask: BargainAsk): { points: number; words: string } {
  const alone = bargainCost(world, idea, idea);
  const cost = bargainCost(world, idea, [...idea, ask.change]);
  const policy = cost.lines.length || cost.rank > 0.5 ? 15 : cost.rank > 0.15 ? 5 : 0;
  const debt = Math.max(0, debtOf(cost) - debtOf(alone));
  const debtPoints = Math.min(20, Math.round(debt / 3));
  const own = world.actors[world.meta.player]?.displayName ?? world.meta.player;
  const hurt = [...cost.wings].sort((a, b) => a.gain - b.gain)[0];
  const words = [
    cost.lines.length ? `überschreitet eine rote Linie ${withArticle(own, 'genitive')}` : policy >= 15 ? `ein hoher Preis für ${withArticle(own, 'accusative')}` : policy >= 5 ? `ein spürbarer Preis für ${withArticle(own, 'accusative')}` : `kaum ein Preis für ${withArticle(own, 'accusative')}`,
    debt >= 1 ? `${Math.round(debt).toLocaleString('de-DE')} Mrd. € neue Schulden im Jahr` : '',
    hurt && hurt.gain < -0.05 ? `${hurt.name} ${hurt.gain < -0.3 ? 'ist empört' : 'murrt'}` : '',
  ].filter(Boolean).join(' · ');
  return { points: 5 + policy + debtPoints, words };
}

/** The concessions on offer for an idea: the prices of the parties that withhold their votes, at every share, and the offers to the interest groups that would campaign against it. */
export function offersFor(world: World, idea: WorldChange[]): Offer[] {
  return builderAhead(world, idea)?.offers ?? [...partyOffersFor(world, idea), ...groupOffersFor(world, idea)];
}

/** The prices of the parties that withhold their votes, at every share. */
function partyOffersFor(world: World, idea: WorldChange[]): Offer[] {
  const search = findBargains(world, idea, { limit: 3 });
  const include = [...search.bargains, ...search.partial].flatMap(bargain => bargain.asks);
  const menu = priceMenu(world, idea, [1, 0.5], { include });
  return menu.map(ask => {
    const price = offerPrice(world, idea, ask);
    return {
      id: `${ask.party}|${ask.change.institution}.${ask.change.parameter}`,
      party: ask.party, partyName: world.actors[ask.party]?.displayName ?? ask.party, head: `Preis ${partyGenitive(world, ask.party)}`,
      color: PARTY_COLORS[ask.party as keyof typeof PARTY_COLORS] ?? 'var(--color-muted-foreground)',
      at: ask.at,
      label: describeBillWords(world, { kind: 'bill', institution: ask.change.institution, parameter: ask.change.parameter, value: ask.change.value }),
      cost: price.points, costWord: price.words, ask,
    };
  });
}

/** Steps of a rule's range an interest group asks for, smallest first: it wants enough to stand still, no more. */
const GROUP_STEPS = [0.125, 0.25, 0.5];
/** Offers per group and groups with an offer: the builder's menu stays short and the best package stays cheap to find. */
const GROUP_OFFERS = { perGroup: 1, groups: 2, shortlist: 3 };

/** "die Gewerkschaften", "den Deutschen Mieterbund", "Haus & Grund" (accusative, after „an“). */
export function groupAccusative(name: string): string {
  if (name.startsWith('Deutscher ')) return `den Deutschen ${name.slice('Deutscher '.length)}`;
  return /^[^ &]+e(n)?\b/.test(name) && !name.includes('&') ? `die ${name}` : name;
}

/**
 * Offers to the interest groups that would campaign against the idea
 * (associations as negotiating partners, December 14, 2026): for each such
 * group, the smallest move of a rule outside the idea that leaves the group's
 * clientele no worse off than its campaign threshold — from the group's own
 * interests over the distribution channels, never an authored wish list. The
 * cheapest for the player's party first. Taken into the package, the group
 * simply has no reason to campaign: the lobbying mechanic computes its stance
 * on the whole bill, so the deal is kept by the world, not by a flag. A move
 * that would break a review rule of the Basic Law is never offered.
 */
export function groupOffersFor(world: World, idea: WorldChange[]): Offer[] {
  const impact = changeImpact(world, idea);
  const threshold = model(world).lobby.threshold;
  const ideaKeys = new Set(idea.map(change => `${change.institution}.${change.parameter}`));
  const against = campaignStances(world, impact.parameters, undefined, world.meta.player)
    .filter(stance => stance.stance === 'against' && !world.actors[stance.group]?.interests?.[RULES_OF_COMPETITION])
    .sort((a, b) => (world.actors[b.group]?.weight ?? 0) - (world.actors[a.group]?.weight ?? 0));
  const offers: Offer[] = [];
  for (const stance of against.slice(0, GROUP_OFFERS.groups)) {
    const group = world.actors[stance.group];
    const found: Offer[] = [];
    for (const institution of Object.values(world.institutions)) {
      if (institution.legalLevel === 'constitution' || institution.party) continue;
      for (const [parameter, definition] of Object.entries(institution.parameterDefinitions)) {
        if (ideaKeys.has(`${institution.id}.${parameter}`)) continue;
        const from = institution.parameters[parameter];
        const span = definition.max - definition.min;
        if (!(span > 0)) continue;
        // The group's preferred direction on this rule: whichever side raises its stake.
        for (const step of GROUP_STEPS) {
          const candidates = [from + step * span, from - step * span].map(value => Math.min(definition.max, Math.max(definition.min, value))).filter(value => Math.abs(value - from) > 1e-9);
          const fit = candidates.find(value => groupStake(group, channelImpact(world, [...impact.parameters, { institution: institution.id, parameter, to: value }])) > -threshold);
          if (fit === undefined) continue;
          const change = { kind: 'set_parameter' as const, institution: institution.id, parameter, value: Math.round(fit * 1000) / 1000 };
          if (constitutionalRisk(world, [...idea, change]).length) break;
          const ask: BargainAsk = { party: group.id, at: 'bundestag', change, label: describeBill(world, { kind: 'bill', institution: institution.id, parameter, value: change.value }), gain: 0 };
          const price = offerPrice(world, idea, ask);
          found.push({
            id: `${group.id}|${institution.id}.${parameter}`, party: group.id, partyName: group.displayName, head: `Angebot an ${groupAccusative(group.displayName)}`,
            color: 'var(--color-muted-foreground)', at: ask.at,
            label: describeBillWords(world, { kind: 'bill', institution: institution.id, parameter, value: change.value }),
            cost: price.points, costWord: `${price.words} · dann keine Kampagne gegen dein Gesetz`, ask, group: true,
          });
          break;
        }
      }
    }
    // Of the cheapest few, the one that leaves the package's gates best: a deal that buys quiet but turns the partner is no offer.
    const cheapest = found.sort((a, b) => a.cost - b.cost || a.id.localeCompare(b.id)).slice(0, GROUP_OFFERS.shortlist);
    const chance = (offer: Offer) => judgePackage(world, idea, 1, [offer.ask])?.chance ?? 0;
    const ranked = cheapest.map(offer => ({ offer, chance: chance(offer) })).sort((a, b) => b.chance - a.chance || a.offer.cost - b.offer.cost);
    offers.push(...ranked.slice(0, GROUP_OFFERS.perGroup).map(entry => entry.offer));
  }
  return offers;
}

/** The campaigns a judged package draws, with the parties each pulls (a tie of at least a half). */
function campaignsOf(world: World, campaigns: PackageJudgement['campaigns']): CampaignView[] {
  return campaigns.map(campaign => {
    const group = world.actors[campaign.actor];
    const pulls = Object.entries(group?.affinity ?? {}).filter(([, tie]) => (tie ?? 0) >= 0.5).sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0)).map(([party]) => world.actors[party]?.displayName ?? party);
    return { id: campaign.actor, name: group?.displayName ?? campaign.actor, stance: campaign.stance, pulls };
  }).sort((a, b) => (a.stance === b.stance ? a.name.localeCompare(b.name) : a.stance === 'against' ? -1 : 1));
}

/**
 * The talks on offer for an idea: who has a say on it (the coalition partner,
 * parties whose votes are needed, the wings at a conference; `talkTargets`)
 * and, for each, the free negotiator of the team who does best (the most
 * skilled first, each person at most as often as the office has free slots).
 */
export function talksFor(world: World, idea: WorldChange[]): TalkCard[] {
  const targets = new Map<string, { actor: ActorId; label: string; why: string }>();
  for (const share of [1, 0.5]) {
    for (const target of judgePackage(world, idea, share, [])?.targets ?? []) if (!targets.has(target.actor)) targets.set(target.actor, target);
  }
  const free = teamOffices(world).filter(entry => entry.person && entry.free > 0).map(entry => ({ ...entry, left: entry.free }));
  const cards: TalkCard[] = [];
  for (const target of targets.values()) {
    const best = free.filter(entry => entry.left > 0).sort((a, b) => b.person!.skills.negotiation - a.person!.skills.negotiation)[0];
    if (!best) break;
    best.left--;
    const actor = world.actors[target.actor];
    const colourParty = actor?.kind === 'party' ? target.actor : actor?.party;
    cards.push({
      id: `${target.actor}|${best.person!.id}`, actor: target.actor, actorName: target.label, person: best.person!.id, personName: best.person!.name,
      office: officeTitle(best.office), color: (colourParty && PARTY_COLORS[colourParty as keyof typeof PARTY_COLORS]) || 'var(--color-muted-foreground)',
      why: target.why, cost: TALK_COST,
    });
    if (cards.length >= 4) break;
  }
  return cards;
}

/** Two concessions on the same rule cannot both be in a package: the later choice replaces the earlier. */
export function toggleOffer(offers: Offer[], chosen: string[], id: string, limit: number): string[] {
  if (chosen.includes(id)) return chosen.filter(entry => entry !== id);
  const offer = offers.find(entry => entry.id === id);
  if (!offer) return chosen;
  const rule = (entry: string) => entry.split('|')[1];
  const kept = chosen.filter(entry => rule(entry) !== rule(id));
  return kept.length >= limit ? kept : [...kept, id];
}

/**
 * The score of a package: points for the share of the idea, minus each
 * concession's price and the party's own red lines crossed, and a party
 * conference that would not follow. A lens, not a reward: it never touches
 * the world. With `enactedShare` (after the play) the idea counts as far as
 * the law enacted it, and nothing if it failed.
 */
export function scorePackage(share: number, offers: (Pick<Offer, 'partyName' | 'cost'> & { label?: string; group?: boolean })[], lines: string[], conference: number, enactedShare?: number | null, talks: Pick<TalkCard, 'personName' | 'actorName' | 'cost'>[] = []): Score {
  const ideaShare = enactedShare === undefined ? share : enactedShare ?? 0;
  const lineItems: ScoreLine[] = [{ label: enactedShare === undefined ? `${Math.round(share * 100)} % deiner Idee` : enactedShare === null ? 'Nicht beschlossen' : `${Math.round(ideaShare * 100)} % deiner Idee sind Gesetz`, points: Math.round(ideaShare * 100) }];
  if (enactedShare !== null) {
    for (const offer of offers) lineItems.push({ label: `Zugeständnis an ${offer.group ? groupAccusative(offer.partyName) : withArticle(offer.partyName, 'accusative')}${offer.label ? `: ${withoutNumbers(offer.label).split(':')[0]}` : ''}`, points: -offer.cost });
    for (const talk of talks) lineItems.push({ label: `Gespräch: ${talk.personName} mit ${withArticle(talk.actorName, 'dative')}`, points: -talk.cost });
    for (const line of lines) lineItems.push({ label: `Eigene rote Linie: ${line}`, points: -20 });
    if (conference < 0.5) lineItems.push({ label: 'Der Parteitag würde nicht folgen', points: -15 });
  }
  // A law that cost more than it carried scores below zero: a Pyrrhic victory is a result, too.
  return { total: enactedShare === null ? 0 : lineItems.reduce((total, line) => total + line.points, 0), lines: lineItems };
}

/**
 * The idea at a share, with the chosen concessions, judged at every gate today. `readings` are the
 * Game Master's readings of red lines this run already knows (`knownReadings` in idea.ts): the board
 * judges with them, as the bill's decision will.
 */
export function buildBoard(world: World, idea: WorldChange[], share: Share, offers: Offer[], chosen: string[], talks: TalkCard[] = [], chosenTalks: string[] = [], readings?: RedLineJudgement[]): Board | null {
  const picked = chosen.map(id => offers.find(offer => offer.id === id)).filter((offer): offer is Offer => !!offer);
  const planned = chosenTalks.map(id => talks.find(talk => talk.id === id)).filter((talk): talk is TalkCard => !!talk);
  const judged = judgePackage(world, idea, share, picked.map(offer => offer.ask), readings?.length ? readings : undefined, planned.map(talk => ({ actor: talk.actor, person: talk.person })));
  if (!judged) return null;
  // A talk with someone who has no say on this package (another procedure) does nothing and costs nothing.
  const held = planned.filter(talk => judged.targets.some(target => target.actor === talk.actor));
  const gates = gatesOf(world, judged);
  const court = courtGate(world, judged.changes, gates.length, gates.every(gate => gate.chance > 0));
  if (court) gates.push(court);
  const chance = judged.chance * (court?.chance ?? 1);
  const lines = judged.cost.lines.map(line => line.label);
  const score = scorePackage(share, picked, lines, judged.cost.conference, undefined, held);
  // A package is titled after the idea, as German omnibus laws are and as the office's routes are („… und weiterer Regeln“):
  // a title naming every concession stood in every campaign line of the story (Murat, PR 105).
  const own = judged.changes.filter(change => idea.some(rule => rule.institution === change.institution && rule.parameter === change.parameter));
  const title = picked.length && own.length && own.length < judged.changes.length ? `${billTitle(world, own)} und weiterer Regeln` : judged.title;
  return {
    share, offers: picked.map(offer => offer.id), talks: held.map(talk => talk.id), changes: judged.changes, title, gates,
    today: judged.today && court?.verdict !== 'fail', secure: judged.secure && (!court || court.verdict === 'pass'), chance, expected: Math.round(score.total * chance),
    failsAt: gates.find(gate => gate.verdict === 'fail') ?? null,
    procedure: judged.procedure.label,
    months: judged.procedure.stages.reduce((sum, stage) => sum + stage.months, 0),
    score, lines, conference: judged.cost.conference,
    campaigns: campaignsOf(world, judged.campaigns),
    blockers: judged.blockers,
    distance: judged.distance,
  };
}

/** How a party reads one of its red lines on this package, as the Game Master judged it (the board weighs it). */
export interface ReadingNote { actor: ActorId; text: string; reason: string; model: string; harder: boolean }

/**
 * The Game Master's readings of red lines this package crosses (December 22,
 * 2026), in words with the factor on tap: "Die CDU/CSU liest ihre rote Linie
 * „…“ härter als nach den Regeln". The reason is the model's own sentence.
 */
export function readingNotes(world: World, changes: WorldChange[], title: string, readings: RedLineJudgement[]): ReadingNote[] {
  if (!readings.length) return [];
  // The partner's lines always (its committee weighs every lever against them, also where the package fails anyway: live
  // run, December 23, 2026, after a defeat no lever carried and nothing said why); other parties' where they can decide a
  // stage (the opposition's lines on a coalition bill do not).
  const governing = new Set(world.meta.governingParties);
  const deciding = new Set((packageCrossings(world, changes, title, readings)?.crossings ?? [])
    .filter(crossing => crossing.matters || governing.has(crossing.actor)).map(crossing => `${crossing.actor}\u0000${crossing.line}`));
  return readings.flatMap(reading => {
    const actor = world.actors[reading.actor];
    if (!actor || !deciding.has(`${reading.actor}\u0000${reading.line}`)) return [];
    // "So fest wie nach den Regeln" only where the reading moves nothing (live check, December 23, 2026: ×1,08 read so,
    // and turned a package that carried only just).
    const way = reading.factor >= 1.1 ? 'härter als nach den Regeln' : reading.factor > 1.02 ? 'etwas härter als nach den Regeln'
      : reading.factor <= 0.9 ? 'weicher als nach den Regeln' : reading.factor < 0.98 ? 'etwas weicher als nach den Regeln' : 'so fest wie nach den Regeln';
    const factor = numbers(`Festigkeit ×${reading.factor.toLocaleString('de-DE', { maximumFractionDigits: 2 })}`);
    return [{ actor: reading.actor, text: `${subjectName(actor.displayName)} ${verbFor(actor.displayName, 'liest', 'lesen')} ${partyPronoun(actor.displayName) === 'es' ? 'seine' : 'ihre'} rote Linie „${reading.line}“ ${way} ${factor}`, reason: reading.reason, model: reading.model, harder: reading.factor > 1.02 }];
  });
}

/**
 * What the builder says while the Game Master reads red lines ahead of
 * "Einbringen" (December 23, 2026), in the words its note will use: "Die
 * CDU/CSU liest ihre rote Linie „…“ …", "Die CDU/CSU und die Grünen lesen
 * ihre roten Linien …".
 */
export function readingAheadText(world: World, lines: { actor: ActorId; line: string }[]): string {
  const names = [...new Set(lines.map(entry => world.actors[entry.actor]?.displayName ?? entry.actor))];
  if (!names.length) return '';
  const one = names.length === 1;
  const who = one ? subjectName(names[0]) : `${subjectName(names[0])} und ${names.slice(1).map(name => withArticle(name, 'nominative')).join(' und ')}`;
  const verb = one ? verbFor(names[0], 'liest', 'lesen') : 'lesen';
  const own = one && partyPronoun(names[0]) === 'es' ? 'seine' : 'ihre';
  return lines.length === 1 ? `${who} ${verb} ${own} rote Linie „${lines[0].line}“ …` : `${who} ${verb} ${own} roten Linien …`;
}

/** Builds a package's board from its levers. */
export type BoardOf = (share: Share, chosen: string[], chosenTalks?: string[]) => Board | null;

/** Boards kept per builder; past this many the oldest goes (a phone keeps a few hundred at most). */
const MEMO_BOARDS = 400;

/**
 * Boards by their levers, each built once: the builder judges the same
 * packages again and again (every card's effect, the lever at the failing
 * gate, then the player's tap on one of them, whose board is already known).
 * Keyed by the levers in their order, as `toggleOffer` keeps them.
 */
export function boardMemo(world: World, idea: WorldChange[], offers: Offer[], talks: TalkCard[] = [], readings?: RedLineJudgement[], known: Map<string, Board | null> = new Map(builderAhead(world, idea, readings)?.boards ?? [])): BoardOf {
  return (share, chosen, chosenTalks = []) => {
    const key = `${share}|${chosen.join(',')}|${chosenTalks.join(',')}`;
    if (known.has(key)) return known.get(key)!;
    const board = buildBoard(world, idea, share, offers, chosen, talks, chosenTalks, readings);
    known.set(key, board);
    if (known.size > MEMO_BOARDS) known.delete(known.keys().next().value!);
    return board;
  };
}

/** What one lever does to a package (an offer, a talk): the line its card shows before it is chosen. */
export interface LeverEffect {
  /**
   * carries: with it the package passes today (without it, it failed or was a gamble);
   * opens: it gets through the gate where the package failed, and a later gate or the day decides;
   * closer: a count, a chance or the decider moves the package's way, and no verdict of the package turns;
   * weaker: a count or a later gate falls, and the package's verdict holds;
   * none: nothing moves at any gate;
   * hurts: the package's verdict turns against it.
   */
  kind: 'carries' | 'opens' | 'closer' | 'weaker' | 'none' | 'hurts';
  /** In words, the counts as the gates show them ("Bundesrat: 29 → 33 Ja, nötig 35"). */
  text: string;
}

/** A lever that moves nothing at any gate (persona run, December 22, 2026: „welche nur Punkte kosten“). */
export const NO_EFFECT = 'Ändert heute an keiner Station etwas';

/** A package's standing as one number: fails (0), a gamble (between 1 and 2 by its chance), passes only just (2.5), passes with a cushion (3). */
const standing = (board: Board): number => (board.chance <= 0 ? 0 : board.chance < 1 ? 1 + board.chance : board.secure ? 3 : 2.5);

const GATE_RANK: Record<Gate['verdict'], number> = { fail: 0, long: 1, tight: 2, pass: 3 };
const VERDICT_WORD: Record<Gate['verdict'], string> = { pass: 'sicher', tight: 'knapp', long: 'Wagnis', fail: 'Nein' };
const chanceWord = (gate: Gate) => (gate.chance >= 1 ? (gate.verdict === 'tight' ? 'knapp' : 'sicher') : gate.chance <= 0 ? 'Nein' : `${percent(gate.chance)} %`);

/**
 * How one gate moved from one package to the other, in the gate's own terms;
 * null if it did not. A count that moves where the gate passes either way
 * counts from a tenth of the votes it needs (one more no among 85 is no news).
 */
function gateMove(was: Gate, now: Gate): { up: boolean; text: string } | null {
  const rank = GATE_RANK[now.verdict] - GATE_RANK[was.verdict];
  if (now.kind !== 'coalition' && now.kind !== 'court' && now.total > 0) {
    // What decides the gate: where the Länder can only object, their no votes; at "more yes than no", yes against no; else the yes votes.
    const objection = now.rule === 'Kein Einspruch der Länder';
    const simple = now.rule === 'Mehr Ja als Nein';
    const delta = objection ? was.no - now.no : simple ? now.yes - now.no - (was.yes - was.no) : now.yes - was.yes;
    const failing = now.verdict === 'fail' || was.verdict === 'fail';
    if (rank === 0 && (delta === 0 || (!failing && Math.abs(delta) < Math.max(2, 0.1 * now.required)))) return null;
    const counts = objection ? `${was.no} → ${now.no} Nein, Einspruch ab ${now.required}`
      : simple && now.yes === was.yes ? `${was.no} → ${now.no} Nein`
      : `${was.yes} → ${now.yes} Ja${now.verdict === 'fail' ? `, nötig ${now.required}` : ''}`;
    return { up: (delta || rank) > 0, text: `${now.label}: ${counts}` };
  }
  if (Math.abs(now.chance - was.chance) > 0.005) return { up: now.chance > was.chance, text: `${now.label}: ${chanceWord(was)} → ${chanceWord(now)}` };
  if (rank !== 0) return { up: rank > 0, text: `${now.label}: ${VERDICT_WORD[was.verdict]} → ${VERDICT_WORD[now.verdict]}` };
  return null;
}

/** How far a decider came towards a yes, in words: the share of its distance a lever closed. */
function closerWord(was: number, now: number): string {
  const closed = (now - was) / Math.max(1e-9, -was);
  return closed >= 0.5 ? 'deutlich näher' : closed < 0.15 ? 'ein Stück näher' : 'näher';
}

/**
 * What a lever adds to a package, in one line: the package without it against
 * the package with it (for a lever already chosen, what taking it out would
 * lose). In order: whether it carries the package, gets it through the gate
 * where it failed, or fails it sooner; else what moves at the failing gate
 * (a count, a chance, the decider it is meant for coming closer to a yes, so
 * that it may carry together with another); else what moves at a later gate
 * (persona run, December 22, 2026: three of six players could not tell which
 * concession was enough, which opened the way and which only cost points; the
 * talk cards said it, the offers did not). A lens on two boards; nothing is
 * judged here.
 */
export function leverEffect(without: Board, withIt: Board, decider?: { party: ActorId; name: string; group?: boolean }): LeverEffect {
  const before = standing(without);
  const after = standing(withIt);
  const failed = without.failsAt;
  if (after > before + 1e-9) {
    if (withIt.chance >= 1) return { kind: 'carries', text: withIt.secure ? 'Damit trägt es – mit Puffer' : 'Damit trägt es – knapp' };
    if (!failed) return { kind: 'closer', text: `Chance: ${percent(without.chance)} → ${percent(withIt.chance)} %` };
    // The gate where it failed may itself become the gamble, or pass and leave the gamble to a later one.
    const there = withIt.gates.find(gate => gate.stage === failed.stage);
    return there && there.chance < 1
      ? { kind: 'opens', text: `Zitterpartie ${failed.phrase}: ${percent(withIt.chance)} % Chance` }
      : { kind: 'opens', text: `Geht ${failed.phrase} durch – dann ${percent(withIt.chance)} % Chance` };
  }
  if (after < before - 1e-9) {
    if (withIt.failsAt) return { kind: 'hurts', text: `Dann scheitert es ${withIt.failsAt.phrase}` };
    if (withIt.chance < 1) return { kind: 'hurts', text: `Dann nur noch ${percent(withIt.chance)} % Chance` };
    const tightened = withIt.gates.find(gate => gate.verdict === 'tight' && without.gates.find(was => was.stage === gate.stage)?.verdict === 'pass');
    return { kind: 'hurts', text: tightened ? `Dann wird es knapp ${tightened.phrase}` : 'Dann wird es knapp' };
  }
  // Both fail: further on, or sooner.
  if (failed && withIt.failsAt && withIt.failsAt.stage !== failed.stage) {
    return withIt.failsAt.stage > failed.stage
      ? { kind: 'opens', text: `Geht ${failed.phrase} durch – dann hakt es ${withIt.failsAt.phrase}` }
      : { kind: 'hurts', text: `Dann scheitert es schon ${withIt.failsAt.phrase}` };
  }
  // No verdict of the package turns. What moved at each gate, and the decider the lever is meant for.
  const moves = withIt.gates.flatMap(gate => {
    const was = without.gates.find(entry => entry.stage === gate.stage);
    const move = was ? gateMove(was, gate) : null;
    return move ? [{ stage: gate.stage, ...move }] : [];
  });
  // The decider a price is meant for may move without turning (a price that may carry together with another), or away.
  const wasBlocker = decider && !decider.group ? without.blockers?.find(entry => entry.party === decider.party) : undefined;
  const nowBlocker = decider && !decider.group ? withIt.blockers?.find(entry => entry.party === decider.party) : undefined;
  const shift = wasBlocker && nowBlocker && Math.abs(nowBlocker.margin - wasBlocker.margin) > 1e-6 ? nowBlocker.margin - wasBlocker.margin : 0;
  const who = decider ? `${subjectName(decider.name)} ${verbFor(decider.name, 'rückt', 'rücken')}` : '';
  const nearer = shift > 0 ? { atFailing: wasBlocker!.at === failed?.kind, text: `${who} ${closerWord(wasBlocker!.margin, nowBlocker!.margin)} – allein reicht es nicht` } : null;
  const farther = shift < 0 ? { atFailing: wasBlocker!.at === failed?.kind, text: `${who} weiter weg` } : null;
  const up = moves.find(move => move.up && move.stage === failed?.stage) ?? (nearer?.atFailing ? null : moves.find(move => move.up));
  const effect: LeverEffect = up ? { kind: 'closer', text: up.text }
    : nearer ? { kind: 'closer', text: nearer.text }
    : moves.find(move => move.up) ? { kind: 'closer', text: moves.find(move => move.up)!.text }
    : farther?.atFailing ? { kind: 'weaker', text: farther.text }
    : moves.length ? { kind: 'weaker', text: moves[0].text }
    : farther ? { kind: 'weaker', text: farther.text }
    : { kind: 'none', text: NO_EFFECT };
  // An interest group bought quiet: its campaign is gone, whether or not a vote moves today.
  const silenced = !!decider?.group && without.campaigns.some(entry => entry.id === decider.party && entry.stance === 'against')
    && !withIt.campaigns.some(entry => entry.id === decider.party && entry.stance === 'against');
  if (silenced && (effect.kind === 'none' || effect.kind === 'weaker')) {
    return { kind: effect.kind, text: `Hält ${groupAccusative(decider!.name)} still${effect.kind === 'none' ? ' – an den Stationen ändert das heute nichts' : ` · ${effect.text}`}` };
  }
  return effect;
}

/**
 * The idea's rule at a share, in words with the numbers on tap, for the share control
 * ("Personalstandards in der Pflege: Verbindlichkeit viel höher (0,3 → 0,8, Index 0–1)"; second audit: the control
 * named model values while the offers beside it spoke in words).
 */
export function shareLabel(world: World, idea: WorldChange[], share: Share): string {
  return scaleChanges(world, idea, share)
    .flatMap(change => (change.kind === 'set_parameter' ? [describeBillWords(world, { kind: 'bill', institution: change.institution, parameter: change.parameter, value: change.value })] : []))
    .join(', ');
}

/** A package the chief of staff suggests: a route of the idea mode as the builder's share and offers. */
export interface OfficePackage { id: string; label: string; share: Share; offers: string[] }

/** The chief of staff's routes as presets of the builder: share and concessions, matched to the offers. */
export function officePackages(run: IdeaRun, offers: Offer[]): OfficePackage[] {
  const routes: IdeaRoute[] = run.fork?.routes ?? [];
  const ideaKeys = new Set(run.changes.map(change => `${change.institution}.${change.parameter}`));
  return routes.map(route => {
    const prices = route.draft.changes.filter(change => !ideaKeys.has(`${change.institution}.${change.parameter}`));
    const matched = prices.map(change => offers.find(offer => offer.ask.change.institution === change.institution && offer.ask.change.parameter === change.parameter && Math.abs(offer.ask.change.value - change.value) < 1e-6)?.id).filter((id): id is string => !!id);
    const share: Share = route.id === 'halfway' || route.headline.startsWith('Deine Idee zur Hälfte') ? 0.5 : 1;
    const topics = matched.map(id => offers.find(offer => offer.id === id)!.label.split(':')[0]);
    const label = route.id === 'drafted' ? 'Pur' : route.id === 'halfway' ? 'Halber Schritt' : `Tausch: ${topics.length > 2 ? `${topics.slice(0, 2).join(', ')} +${topics.length - 2}` : topics.join(', ')}${share < 1 ? ' (halbe Idee)' : ''}`;
    return { id: route.id, label, share, offers: matched };
  }).filter((preset, index, all) => (preset.id === 'drafted' || preset.id === 'halfway' || preset.offers.length > 0) && all.findIndex(other => other.label === preset.label) === index);
}

/** A package's levers as the player sets them: the share of the idea, the offers, the talks. */
export interface Levers { share: Share; offers: string[]; talks: string[] }

/** What carries a package through the gate where it fails (`gateFix`), with the levers that do it. */
export type GateFix = { levers: Levers; score: number } & (
  | { kind: 'share' }
  | { kind: 'offer'; offer: Offer }
  | { kind: 'talk'; talk: TalkCard }
  /** A package that carries the whole procedure, as the search found it (`carrierSteps`); below a chance of 1 a gamble on the day. */
  | { kind: 'package'; chance: number }
  | { kind: 'preset'; label: string }
);

/** What `gateFix` may offer beyond one lever more. */
export interface FixOptions {
  /** The office's packages (`officePackages`): offered when no single lever carries the gate and no package that carries was found. */
  presets?: OfficePackage[];
  /** The builder's boards (memoized), so that the fix judges the packages the cards judge. */
  boardOf?: BoardOf;
  /** A package that carries the whole procedure (`carrierSteps`), from the bare idea. */
  carrier?: Levers | null;
}

/**
 * What carries the package through the first gate where it fails for certain:
 * one lever more (a smaller share of the idea, one offer, one talk), or a
 * package that carries the whole procedure (the search's, `carrierSteps`) where
 * no single lever does or where the package is worth more (expected points),
 * else one of the office's packages. Of the single levers that pass that gate,
 * the one that leaves the most points; a later gate then shows its own. Null
 * when nothing within reach passes it (persona run, December 22,
 * 2026: the gate's remedy named a lever several screens further down, and for a
 * red line „weniger deiner Idee“ never helped: any wealth tax crosses it).
 */
export function gateFix(world: World, idea: WorldChange[], board: Board, current: Levers, offers: Offer[], talks: TalkCard[] = [], options: FixOptions = {}): GateFix | null {
  const { presets = [], carrier = null } = options;
  const boardOf: BoardOf = options.boardOf ?? ((share, chosen, chosenTalks = []) => buildBoard(world, idea, share, offers, chosen, talks, chosenTalks));
  const failing = board.failsAt;
  if (!failing) return null;
  /** The package's score if these levers carry it through the failing gate, else null. */
  const through = (levers: Levers): number | null => {
    const next = boardOf(levers.share, levers.offers, levers.talks);
    const gate = next?.gates.find(entry => entry.stage === failing.stage);
    return next && gate && gate.verdict !== 'fail' && next.talks.length >= levers.talks.length ? next.score.total : null;
  };
  const fixes: GateFix[] = [];
  // The largest smaller share that passes: less of the idea costs points, so the first one found is the best.
  if (scalable(world, idea)) {
    for (const share of SHARES.filter(value => value < current.share)) {
      const levers = { ...current, share };
      const score = through(levers);
      if (score !== null) { fixes.push({ kind: 'share', levers, score }); break; }
    }
  }
  const limit = maxOffers(world);
  for (const offer of offers) {
    if (current.offers.includes(offer.id)) continue;
    const chosen = toggleOffer(offers, current.offers, offer.id, limit);
    // No room for another offer: the player would have to drop one first.
    if (!chosen.includes(offer.id) || chosen.length <= current.offers.length) continue;
    const levers = { ...current, offers: chosen };
    const score = through(levers);
    if (score !== null) fixes.push({ kind: 'offer', offer, levers, score });
  }
  if (current.talks.length < MAX_TALKS) {
    for (const talk of talks) {
      if (current.talks.includes(talk.id)) continue;
      const levers = { ...current, talks: [...current.talks, talk.id] };
      const score = through(levers);
      if (score !== null) fixes.push({ kind: 'talk', talk, levers, score });
    }
  }
  const best = (list: GateFix[]) => list.reduce<GateFix | null>((top, fix) => (!top || fix.score > top.score ? fix : top), null);
  const single = best(fixes);
  // The package the search found carries every gate (persona quick check, December 23, 2026: over the Union's red line
  // the gate said only "combine offers", and the player left the idea for dead). Where a single lever also passes this
  // gate, the package wins when it is worth more: one lever can leave a later gate failing or the day a long shot, and the
  // best single lever for the pension level kept a quarter of the idea at 16 % chance, where two concessions carried all
  // of it (the same quick check after PR 112: the persona took „25 % nehmen“).
  const carried = carrier && !sameLevers(carrier, current) ? boardOf(carrier.share, carrier.offers, carrier.talks) : null;
  const pack: GateFix | null = carrier && carried && carried.chance > 0 ? { kind: 'package', levers: carrier, score: carried.score.total, chance: carried.chance } : null;
  if (single) {
    const after = boardOf(single.levers.share, single.levers.offers, single.levers.talks);
    return pack && carried && (!after || worthMore(carried, after)) ? pack : single;
  }
  if (pack) return pack;
  return best(presets.flatMap(preset => {
    const levers = { share: preset.share, offers: preset.offers, talks: current.talks };
    const score = sameLevers(levers, current) ? null : through(levers);
    return score === null ? [] : [{ kind: 'preset' as const, label: preset.label, levers, score }];
  }));
}

/**
 * What bringing in a package that fails costs, in one sentence: a defeat in the
 * coalition committee is a dispute the partner remembers, and every defeat of a
 * governing party's bill is its author's in the press (`decideDueStage`, the
 * dispute memory and `defeatStory`). For the gate where nothing carries
 * (persona quick check, December 23, 2026: "Sieht gerade tot aus", and the
 * builder had promised new ways after a defeat that the office did not have).
 */
export function defeatWords(gate: Gate): string {
  if (gate.kind === 'coalition') {
    const partner = gate.seats.find(seat => seat.vote !== 'yes')?.name;
    if (partner) return `Bringst du es so ein, sagt ${withArticle(partner, 'nominative')} ${gate.phrase} Nein – das merkt ${partyPronoun(partner)} sich, und die Presse schreibt von deiner Niederlage.`;
  }
  return `Bringst du es so ein, scheitert es ${gate.phrase}, und die Presse schreibt von deiner Niederlage.`;
}

/** Whether two packages have the same levers, in whatever order they were chosen. */
const sameLevers = (a: Levers, b: Levers): boolean =>
  a.share === b.share && a.offers.length === b.offers.length && a.offers.every(id => b.offers.includes(id))
  && a.talks.length === b.talks.length && a.talks.every(id => b.talks.includes(id));

/**
 * How many packages each round of the search for a package that carries keeps.
 * Measured on the daily ideas and the wealth tax as the Game Master read it
 * (December 23, 2026, seeds 42 and 7): three found a package that carries
 * wherever the exhaustive search did, in at most some 140 boards (two missed
 * the wealth tax's best by 60 points; four found nothing better).
 */
const CARRIER_BEAM = 3;
/** Levers the search adds at most: four concessions, two talks, two steps less of the idea. */
const CARRIER_DEPTH = 8;

/** How far a package is from carrying: 0 once it has a chance; else the bargain search's measure (votes missing at each stage, then how far the deciders are from a yes). */
const farFromCarrying = (board: Board): number =>
  (board.chance > 0 ? 0 : (board.distance ?? 0) - 0.1 * (board.blockers ?? []).reduce((sum, blocker) => sum + blocker.margin, 0));

/** The better of two packages that carry: more points weighted by the chance, then the surer. */
const worthMore = (board: Board, than: Board): boolean => board.expected > than.expected || (board.expected === than.expected && board.chance > than.chance);

/**
 * A package that carries the whole procedure, found in steps so that a screen
 * can spread it over idle moments (December 23, 2026). The search starts from
 * the bare idea and adds one lever per round (a concession, a talk, a step less
 * of the idea), keeping the few packages closest to carrying (the bargain
 * search's measure) until one carries; then it takes back what the package can
 * do without. Persona quick check (Murat, PR 107): over the Union's red line no
 * single lever carried the wealth tax and the gate said only „combine offers“;
 * a package of three concessions, a talk and three quarters of the idea did.
 * Not the best package (the daily's exhaustive `bestBoardSteps` is), but one
 * that carries, with a fraction of its boards. Null when none was found.
 *
 * `from`: the package that carried before the situation moved (the Game
 * Master read a red line while the builder was open, December 23, 2026).
 * Where it still carries, the search starts from it and only takes back what
 * the package now does without: a softer line never makes the office's
 * package worth less (on a phone profile the search's first find under a
 * softer Union line was half the wealth tax, 17 points instead of 45). Where
 * it no longer carries, the search adds levers to it first, beside the bare
 * idea: one more lever often repairs it.
 */
export function* carrierSteps(world: World, idea: WorldChange[], offers: Offer[], talks: TalkCard[] = [], boardOf: BoardOf = boardMemo(world, idea, offers, talks), from?: Levers | null): Generator<void, Levers | null, void> {
  const limit = maxOffers(world);
  const shares: Share[] = scalable(world, idea) ? [...SHARES] : [1];
  // One order for every package (the menu's), so that each is judged once and the result does not depend on the path.
  const inOrder = (levers: Levers): Levers => ({
    share: levers.share,
    offers: offers.map(offer => offer.id).filter(id => levers.offers.includes(id)),
    talks: talks.map(talk => talk.id).filter(id => levers.talks.includes(id)),
  });
  const keyOf = (levers: Levers) => `${levers.share}|${levers.offers.join(',')}|${levers.talks.join(',')}`;
  // A talk with someone who has no say on the package is no lever: such a package is not judged as one.
  const judge = (levers: Levers): Board | null => {
    const board = boardOf(levers.share, levers.offers, levers.talks);
    return board && board.talks.length >= levers.talks.length ? board : null;
  };
  const additions = (levers: Levers): Levers[] => {
    const next: Levers[] = [];
    const step = shares.indexOf(levers.share);
    if (step >= 0 && step < shares.length - 1) next.push({ ...levers, share: shares[step + 1] });
    for (const offer of offers) {
      if (levers.offers.includes(offer.id)) continue;
      const chosen = toggleOffer(offers, levers.offers, offer.id, limit);
      // A swap of two prices on the same rule, or no room left: not one lever more.
      if (chosen.includes(offer.id) && chosen.length > levers.offers.length) next.push(inOrder({ ...levers, offers: chosen }));
    }
    if (levers.talks.length < MAX_TALKS) for (const talk of talks) if (!levers.talks.includes(talk.id)) next.push(inOrder({ ...levers, talks: [...levers.talks, talk.id] }));
    return next;
  };
  const removals = (levers: Levers): Levers[] => {
    const step = shares.indexOf(levers.share);
    return [
      ...(step > 0 ? [{ ...levers, share: shares[step - 1] }] : []),
      ...levers.offers.map(id => ({ ...levers, offers: levers.offers.filter(other => other !== id) })),
      ...levers.talks.map(id => ({ ...levers, talks: levers.talks.filter(other => other !== id) })),
    ];
  };
  const bare: Levers = { share: shares[0], offers: [], talks: [] };
  const seen = new Set([keyOf(bare)]);
  const start = judge(bare);
  yield;
  if (!start) return null;
  let found: { levers: Levers; board: Board } | null = start.chance > 0 ? { levers: bare, board: start } : null;
  const known = from && shares.includes(from.share) && from.offers.every(id => offers.some(offer => offer.id === id)) && from.talks.every(id => talks.some(talk => talk.id === id)) ? inOrder(from) : null;
  let layer: Levers[] = [bare];
  if (known && !seen.has(keyOf(known))) {
    seen.add(keyOf(known));
    const board = judge(known);
    yield;
    if (board && board.chance > 0) {
      if (!found || worthMore(board, found.board)) found = { levers: known, board };
    } else if (board) layer = [known, bare];
  }
  for (let depth = 0; !found && layer.length && depth < CARRIER_DEPTH; depth++) {
    const next: { levers: Levers; board: Board }[] = [];
    for (const levers of layer) {
      for (const candidate of additions(levers)) {
        const key = keyOf(candidate);
        if (seen.has(key)) continue;
        seen.add(key);
        const board = judge(candidate);
        yield;
        if (!board) continue;
        if (board.chance > 0) {
          if (!found || worthMore(board, found.board)) found = { levers: candidate, board };
        } else next.push({ levers: candidate, board });
      }
    }
    next.sort((a, b) => farFromCarrying(a.board) - farFromCarrying(b.board) || b.board.score.total - a.board.score.total);
    layer = next.slice(0, CARRIER_BEAM).map(entry => entry.levers);
  }
  if (!found) return null;
  // What the package can do without: each lever taken back that still carries and leaves more points.
  for (let improved = true; improved;) {
    improved = false;
    for (const candidate of removals(found.levers)) {
      const board = judge(candidate);
      yield;
      if (board && board.chance > 0 && worthMore(board, found.board)) {
        found = { levers: candidate, board };
        improved = true;
        break;
      }
    }
  }
  return found.levers;
}

/** The package that last carried in a builder, per world and idea: where the next search starts (a cache, not game state). */
const carriers = new WeakMap<World, { idea: string; levers: Levers }>();

/** Keeps the package a builder's search found (or was handed), for the search after a reading of a red line. */
export function rememberCarrier(world: World, idea: WorldChange[], levers: Levers): void {
  carriers.set(world, { idea: JSON.stringify(idea), levers });
}

/** The package that last carried on this world and idea, or null. */
export function carriedBefore(world: World, idea: WorldChange[]): Levers | null {
  const entry = carriers.get(world);
  return entry && entry.idea === JSON.stringify(idea) ? entry.levers : null;
}

/** The same search at once (tests, scripts). */
export function findCarrier(world: World, idea: WorldChange[], offers: Offer[], talks: TalkCard[] = [], boardOf?: BoardOf, from?: Levers | null): Levers | null {
  const steps = carrierSteps(world, idea, offers, talks, boardOf, from);
  for (;;) {
    const next = steps.next();
    if (next.done) return next.value;
  }
}

/**
 * What a builder works out before its first frame, worked out ahead (December
 * 23, 2026): its offers, the boards the first frame judges (the bare idea,
 * every single lever, the gate's remedy) and, outside the day's challenge, the
 * package that carries. Measured on a phone profile (CPU ×4): the first frame
 * of the start page's idea spent 0.3 s on the offers and 0.16 s on boards on
 * the screen's thread, and the search for the package that carries came
 * seconds later. The engine worker works it out while the start page is idle;
 * the builder takes it as its own (the same functions on the same world).
 */
export interface BuilderAhead {
  /** The idea it was worked out for: a builder on another idea ignores it. */
  idea: WorldChange[];
  offers: Offer[];
  /** Boards by the builder's memo keys (`boardMemo`). */
  boards: [string, Board | null][];
  /** The package that carries (null: none found); absent where none was searched (the day's challenge). */
  carrier?: Levers | null;
}

/** What was worked out ahead, per world: a cache, not game state (the world is the run's, taken over from the worker). */
const prepared = new WeakMap<World, BuilderAhead>();

/** Takes over what the engine worker worked out for a builder on this world. */
export function adoptBuilderAhead(world: World, ahead: BuilderAhead): void {
  prepared.set(world, ahead);
}

/**
 * The work done ahead for a builder on this world and idea, or null. Not where
 * the run knows the Game Master's readings: they were judged without them.
 */
export function builderAhead(world: World, idea: WorldChange[], readings?: RedLineJudgement[]): BuilderAhead | null {
  const ahead = prepared.get(world);
  return ahead && !readings?.length && JSON.stringify(ahead.idea) === JSON.stringify(idea) ? ahead : null;
}

/**
 * Works out what a builder on a fresh run judges before its first frame
 * (`BuilderAhead`): the same calls in the same order as the builder, so that
 * its memo finds every board. Null for a run past its first package.
 */
export function prepareBuilder(run: IdeaRun, options: { carrier: boolean }): BuilderAhead | null {
  const world = run.state.world;
  if (!world || run.proposals.length || run.judgedAhead || run.fork?.kind !== 'route') return null;
  const idea = run.changes;
  const offers = offersFor(world, idea);
  const talks = talksFor(world, idea);
  const known = new Map<string, Board | null>();
  const boardOf = boardMemo(world, idea, offers, talks, undefined, known);
  const limit = maxOffers(world);
  const bare: Levers = { share: SHARES[0], offers: [], talks: [] };
  const board = boardOf(bare.share, bare.offers, bare.talks);
  for (const offer of offers) boardOf(bare.share, toggleOffer(offers, [], offer.id, limit), []);
  for (const talk of talks) boardOf(bare.share, [], [talk.id]);
  const carrier = options.carrier ? findCarrier(world, idea, offers, talks, boardOf) : undefined;
  if (board?.failsAt) gateFix(world, idea, board, bare, offers, talks, { presets: officePackages(run, offers), boardOf, carrier: carrier ?? null });
  return { idea, offers, boards: [...known], ...(carrier !== undefined ? { carrier } : {}) };
}

/**
 * A package's levers as lines, in the words of its cards and the numbers left
 * out (they are on the cards): "Drei Viertel deiner Idee", "Preis der CDU/CSU:
 * Asyl- und Grenzpolitik und Verteidigungsausgaben", "Stefan Lorenz spricht mit
 * der CDU/CSU und den Grünen".
 */
export function packageLines(levers: Levers, offers: Offer[], talks: TalkCard[]): string[] {
  const share = levers.share === 1 ? 'Deine ganze Idee' : levers.share === 0.75 ? 'Drei Viertel deiner Idee' : levers.share === 0.5 ? 'Die Hälfte deiner Idee' : 'Ein Viertel deiner Idee';
  const byTaker = new Map<string, { head: string; topics: string[] }>();
  for (const id of levers.offers) {
    const offer = offers.find(entry => entry.id === id);
    if (!offer) continue;
    const entry = byTaker.get(offer.party) ?? { head: offer.head, topics: [] };
    entry.topics.push(withoutNumbers(offer.label).split(':')[0].trim());
    byTaker.set(offer.party, entry);
  }
  const byPerson = new Map<string, string[]>();
  for (const id of levers.talks) {
    const talk = talks.find(entry => entry.id === id);
    if (talk) byPerson.set(talk.personName, [...(byPerson.get(talk.personName) ?? []), withArticle(talk.actorName, 'dative')]);
  }
  return [
    share,
    ...[...byTaker.values()].map(entry => `${entry.head}: ${listed(entry.topics)}`),
    ...[...byPerson.entries()].map(([person, with_]) => `${person} spricht mit ${listed(with_)}`),
  ];
}

/** Whether the share control means anything for this idea (switches and years cannot be met halfway). */
export const scalable = (world: World, idea: WorldChange[]): boolean =>
  JSON.stringify(scaleChanges(world, idea, 0.5)) !== JSON.stringify(idea);

/** Where the idea's rules stand before the play (the enacted law is measured from here). */
export function startValues(world: World, idea: WorldChange[]): Record<string, number> {
  const values: Record<string, number> = {};
  for (const change of idea) {
    if (change.kind !== 'set_parameter') continue;
    const value = world.institutions[change.institution]?.parameters[change.parameter];
    if (value !== undefined) values[`${change.institution}.${change.parameter}`] = value;
  }
  return values;
}

/**
 * How much of the idea an enacted law carries: per rule, how far the law
 * moved it towards the idea's value from where it stood (0–1), averaged.
 * Null when nothing of the idea was enacted.
 */
export function enactedShare(from: Record<string, number>, idea: WorldChange[], enacted: WorldChange[]): number | null {
  const shares: number[] = [];
  for (const change of idea) {
    if (change.kind !== 'set_parameter') continue;
    const start = from[`${change.institution}.${change.parameter}`];
    const law = enacted.find(entry => entry.kind === 'set_parameter' && entry.institution === change.institution && entry.parameter === change.parameter);
    if (start === undefined || !law || law.kind !== 'set_parameter') { shares.push(0); continue; }
    const span = change.value - start;
    shares.push(Math.abs(span) < 1e-9 ? 1 : Math.max(0, Math.min(1, (law.value - start) / span)));
  }
  if (!shares.length) return null;
  const mean = shares.reduce((sum, value) => sum + value, 0) / shares.length;
  return mean > 0 ? Math.round(mean * 100) / 100 : null;
}

/**
 * The best package the board knows today: every share, every set of as many
 * concessions as the builder allows (`maxOffers`; two on the same rule
 * excluded), the highest score weighted by its chance (a sure 75 beats a coin
 * toss for 100); on a tie the surer one. Bounded (the menu has a few offers
 * per party); the daily's result compares the player's package with it. Until
 * December 23, 2026 it counted three concessions while the builder allowed
 * four: the day's wealth tax said its best was 0 points, and a player who
 * took four made it law with 45.
 */
export function bestBoard(world: World, idea: WorldChange[], offers: Offer[], talks: TalkCard[] = []): Board | null {
  const steps = bestBoardSteps(world, idea, offers, talks);
  for (;;) {
    const next = steps.next();
    if (next.done) return next.value;
  }
}

/**
 * The same search in steps, one share and set of concessions at a time, so a
 * screen can spread it over idle moments: the wealth tax takes some three
 * seconds of boards, which froze a phone on "Einbringen" (persona run,
 * December 22, 2026). The order of the boards and the result are bestBoard's.
 */
export function* bestBoardSteps(world: World, idea: WorldChange[], offers: Offer[], talks: TalkCard[] = []): Generator<void, Board | null, void> {
  const shares: Share[] = scalable(world, idea) ? [...SHARES] : [1];
  const limit = maxOffers(world);
  const sets: string[][] = [[]];
  for (const offer of offers) {
    const count = sets.length;
    for (let index = 0; index < count; index++) {
      const set = sets[index];
      if (set.length >= limit || set.some(id => id.split('|')[1] === offer.id.split('|')[1])) continue;
      sets.push([...set, offer.id]);
    }
  }
  const talkSets: string[][] = [[]];
  for (const talk of talks) {
    const count = talkSets.length;
    for (let index = 0; index < count; index++) if (talkSets[index].length < MAX_TALKS) talkSets.push([...talkSets[index], talk.id]);
  }
  let best: Board | null = null;
  for (const share of shares) {
    for (const set of sets) {
      for (const talkSet of talkSets) {
        const board = buildBoard(world, idea, share, offers, set, talks, talkSet);
        if (board && talkSet.length > board.talks.length) continue;
        if (board && board.chance > 0 && (!best || board.expected > best.expected || (board.expected === best.expected && (board.chance > best.chance || (board.chance === best.chance && board.secure && !best.secure))))) best = board;
      }
      yield;
    }
  }
  return best;
}
