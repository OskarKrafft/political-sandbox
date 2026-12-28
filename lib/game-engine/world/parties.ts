/**
 * Parties as actors (M3, third slice; vision pillar 6 and Section 5; G15, G17).
 *
 * Every party other than the player's acts on its own initiative. The engine
 * derives what each could do from the world — no authored agenda (vision
 * 11.2, shortcut 4): a bill that moves one rule towards the party's ideal,
 * from the whole vocabulary of rules in force, or a public campaign against
 * the government's course on an issue it cares about. Its motive is computed:
 * what the bill gains it (for the opposition also how much it splits the
 * coalition; for the partner also whether the SPD could carry it), how far
 * the course has drifted and how pressing the issue is.
 *
 * Who does what is chosen by a model among these actions (logged with the
 * persons' choices; owner: "immer KI") or, without one, by the rules; how
 * much happens follows the situation. What becomes of a bill is decided by
 * its procedure: the partner's goes to the coalition committee (the player
 * answers), the opposition's straight to the Bundestag, where the player sets
 * the SPD's line (owner: "Sie, als Entscheidung").
 */

import { numbers } from '../../text/model-numbers';
import { groupDative, subjectName, verbFor, withArticle } from './party-names';
import type { Party } from '@/lib/types/enums';
import type {
  Actor, ActorId, MemoryEntry, Narrative, PartyAction, PartyChoice, Proposal, StageRecord, World, WorldChange,
} from '@/lib/types/world';
import type { MechanicContext, MechanicDefinition } from './context';
import { organisingStake } from './organisations';
import { worldAssumptions } from './fiscal';
import { model } from './settings';
import { coalitionPair } from './formation';
import { actorsOfKind, issueIds, wingsOf } from './model';
import { coverageTone } from './media-norm';
import { changeImpact, coalitionAssessment, firstStageFor, governsLand, isCourtCase, LAND_PROCEDURES, partyDative, policyGain, powerStake, procedureFor, refusesCooperation } from './legislation';
import { candidateValues, parameterChangeText, parameterChangeWords } from './changes';
export { candidateValues };
import { combine, electionCloseness, recentCrisis, type Situational } from './situation';
import { limitOf } from './persons';
import { allianceMoves, allianceTerms, owedDemand, signedAlliance } from './alliances';
import { loggedPersons } from './gm-records';
import { reversalMotive, reversibleBy, standingLaws, type Reversible } from './reversal';

/** Rules an opposition party can move by a motion in the Bundestag; the partner also by the government's own regulation. */
export const OPPOSITION_PROCEDURES = new Set(['federal_law', 'consent_law', 'constitutional_amendment']);
const PARTNER_PROCEDURES = new Set([...OPPOSITION_PROCEDURES, 'executive']);
/** How many of its most wanted bills a governing party weighs against its partners' verdict (without the player). */
const ANTICIPATED_BILLS = 12;
/** Months between two meetings of the coalition committee of a government without the player, where its parties choose their initiatives. */
const AGENDA_RHYTHM = 3;
/** A partner that loses more than this by a bill (decision units, before the coalition climate and the agreement) would block it anyway. */
const PLAIN_LOSS = 1;
/** Set by the budget cycle or set automatically, never by a party's bill. */
export const EXCLUDED_PARAMETERS = new Set(['budget_law.enactedForYear', 'emergency_borrowing.validForYear', 'emergency_borrowing.amountBn']);

export interface PartyOption {
  /** Stable reference for a model's choice ("bill:wealth_tax.ratePct=1", "campaign:migration"). */
  ref: string;
  action: PartyAction;
  /** In German, for the player and the model. */
  label: string;
  /** The rules' estimate of how strongly the party wants it (above 0 it would act). */
  motive: number;
}

export const isGoverning = (world: World, party: string): boolean => (world.meta.governingParties as string[]).includes(party);

/** A motion of a party outside the government (not the player's, not the coalition's, not a court case). */
export const isOppositionMotion = (world: World, proposal: Proposal): boolean =>
  proposal.author !== world.meta.player && !isGoverning(world, proposal.author) && world.actors[proposal.author]?.kind === 'party' && !isCourtCase(world, proposal);

/** The parties that act on their own: every party but the player's, in the Bundestag or polling above the threshold of relevance. */
export function actingParties(world: World): Actor[] {
  return actorsOfKind(world, 'party')
    .filter(party => party.id !== world.meta.player)
    .filter(party => (world.variables[`poll.${party.id}`] ?? 0) >= model(world).persons.defectMinPoll)
    .sort((a, b) => a.id.localeCompare(b.id));
}

/** The player's party's display name ("SPD", "Grüne"; Level 5: any party). */
export const playerName = (world: Pick<World, 'meta' | 'actors'>): string => world.actors[world.meta.player]?.displayName ?? world.meta.player;

/**
 * The player's role in one sentence, for the model's prompts (Level 5): which
 * party, with whom it governs and who leads, or that it is in opposition.
 */
export function playerRole(world: Pick<World, 'meta' | 'actors'>): string {
  const own = playerName(world);
  const name = (party: string) => world.actors[party]?.displayName ?? party;
  const government = world.meta.governingParties.map(name).join(', ').replace(/, ([^,]+)$/, ' und $1');
  if (world.meta.formationPending) return `Die Spielerin führt ${withArticle(own, 'accusative')}; nach der Wahl wird eine Regierung gebildet.`;
  if (!world.meta.governingParties.includes(world.meta.player)) return `Die Spielerin führt ${withArticle(own, 'accusative')} in der Opposition; es regieren ${government || 'andere Parteien'}.`;
  const partners = world.meta.governingParties.filter(party => party !== world.meta.player).map(name).join(', ').replace(/, ([^,]+)$/, ' und $1');
  const lead = world.meta.chancellorParty === world.meta.player ? 'stellt die Kanzlerschaft' : `ist Juniorpartner unter Führung ${withArticle(name(world.meta.chancellorParty), 'genitive')}`;
  return `Die Spielerin führt ${withArticle(own, 'accusative')}; sie regiert${partners ? ` mit ${partners}` : ' allein'} und ${lead}.`;
}

/** "der Linken", "der Grünen", "des BSW": a party's name after "Antrag" or "Initiative". */
export function partyGenitive(world: World, party: string): string {
  return withArticle(world.actors[party]?.displayName ?? party, 'genitive');
}

/** "die SPD", "die Linke", "die Grünen", "das BSW": the party as an object. */
export function partyAccusative(world: World, party: string): string {
  return withArticle(world.actors[party]?.displayName ?? party, 'accusative');
}

