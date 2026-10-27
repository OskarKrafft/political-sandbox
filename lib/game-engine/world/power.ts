/**
 * The rules of competition (vision L7, "the fear scenario"; pillar 2: the
 * same institutional machinery that lets the player pursue a dream lets
 * others dismantle).
 *
 * Some rules decide who holds power: how votes become seats (the electoral
 * law) and whether a governing majority can elect the constitutional judges
 * without the opposition. Every party weighs a change to them by what it
 * gains — seats at today's polls, the power to elect the judges alone, or the
 * loss of a court that protects it in opposition — and by its forbearance
 * (Levitsky & Ziblatt: restraint in using a legal power against the spirit of
 * the rules), a disposition × the situation: after a rival has played
 * hardball against it, a party holds back less. A party with forbearance
 * also refuses to hand the author of such a bill an advantage. No party line
 * is built in: the motive is the same for every party; only the
 * dispositions differ, and they are adjustable.
 *
 * Checks hold or fail through their actors: the partner in the coalition
 * committee, the opposition and the Länder in the votes, and the court. Its
 * judges serve twelve years, so a majority that elects judges alone changes
 * the court only as terms end (the `court` mechanic); a senate finds a law
 * unconstitutional only with a majority (§ 15 Abs. 4 BVerfGG), so once half
 * of the judges owe their seat to the governing parties alone, the court no
 * longer voids their laws.
 */

import { withArticle } from './party-names';
import type { Actor, Narrative, Proposal, World } from '@/lib/types/world';
import type { MechanicDefinition } from './context';
import type { ChangeImpact } from './legislation';
import type { Getter } from './model';
import { actorsOfKind, boardShares, partyIds } from './model';
import { audienceOf, captureAt } from './broadcasting';
import { model } from './settings';
import { allocateSeats, electoralLaw, normaliseShares } from './elections';
import { combine, type Factor, type Situational } from './situation';

/** The rules that decide who holds power. */
export const ELECTORAL_LAW = 'electoral_law';
export const COURT_ELECTION = 'constitutional_court';

const direct = (world: World): Getter => id => world.variables[id] ?? 0;

/** Whether a change moves who sits in the boards of an outlet a rule governs (L7, public broadcasting). */
const boardChange = (world: Pick<World, 'institutions'>, change: { institution: string; parameter: string }): boolean =>
  !!world.institutions[change.institution]?.media?.stateShare && world.institutions[change.institution].media!.stateShare === change.parameter;

/** Whether a change reshapes who can block the federal majority: a rule over the stages of procedures (the Bundesrat's veto, the majority for amending the constitution; Level 5). */
const vetoChange = (world: Pick<World, 'institutions'>, change: { institution: string; parameter: string }): boolean =>
  !!world.institutions[change.institution]?.procedureRules?.some(rule => rule.parameter === change.parameter);

/** Whether a change touches the rules of competition at all: the electoral law, the judges' election, the boards of a governed outlet, the vetoes in procedures. */
export const touchesPower = (world: Pick<World, 'institutions'>, impact: Pick<ChangeImpact, 'parameters'>): boolean =>
  impact.parameters.some(change => change.institution === ELECTORAL_LAW || change.institution === COURT_ELECTION || boardChange(world, change) || vetoChange(world, change));

/** The Bundesrat's share of votes held by Länder whose governments include the party. */
function landShare(world: World, party: string): number {
  const lands = actorsOfKind(world, 'land_government');
  const total = lands.reduce((sum, land) => sum + land.weight, 0) || 1;
  return lands.filter(land => (land.government ?? []).includes(party as never)).reduce((sum, land) => sum + land.weight, 0) / total;
}

/**
 * What a change of the vetoes in procedures gives a party (decision units;
 * Level 5): a weaker Bundesrat frees the federal majority from the Länder it
 * does not govern alone and costs the parties that block through their Land
 * governments; a lower majority for amending the constitution lets a
 * government that clears it amend alone and takes the opposition's blocking
 * minority. Today's seats and Land governments.
 */
