/**
 * The SPD's line on the opposition's motions (M3, third slice; owner: "Sie,
 * als Entscheidung"). A motion goes straight to the Bundestag; without a
 * decision the SPD rejects it with the coalition. In opposition (several
 * terms) the SPD votes on the government's bills too, and without a decision
 * by its own judgement. The view shows, for each way the player could decide,
 * how the vote would go today and who would remember it — before choosing
 * (vision pillar 4: transparent consequences).
 */

import { subjectName, verbFor, withArticle } from './world/party-names';
import type { Party } from '../types/enums';
import type { ActorAct, PartyLine, Proposal, StageRecord, World } from '../types/world';
import { monthLabel } from './bills';
import { abstentions, changeImpact, decideStage, groupsByVote, isCourtCase, partyDative, policyGain, refusesCooperation, stageVoteRound } from './world/legislation';
import { describeChanges } from './world/people';
import { isOppositionMotion, partyAccusative } from './world/parties';
import { model } from './world/settings';
import { wingsOf } from './world/model';

const capitalised = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export interface LineOption {
  vote: PartyLine;
  label: string;
  /** How the vote would go today with this line. */
  outcome: string;
  passes: boolean;
  /** Who would remember it. */
  consequence: string;
}

export interface MotionView {
  proposal: Proposal;
  /** Why only the coalition line is open (a firewall), or null. */
  firewall: string | null;
  author: string;
  changes: string;
  /** "Ende Juni 2026" or "Ende dieses Monats": the month whose end decides the vote, as in the Kalender. */
  decides: string;
  /** The line the player set, or undefined (then: with the coalition; in opposition: by the party's own judgement). */
  line?: PartyLine;
  /** How the SPD votes without a decision: with the coalition (no), in opposition by its own judgement; in the Bundesrat the Länder decide (free). */
  standing: PartyLine;
  /** Where the vote is: the Bundestag, or the Bundesrat (the SPD in opposition, through the Länder it governs). */
  chamber: 'bundestag' | 'bundesrat';
  /** In the Bundesrat: the Länder in whose governments the SPD sits, with their votes. */
  lands: { name: string; votes: number; alone: boolean }[];
  /** A bill of the government (the SPD in opposition), not a motion. */
  government: boolean;
  /** The player's party's wings that want it, and those against. */
  wingsFor: string[];
  wingsAgainst: string[];
  options: LineOption[];
}

const LABELS: Record<PartyLine, string> = { no: 'Mit der Koalition ablehnen', yes: 'Zustimmen (wechselnde Mehrheit)', free: 'Abstimmung freigeben' };
const OPPOSITION_LABELS: Record<PartyLine, string> = { no: 'Ablehnen', yes: 'Zustimmen', free: 'Abstimmung freigeben' };
const BUNDESRAT_LABELS: Record<PartyLine, string> = { no: 'Im Bundesrat blockieren', yes: 'Deine Landesregierungen zustimmen lassen', free: 'Den Ländern überlassen' };
const OBJECTION_LABELS: Record<PartyLine, string> = { no: 'Einspruch einlegen', yes: 'Deine Landesregierungen zustimmen lassen', free: 'Den Ländern überlassen' };

/** The Länder in whose governments a party sits. */
const landsOf = (world: World, party: string) => Object.values(world.actors)
  .filter(actor => actor.kind === 'land_government' && (actor.government ?? []).includes(party as Party))
  .map(actor => ({ name: actor.displayName, votes: actor.weight, alone: (actor.government ?? []).length === 1 }));

const governs = (world: World) => (world.meta.governingParties as string[]).includes(world.meta.player);

/**
 * The bills waiting for their vote in the Bundestag on which the SPD decides:
 * the opposition's motions while it governs; in opposition every bill but its
 * own (the government's and the other parties').
 */