/** The round of the party's last act of a kind (from the log), or −∞. */
function lastAct(world: World, party: string, kind: PartyAction['kind']): number {
  const suffix = `:${party}:${kind}`;
  return world.log.reduce((last, entry) => (entry.kind === 'decision' && entry.id.startsWith('party:') && entry.id.endsWith(suffix) ? Math.max(last, entry.round) : last), -Infinity);
}

/** "Vermögensteuer: Steuersatz 0 → 1 %" */
export function describeBill(world: World, action: Extract<PartyAction, { kind: 'bill' }>): string {
  const institution = world.institutions[action.institution];
  const definition = institution?.parameterDefinitions[action.parameter];
  if (!institution || !definition) return `${action.institution}.${action.parameter}`;
  return `${institution.label}: ${parameterChangeText(definition.label, definition.unit, institution.parameters[action.parameter], action.value)}`;
}

/** describeBill in words, the numbers on tap: "Verteidigungsausgaben: Anteil am BIP fast verdoppelt (2,1 → 4,1 %)". */
export function describeBillWords(world: World, action: Extract<PartyAction, { kind: 'bill' }>): string {
  const institution = world.institutions[action.institution];
  const definition = institution?.parameterDefinitions[action.parameter];
  if (!institution || !definition) return describeBill(world, action);
  return `${institution.label}: ${parameterChangeWords(definition.label, definition.unit, institution.parameters[action.parameter], action.value, definition.min, definition.max)}`;
}

/** The title a party's bill carries in the procedures. */
export function partyBillTitle(world: World, party: string, action: Extract<PartyAction, { kind: 'bill' }>): string {
  const label = world.institutions[action.institution]?.label ?? action.institution;
  const kind = `${isGoverning(world, party) ? 'Initiative' : 'Antrag'} ${partyGenitive(world, party)}`;
  return takesBack(world, party, action) ? `${kind}: ${label} wie vor dem Gesetz ${partyGenitive(world, takesBack(world, party, action)!.law.author)}` : `${kind}: ${label}`;
}

/** The rival's law a bill would take back exactly (L10, T6); null for any other bill. */
function takesBack(world: World, party: string, action: Extract<PartyAction, { kind: 'bill' }>): Reversible | null {
  const found = reversibleBy(world, party).get(`${action.institution}.${action.parameter}`);
  return found && Math.abs(found.before - action.value) < 1e-9 ? found : null;
}

const billChange = (action: Extract<PartyAction, { kind: 'bill' }>): WorldChange => ({ kind: 'set_parameter', institution: action.institution, parameter: action.parameter, value: action.value });

/**
 * Whether a party's camp — its coalition when it governs, itself otherwise —
 * holds the qualified majority a bill's procedure asks of the Bundestag
 * (two thirds, or the share a rule in force sets); bills without one are
 * reachable by the ordinary majorities the vote decides.
 */
function reachable(world: World, party: string, changes: WorldChange[]): boolean {
  const stage = procedureFor(world, changes)?.stages.find(entry => entry.kind === 'bundestag' && entry.rule === 'two_thirds_members');
  if (!stage) return true;
  const camp = isGoverning(world, party) ? world.meta.governingParties as string[] : [party];
  const seats = (id: string) => world.variables[`seats.${id}`] ?? 0;
  const total = Object.keys(world.variables).filter(id => id.startsWith('seats.')).reduce((sum, id) => sum + world.variables[id], 0) || 1;
  return camp.reduce((sum, id) => sum + seats(id), 0) / total >= (stage.share ?? 2 / 3) - 1e-9;
}

/**
 * What each party could do in the step that begins at `round` (for the
 * client: the world's round + 1), with the rules' estimate of its motive.
 * Parties without any are left out.
 */
