/**
 * The legislative process (vision pillar 7; data model 2.4 and 3).
 *
 * A proposal names structural changes. Which procedure it needs follows from
 * the institutions it changes; at each stage the deciding actors judge the
 * change by their own preferences, red lines, coalition commitments and
 * memory, and the procedure's rule turns their votes into a result. Pure
 * functions over a world; the `legislation` mechanic applies the results.
 */

import type { Party } from '@/lib/types/enums';
import type {
  Actor, ActorId, ActorVote, Procedure, ProcedureStage, Proposal, RedLine, StageRecord, Vote, World, WorldChange,
} from '@/lib/types/world';
import { MODEL } from './constants';
import { fiscalImpact, type FiscalImpact } from './fiscal';
import { actorsOfKind, issueIds, memoryWeight, partyIds, wingsOf, type Getter } from './model';

/** Reads go through a getter so that the legislation mechanic's declared reads are enforced. */
const direct = (world: World): Getter => id => {
  const value = world.variables[id];
  if (value === undefined) throw new Error(`unknown variable ${id}`);
  return value;
};

/** How strongly the procedures bind: the stricter one wins when a proposal changes several institutions. */
const STRICTNESS = ['executive', 'federal_law', 'budget_law', 'emergency_budget', 'consent_law', 'constitutional_amendment'];

export const BUNDESRAT_ABSOLUTE = (total: number) => Math.floor(total / 2) + 1;

/** Coalition commitments: how far the agreement legitimises a loss (same scale as the coalition mechanic). */
const LEGITIMACY = {
  author: { high: 0.4, medium: 0.7, low: 0.9 },
  decider: { high: 1.4, medium: 1.2, low: 1 },
} as const;

export interface ChangeImpact {
  /** Change of the government course per issue once enacted. */
  course: Record<string, number>;
  /** Parameter changes as they would be enacted (from → to). */
  parameters: { institution: string; parameter: string; from: number; to: number }[];
}

/** What the changes would do to the government course, measured from the enacted rules. */
export function changeImpact(world: World, changes: WorldChange[]): ChangeImpact {
  const course: Record<string, number> = {};
  const parameters: ChangeImpact['parameters'] = [];
  const pending: Record<string, number> = {};
  for (const change of changes) {
    const institution = world.institutions[change.institution];
    const definition = institution?.parameterDefinitions[change.parameter];
    if (!institution || !definition) continue;
    const key = `${change.institution}.${change.parameter}`;
    const from = pending[key] ?? institution.parameters[change.parameter];
    const raw = change.kind === 'set_parameter' ? change.value : from + change.by;
    const to = Math.min(definition.max, Math.max(definition.min, raw));
    pending[key] = to;
    parameters.push({ institution: change.institution, parameter: change.parameter, from, to });
    for (const effect of institution.positionEffects) {
      if (effect.parameter === change.parameter) course[effect.issue] = (course[effect.issue] ?? 0) + effect.perUnit * (to - from);
    }
  }
  return { course, parameters };
}

/** Change in an actor's policy utility (salience-weighted squared distance) if the impact were enacted. */
export function policyGain(world: World, actor: Actor, impact: ChangeImpact, get: Getter = direct(world)): number {
  const issues = issueIds(world);
  const total = issues.reduce((sum, issue) => sum + (actor.preferences.salience[issue] ?? 0), 0) || 1;
  let gain = 0;
  for (const [issue, delta] of Object.entries(impact.course)) {
    const ideal = actor.preferences.ideal[issue];
    if (ideal === undefined) continue;
    const weight = (actor.preferences.salience[issue] ?? 0) / total;
    const current = get(`policy.${issue}`);
    gain += weight * ((ideal - current) ** 2 - (ideal - Math.min(1, Math.max(0, current + delta))) ** 2);
  }
  return gain;
}

/** A red line the change would cross (moving towards it and ending beyond it). */
export function crossedRedLine(world: World, actor: Actor, impact: ChangeImpact, get: Getter = direct(world)): RedLine | null {
  for (const line of actor.redLines ?? []) {
    const delta = impact.course[line.issue] ?? 0;
    if (Math.abs(delta) < 1e-9) continue;
    const after = get(`policy.${line.issue}`) + delta;
    if (line.direction === 'above' && delta > 0 && after > line.threshold) return line;
    if (line.direction === 'below' && delta < 0 && after < line.threshold) return line;
  }
  return null;
}