export function vetoShift(world: World, party: string, impact: Pick<ChangeImpact, 'parameters'>, get: Getter = direct(world)): number {
  const changes = impact.parameters.filter(change => vetoChange(world, change));
  if (!changes.length) return 0;
  const p = model(world).power;
  const governs = (world.meta.governingParties as string[]).includes(party);
  let gain = 0;
  for (const change of changes) {
    const rule = world.institutions[change.institution].procedureRules!.find(entry => entry.parameter === change.parameter)!;
    if (rule.effect === 'gate' && rule.stages.some(stage => stage === 'objection' || stage === 'consent')) {
      // Opening or closing the Bundesrat's gate: what the federal majority gains, the Länder that can block lose.
      const weakened = Math.min(1, Math.max(0, change.from)) - Math.min(1, Math.max(0, change.to));
      gain += p.vetoWeight * weakened * (governs ? 1 - governingBundesratShare(world) : -landShare(world, party));
    } else if (rule.effect === 'share') {
      const share = governingSeatShare(world, get);
      const clears = (required: number) => Number(share >= Math.max(0.5 + 1e-9, required) - 1e-9);
      const shift = clears(change.to) - clears(change.from);
      gain += p.amendWeight * shift * (governs ? 1 : -1);
    }
  }
  return gain;
}

/**
 * What a change of an outlet's boards gives a party (decision units): its share of the boards (through its Land
 * governments) × the change in the outlet's dependence × the outlet's audience.
 */
export function mediaShift(world: World, party: string, impact: Pick<ChangeImpact, 'parameters'>): number {
  const changes = impact.parameters.filter(change => boardChange(world, change));
  if (!changes.length) return 0;
  const owners = boardShares(world)[party] ?? 0;
  if (!owners) return 0;
  return changes.reduce((sum, change) => {
    const outlet = world.institutions[change.institution].media!.outlet;
    return sum + model(world).broadcasting.powerWeight * owners * (captureAt(world, change.to) - captureAt(world, change.from)) * audienceOf(world, outlet);
  }, 0);
}

/** The electoral law before and after a change: the law in force, with the changed values from their `from` and their `to`. */
function lawAfter(world: World, impact: Pick<ChangeImpact, 'parameters'>) {
  const law = electoralLaw(world);
  const before = { ...law, exempt: [...law.exempt] };
  const after = { ...law, exempt: [...law.exempt] };
  const set = (target: typeof law, parameter: string, value: number) => {
    if (parameter === 'threshold') target.threshold = value;
    if (parameter === 'seats') target.seats = Math.round(value);
    if (parameter === 'minorityExemption') target.exempt = value >= 0.5 ? ['SSW'] : [];
  };
  for (const change of impact.parameters) {
    if (change.institution !== ELECTORAL_LAW) continue;
    set(before, change.parameter, change.from);
    set(after, change.parameter, change.to);
  }
  return { before, after };
}

/** Each party's share of the Bundestag's seats (percentage points) after the change minus before, at today's polls. */
export function seatShift(world: World, impact: Pick<ChangeImpact, 'parameters'>, get: Getter = direct(world)): Record<string, number> {
  if (!impact.parameters.some(change => change.institution === ELECTORAL_LAW)) return {};
  const { before, after } = lawAfter(world, impact);
  const shares = normaliseShares(Object.fromEntries(partyIds(world).map(party => [party, get(`poll.${party}`)])));
  const seatsBefore = allocateSeats(shares, before.seats, before.threshold, before.exempt);
  const seatsAfter = allocateSeats(shares, after.seats, after.threshold, after.exempt);
  const total = (seats: Record<string, number>) => Object.values(seats).reduce((sum, value) => sum + value, 0) || 1;
  const totalBefore = total(seatsBefore);
  const totalAfter = total(seatsAfter);
  return Object.fromEntries(Object.keys(seatsAfter).map(party => [party, 100 * ((seatsAfter[party] ?? 0) / totalAfter - (seatsBefore[party] ?? 0) / totalBefore)]));
}