export function partyOptions(world: World, round: number): Record<ActorId, PartyOption[]> {
  const result: Record<ActorId, PartyOption[]> = {};
  const p = model(world).parties;
  const weight = model(world).legislation.policyWeight;
  const player = world.meta.player;
  const playerWings = wingsOf(world, player as Party);
  const partner = world.meta.partner && !world.meta.coalitionEndedBy ? world.actors[world.meta.partner] : null;
  const keyOf = (proposal: Proposal) => proposal.changes.map(change => `${change.institution}.${'parameter' in change ? change.parameter : ''}`);
  const pending = new Set((world.proposals ?? []).filter(proposal => proposal.status === 'pending').flatMap(keyOf));
  // A party does not table the same rule again soon after it failed.
  const tried = (party: string) => new Set((world.proposals ?? []).filter(proposal => proposal.author === party && round - proposal.createdRound < p.retryCooldown).flatMap(keyOf));
  const closeness = electionCloseness(world, round);
  const issues = issueIds(world);
  const standing = standingLaws(world);

  for (const party of actingParties(world)) {
    const options: PartyOption[] = [];
    const governing = isGoverning(world, party.id);
    const partners = governing ? world.meta.governingParties.filter(other => other !== party.id).map(other => world.actors[other]).filter(Boolean) : [];
    const seats = world.variables[`seats.${party.id}`] ?? 0;
    const anticipates = governing && !isGoverning(world, player);

    // Bills: the opposition's motions need seats; the partner's initiatives wait for the government to settle in.
    // A government without the player reviews its agenda when its coalition committee meets (every few months), not every month.
    const rested = round - lastAct(world, party.id, 'bill') >= p.billCooldown && (!anticipates || (round - (world.meta.governmentSince ?? 0)) % AGENDA_RHYTHM === 0);
    const allowed = governing ? PARTNER_PROCEDURES : OPPOSITION_PROCEDURES;
    if (rested && seats > 0 && (!governing || round - (world.meta.governmentSince ?? 0) >= p.initiativeStart)) {
      const bills: PartyOption[] = [];
      const screened: { action: Extract<PartyAction, { kind: 'bill' }>; motive: number; key: string; impact: ReturnType<typeof changeImpact> }[] = [];
      const recent = tried(party.id);
      const reversible = reversibleBy(world, party.id, standing);
      for (const institution of Object.values(world.institutions)) {
        // A treaty of the Länder is open to a party with a Land government, in the federal government or not (L7).
        const open = allowed.has(institution.amendment ?? '') || (LAND_PROCEDURES.has(institution.amendment ?? '') && governsLand(world, party.id));
        if (!institution.amendment || !open || !world.procedures?.[institution.amendment]) continue;
        for (const parameter of Object.keys(institution.parameterDefinitions)) {
          const key = `${institution.id}.${parameter}`;
          if (EXCLUDED_PARAMETERS.has(key) || pending.has(key) || recent.has(key)) continue;
          let best: PartyOption | null = null;
          const back = reversible.get(key)?.before;
          const word = reversible.get(key)?.opposed ? reversalMotive(world) : 0;
          const steps = candidateValues(institution, parameter);
          for (const value of back === undefined || steps.includes(back) ? steps : [...steps, back]) {
            const action: Extract<PartyAction, { kind: 'bill' }> = { kind: 'bill', institution: institution.id, parameter, value };
            const impact = changeImpact(world, [billChange(action)]);
            // The rules of competition count by what they do to the party's power, restrained by its forbearance (vision L7);
            // a gain behind a qualified majority its camp cannot reach counts only in part (Level 5: it anticipates the vote).
            const stake = powerStake(world, party.id, impact, party.id).value;
            const gain = weight * policyGain(world, party, impact) + organisingStake(world, party.id, impact, worldAssumptions(world)).value + (stake > 0 && !reachable(world, party.id, [billChange(action)]) ? model(world).power.voidedShare * stake : stake);
            if (gain <= 0) continue;
            let motive = gain - p.billStake + (value === back ? word : 0);
            if (!governing && partner) {
              // A motion that splits the coalition: one of the player's wings would want it, the partner would not.
              const wedge = Math.max(0, ...playerWings.map(wing => weight * policyGain(world, wing, impact)));
              if (wedge > 0 && policyGain(world, partner, impact) < 0) motive += p.wedgeWeight * wedge;
            }
            // A governing party wants bills its coalition partners can carry (the SPD while it governs).
            let partnerGain = Infinity;
            if (governing) for (const other of partners) {
              const otherGain = weight * policyGain(world, other, impact) + powerStake(world, other.id, impact, party.id).value + organisingStake(world, other.id, impact, worldAssumptions(world)).value;
              partnerGain = Math.min(partnerGain, otherGain);
              motive += 0.3 * Math.min(0, otherGain);
            }
            // A bill a partner plainly loses by is not worth judging further: the committee would block it.
            if (anticipates) { if (partnerGain > -PLAIN_LOSS) screened.push({ action, motive, key, impact }); }
            else if (!best || motive > best.motive) best = { ref: `bill:${key}=${value}`, action, label: `${partyBillTitle(world, party.id, action)} – ${describeBill(world, action)}`, motive };
          }
          if (best) bills.push(best);
        }
      }
      // In a government the player does not belong to, a party anticipates its partners' verdict in the coalition
      // committee (Level 5): it does not table what they would block — a coalition that blocks itself every month
      // is no government (self-play, December 2026). With the player as partner it tables, and the player answers.
      // The verdict is costly, so the strongest motives are judged first, the best per rule, until three are found
      // (a party weighs its dozen most wanted bills, not every rule in force).
      if (anticipates) {
        const taken = new Set<string>();
        let judged = 0;
        for (const { action, motive, key, impact } of screened.sort((a, b) => b.motive - a.motive || a.key.localeCompare(b.key) || a.action.value - b.action.value)) {
          if (bills.length >= 3 || judged >= ANTICIPATED_BILLS) break;
          if (taken.has(key)) continue;
          judged++;
          if (partners.some(other => coalitionAssessment(world, other.id as Party, party.id, impact).score < 0)) continue;
          taken.add(key);
          bills.push({ ref: `bill:${key}=${action.value}`, action, label: `${partyBillTitle(world, party.id, action)} – ${describeBill(world, action)}`, motive });
        }
      }
      options.push(...bills.sort((a, b) => b.motive - a.motive || a.ref.localeCompare(b.ref)).slice(0, 3));
    }

    // Campaigns: where the government's course is far from the party's ideal on an issue it cares about and that presses.
    if (round - lastAct(world, party.id, 'campaign') >= p.campaignCooldown) {
      const total = issues.reduce((sum, issue) => sum + (party.preferences.salience[issue] ?? 0), 0) || 1;
      const campaigns = issues.flatMap(issue => {
        const ideal = party.preferences.ideal[issue];
        const course = world.variables[`policy.${issue}`];
        if (ideal === undefined || course === undefined) return [];
        const score = ((party.preferences.salience[issue] ?? 0) / total) * Math.abs(ideal - course) * (1 + (world.variables[`problem.${issue}`] ?? 0)) * (1 + 0.5 * closeness);
        if (score < p.campaignStake / 2) return [];
        const label = `${governing ? (isGoverning(world, player) ? `Profil gegen ${withArticle(playerName(world), 'accusative')}` : 'Profil in der Koalition') : 'Kampagne gegen den Regierungskurs'}: ${world.issues[issue]?.label ?? issue}`;
        return [{ ref: `campaign:${issue}`, action: { kind: 'campaign' as const, issue }, label, motive: (score - p.campaignStake) * 10 }];
      });
      options.push(...campaigns.sort((a, b) => b.motive - a.motive || a.ref.localeCompare(b.ref)).slice(0, 2));
    }
    options.push(...responseOptions(world, round, party.id));
    // Alliances (L10, T3): after a defeat a group that gains by the lost bill; before the deadline the bill it owes one.
    if (seats > 0) {
      options.push(...allianceMoves(world, round, party).map(({ group, demand, motive, label }) => ({ ref: `alliance:${group}:${demand.institution}.${demand.parameter}=${demand.value}`, action: { kind: 'alliance' as const, group, demand }, label, motive })));
      const owed = owedDemand(world, round, party.id);
      if (owed) {
        const { institution, parameter, value } = owed.demand;
        const action = { kind: 'bill' as const, institution, parameter, value };
        const ref = `bill:${institution}.${parameter}=${value}`;
        const known = options.find(option => option.ref === ref);
        const label = `Versprochen im Bündnis mit ${groupDative(world.actors[owed.group]?.displayName ?? owed.group)}: ${describeBill(world, action)}`;
        if (known) Object.assign(known, { label, motive: known.motive + p.owedMotive });
        else options.push({ ref, action, label, motive: p.owedMotive });
      }
    }
    if (options.length) result[party.id] = options;
  }
  return result;
}

/**
 * How a party answers the player's move of last month, when the player is in
 * opposition (December 7: "jeder Zug soll eine Reaktion auslösen"): the junior
 * partner answers an offer, the chancellor's party a public attack. The rules
 * pick by the partner's mood; a model may pick the other answer.
 */