/** The procedure a set of changes needs: the strictest among the institutions they change. */
export function procedureFor(world: World, changes: WorldChange[]): Procedure | null {
  const procedures = world.procedures ?? {};
  let chosen: string | null = null;
  for (const change of changes) {
    const id = world.institutions[change.institution]?.amendment;
    if (!id || !procedures[id]) continue;
    if (!chosen || STRICTNESS.indexOf(id) > STRICTNESS.indexOf(chosen)) chosen = id;
  }
  return chosen ? procedures[chosen] : null;
}

const pct = (value: number) => Math.round(value * 100);

/** The agreement's cluster for the issues a proposal moves most, and who owns it. */
function agreementOn(world: World, impact: ChangeImpact) {
  const issue = Object.entries(impact.course).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0]?.[0];
  if (!issue || !world.issues[issue]) return null;
  const priority = world.meta.agreement[world.issues[issue].cluster];
  return priority ? { ...priority, issue } : null;
}

const fmtBn = (value: number) => `${Math.abs(value).toLocaleString('de-DE', { maximumFractionDigits: 1 })} Mrd. €`;

/** A recent exogenous crisis (a large shock in the last year, or a deep recession) makes an emergency credible. */
function recentCrisis(world: World, get: Getter): boolean {
  const round = world.meta.round;
  const shock = world.log.some(entry => entry.kind === 'shock' && round - entry.round <= 12 && entry.magnitude >= 0.1);
  return shock || (world.fiscal ? get('macro.outputGap') <= -2.5 : false);
}

/**
 * How a party with its fiscal discipline (trait) judges what a bill does to
 * the federal budget: spending or tax cuts that the debt brake cannot carry,
 * consolidation that closes a gap, and loosening the rule itself.
 */
export function fiscalJudgement(world: World, actor: Actor, impact: ChangeImpact, get: Getter = direct(world)): { score: number; reason: string; fiscal: FiscalImpact | null } {
  const fiscal = fiscalImpact(world, impact.parameters, get);
  const discipline = actor.traits.fiscalDiscipline ?? 0;
  if (!fiscal || discipline <= 0) return { score: 0, reason: '', fiscal };
  const gdp = get('macro.gdp');
  // The stricter of this year's room and the room planned for the next budget year.
  const room = Math.min(get('budget.room'), get('budget.plannedRoom'));
  const weight = discipline * MODEL.legislation.fiscalWeight;
  const share = (amount: number) => amount / gdp * 100;
  let score = 0;
  const reasons: string[] = [];
  const need = fiscal.counted;
  if (need > 0.05) {
    const uncovered = Math.max(0, need - Math.max(0, room));
    score -= weight * (share(uncovered) + MODEL.legislation.fiscalBaseShare * share(need));
    if (uncovered > 0.5) reasons.push(`nicht gegenfinanziert (${fmtBn(uncovered)} über der Schuldenbremse)`);
  } else if (need < -0.05) {
    const closes = Math.min(-need, Math.max(0, -room));
    // Parties averse to tax increases value consolidation through revenue less than through cuts.
    const revenueShare = Math.min(1, Math.max(0, fiscal.federalRevenue) / -need);
    const value = 1 - revenueShare * Math.min(1, actor.traits.taxAversion ?? 0);
    score += value * weight * (share(closes) + MODEL.legislation.fiscalBaseShare * share(-need));
    if (closes > 0.5 && value > 0.5) reasons.push('hilft, die Schuldenbremse einzuhalten');
  }
  if (fiscal.allowance > 0.05) {
    const emergency = impact.parameters.some(change => change.institution === 'emergency_borrowing');
    const credible = emergency && recentCrisis(world, get);
    score -= weight * share(fiscal.allowance) * (credible ? 0.3 : 1);
    reasons.push(emergency ? (credible ? 'Notlage anerkannt' : 'keine außergewöhnliche Notlage erkennbar') : 'lockert die Schuldenbremse');
  } else if (fiscal.allowance < -0.05) {
    score += 0.5 * weight * share(-fiscal.allowance);
    reasons.push('stärkt die Schuldenbremse');
  }
  return { score, reason: reasons.join(', '), fiscal };
}