/** Whether the judges are elected with two thirds (the law in force, or after a change). */
export function qualifiedElection(world: Pick<World, 'institutions'>, impact?: Pick<ChangeImpact, 'parameters'>): boolean {
  const law = world.institutions[COURT_ELECTION];
  const changed = impact?.parameters.find(change => change.institution === COURT_ELECTION && change.parameter === 'qualifiedMajority');
  const value = changed ? changed.to : law?.effective.qualifiedMajority ?? law?.parameters.qualifiedMajority ?? 1;
  return value >= 0.5;
}

/** Whether a share of the votes elects judges: two thirds, or more than half. */
const elects = (share: number, qualified: boolean) => qualified ? share >= 2 / 3 - 1e-9 : share > 0.5;

/** The governing parties' share of the Bundestag's seats. */
export function governingSeatShare(world: World, get: Getter = direct(world)): number {
  const total = partyIds(world).reduce((sum, party) => sum + get(`seats.${party}`), 0) || 1;
  return world.meta.governingParties.reduce((sum, party) => sum + get(`seats.${party}`), 0) / total;
}

/** The Bundesrat's share of votes held by Länder governed only by the federal government's parties. */
export function governingBundesratShare(world: World): number {
  const governing = new Set<string>(world.meta.governingParties);
  const lands = actorsOfKind(world, 'land_government');
  const total = lands.reduce((sum, land) => sum + land.weight, 0) || 1;
  return lands.filter(land => (land.government ?? []).length > 0 && (land.government ?? []).every(party => governing.has(party))).reduce((sum, land) => sum + land.weight, 0) / total;
}

/** +1 if the change lets today's government elect judges in the Bundestag without the opposition, −1 if it takes that away, else 0. */
export function courtShift(world: World, impact: Pick<ChangeImpact, 'parameters'>, get: Getter = direct(world)): number {
  if (!impact.parameters.some(change => change.institution === COURT_ELECTION)) return 0;
  const share = governingSeatShare(world, get);
  return Number(elects(share, qualifiedElection(world, impact))) - Number(elects(share, qualifiedElection(world)));
}

/** The share of the judges who owe their seat to a majority of today's governing parties alone (the most for any of them). */
export function courtAlignment(world: World, get: Getter = direct(world)): { share: number; party: string | null } {
  let best = { share: 0, party: null as string | null };
  for (const party of world.meta.governingParties) {
    const share = world.variables[`court.partisan.${party}`] === undefined ? 0 : get(`court.partisan.${party}`);
    if (share > best.share) best = { share, party };
  }
  return best;
}

/** A senate decides with a majority: from half of the judges on, it cannot find the government's laws unconstitutional. */
export const courtCaptured = (world: World, get: Getter = direct(world)): boolean => courtAlignment(world, get).share >= 0.5 - 1e-9;

/** What an enacted proposal changed, from the rules' history (the values before and after it). */
export function enactedParameters(world: World, proposal: Proposal) {
  return proposal.changes.flatMap(change => {
    const institution = world.institutions[change.institution];
    const entry = institution?.history.find(item => item.parameter === change.parameter && item.sourceLogId === proposal.sourceLogId);
    return entry ? [{ institution: change.institution, parameter: change.parameter, from: entry.from, to: entry.to }] : [];
  });
}

/** Changes of the rules of competition a party suffered from a rival recently (enacted bills that cost it seats or the court). */
function hardballAgainst(world: World, party: string, get: Getter): Proposal[] {
  const p = model(world).power;
  const round = world.meta.round;
  return (world.proposals ?? []).filter(proposal => {
    if (proposal.status !== 'enacted' || proposal.author === party) return false;
    const decided = proposal.record.at(-1)?.round ?? proposal.createdRound;
    if (round - decided > p.hardballMemory) return false;
    // Judged from what the law changed when it was enacted, at today's polls.
    const parameters = enactedParameters(world, proposal);
    if (!touchesPower(world, { parameters })) return false;
    const seats = seatShift(world, { parameters }, get)[party] ?? 0;
    const governs = (world.meta.governingParties as string[]).includes(party);
    const court = parameters.some(change => change.institution === COURT_ELECTION && change.parameter === 'qualifiedMajority' && change.to < change.from) && !governs;
    return seats < -0.5 || court;
  });
}