export function responseOptions(world: World, round: number, party: string): PartyOption[] {
  const player = world.meta.player;
  if (isGoverning(world, player) || !isGoverning(world, party) || round - lastAct(world, party, 'respond') < model(world).parties.responseCooldown) return [];
  const pair = coalitionPair(world);
  if (!pair) return [];
  const p = model(world).parties;
  const actor = world.actors[party];
  const recent = (kind: string) => [...(actor?.memory ?? [])].reverse().find(entry => entry.from === player && entry.kind === kind && entry.round >= round - 1 && entry.round < round);
  const name = (id: string) => world.actors[id]?.displayName ?? id;
  const issueLabel = (issue?: string) => (issue ? world.issues[issue]?.label ?? issue : null);
  if (party === pair.partner) {
    const offer = recent('cooperation');
    // A motion the player tabled last month that the partner would like (a wedge): it shows sympathy or closes ranks before the vote.
    const motion = offer ? null : [...(world.proposals ?? [])].reverse().find(proposal => proposal.author === player && proposal.status === 'pending'
      && proposal.createdRound >= round - 1 && proposal.createdRound < round && !!actor && policyGain(world, actor, changeImpact(world, proposal.changes)) > 0);
    if (!offer && !motion) return [];
    const satisfaction = world.variables[`satisfaction.${party}`] ?? 50;
    const opens = satisfaction < p.respondOpenBelow;
    // Behind its firewall the partner takes nothing from the player's party, whatever its mood (December 22, 2026: the
    // SPD „zeigte sich offen für die AfD“).
    const walled = refusesCooperation(world, party, player);
    const issue = offer?.issue ?? (motion ? world.institutions[(motion.changes[0] as { institution?: string })?.institution ?? '']?.issue : undefined) ?? undefined;
    const topic = issueLabel(issue);
    const what = motion ? `den Antrag „${motion.title}“` : `das Gesprächsangebot ${partyGenitive(world, player)}${topic ? ` (${topic})` : ''}`;
    return (walled ? ['rebuff'] as const : ['open', 'rebuff'] as const).map(answer => ({
      ref: `respond:${motion ? 'motion' : 'offer'}:${answer}`,
      action: { kind: 'respond' as const, to: player, move: motion ? 'motion' as const : 'offer' as const, answer, ...(issue ? { issue } : {}), ...(motion ? { motion: motion.title } : {}) },
      label: answer === 'open'
        ? `Offen für ${what}; ${withArticle(name(pair.counterpart), 'nominative')} wird es übelnehmen`
        : `${motion ? `Den Antrag „${motion.title}“ ablehnen` : `Das Gesprächsangebot ${partyGenitive(world, player)} zurückweisen`} und zur Koalition stehen`,
      motive: p.responseMotive + (walled || (answer === 'open') === opens ? 1 : 0),
    }));
  }
  if (party === pair.counterpart) {
    const attack = recent('public_conflict');
    if (!attack) return [];
    return [{
      ref: 'respond:attack:counter',
      action: { kind: 'respond' as const, to: player, move: 'attack' as const, answer: 'counter' as const, ...(attack.issue ? { issue: attack.issue } : {}) },
      label: `Zurückschlagen: ${partyAccusative(world, player)} öffentlich angreifen${issueLabel(attack.issue) ? ` (${issueLabel(attack.issue)})` : ''}`,
      motive: p.responseMotive,
    }];
  }
  return [];
}

/**
 * How much the parties do in a month (owner: as for persons, "nach Lage"): a
 * base number of acts, scaled by the coming election, a crisis and an unhappy
 * coalition partner. Each party acts at most once a month.
 */
export function partiesLimit(world: World, round = world.meta.round + 1): Situational {
  const p = model(world).parties;
  const get = (id: string) => world.variables[id] ?? 0;
  const partner = world.meta.partner;
  const satisfaction = partner ? world.variables[`satisfaction.${partner}`] : undefined;
  return combine(p.actsPerMonth, [
    { label: 'Wahl naht', value: 1 + model(world).persons.attentionElection * electionCloseness(world, round) },
    { label: 'Krise', value: recentCrisis(world, get, round) ? 1 + model(world).persons.attentionCrisis : 1 },
    { label: 'Unmut des Koalitionspartners', value: satisfaction !== undefined && satisfaction < 40 ? p.partnerTension : 1 },
  ]);
}

/** The rules' choice when no model chose: each party's strongest motive above zero, the strongest first, within the month's limit. */
export function rulePartyChoices(world: World, round: number, options = partyOptions(world, round)): PartyChoice[] {
  const limit = limitOf(partiesLimit(world, round));
  return Object.entries(options)
    .map(([party, list]) => ({ party, option: [...list].sort((a, b) => b.motive - a.motive || a.ref.localeCompare(b.ref))[0] }))
    .filter(entry => entry.option && entry.option.motive > 0)
    .sort((a, b) => b.option.motive - a.option.motive || a.party.localeCompare(b.party))
    .slice(0, limit)
    .map(({ party, option }) => ({ party, action: option.action, reason: '' }));
}

const sameAction = (a: PartyAction, b: PartyAction): boolean => JSON.stringify(a) === JSON.stringify(b);

/** A model's choices held to the offered actions, one per party, within the month's limit (the model's order counts). */
export function validPartyChoices(world: World, round: number, choices: PartyChoice[], options = partyOptions(world, round)): PartyChoice[] {
  const limit = limitOf(partiesLimit(world, round));
  const seen = new Set<string>();
  const accepted: PartyChoice[] = [];
  for (const choice of choices) {
    if (!choice.action || seen.has(choice.party) || accepted.length >= limit) continue;
    if (!(options[choice.party] ?? []).some(option => sameAction(option.action, choice.action!))) continue;
    seen.add(choice.party);
    accepted.push(choice);
  }
  return accepted;
}

function story(world: World, base: Omit<Narrative, 'tones'>): Narrative {
  return { ...base, tones: Object.fromEntries(actorsOfKind(world, 'media_outlet').map(outlet => [outlet.id, coverageTone(world, outlet, base)])) };
}

/**
 * The parties' month (phase 6.5, after the persons and before the legislation):
 * the choices a model logged for this step, or the rules' choices. A bill
 * enters its procedure (the partner's the coalition committee, the
 * opposition's the Bundestag); a campaign is a story that sharpens the party's
 * profile on the issue.
 */