export function pendingMotions(world: World): Proposal[] {
  const inGovernment = governs(world);
  // In opposition the SPD also decides how the Länder it co-governs vote in the Bundesrat (vision 4.2: opposition is a full role).
  const inLands = !inGovernment && landsOf(world, world.meta.player).length > 0;
  return (world.proposals ?? []).filter(proposal => {
    if (proposal.status !== 'pending') return false;
    const kind = world.procedures?.[proposal.procedure]?.stages[proposal.stage]?.kind;
    if (inGovernment) return kind === 'bundestag' && isOppositionMotion(world, proposal);
    if (proposal.author === world.meta.player || isCourtCase(world, proposal)) return false;
    return kind === 'bundestag' || (kind === 'bundesrat' && inLands);
  });
}

function bundesratText(record: StageRecord, objection: boolean): string {
  const votes = record.votes;
  if (!votes) return record.passed ? 'angenommen' : 'abgelehnt';
  // An objection law needs no consent: what counts is whether enough Länder object (and the Bundestag can still override them).
  if (objection) {
    if (votes.no < votes.required) return `kein Einspruch (${votes.no} von ${votes.total} Stimmen dagegen, Einspruch ab ${votes.required})`;
    return `Einspruch (${votes.no} von ${votes.total} Stimmen dagegen)${record.passed ? ', vom Bundestag zurückgewiesen' : ', der Bundestag kann ihn nicht zurückweisen'}`;
  }
  return `${record.passed ? 'angenommen' : 'gescheitert'} (${votes.yes} von ${votes.total} Stimmen dafür, nötig ${votes.required})`;
}

function tallyText(record: StageRecord): string {
  const votes = record.votes;
  if (!votes) return record.passed ? 'angenommen' : 'abgelehnt';
  return `${record.passed ? 'angenommen' : 'abgelehnt'} (${votes.yes} Ja, ${votes.no} Nein${votes.abstain ? `, ${abstentions(votes.abstain)}` : ''})`;
}