/**
 * A party's forbearance now: its disposition, lowered for a while after a
 * rival changed the rules of competition against it (escalation, "constitutional hardball").
 */
export function forbearanceNow(world: World, actor: Actor, get: Getter = direct(world)): Situational {
  const base = actor.traits.forbearance ?? 0.85;
  const factors: Factor[] = [];
  const hardball = hardballAgainst(world, actor.id, get);
  if (hardball.length) factors.push({ label: `ein Rivale hat die Regeln gegen sie geändert (${world.actors[hardball[0].author]?.displayName ?? hardball[0].author})`, value: model(world).power.hardballFactor });
  return combine(base, factors);
}

export interface PowerJudgement {
  /** Decision units: what the party gains or loses, net of its restraint. */
  value: number;
  /** Seats (percentage points) and the court, for the party itself. */
  own: number;
  /** Why, in German (empty if the change does not touch the rules of competition). */
  reason: string;
}

const NONE: PowerJudgement = { value: 0, own: 0, reason: '' };
const pp = (value: number) => `${value > 0 ? '+' : '−'}${Math.abs(value).toLocaleString('de-DE', { maximumFractionDigits: 1 })} Prozentpunkte der Sitze`;

/** What a party gains from a change of the rules of competition (decision units): seats and the court, anticipating Karlsruhe. */
function gainOf(world: World, party: string, impact: Pick<ChangeImpact, 'parameters'>, get: Getter, voided: boolean): { gain: number; seats: number; court: number; media: number; veto: number } {
  const p = model(world).power;
  const seats = seatShift(world, impact, get)[party] ?? 0;
  const shift = courtShift(world, impact, get);
  const court = (world.meta.governingParties as string[]).includes(party) ? shift : -shift;
  const media = mediaShift(world, party, impact);
  const veto = vetoShift(world, party, impact, get);
  let gain = p.seatWeight * seats + p.courtWeight * court + media + veto;
  if (gain > 0 && voided) gain *= p.voidedShare;
  return { gain, seats, court, media, veto };
}

/** What a change of the rules of competition gives a party (decision units: seats at today's polls and the court), before any restraint. */
export const ruleGain = (world: World, party: string, impact: Pick<ChangeImpact, 'parameters'>, get: Getter = direct(world)): number =>
  touchesPower(world, impact) ? gainOf(world, party, impact, get, false).gain : 0;

/**
 * How a party judges a change of the rules of competition by another party
 * (`author`) or by itself: its own gain (losses in full, gains discounted by
 * its forbearance) minus its forbearance × the advantage the change gives the
 * author. Zero for any other change.
 */