export const partiesMechanic: MechanicDefinition = {
  id: 'parties', label: 'Parteien handeln', phase: 6.5,
  reads: ['seats.*', 'poll.*', 'policy.*', 'problem.*', 'satisfaction.*', 'macro.*', 'profile.*', 'profileStrength.*', 'housing.*', 'organisation.*'],
  writes: ['profile.*', 'profileStrength.*'], assumptions: ['membership_power', 'tenant_say', 'workplace_say', 'gen_*'],
  capabilities: ['proposals', 'narratives', 'log', 'memory', 'alliances'],
  run(ctx) {
    const world = ctx.world;
    if (!world.procedures) return;
    const round = world.meta.round;
    const logged = loggedPersons(world, round - 1);
    const options = partyOptions(world, round);
    const choices = logged?.parties ? validPartyChoices(world, round, logged.parties, options) : rulePartyChoices(world, round, options);
    if (!choices.length) return;
    const proposals = [...(world.proposals ?? [])];
    const narratives: Narrative[] = [];
    for (const choice of [...choices].sort((a, b) => a.party.localeCompare(b.party))) {
      const party = world.actors[choice.party];
      const action = choice.action;
      if (!party || !action) continue;
      const why = choice.reason ? ` „${choice.reason}“` : '';
      const id = `party:${round}:${party.id}:${action.kind}`;
      if (action.kind === 'bill') {
        const changes = [billChange(action)];
        const procedure = procedureFor(world, changes);
        if (!procedure || !world.procedures[procedure.id]) continue;
        const title = partyBillTitle(world, party.id, action);
        const stage = firstStageFor(world, party.id, procedure);
        proposals.push({
          id: `proposal:${round}:${proposals.length}`, title, author: party.id, changes, procedure: procedure.id, stage, stageStartedRound: round,
          status: 'pending', createdRound: round, sourceLogId: id, agreedBy: [party.id as Party], record: [],
        });
        const where = isGoverning(world, party.id)
          ? isGoverning(world, world.meta.player) ? `Sie geht in den Koalitionsausschuss; ${withArticle(playerName(world), 'nominative')} ${verbFor(playerName(world), 'muss', 'müssen')} antworten.` : 'Sie geht in den Koalitionsausschuss der Regierung.'
          : `Der Antrag geht direkt in den ${procedure.stages[stage]?.label ?? 'Bundestag'}; du bestimmst, wie ${withArticle(playerName(world), 'nominative')} ${verbFor(playerName(world), 'abstimmt', 'abstimmen')}.`;
        ctx.appendLog({ id, round, kind: 'decision', actor: party.id, title: `${subjectName(party.displayName)} ${verbFor(party.displayName, 'bringt', 'bringen')} ein: ${title}`, description: `${describeBillWords(world, action)}. ${where}${why}`, tone: 'neutral' });
        const institution = world.institutions[action.institution];
        // The bill is news about a change: the papers read where it would take the course and which way (G55). A bill
        // that would not move the course reads as the party's own position.
        const issue = institution?.issue ?? null;
        const from = issue ? world.variables[`policy.${issue}`] : undefined;
        const course = issue ? changeImpact(world, changes).course[issue] ?? 0 : 0;
        const moves = from !== undefined && Math.abs(course) > 1e-6;
        narratives.push(story(world, {
          id, round, title: `${party.displayName}: ${title}`, issue, subject: party.id as Party, frame: 'profile',
          stance: moves ? Math.min(1, Math.max(0, from! + course)) : issue ? party.preferences.ideal[issue] ?? null : null,
          ...(moves ? { from } : {}), channel: 'press', intensity: model(world).parties.campaignIntensity * 0.8,
        }));
      } else if (action.kind === 'respond') {
        respond(ctx, world, party.id, action, id, why, narratives);
      } else if (action.kind === 'alliance') {
        const alliance = signedAlliance(ctx.world, party.id, action.group, action.demand, round);
        if (!alliance) continue;
        ctx.setAlliances([...(ctx.world.alliances ?? []), alliance]);
        ctx.appendLog({ id, round, kind: 'decision', actor: party.id, tone: 'neutral', title: `${subjectName(party.displayName)} ${verbFor(party.displayName, 'schließt', 'schließen')} ein Bündnis mit ${groupDative(world.actors[action.group].displayName)}`,
          description: `${allianceTerms(world, alliance)}${why}` });
      } else {
        const ideal = party.preferences.ideal[action.issue] ?? null;
        const label = world.issues[action.issue]?.label ?? action.issue;
        // "Die Grünen greifen an", not "Grüne greift an" (screen audit 2).
        const who = subjectName(party.displayName);
        const title = isGoverning(world, party.id)
          ? isGoverning(world, world.meta.player) ? `${who} ${verbFor(party.displayName, 'profiliert', 'profilieren')} sich gegen ${withArticle(playerName(world), 'accusative')}: ${label}` : `${who} ${verbFor(party.displayName, 'profiliert', 'profilieren')} sich in der Koalition: ${label}`
          : `${who} ${verbFor(party.displayName, 'greift', 'greifen')} die Regierung an: ${label}`;
        narratives.push(story(world, {
          id, round, title, issue: action.issue, subject: party.id as Party, frame: isGoverning(world, party.id) ? 'conflict' : 'profile',
          stance: ideal, channel: 'press', intensity: model(world).parties.campaignIntensity,
        }));
        // The campaign sharpens the party's profile on the issue, as any message does.
        const profileId = `profile.${party.id}.${action.issue}`;
        const strengthId = `profileStrength.${party.id}.${action.issue}`;
        if (ideal !== null && world.variables[profileId] !== undefined && world.variables[strengthId] !== undefined) {
          const shift = model(world).profileShift.medium;
          const strength = ctx.get(strengthId);
          ctx.set(profileId, (ctx.get(profileId) * strength + ideal * shift) / (strength + shift));
          ctx.set(strengthId, Math.min(model(world).profileMaxStrength, strength + shift));
        }
        ctx.appendLog({ id, round, kind: 'decision', actor: party.id, title, description: `Eine Kampagne in den Medien.${why}`, tone: 'negative' });
      }
    }
    ctx.setProposals(proposals);
    if (narratives.length) ctx.setNarratives([...world.narratives, ...narratives]);
  },
};

/**
 * A party's answer to the player's move (see `responseOptions`). Effects flow
 * through memory and the media, never through a metric: an open junior
 * partner is held to account by its senior partner (a grudge the coalition
 * mechanic reads), a counterattack is a story against the player.
 */