/** A governing party judging another governing party's proposal in the coalition committee. */
export function coalitionStance(world: World, decider: Party, author: ActorId, impact: ChangeImpact, get: Getter = direct(world)): ActorVote {
  const actor = world.actors[decider];
  const line = crossedRedLine(world, actor, impact, get);
  if (line) return { vote: 'no', weight: 1, reason: `Rote Linie: ${line.label}` };
  let policy = MODEL.legislation.policyWeight * policyGain(world, actor, impact, get);
  const agreement = agreementOn(world, impact);
  let agreementNote = '';
  let commitment = 0;
  if (agreement?.owningParty === author) {
    // The contract gives the author this field: losses weigh less and the partner is bound by what it signed.
    if (policy < 0) policy *= LEGITIMACY.author[agreement.level];
    commitment = MODEL.legislation.commitment[agreement.level];
    agreementNote = ' · im Koalitionsvertrag vereinbart';
  } else if (agreement?.owningParty === decider && policy < 0) {
    policy *= LEGITIMACY.decider[agreement.level];
    agreementNote = ' · greift in ihr Vertragsfeld ein';
  }
  const satisfaction = world.meta.partner === decider ? get(`satisfaction.${decider}`) : 50;
  const goodwill = MODEL.legislation.goodwillWeight * (satisfaction - 50) / 50;
  let memory = 0;
  for (const entry of actor.memory) {
    if (entry.from !== author) continue;
    memory += 0.25 * entry.size * memoryWeight(world.meta.round - entry.round) * (actor.reactions?.[entry.kind] ?? 0);
  }
  const reciprocity = MODEL.legislation.memoryWeight * Math.max(-0.5, Math.min(0.5, memory));
  const fiscal = fiscalJudgement(world, actor, impact, get);
  // The agreement does not cover loosening the debt brake: the coalition committed to it (authored reading of the 2025 agreement).
  if ((fiscal.fiscal?.allowance ?? 0) > 0.05) { commitment = 0; agreementNote = ''; }
  const score = MODEL.legislation.coalitionBase + policy + commitment + goodwill + reciprocity + fiscal.score;
  const parts = [
    policy >= 0 ? 'inhaltlich vertretbar' : 'gegen ihre Linie',
    fiscal.reason,
    goodwill >= 0.05 ? 'gutes Koalitionsklima' : goodwill <= -0.05 ? 'angespanntes Koalitionsklima' : '',
    reciprocity >= 0.05 ? 'frühere Zugeständnisse' : reciprocity <= -0.05 ? 'offene Rechnungen' : '',
  ].filter(Boolean);
  return { vote: score >= 0 ? 'yes' : 'no', weight: 1, reason: `${parts.join(', ')}${agreementNote}` };
}

/** A party outside the government judging a proposal on its merits, with some reluctance to help the government. */
export function oppositionStance(world: World, party: Party, impact: ChangeImpact, get: Getter = direct(world), landInterest = 0): ActorVote {
  const actor = world.actors[party];
  const line = crossedRedLine(world, actor, impact, get);
  if (line) return { vote: 'no', weight: 0, reason: `Rote Linie: ${line.label}` };
  const policy = MODEL.legislation.policyWeight * policyGain(world, actor, impact, get);
  const fiscal = fiscalJudgement(world, actor, impact, get);
  const score = policy + fiscal.score + landInterest - MODEL.legislation.oppositionReluctance;
  if (Math.abs(landInterest) > Math.max(Math.abs(policy), Math.abs(fiscal.score)) && Math.abs(score) > MODEL.legislation.abstainBand) {
    return { vote: score > 0 ? 'yes' : 'no', weight: 0, reason: landInterest > 0 ? 'Mehreinnahmen für die Länder' : 'Einnahmeausfälle der Länder' };
  }
  const band = MODEL.legislation.abstainBand;
  const why = (base: string) => fiscal.reason && Math.abs(fiscal.score) >= Math.abs(policy) ? fiscal.reason : base;
  return score > band ? { vote: 'yes', weight: 0, reason: why('bringt die Politik in ihre Richtung') }
    : score < -band ? { vote: 'no', weight: 0, reason: why('gegen ihre Linie') }
    : { vote: 'abstain', weight: 0, reason: 'kaum betroffen' };
}

/** How a party votes in parliament: governing parties follow the coalition decision. */
function parliamentaryStance(world: World, party: Party, impact: ChangeImpact, get: Getter): ActorVote {
  return world.meta.governingParties.includes(party)
    ? { vote: 'yes', weight: 0, reason: 'Koalitionsdisziplin' }
    : oppositionStance(world, party, impact, get);
}