export function powerJudgement(world: World, party: string, impact: ChangeImpact, author: string | null, get: Getter = direct(world), voided = false): PowerJudgement {
  if (!touchesPower(world, impact)) return NONE;
  const actor = world.actors[party];
  if (!actor) return NONE;
  const p = model(world).power;
  const f = Math.min(1, Math.max(0, forbearanceNow(world, actor, get).value));
  const own = gainOf(world, party, impact, get, voided);
  const advantage = author && world.actors[author] ? Math.max(0, author === party ? own.gain : gainOf(world, author, impact, get, voided).gain) : 0;
  const value = (own.gain > 0 ? own.gain * (1 - f) : own.gain) - f * p.normWeight * advantage;
  const parts: string[] = [];
  if (Math.abs(own.seats) >= 0.05) parts.push(pp(own.seats));
  if (own.court > 0) parts.push('könnte die Verfassungsrichter ohne die Opposition wählen');
  if (own.court < 0) parts.push(`verlöre den Schutz durch ein unabhängiges Gericht`);
  if (own.media >= 0.05) parts.push('gewönne über die Gremien Einfluss auf den öffentlich-rechtlichen Rundfunk');
  if (own.media <= -0.05) parts.push('verlöre Einfluss auf den öffentlich-rechtlichen Rundfunk');
  if (own.veto >= 0.05) parts.push('könnte freier regieren, weil eine Vetomacht wegfällt');
  if (own.veto <= -0.05) parts.push('verlöre eine Vetomacht über die Mehrheit im Bund');
  if (voided && own.gain > 0) parts.push('Karlsruhe würde es wohl kassieren');
  if (advantage > 0 && f * p.normWeight * advantage >= 0.05) parts.push(author === party ? 'zögert, die Regeln zum eigenen Vorteil zu ändern' : `ändert die Regeln des Wettbewerbs zugunsten ${author === world.meta.player ? withArticle(world.actors[author]?.displayName ?? author, 'genitive') : `von ${world.actors[author!]?.displayName ?? author}`}`);
  return { value, own: own.gain, reason: parts.length ? `Machtfrage: ${parts.join(', ')}` : '' };
}

/**
 * The court's composition (phase 96): each month a 144th of the judges'
 * terms ends. In each chamber's half, a governing majority that can elect
 * alone fills the seats with its own judges as far as its forbearance lets it
 * (its seat-weighted mean); otherwise the seats go to judges elected across
 * the camps. In the Bundesrat only Länder governed by the federal
 * government's parties count for it. A continuous stand-in for sixteen
 * staggered terms (gap register, G36).
 */
export const courtMechanic: MechanicDefinition = {
  id: 'court', label: 'Bundesverfassungsgericht: Richterwahlen', phase: 96,
  reads: ['seats.*', 'poll.*', 'court.partisan.*'], writes: ['court.partisan.*'], assumptions: [],
  run(ctx) {
    const world = ctx.world;
    if (!world.institutions[COURT_ELECTION]) return;
    const parties = partyIds(world).filter(party => world.variables[`court.partisan.${party}`] !== undefined);
    if (!parties.length) return;
    const get: Getter = id => ctx.get(id);
    const qualified = qualifiedElection(world);
    const governing = world.meta.governingParties as string[];
    const seats = governing.map(party => ({ party, seats: get(`seats.${party}`) }));
    const total = seats.reduce((sum, entry) => sum + entry.seats, 0) || 1;
    const restraint = seats.reduce((sum, entry) => sum + entry.seats / total * Math.min(1, Math.max(0, forbearanceNow(world, world.actors[entry.party], get).value)), 0);
    const bundestag = elects(governingSeatShare(world, get), qualified) ? 1 - restraint : 0;
    const bundesrat = elects(governingBundesratShare(world), qualified) ? 1 - restraint : 0;
    const own = 0.5 * bundestag + 0.5 * bundesrat;
    const term = Math.max(1, model(world).power.judgeTerm);
    // Terms are staggered: in the first twelve years the judges who leave are those of 2025, all elected across the
    // camps; after that, those elected a term earlier (approximated by today's composition).
    const original = world.meta.round - world.meta.startRound < term;
    for (const party of parties) {
      const share = get(`court.partisan.${party}`);
      const leaving = original ? 0 : share;
      ctx.set(`court.partisan.${party}`, Math.min(1, Math.max(0, share + (governing.includes(party) ? own - leaving : -leaving) / term)));
    }
  },
};

/**
 * A party's norm-breaking record (L7, October 26): the advantages its bills
 * sought in the rules of competition — in full once enacted, a share for an
 * attempt (pending or failed) — fading with voters' memory. Voters who value
 * democratic norms judge a party by it themselves, not only through the press.
 */