export function motionView(world: World, proposal: Proposal): MotionView {
  const player = world.meta.player;
  const partner = world.meta.partner && !world.meta.coalitionEndedBy ? world.meta.partner : null;
  const stage = world.procedures![proposal.procedure].stages[proposal.stage];
  // The month whose end decides it, as the Kalender names it (December 23, 2026: the card said „im Juni“ for a vote at the
  // end of May).
  const vote = stageVoteRound(world, proposal);
  const impact = changeImpact(world, proposal.changes);
  const weight = model(world).legislation.policyWeight;
  const wings = wingsOf(world, player as Party).map(wing => ({ wing, gain: weight * policyGain(world, wing, impact) }));
  const stake = model(world).parties.wingStake;
  const remembering = wings.filter(entry => entry.gain >= stake).map(entry => entry.wing.displayName);
  const partnerName = partner ? world.actors[partner]?.displayName ?? partner : '';
  // The player's party in a sentence (Level 5: any party): "die SPD", "Die Grünen helfen".
  const ownName = world.actors[player]?.displayName ?? player;
  const ownSubject = subjectName(ownName);
  const ownGenitive = withArticle(ownName, 'genitive');
  const lines: PartyLine[] = firewallReason(world, proposal.author) ? ['no'] : ['no', 'yes', 'free'];
  const inGovernment = governs(world);
  const government = !inGovernment && (world.meta.governingParties as string[]).includes(proposal.author);
  const chamber = stage.kind === 'bundesrat' ? 'bundesrat' : 'bundestag';
  const lands = chamber === 'bundesrat' ? landsOf(world, player) : [];
  // Without a decision: with the coalition, or in opposition by the party's own judgement; in the Bundesrat the Länder decide.
  const own = decideStage(world, { ...proposal, lines: Object.fromEntries(Object.entries(proposal.lines ?? {}).filter(([party]) => party !== player)) }).votes?.byActor[player]?.vote;
  const standing: PartyLine = chamber === 'bundesrat' ? 'free' : inGovernment ? 'no' : own === 'yes' ? 'yes' : 'no';
  const against = wings.filter(entry => entry.gain < 0).map(entry => entry.wing.displayName);
  const options = lines.map(vote => {
    const record = decideStage(world, { ...proposal, lines: { ...(proposal.lines ?? {}), [player]: vote } });
    const partnerNo = !!partner && record.votes?.byActor[partner]?.vote === 'no';
    const freeYes = Object.entries(record.votes?.byActor ?? {}).filter(([actor, entry]) => actor === `free:${player}:yes` && entry.weight > 0).reduce((sum, [, entry]) => sum + entry.weight, 0);
    if (chamber === 'bundesrat') {
      const objection = stage.rule === 'objection';
      const name = world.actors[proposal.author]?.displayName ?? proposal.author;
      const subject = capitalised(partyAccusative(world, proposal.author));
      const remembers = `${subject} ${name === 'Grüne' ? 'merken' : 'merkt'} sich ${objection ? 'den Einspruch' : 'die Blockade'}.`;
      const consequence = vote === 'no'
        ? `${government ? remembers : 'Gegen den Entwurf.'} Wo ${withArticle(ownName, 'nominative')} mit anderen ${verbFor(ownName, 'regiert', 'regieren')} und die nicht mitziehen, enthält sich das Land${objection ? '; einen Einspruch kann der Bundestag mit absoluter Mehrheit zurückweisen' : ''}.`
        : vote === 'yes'
          ? `Deine Landesregierungen tragen den Entwurf mit${against.length ? ` – ${against.join(', ')} sehen das kritisch` : ''}.`
          : `${ownSubject} in den Ländern ${verbFor(ownName, 'entscheidet', 'entscheiden')} nach eigenem Urteil und dem Interesse ihres Landes.`;
      return { vote, label: (objection ? OBJECTION_LABELS : BUNDESRAT_LABELS)[vote], outcome: bundesratText(record, objection), passes: record.passed, consequence };
    }
    if (!inGovernment) {
      const consequence = vote === 'no'
        ? (remembering.length ? `${remembering.join(', ')} ${remembering.length > 1 ? 'hätten' : 'hätte'} gern zugestimmt.` : `Kein Flügel ${ownGenitive} hängt daran.`)
        : vote === 'yes'
          ? government ? `${ownSubject} ${verbFor(ownName, 'hilft', 'helfen')} der Regierung${against.length ? ` – ${against.join(', ')} sehen das kritisch` : ''}.` : `Gemeinsam mit ${partyDative(world, proposal.author)} gegen die Regierung.`
          : 'Die Flügel stimmen nach ihrer Überzeugung.';
      return { vote, label: OPPOSITION_LABELS[vote], outcome: tallyText(record), passes: record.passed, consequence };
    }
    // Every option names what it buys and what it costs (audit, December 15: a choice the player can weigh).
    const spared = remembering.length ? `${remembering.join(', ')} ${remembering.length > 1 ? 'bleiben' : 'bleibt'} ruhig` : '';
    const consequence = vote === 'no'
      ? (remembering.length ? `${remembering.join(', ')} ${remembering.length > 1 ? 'merken' : 'merkt'} sich das Nein; die Koalition bleibt geschlossen.` : `Kein Flügel ${ownGenitive} hängt an dem Antrag; die Koalition bleibt geschlossen.`)
      : vote === 'yes'
        ? (partnerNo ? `${spared ? `${spared}; ` : ''}${spared ? withArticle(partnerName, 'nominative') : subjectName(partnerName)} ${verbFor(partnerName, 'nimmt', 'nehmen')} die wechselnde Mehrheit übel – schwerer als eine freigegebene Abstimmung.` : 'Die Koalition stimmt ohnehin gemeinsam ab.')
        : freeYes > 0 && partnerNo ? `${freeYes} Abgeordnete ${ownGenitive} stimmen dafür${spared ? `, ${spared}` : ''}; ${withArticle(partnerName, 'nominative')} ${verbFor(partnerName, 'nimmt', 'nehmen')} es übel, aber weniger als eine Zustimmung.` : 'Die Flügel stimmen nach ihrer Überzeugung; niemand nimmt es übel.';
    return { vote, label: LABELS[vote], outcome: tallyText(record), passes: record.passed, consequence };
  });
  const firewall = firewallReason(world, proposal.author);
  return {
    proposal,
    firewall,
    author: world.actors[proposal.author]?.displayName ?? proposal.author,
    changes: describeChanges(world, proposal.changes),
    decides: vote <= world.meta.round ? 'Ende dieses Monats' : `Ende ${monthLabel(world, vote)}`,
    line: proposal.lines?.[player],
    standing,
    chamber,
    lands,
    government,
    wingsFor: wings.filter(entry => entry.gain > 0).map(entry => entry.wing.displayName),
    wingsAgainst: wings.filter(entry => entry.gain < 0).map(entry => entry.wing.displayName),
    options,
  };
}