const ruleRequired = (rule: ProcedureStage['rule'], total: number): number =>
  rule === 'two_thirds_members' || rule === 'two_thirds_votes' ? Math.ceil(total * 2 / 3)
    : rule === 'absolute_majority' || rule === 'consent' || rule === 'objection' ? BUNDESRAT_ABSOLUTE(total)
    : 0;

function tally(byActor: Record<ActorId, ActorVote>) {
  let yes = 0; let no = 0; let abstain = 0;
  for (const vote of Object.values(byActor)) {
    if (vote.vote === 'yes') yes += vote.weight; else if (vote.vote === 'no') no += vote.weight; else abstain += vote.weight;
  }
  return { yes, no, abstain };
}

/** Decides the proposal's current stage in the world as it is. Pure. */
export function decideStage(world: World, proposal: Proposal, get: Getter = direct(world)): StageRecord {
  const procedure = world.procedures?.[proposal.procedure];
  const stage = procedure?.stages[proposal.stage];
  const round = world.meta.round;
  if (!procedure || !stage) return { stage: proposal.stage, kind: 'cabinet', round, passed: false, note: 'Unbekanntes Verfahren' };
  const impact = changeImpact(world, proposal.changes);
  const base = { stage: proposal.stage, kind: stage.kind, round };

  if (stage.kind === 'coalition') {
    const deciders = world.meta.governingParties.filter(party => party !== proposal.author && !proposal.agreedBy.includes(party));
    const byActor: Record<ActorId, ActorVote> = {};
    for (const party of world.meta.governingParties) {
      byActor[party] = deciders.includes(party)
        ? coalitionStance(world, party, proposal.author, impact, get)
        : { vote: 'yes', weight: 1, reason: party === proposal.author ? 'eigener Vorschlag' : 'hat bereits zugestimmt' };
    }
    const counts = tally(byActor);
    const passed = counts.no === 0 && counts.abstain === 0;
    const blocker = Object.entries(byActor).find(([, vote]) => vote.vote !== 'yes');
    return {
      ...base, passed,
      note: passed ? 'Die Koalition trägt den Entwurf.' : `${world.actors[blocker![0]]?.displayName ?? blocker![0]} blockiert: ${blocker![1].reason}.`,
      votes: { byActor, ...counts, required: world.meta.governingParties.length, total: world.meta.governingParties.length },
    };
  }

  if (stage.kind === 'cabinet') {
    return { ...base, passed: true, note: 'Das Kabinett beschließt den Entwurf.' };
  }

  if (stage.kind === 'bundestag') {
    const byActor: Record<ActorId, ActorVote> = {};
    let total = 0;
    for (const party of partyIds(world)) {
      const seats = get(`seats.${party}`);
      if (seats <= 0) continue;
      total += seats;
      byActor[party] = { ...parliamentaryStance(world, party, impact, get), weight: seats };
    }
    const counts = tally(byActor);
    const required = stage.rule === 'majority_cast' ? counts.no + 1 : ruleRequired(stage.rule, total);
    const passed = counts.yes >= required;
    return {
      ...base, passed,
      note: `${counts.yes} Ja, ${counts.no} Nein, ${counts.abstain} Enthaltungen; nötig: ${required}${stage.rule === 'two_thirds_members' ? ' (zwei Drittel der Mitglieder)' : stage.rule === 'absolute_majority' ? ' (Mehrheit der Mitglieder)' : ''}.`,
      votes: { byActor, ...counts, required, total },
    };
  }

  if (stage.kind === 'bundesrat') {
    const byActor: Record<ActorId, ActorVote> = {};
    let total = 0;
    // The Länder defend their revenue: a bill that costs them more than they tolerate loses the support even of
    // the federal coalition's parties; opposition parties in a Land government weigh the Land's revenue.
    const laenderRevenue = fiscalImpact(world, impact.parameters, get)?.laenderRevenue ?? 0;
    const lossNote = `Einnahmeausfälle der Länder (${fmtBn(laenderRevenue)} pro Jahr)`;
    const landInterest = MODEL.legislation.laenderRevenueWeight * laenderRevenue;
    for (const land of actorsOfKind(world, 'land_government')) {
      total += land.weight;
      const stances = (land.government ?? []).map(party => {
        if (!world.meta.governingParties.includes(party)) return { party, stance: oppositionStance(world, party, impact, get, landInterest) };
        const stance = parliamentaryStance(world, party, impact, get);
        return { party, stance: -laenderRevenue > MODEL.legislation.laenderRevenueTolerance && stance.vote === 'yes' ? { ...stance, vote: 'abstain' as Vote, reason: lossNote } : stance };
      });
      const all = (vote: Vote) => stances.length > 0 && stances.every(entry => entry.stance.vote === vote);
      const vote: Vote = all('yes') ? 'yes' : all('no') ? 'no' : 'abstain';
      const dissent = stances.filter(entry => entry.stance.vote !== 'yes').map(entry => world.actors[entry.party]?.displayName ?? entry.party);
      const split = vote === 'abstain' && stances.some(entry => entry.stance.vote === 'yes');
      byActor[land.id] = { vote, weight: land.weight, reason: split ? `Koalition uneinig (${dissent.join(', ')} nicht dafür)` : stances.map(entry => `${world.actors[entry.party]?.displayName ?? entry.party}: ${entry.stance.reason}`).join('; ') };
    }
    const counts = tally(byActor);
    const required = ruleRequired(stage.rule, total);
    if (stage.rule === 'objection') {
      const objected = counts.no >= required;
      const bundestag = [...proposal.record].reverse().find(entry => entry.kind === 'bundestag');
      const override = !!bundestag?.votes && bundestag.votes.yes >= BUNDESRAT_ABSOLUTE(bundestag.votes.total);
      const passed = !objected || override;
      return {
        ...base, passed,
        note: !objected ? `Kein Einspruch (${counts.no} von ${total} Stimmen dagegen).`
          : override ? `Einspruch mit ${counts.no} Stimmen, vom Bundestag mit absoluter Mehrheit zurückgewiesen.`
          : `Einspruch mit ${counts.no} Stimmen; der Bundestag kann ihn nicht überstimmen.`,
        votes: { byActor, ...counts, required, total },
      };
    }
    const passed = counts.yes >= required;
    return {
      ...base, passed,
      note: `${counts.yes} von ${total} Stimmen dafür; nötig: ${required}${stage.rule === 'two_thirds_votes' ? ' (zwei Drittel)' : ''}.`,
      votes: { byActor, ...counts, required, total },
    };
  }

  // Party conference: the author's wings decide by the change and their mood.
  const party = (world.actors[proposal.author]?.party ?? proposal.author) as Party;
  const byActor: Record<ActorId, ActorVote> = {};
  for (const wing of wingsOf(world, party)) {
    const mood = get(`wing.${wing.id}`);
    const score = MODEL.legislation.policyWeight * policyGain(world, wing, impact, get) + MODEL.legislation.conferenceMoodWeight * (mood - 50) / 50;
    byActor[wing.id] = { vote: score >= 0 ? 'yes' : 'no', weight: wing.weight, reason: score >= 0 ? 'folgt der Parteiführung' : 'verweigert der Parteiführung die Gefolgschaft' };
  }
  const counts = tally(byActor);
  const passed = counts.yes > counts.no;
  return {
    ...base, passed, note: `Delegierte: ${pct(counts.yes / Math.max(1e-9, counts.yes + counts.no))} % dafür.`,
    votes: { byActor, ...counts, required: (counts.yes + counts.no) / 2, total: counts.yes + counts.no + counts.abstain },
  };
}

