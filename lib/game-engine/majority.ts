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

import type { ActorId, StageRecord, World, WorldChange } from '../types/world';
import type { IdeaRoute, IdeaRun } from './idea';
import { PARTY_COLORS } from '../types/enums';
import { bargainCost, findBargains, judgePackage, priceMenu, type BargainAsk, type PackageJudgement } from './bargains';
import { describeBill, describeBillWords, partyGenitive } from './world/parties';
import { changeImpact, constitutionalRisk, courtOutlook, scaleChanges } from './world/legislation';
import { RULES_OF_COMPETITION, campaignStances, channelImpact, groupStake } from './world/distribution';
import { withArticle } from './world/party-names';
import { model } from './world/settings';
import { teamOffices } from './team';
import { officeTitle } from './world/people-core';
import { withoutNumbers } from '@/lib/text/model-numbers';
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
  return [...partyOffersFor(world, idea), ...groupOffersFor(world, idea)];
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

/** The idea at a share, with the chosen concessions, judged at every gate today. */
export function buildBoard(world: World, idea: WorldChange[], share: Share, offers: Offer[], chosen: string[], talks: TalkCard[] = [], chosenTalks: string[] = []): Board | null {
  const picked = chosen.map(id => offers.find(offer => offer.id === id)).filter((offer): offer is Offer => !!offer);
  const planned = chosenTalks.map(id => talks.find(talk => talk.id === id)).filter((talk): talk is TalkCard => !!talk);
  const judged = judgePackage(world, idea, share, picked.map(offer => offer.ask), undefined, planned.map(talk => ({ actor: talk.actor, person: talk.person })));
  if (!judged) return null;
  // A talk with someone who has no say on this package (another procedure) does nothing and costs nothing.
  const held = planned.filter(talk => judged.targets.some(target => target.actor === talk.actor));
  const gates = gatesOf(world, judged);
  const court = courtGate(world, judged.changes, gates.length, gates.every(gate => gate.chance > 0));
  if (court) gates.push(court);
  const chance = judged.chance * (court?.chance ?? 1);
  const lines = judged.cost.lines.map(line => line.label);
  const score = scorePackage(share, picked, lines, judged.cost.conference, undefined, held);
  return {
    share, offers: picked.map(offer => offer.id), talks: held.map(talk => talk.id), changes: judged.changes, title: judged.title, gates,
    today: judged.today && court?.verdict !== 'fail', secure: judged.secure && (!court || court.verdict === 'pass'), chance, expected: Math.round(score.total * chance),
    failsAt: gates.find(gate => gate.verdict === 'fail') ?? null,
    procedure: judged.procedure.label,
    months: judged.procedure.stages.reduce((sum, stage) => sum + stage.months, 0),
    score, lines, conference: judged.cost.conference,
    campaigns: campaignsOf(world, judged.campaigns),
  };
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
  | { kind: 'preset'; label: string }
);

/**
 * What carries the package through the first gate where it fails for certain:
 * one lever more (a smaller share of the idea, one offer, one talk) or, when
 * no single lever does, one of the office's packages. Of those that pass that
 * gate, the one that leaves the most points; a later gate then shows its own.
 * Null when nothing within reach passes it (persona run, December 22, 2026:
 * the gate's remedy named a lever several screens further down, and for a red
 * line „weniger deiner Idee“ never helped: any wealth tax crosses it).
 */
export function gateFix(world: World, idea: WorldChange[], board: Board, current: Levers, offers: Offer[], talks: TalkCard[] = [], presets: OfficePackage[] = []): GateFix | null {
  const failing = board.failsAt;
  if (!failing) return null;
  /** The package's score if these levers carry it through the failing gate, else null. */
  const through = (levers: Levers): number | null => {
    const next = buildBoard(world, idea, levers.share, offers, levers.offers, talks, levers.talks);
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
  return best(fixes) ?? best(presets.flatMap(preset => {
    const levers = { share: preset.share, offers: preset.offers, talks: current.talks };
    const same = levers.share === current.share && levers.offers.length === current.offers.length && levers.offers.every(id => current.offers.includes(id));
    const score = same ? null : through(levers);
    return score === null ? [] : [{ kind: 'preset' as const, label: preset.label, levers, score }];
  }));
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
 * The best package the board knows today: every share, every set of up to
 * three concessions (two on the same rule excluded), the highest score
 * weighted by its chance (a sure 75 beats a coin toss for 100); on a tie the
 * surer one. Bounded (the menu has a few offers per party); the daily's
 * result compares the player's package with it.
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
  const sets: string[][] = [[]];
  for (const offer of offers) {
    const count = sets.length;
    for (let index = 0; index < count; index++) {
      const set = sets[index];
      if (set.length >= 3 || set.some(id => id.split('|')[1] === offer.id.split('|')[1])) continue;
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