function respond(ctx: MechanicContext, world: World, party: string, action: Extract<PartyAction, { kind: 'respond' }>, id: string, why: string, narratives: Narrative[]): void {
  const round = world.meta.round;
  const pair = coalitionPair(world);
  if (!pair) return;
  const name = (actor: string) => world.actors[actor]?.displayName ?? actor;
  const player = action.to;
  const topic = action.issue ? world.issues[action.issue]?.label ?? action.issue : null;
  const satisfaction = Math.round(world.variables[`satisfaction.${pair.partner}`] ?? 50);
  const senior = name(pair.counterpart);
  const junior = name(party);
  const grudge = (from: string, against: string, note: string) => world.actors[against] && ctx.remember(against, { id: `${id}:${against}`, round, from, kind: 'unilateral', size: 1, ...(action.issue ? { issue: action.issue } : {}), note });
  if (action.answer === 'open') {
    grudge(party, pair.counterpart, `${capitalise(withArticle(junior, 'nominative'))} ${verbFor(junior, 'zeigt', 'zeigen')} sich offen für ${partyAccusative(world, player)}`);
    ctx.appendLog({ id, round, kind: 'decision', actor: party, tone: 'positive',
      title: action.move === 'motion'
        ? `${capitalise(withArticle(junior, 'nominative'))} ${verbFor(junior, 'zeigt', 'zeigen')} Sympathie für deinen Antrag`
        : `${capitalise(withArticle(junior, 'nominative'))} ${verbFor(junior, 'lässt', 'lassen')} die Tür offen für ${partyAccusative(world, player)}`,
      description: `${action.move === 'motion' ? `Zu deinem Antrag „${action.motion}“ sagt ${withArticle(junior, 'nominative')} öffentlich: Das Anliegen ist richtig` : `Auf das Gesprächsangebot${topic ? ` (${topic})` : ''} antwortet ${withArticle(junior, 'nominative')} nicht mit Nein`} ${numbers(`Zufriedenheit mit der Koalition ${satisfaction} von 100`)}. ${capitalise(withArticle(senior, 'nominative'))} ${verbFor(senior, 'nimmt', 'nehmen')} das übel: Das belastet die Koalition.${why}` });
    narratives.push(story(world, { id, round, title: `${junior} flirtet mit ${withArticle(name(player), 'dative')}`, issue: action.issue ?? null, subject: party as Party, frame: 'conflict', stance: null, channel: 'press', intensity: model(world).parties.campaignIntensity }));
  } else if (action.answer === 'rebuff') {
    ctx.appendLog({ id, round, kind: 'decision', actor: party, tone: 'negative',
      title: action.move === 'motion'
        ? `${capitalise(withArticle(junior, 'nominative'))} ${verbFor(junior, 'stellt', 'stellen')} sich gegen deinen Antrag`
        : `${capitalise(withArticle(junior, 'nominative'))} ${verbFor(junior, 'weist', 'weisen')} dein Gesprächsangebot zurück`,
      description: refusesCooperation(world, party, player)
        ? `${capitalise(withArticle(junior, 'nominative'))} ${verbFor(junior, 'schließt', 'schließen')} jede Zusammenarbeit mit ${partyDative(world, player)} aus und ${verbFor(junior, 'steht', 'stehen')} zur Koalition.${why}`
        : `${capitalise(withArticle(junior, 'nominative'))} ${verbFor(junior, 'steht', 'stehen')} zur Koalition ${numbers(`Zufriedenheit ${satisfaction} von 100, offener unter ${Math.round(model(world).parties.respondOpenBelow)}`)}. Mit mehr Ärger in der Koalition wäre ${withArticle(junior, 'nominative')} offener.${why}` });
  } else {
    const silent = satisfaction < model(world).parties.respondOpenBelow;
    if (silent) grudge(party === pair.counterpart ? pair.partner : party, pair.counterpart, `${capitalise(withArticle(name(pair.partner), 'nominative'))} ${verbFor(name(pair.partner), 'springt', 'springen')} nicht bei`);
    ctx.appendLog({ id, round, kind: 'decision', actor: party, tone: 'negative',
      title: `${capitalise(withArticle(senior, 'nominative'))} ${verbFor(senior, 'schlägt', 'schlagen')} zurück${topic ? `: ${topic}` : ''}`,
      description: `${capitalise(withArticle(senior, 'nominative'))} ${verbFor(senior, 'greift', 'greifen')} ${partyAccusative(world, player)} öffentlich an. ${silent
        ? `${capitalise(withArticle(name(pair.partner), 'nominative'))} ${verbFor(name(pair.partner), 'springt', 'springen')} nicht bei ${numbers(`Zufriedenheit ${satisfaction} von 100`)}, und ${withArticle(senior, 'nominative')} ${verbFor(senior, 'merkt', 'merken')} sich das.`
        : `${capitalise(withArticle(name(pair.partner), 'nominative'))} ${verbFor(name(pair.partner), 'stellt', 'stellen')} sich dahinter.`}${why}` });
    narratives.push(story(world, { id, round, title: `${senior} gegen ${withArticle(name(player), 'accusative')}`, issue: action.issue ?? null, subject: party as Party, frame: 'conflict', stance: action.issue ? world.actors[party]?.preferences.ideal[action.issue] ?? null : null, channel: 'press', intensity: model(world).parties.campaignIntensity }));
  }
}

const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * What the SPD's vote on a bill leaves behind (M3, third slice), called when
 * a stage is decided: in the Bundestag on an opposition motion, wings that
 * wanted it remember a no; the partner remembers a shifting majority (the SPD
 * voting with the opposition) or, less, a free vote that helped the motion.
 * In the coalition committee, a governing party whose bill was blocked
 * remembers who blocked it.
 */