/**
 * The procedure as it would play out if every stage were decided now: an
 * honest preview for the player, not a prediction of later months.
 */
export function previewProcedure(world: World, proposal: Proposal): StageRecord[] {
  const procedure = world.procedures?.[proposal.procedure];
  if (!procedure) return [];
  const records: StageRecord[] = [...proposal.record];
  for (let stage = proposal.stage; stage < procedure.stages.length; stage++) {
    const record = decideStage(world, { ...proposal, stage, record: records });
    records.push(record);
    if (!record.passed) break;
  }
  return records.slice(proposal.record.length);
}

/** A proposal as it would be introduced now (for previews of cards and choices). */
export function draftProposal(world: World, author: ActorId, changes: WorldChange[], title: string, agreedBy: ActorId[] = []): Proposal | null {
  const procedure = procedureFor(world, changes);
  if (!procedure) return null;
  return {
    id: `draft:${world.meta.round}`, title, author, changes, procedure: procedure.id, stage: 0, stageStartedRound: world.meta.round,
    status: 'pending', createdRound: world.meta.round, sourceLogId: '', agreedBy: [...new Set([author, ...agreedBy])], record: [],
  };
}

/** Months until a pending proposal would be decided, if every remaining stage passes. */
export function remainingMonths(world: World, proposal: Proposal): number {
  const stages = world.procedures?.[proposal.procedure]?.stages ?? [];
  const current = stages[proposal.stage];
  if (!current) return 0;
  const elapsed = world.meta.round - proposal.stageStartedRound;
  return Math.max(0, current.months - elapsed) + stages.slice(proposal.stage + 1).reduce((sum, stage) => sum + stage.months, 0);
}

