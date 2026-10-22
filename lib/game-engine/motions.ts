/**
 * The SPD's line on the opposition's motions (M3, third slice; owner: "Sie,
 * als Entscheidung"). A motion goes straight to the Bundestag; without a
 * decision the SPD rejects it with the coalition. The view shows, for each
 * way the player could decide, how the vote would go today and who would
 * remember it — before choosing (vision pillar 4: transparent consequences).
 */

import type { Party } from '../types/enums';
import type { PartyLine, Proposal, StageRecord, World } from '../types/world';
import { monthLabel } from './bills';
import { changeImpact, decideStage, policyGain, refusesCooperation } from './world/legislation';
import { describeChanges } from './world/people';
import { isOppositionMotion } from './world/parties';
import { model } from './world/settings';
import { wingsOf } from './world/model';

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
  /** "im Juni 2026" or "Ende dieses Monats". */
  decides: string;
  /** The line the player set, or undefined (then: with the coalition). */
  line?: PartyLine;
  /** The SPD's wings that want it, and those against. */
  wingsFor: string[];
  wingsAgainst: string[];
  options: LineOption[];
}

const LABELS: Record<PartyLine, string> = { no: 'Mit der Koalition ablehnen', yes: 'Zustimmen (wechselnde Mehrheit)', free: 'Abstimmung freigeben' };

/** The opposition's motions waiting for their vote in the Bundestag. */
export function pendingMotions(world: World): Proposal[] {
  return (world.proposals ?? []).filter(proposal => proposal.status === 'pending' && isOppositionMotion(world, proposal)
    && world.procedures?.[proposal.procedure]?.stages[proposal.stage]?.kind === 'bundestag');
}

function tallyText(record: StageRecord): string {
  const votes = record.votes;
  if (!votes) return record.passed ? 'angenommen' : 'abgelehnt';
  return `${record.passed ? 'angenommen' : 'abgelehnt'} (${votes.yes} Ja, ${votes.no} Nein${votes.abstain ? `, ${votes.abstain} Enthaltungen` : ''})`;
}

export function motionView(world: World, proposal: Proposal): MotionView {
  const player = world.meta.player;
  const partner = world.meta.partner && !world.meta.coalitionEndedBy ? world.meta.partner : null;
  const stage = world.procedures![proposal.procedure].stages[proposal.stage];
  const due = Math.max(world.meta.round + 1, proposal.stageStartedRound + stage.months);
  const impact = changeImpact(world, proposal.changes);
  const weight = model(world).legislation.policyWeight;
  const wings = wingsOf(world, player as Party).map(wing => ({ wing, gain: weight * policyGain(world, wing, impact) }));
  const stake = model(world).parties.wingStake;
  const remembering = wings.filter(entry => entry.gain >= stake).map(entry => entry.wing.displayName);
  const partnerName = partner ? world.actors[partner]?.displayName ?? partner : '';
  const lines: PartyLine[] = firewallReason(world, proposal.author) ? ['no'] : ['no', 'yes', 'free'];
  const options = lines.map(vote => {
    const record = decideStage(world, { ...proposal, lines: { ...(proposal.lines ?? {}), [player]: vote } });
    const partnerNo = !!partner && record.votes?.byActor[partner]?.vote === 'no';
    const freeYes = Object.entries(record.votes?.byActor ?? {}).filter(([actor, entry]) => actor === `free:${player}:yes` && entry.weight > 0).reduce((sum, [, entry]) => sum + entry.weight, 0);
    const consequence = vote === 'no'
      ? (remembering.length ? `${remembering.join(', ')} ${remembering.length > 1 ? 'merken' : 'merkt'} sich das Nein.` : 'Kein Flügel der SPD hängt an dem Antrag.')
      : vote === 'yes'
        ? (partnerNo ? `Die ${partnerName} nimmt die wechselnde Mehrheit übel – schwerer als eine freigegebene Abstimmung.` : 'Die Koalition stimmt ohnehin gemeinsam ab.')
        : freeYes > 0 && partnerNo ? `${freeYes} SPD-Abgeordnete stimmen dafür; die ${partnerName} nimmt es übel, aber weniger als eine Zustimmung.` : 'Die Flügel stimmen nach ihrer Überzeugung; niemand nimmt es übel.';
    return { vote, label: LABELS[vote], outcome: tallyText(record), passes: record.passed, consequence };
  });
  const firewall = firewallReason(world, proposal.author);
  return {
    proposal,
    firewall,
    author: world.actors[proposal.author]?.displayName ?? proposal.author,
    changes: describeChanges(world, proposal.changes),
    decides: due <= world.meta.round + 1 ? 'Ende dieses Monats' : `im ${monthLabel(world, due)}`,
    line: proposal.lines?.[player],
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