/** "Die SPD stimmt keinem Antrag der AfD zu …": a firewall the player set (or kept) in the model's values. */
export function firewallReason(world: World, author: string): string | null {
  const player = world.meta.player;
  if (!refusesCooperation(world, player, author)) return null;
  const name = world.actors[author]?.displayName ?? author;
  return `Die ${world.actors[player]?.displayName ?? player} stimmt keinem Antrag der ${name} zu – auch nicht in freier Abstimmung (Unvereinbarkeit; einstellbar unter „Modellwerte“ › Parteien).`;
}

/** Why the player cannot set this line now, or null. */
export function lineBlockReason(world: World, proposalId: string, vote: PartyLine): string | null {
  const proposal = pendingMotions(world).find(entry => entry.id === proposalId);
  if (!proposal) return 'Über diesen Antrag ist schon entschieden.';
  if (vote !== 'no') {
    const firewall = firewallReason(world, proposal.author);
    if (firewall) return firewall;
  }
  if ((proposal.lines?.[world.meta.player] ?? 'no') === vote && proposal.lines?.[world.meta.player] !== undefined) return 'Diese Linie gilt bereits.';
  return null;
}

/**
 * What a line set in a decision means for the vote it binds, as it would go
 * today: "Abstimmung Ende April 2025: heute abgelehnt (150 Ja, 480 Nein). Dafür:
 * Grüne, Die Linke. Dagegen: …" (persona run 10: after joining a motion the
 * card said only "Kaum messbare Wirkung erwartet").
 */
export function lineOutlook(world: World, acts: ActorAct[]): string[] {
  const player = world.meta.player;
  return acts.flatMap(act => {
    if (act.kind !== 'line' || act.scale !== undefined) return [];
    const proposal = world.proposals?.find(entry => entry.id === act.proposal && entry.status === 'pending');
    const stage = proposal && world.procedures?.[proposal.procedure]?.stages[proposal.stage];
    if (!proposal || !stage || (stage.kind !== 'bundestag' && stage.kind !== 'bundesrat')) return [];
    const record = decideStage(world, { ...proposal, lines: { ...(proposal.lines ?? {}), [player]: act.vote } });
    // The month whose end decides it, as the Kalender and a locked card name it (December 23, 2026: this line said „im Mai“
    // for the vote the Kalender put at the end of April).
    const vote = stageVoteRound(world, proposal);
    const when = vote <= world.meta.round ? 'Ende dieses Monats' : `Ende ${monthLabel(world, vote)}`;
    const groups = stage.kind === 'bundestag' && record.votes?.byActor ? groupsByVote(world, record.votes.byActor) : '';
    const outcome = stage.kind === 'bundesrat' ? (record.passed ? 'angenommen' : 'gescheitert') : tallyText(record);
    return [`${stage.kind === 'bundesrat' ? 'Bundesrat' : 'Abstimmung'} ${when}: heute ${outcome}.${groups}`];
  });
}