/** How a proposal in a set of acts would fare if every stage were decided today. */
export interface ProcedurePreview {
  title: string;
  procedure: string;
  legalBasis: string;
  passes: boolean;
  /** The stage at which it would fail today. */
  failsAt?: string;
  /** The same with its preposition ("im Bundesrat", "auf dem Parteitag"). */
  failsAtPhrase?: string;
  /** Why it would fail there (the stage's result line). */
  note?: string;
  /** Typical months from introduction to decision. */
  months: number;
}

/**
 * The procedure each proposal in a set of acts needs and how it would fare if
 * every stage were decided today: an honest preview, no promise. Later months
 * can change moods, memories and therefore votes.
 */
export function previewActs(world: World, actor: ActorId, acts: { kind: string; changes?: WorldChange[]; author?: ActorId; title?: string }[]): ProcedurePreview[] {
  const previews: ProcedurePreview[] = [];
  for (const act of acts) {
    if (act.kind !== 'propose' || !act.changes) continue;
    const author = act.author ?? actor;
    const title = act.title ?? 'Vorschlag';
    const draft = draftProposal(world, author, act.changes, title, act.author ? [actor] : []);
    if (!draft) continue;
    const procedure = world.procedures![draft.procedure];
    const failed = previewProcedure(world, draft).find(record => !record.passed);
    previews.push({
      title, procedure: procedure.label, legalBasis: procedure.legalBasis, passes: !failed,
      failsAt: failed ? procedure.stages[failed.stage].label : undefined, failsAtPhrase: failed ? atStage(procedure.stages[failed.stage]) : undefined, note: failed?.note,
      months: procedure.stages.reduce((sum, stage) => sum + stage.months, 0),
    });
  }
  return previews;
}

/** One line for a preview; `short` for cards, the long form names the reason. */
export function formatPreview(preview: ProcedurePreview, short = false): string {
  if (preview.passes) return `${preview.procedure}: heute mehrheitsfähig · rund ${preview.months} Monate`;
  return short ? `${preview.procedure}: scheitert heute ${preview.failsAtPhrase}` : `${preview.procedure}: scheitert nach heutigem Stand ${preview.failsAtPhrase} – ${preview.note}`;
}

/** Proposals introduced by a given source (a card or a choice), oldest first. */
export function proposalsFromSource(world: World, sourceId: string): Proposal[] {
  const logIds = new Set(world.log.flatMap(entry => entry.kind === 'action' && entry.sourceId === sourceId ? [entry.id] : []));
  return (world.proposals ?? []).filter(proposal => logIds.has(proposal.sourceLogId));
}

/** A stage with its preposition: "im Bundesrat", "auf dem Parteitag". */
export const atStage = (stage: ProcedureStage | undefined): string =>
  stage ? `${stage.kind === 'party_conference' ? 'auf dem' : 'im'} ${stage.label}` : '';

function currentStage(world: World, proposal: Proposal): ProcedureStage | undefined {
  const stages = world.procedures?.[proposal.procedure]?.stages ?? [];
  return stages[proposal.status === 'pending' ? proposal.stage : proposal.record.at(-1)?.stage ?? proposal.stage];
}

/** The label of the stage a proposal is in (pending) or ended in (decided). */
export const stageLabel = (world: World, proposal: Proposal): string => currentStage(world, proposal)?.label ?? '';

/** The same with its preposition, for sentences ("gescheitert im Koalitionsausschuss"). */
export const stagePhrase = (world: World, proposal: Proposal): string => atStage(currentStage(world, proposal));

/** The round a decided proposal was decided in. */
export const decidedRound = (proposal: Proposal): number => proposal.record.at(-1)?.round ?? proposal.createdRound;