export function voteConsequences(ctx: MechanicContext, world: World, proposal: Proposal, record: StageRecord): void {
  const player = world.meta.player;
  const round = world.meta.round;
  const partner = world.meta.partner;
  const votes = record.votes?.byActor ?? {};
  const remember = (actor: string, entry: Omit<MemoryEntry, 'id' | 'round'>) => world.actors[actor] && ctx.remember(actor, { id: `vote:${proposal.id}:${record.stage}:${actor}`, round, ...entry });
  if (record.kind === 'coalition' && !record.passed && isGoverning(world, proposal.author)) {
    const blocker = Object.entries(votes).find(([actor, vote]) => actor !== proposal.author && vote.vote !== 'yes')?.[0];
    if (blocker) remember(proposal.author, { from: blocker, kind: 'unilateral', size: 1, note: `${world.actors[blocker]?.displayName ?? blocker} blockiert „${proposal.title}“` });
    return;
  }
  // The SPD's line stopped a government bill in the Bundesrat: the government remembers the blockade.
  if (record.kind === 'bundesrat') {
    if (!record.passed && proposal.lines?.[player] === 'no' && isGoverning(world, proposal.author) && proposal.author !== player) {
      remember(proposal.author, { from: player, kind: 'unilateral', size: 2, note: `${subjectName(playerName(world))} ${verbFor(playerName(world), 'blockiert', 'blockieren')} „${proposal.title}“ im Bundesrat` });
      // A blockade is news: outlets that want the bill blame the blocker, those against it less or not at all.
      const impact = changeImpact(world, proposal.changes);
      const issue = Object.entries(impact.course).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0]?.[0] ?? null;
      const from = issue ? world.variables[`policy.${issue}`] ?? 0.5 : null;
      const stance = issue && from !== null ? Math.min(1, Math.max(0, from + (impact.course[issue] ?? 0))) : null;
      const id = `blockade:${proposal.id}:${round}`;
      const base = {
        id, round, title: `${playerName(world)} ${verbFor(playerName(world), 'blockiert', 'blockieren')} im Bundesrat: ${proposal.title}`, issue, subject: player, frame: 'conflict' as const, stance, from, channel: 'press' as const, intensity: 0.25, sourceLogId: id,
        toneRule: { base: -0.2, perAgreement: -0.3 },
      };
      ctx.setNarratives([...ctx.world.narratives, { ...base, tones: Object.fromEntries(actorsOfKind(world, 'media_outlet').map(outlet => [outlet.id, coverageTone(world, outlet, base)])) }]);
    }
    return;
  }
  if (record.kind === 'bundestag' && !isGoverning(world, proposal.author) && !isGoverning(world, player)) {
    coalitionStrain(world, proposal, votes, remember);
    if (proposal.author === player) wedgeScene(ctx, world, proposal, record);
    return;
  }
  if (record.kind !== 'bundestag' || isGoverning(world, proposal.author) || proposal.author === player) return;
  const author = world.actors[proposal.author]?.displayName ?? proposal.author;
  const free = Object.entries(votes).filter(([actor]) => actor.startsWith(`free:${player}:`));
  const spdYes = free.length ? free.some(([actor, vote]) => actor.endsWith(':yes') && vote.weight > 0) : votes[player]?.vote === 'yes';
  const partnerNo = !!partner && votes[partner]?.vote === 'no';
  if (!free.length && votes[player]?.vote === 'no') {
    const impact = changeImpact(world, proposal.changes);
    for (const wing of wingsOf(world, player as Party)) {
      const gain = model(world).legislation.policyWeight * policyGain(world, wing, impact);
      if (gain >= model(world).parties.wingStake) remember(wing.id, { from: player, kind: 'unilateral', size: 1, note: `${subjectName(playerName(world))} ${verbFor(playerName(world), 'stimmt', 'stimmen')} gegen „${proposal.title}“ (${author})` });
    }
  } else if (spdYes && partner && partnerNo) {
    remember(partner, { from: player, kind: 'unilateral', size: free.length ? 1 : 2, note: free.length ? `${subjectName(playerName(world))} ${verbFor(playerName(world), 'gibt', 'geben')} die Abstimmung über „${proposal.title}“ frei` : `Wechselnde Mehrheit: ${subjectName(playerName(world))} ${verbFor(playerName(world), 'stimmt', 'stimmen')} mit der Opposition für „${proposal.title}“` });
  }
}

/**
 * What an opposition motion leaves in a government the player does not belong
 * to (December 2026: opposition as a full role, vision 4.2): a governing party
 * that wanted the motion but voted it down with its coalition holds the
 * discipline against the partners who would not have it; one that voted with
 * the opposition is held to account by the partners it left alone. Both are
 * memories, and the coalition mechanic reads them as the partners' dealings.
 */
/**
 * The vote on the opposition player's motion told as a scene (December 2026):
 * did the government's junior partner fold to its coalition or vote with the
 * opposition? Only narration of what the votes and the coalition mechanic
 * already decided; it sets nothing.
 */
function wedgeScene(ctx: MechanicContext, world: World, proposal: Proposal, record: StageRecord): void {
  const pair = coalitionPair(world);
  const votes = record.votes;
  if (!pair || !votes) return;
  const junior = pair.partner;
  const chancellor = pair.counterpart;
  if ((world.actors[junior]?.traits[`cooperation_${proposal.author}`] ?? 1) <= 0) {
    firewallScene(ctx, world, proposal, record, chancellor);
    return;
  }
  const juniorVote = votes.byActor[junior]?.vote;
  if (juniorVote !== 'yes' && juniorVote !== 'no') return;
  const impact = changeImpact(world, proposal.changes);
  const wants = model(world).legislation.policyWeight * policyGain(world, world.actors[junior], impact) >= model(world).parties.disciplineStake;
  const name = (party: string) => world.actors[party]?.displayName ?? party;
  const leader = Object.values(world.people?.figures ?? {}).find(person => person.party === junior && person.leads)?.name;
  const tally = `${votes.yes} zu ${votes.no}`;
  const own = name(world.meta.player);
  let title: string;
  let description: string;
  if (juniorVote === 'yes') {
    title = `Wechselnde Mehrheit: ${subjectName(name(junior))} ${verbFor(name(junior), 'stimmt', 'stimmen')} mit ${withArticle(own, 'dative')}`;
    description = `„${proposal.title}“ ${record.passed ? 'ist angenommen' : 'scheitert trotzdem'} (${tally}). ${subjectName(name(junior))} ${verbFor(name(junior), 'hat', 'haben')} gegen ${withArticle(name(chancellor), 'accusative')} gestimmt – im Koalitionsausschuss wird es laut.`;
  } else if (wants) {
    title = `Koalitionszwang: ${subjectName(name(junior))} ${verbFor(name(junior), 'stimmt', 'stimmen')} gegen den eigenen Wunsch`;
    description = `„${proposal.title}“ scheitert (${tally}). In der Fraktion ${withArticle(name(junior), 'genitive')} hätten viele zugestimmt${leader ? `; ${leader} hält die Reihen geschlossen` : ''} – ${withArticle(name(chancellor), 'nominative')} wollte es nicht. Das bleibt hängen.`;
  } else {
    title = `Die Koalition steht: „${proposal.title}“ scheitert`;
    description = `${subjectName(name(junior))} ${verbFor(name(junior), 'stimmt', 'stimmen')} mit ${withArticle(name(chancellor), 'dative')} dagegen (${tally}) – der Antrag hat die Koalition nicht gespalten.`;
  }
  ctx.appendLog({ id: `wedge-vote:${proposal.id}:${record.stage}`, round: world.meta.round, kind: 'decision', actor: junior, title, description, tone: juniorVote === 'yes' || wants ? 'positive' : 'neutral' });
}