export function normRecord(world: World, party: string): number {
  const n = model(world).norms;
  const round = world.meta.round;
  let record = 0;
  for (const proposal of world.proposals ?? []) {
    if (proposal.author !== party || !(proposal.powerGain && proposal.powerGain > 0)) continue;
    const enacted = proposal.status === 'enacted';
    const since = round - (enacted ? proposal.record.at(-1)?.round ?? proposal.createdRound : proposal.createdRound);
    record += (enacted ? 1 : n.attemptShare) * proposal.powerGain * Math.pow(0.5, Math.max(0, since) / n.halfLife);
  }
  return record;
}

/**
 * The norm-breaking record (phase 9, after the votes): a bill that touches the
 * rules of competition is stamped, once, with what it gives its author at the
 * polls of its first month; each party's record follows from its bills.
 */
export const normsMechanic: MechanicDefinition = {
  id: 'norms', label: 'Normbrüche', phase: 9,
  reads: ['poll.*', 'seats.*', 'court.partisan.*'], writes: ['norms.*'], assumptions: [],
  capabilities: ['proposals'],
  run(ctx) {
    const world = ctx.world;
    const parties = partyIds(world).filter(party => world.variables[`norms.${party}`] !== undefined);
    if (!parties.length) return;
    const get: Getter = id => ctx.get(id);
    let stamped = false;
    const proposals = (world.proposals ?? []).map(proposal => {
      if (proposal.powerGain !== undefined || world.actors[proposal.author]?.kind !== 'party') return proposal;
      const parameters = proposal.status === 'enacted' ? enactedParameters(world, proposal) : proposal.changes.flatMap(change => {
        const institution = world.institutions[change.institution];
        const from = institution?.parameters[change.parameter];
        if (from === undefined) return [];
        return [{ institution: change.institution, parameter: change.parameter, from, to: change.kind === 'set_parameter' ? change.value : from + change.by }];
      });
      if (!touchesPower(world, { parameters })) return proposal;
      stamped = true;
      return { ...proposal, powerGain: ruleGain(world, proposal.author, { parameters }, get) };
    });
    if (stamped) ctx.setProposals(proposals);
    const current = stamped ? { ...world, proposals } : world;
    for (const party of parties) ctx.set(`norms.${party}`, normRecord(current, party));
  },
};

/**
 * The public's view of a change of the rules of competition that favours its
 * author (L7: "checks hold or fail through their actors" — the media are one):
 * a story about the author in the accountability frame, as critical as each
 * outlet's watchdog disposition (its `candour`) makes it.
 */
export function ruleChangeStory(world: World, author: string, title: string, round: number, id: string): Narrative {
  const name = world.actors[author]?.displayName ?? author;
  const outlets = actorsOfKind(world, 'media_outlet');
  return {
    id, round, title: `${name} ändert die Regeln zu den eigenen Gunsten: ${title}`, issue: 'democracy_society', subject: author, frame: 'accountability',
    stance: null, channel: 'press', intensity: 0.3, sourceLogId: id,
    tones: Object.fromEntries(outlets.map(outlet => [outlet.id, -Math.min(1, 0.3 + 0.3 * (outlet.traits.candour ?? 0))])),
  };
}

/** The court for the screen: how judges are elected, and how many owe their seat to a governing majority alone (a projection). */
export function courtView(world: World): { qualified: boolean; judges: { party: string; name: string; count: number }[]; captured: boolean } | null {
  if (!world.institutions[COURT_ELECTION]) return null;
  const judges = partyIds(world)
    .map(party => ({ party, name: world.actors[party]?.displayName ?? party, share: world.variables[`court.partisan.${party}`] ?? 0 }))
    .filter(entry => entry.share * 16 >= 0.5)
    .sort((a, b) => b.share - a.share || a.party.localeCompare(b.party))
    .map(entry => ({ party: entry.party, name: entry.name, count: Math.round(entry.share * 16) }));
  return { qualified: qualifiedElection(world), judges, captured: courtCaptured(world) };
}