/**
 * The vote on a motion of a party behind every government party's firewall
 * (December 2026): the chancellor's party that wanted the rule voted it down
 * rather than pass it with those votes. Told as a scene and as a press story
 * about the chancellor's party on the issue: outlets that want the rule blame
 * it for refusing, those against it credit the firewall. The story is what
 * the vote caused; the votes themselves were decided by the parties' motives.
 */
function firewallScene(ctx: MechanicContext, world: World, proposal: Proposal, record: StageRecord, chancellor: string): void {
  const votes = record.votes;
  const vote = votes?.byActor[chancellor]?.vote;
  if (!votes || (vote !== 'no' && vote !== 'yes')) return;
  const impact = changeImpact(world, proposal.changes);
  const wants = model(world).legislation.policyWeight * policyGain(world, world.actors[chancellor], impact) >= model(world).parties.disciplineStake;
  const name = (party: string) => world.actors[party]?.displayName ?? party;
  const own = name(proposal.author);
  const tally = `${votes.yes} zu ${votes.no}`;
  const round = world.meta.round;
  const id = `wedge-vote:${proposal.id}:${record.stage}`;
  const issue = Object.entries(impact.course).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0]?.[0] ?? null;
  const from = issue ? world.variables[`policy.${issue}`] ?? 0.5 : null;
  const stance = issue && from !== null ? Math.min(1, Math.max(0, from + (impact.course[issue] ?? 0))) : null;
  const press = (title: string, intensity: number, toneRule: { base: number; perAgreement: number }) => {
    const story = `firewall:${proposal.id}:${round}`;
    const base = { id: story, round, title, issue, subject: chancellor, frame: 'conflict' as const, stance, from, channel: 'press' as const, intensity, sourceLogId: story, toneRule };
    ctx.setNarratives([...ctx.world.narratives, { ...base, tones: Object.fromEntries(actorsOfKind(world, 'media_outlet').map(outlet => [outlet.id, coverageTone(world, outlet, base)])) }]);
  };
  if (vote === 'yes') {
    // The firewall bent (the player's assumption): the chancellor's party took the votes; its partner remembers (coalitionStrain).
    const title = `Brandmauer gebrochen: ${subjectName(name(chancellor))} ${verbFor(name(chancellor), 'stimmt', 'stimmen')} mit ${withArticle(own, 'dative')}`;
    ctx.appendLog({ id, round, kind: 'decision', actor: chancellor, tone: 'positive', title, description: `„${proposal.title}“ ${record.passed ? 'ist angenommen' : 'scheitert trotzdem'} (${tally}). Der Koalitionspartner nimmt es übel, und über die Brandmauer wird laut gestritten.` });
    press(title, 0.45, { base: -0.45, perAgreement: 0.3 });
    return;
  }
  if (!wants) {
    ctx.appendLog({ id, round, kind: 'decision', actor: chancellor, title: `Die Brandmauer steht: „${proposal.title}“ scheitert`, description: `Alle anderen Fraktionen stimmen gegen den Antrag ${withArticle(own, 'genitive')} (${tally}).`, tone: 'neutral' });
    return;
  }
  // Held by the firewall, or (where the player's assumption lets it bend) by the coalition's discipline.
  const firewall = refusesCooperation(world, chancellor, proposal.author);
  const partner = world.meta.governingParties.find(party => party !== chancellor && world.actors[party]?.kind === 'party');
  ctx.appendLog({
    id, round, kind: 'decision', actor: chancellor, tone: 'positive',
    title: `${firewall ? 'Brandmauer hält' : 'Koalitionsdisziplin'}: ${subjectName(name(chancellor))} ${verbFor(name(chancellor), 'stimmt', 'stimmen')} gegen die eigene Forderung`,
    description: firewall
      ? `„${proposal.title}“ scheitert (${tally}). Inhaltlich ${verbFor(name(chancellor), 'will', 'wollen')} ${withArticle(name(chancellor), 'nominative')} dasselbe – aber nicht mit den Stimmen ${withArticle(own, 'genitive')}. Darüber wird gestritten, und das Thema bleibt oben.`
      : `„${proposal.title}“ scheitert (${tally}). Inhaltlich ${verbFor(name(chancellor), 'will', 'wollen')} ${withArticle(name(chancellor), 'nominative')} dasselbe – der Frieden mit ${partner ? withArticle(name(partner), 'dative') : 'dem Koalitionspartner'} ist ${verbFor(name(chancellor), 'ihr', 'ihnen')} wichtiger. Das Thema bleibt oben.`,
  });
  press(`${subjectName(name(chancellor))} ${verbFor(name(chancellor), 'stimmt', 'stimmen')} gegen die eigene Forderung: ${proposal.title}`, 0.25, { base: -0.1, perAgreement: -0.3 });
}

function coalitionStrain(world: World, proposal: Proposal, votes: Record<string, { vote: string }>, remember: (actor: string, entry: Omit<MemoryEntry, 'id' | 'round'>) => unknown): void {
  const governing = (world.meta.governingParties as string[]).filter(party => world.actors[party]?.kind === 'party');
  if (governing.length < 2) return;
  const impact = changeImpact(world, proposal.changes);
  const weight = model(world).legislation.policyWeight;
  const stake = model(world).parties.disciplineStake;
  const author = world.actors[proposal.author]?.displayName ?? proposal.author;
  const name = (party: string) => world.actors[party]?.displayName ?? party;
  for (const party of governing) {
    const vote = votes[party]?.vote;
    const others = governing.filter(other => other !== party);
    if (vote === 'yes') {
      for (const other of others.filter(other => votes[other]?.vote === 'no')) {
        remember(other, { from: party, kind: 'unilateral', size: 2, note: `Wechselnde Mehrheit: ${subjectName(name(party))} ${verbFor(name(party), 'stimmt', 'stimmen')} mit der Opposition für „${proposal.title}“` });
      }
    } else if (vote === 'no' && (world.actors[party]?.traits[`cooperation_${proposal.author}`] ?? 1) > 0) {
      const gain = weight * policyGain(world, world.actors[party], impact);
      if (gain < stake) continue;
      // Bound by those partners who would not have it.
      const binding = others.filter(other => votes[other]?.vote !== 'yes' && weight * policyGain(world, world.actors[other], impact) < 0);
      for (const other of binding) {
        remember(party, { from: other, kind: 'unilateral', size: 1, note: `Koalitionszwang: ${subjectName(name(party))} ${verbFor(name(party), 'stimmt', 'stimmen')} gegen „${proposal.title}“ (${author}), weil ${withArticle(name(other), 'nominative')} nicht ${verbFor(name(other), 'will', 'wollen')}` });
      }
    }
  }
}
