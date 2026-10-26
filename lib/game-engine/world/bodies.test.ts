// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { Proposal, World, WorldChange } from '@/lib/types/world';
import { parseRuleDraft } from '@/lib/modules/rule-smith';
import { governmentState } from '../test-helpers';
import { enactChanges, stepWorld } from './engine';
import { extendWorld, ruleCatalog } from './extensions';
import { assemblySeats, draftProposal, procedureFor, withProcedure } from './legislation';
import { COUNCIL_BODY } from './grown-issues.fixture';

const PROVENANCE = { model: 'gpt-test', hash: 'abc' };
const ABOLISH_RENT_CONTROL: WorldChange[] = [{ kind: 'set_parameter', institution: 'rent_regulation', parameter: 'strictness', value: 0 }];
const STRICT_RENT_CONTROL: WorldChange[] = [{ kind: 'set_parameter', institution: 'rent_regulation', parameter: 'strictness', value: 1 }];

function councilDraft(world: World, answer: Record<string, unknown> = COUNCIL_BODY) {
  const result = parseRuleDraft(answer, { catalog: ruleCatalog(world) });
  if (!result || !('draft' in result)) throw new Error(`no draft: ${JSON.stringify(result)}`);
  return result.draft;
}

/** A world with the council grown and in force (six months' delay). */
function withCouncil(start: World, answer: Record<string, unknown> = COUNCIL_BODY) {
  const draft = councilDraft(start, answer);
  const grown = extendWorld(start, draft, 'Ein ausgeloster Bürgerrat', PROVENANCE);
  const values = draft.routes[0].values;
  const world = enactChanges(grown, Object.entries(values).map(([parameter, value]) => ({ kind: 'set_parameter' as const, institution: draft.id, parameter, value })), { id: 'council', title: 'Bürgerrat' }).world;
  return { draft, grown, world };
}

/** A government bill placed at a stage (the body's, or the one after the Bundestag without it), its procedure registered. */
function placed(world: World, changes: WorldChange[], kind: 'body' | 'bundesrat'): { world: World; proposal: Proposal } {
  const registered = withProcedure(world, procedureFor(world, changes)!);
  const draft = draftProposal(registered, 'SPD', changes, 'Mietrecht')!;
  const stage = registered.procedures![draft.procedure].stages.findIndex(entry => entry.kind === kind);
  const proposal: Proposal = { ...draft, id: 'bill', sourceLogId: 'bill', stage, stageStartedRound: registered.meta.round };
  return { world: { ...registered, proposals: [...(registered.proposals ?? []), proposal] }, proposal };
}

/** The round a bill was decided (enacted or failed), stepping at most two years. */
function decided(world: World): { round: number; world: World } {
  let current = world;
  for (let month = 0; month < 24 && current.proposals!.find(entry => entry.id === 'bill')!.status === 'pending'; month++) current = stepWorld(current);
  return { round: current.meta.round, world: current };
}

describe('bodies the world grows: a citizens\' council with a delaying veto (M4, L4; owner, October 26)', () => {
  it('holds the body to the grammar: members, size, the procedures it joins, a delay of at most two years, and a constitutional amendment', () => {
    const world = governmentState(3).world!;
    const draft = councilDraft(world);
    expect(draft.newBody).toEqual({
      id: draft.id, label: 'Bürgerrat', description: '160 ausgeloste Bürgerinnen und Bürger, ein Querschnitt der Bevölkerung.', members: 'lot', size: 160,
      procedures: ['federal_law', 'consent_law'], rule: 'suspensive', months: 1, activeParameter: 'established', delayParameter: 'vetoMonths',
    });
    expect(draft.parameters.vetoMonths.max).toBe(24);
    // A say in federal legislation changes Art. 76–78 GG.
    expect(draft).toMatchObject({ legalLevel: 'constitution', procedure: 'constitutional_amendment' });
    expect(draft.notes.join(' ')).toMatch(/Art\. 76–78 GG\) und braucht eine Verfassungsänderung/);
    // A full veto when the model names one; a council the parties appoint; no body without a delay to set.
    const veto = councilDraft(world, { ...COUNCIL_BODY, newBody: { ...COUNCIL_BODY.newBody, rule: 'veto', members: 'parties' } });
    expect(veto.newBody).toMatchObject({ rule: 'majority_cast', members: 'parties' });
    expect(veto.newBody!.delayParameter).toBeUndefined();
    // Read leniently: objects where text is meant, the delay named by its label (live eval).
    const loose = councilDraft(world, { ...COUNCIL_BODY, newBody: { ...COUNCIL_BODY.newBody, rule: { type: 'suspensive' }, members: { kind: 'per Los' }, size: '200', delayParameter: 'Aufschub bei Einspruch' } });
    expect(loose.newBody).toMatchObject({ rule: 'suspensive', members: 'lot', size: 200, delayParameter: 'vetoMonths' });
    expect(parseRuleDraft({ ...COUNCIL_BODY, label: { name: 'Bürgerrat' }, uncertainty: [1, 2] }, { catalog: ruleCatalog(world) })).toMatchObject({ draft: { label: 'Bürgerrat', uncertainty: '' } });
    const noDelay = councilDraft(world, { ...COUNCIL_BODY, parameters: [COUNCIL_BODY.parameters[0]], routes: [{ label: 'Ein Rat', values: { established: 1 } }], newBody: { ...COUNCIL_BODY.newBody, delayParameter: '' } });
    expect(noDelay.newBody).toBeUndefined();
  });

  it('joins the procedures it names once its rule is in force, after the Bundestag, and draws its members as a cross-section', () => {
    const start = governmentState(3).world!;
    const { draft, grown, world } = withCouncil(start);
    expect(grown.actors[draft.id]).toMatchObject({ kind: 'assembly', displayName: 'Bürgerrat', assembly: { members: 'lot', size: 160 } });
    // Not yet in force: federal laws go as before.
    expect(procedureFor(grown, ABOLISH_RENT_CONTROL)!.stages.some(stage => stage.kind === 'body')).toBe(false);
    const procedure = procedureFor(world, ABOLISH_RENT_CONTROL)!;
    expect(procedure.id).toBe(`federal_law@${draft.id}`);
    expect(procedure.label).toBe('Einspruchsgesetz mit Bürgerrat');
    expect(procedure.stages.map(stage => stage.kind)).toEqual(['coalition', 'cabinet', 'bundestag', 'body', 'bundesrat']);
    expect(procedure.stages[3]).toMatchObject({ rule: 'suspensive', body: draft.id, delay: { institution: draft.id, parameter: 'vetoMonths' } });
    // Not the procedures it does not name: a party statute stays with the party conference.
    expect(procedureFor(world, [{ kind: 'set_parameter', institution: 'office_separation_spd', parameter: 'government', value: 1 }])!.stages.some(stage => stage.kind === 'body')).toBe(false);
    // 160 seats shared among the voter segments by their weight.
    const seats = assemblySeats(world, world.actors[draft.id]);
    expect(Object.values(seats).reduce((sum, value) => sum + value, 0)).toBe(160);
    const segments = Object.values(world.actors).filter(actor => actor.kind === 'voter_segment');
    const total = segments.reduce((sum, segment) => sum + segment.weight, 0);
    for (const segment of segments) expect(Math.abs(seats[segment.id] - 160 * segment.weight / total)).toBeLessThan(1);
  });

  it('delays what the population rejects and lets through what it wants: an objection holds the next stage for the months the rule sets (multi-round)', () => {
    const start = governmentState(3).world!;
    const { draft, world } = withCouncil(start);
    // Abolishing rent control: the council objects, the Bundesrat waits six months.
    const before = placed(start, ABOLISH_RENT_CONTROL, 'bundesrat');
    const after = placed(world, ABOLISH_RENT_CONTROL, 'body');
    const without = decided(before.world);
    const delayed = decided(after.world);
    const record = delayed.world.proposals!.find(entry => entry.id === 'bill')!.record.find(entry => entry.kind === 'body')!;
    expect(record).toMatchObject({ passed: true, delay: 6 });
    expect(record.note).toMatch(/^Bürgerrat erhebt Einspruch \(\d+ zu \d+ Stimmen\): Das Verfahren ruht 6 Monate, dann geht es weiter\.$/);
    expect(delayed.world.log.some(entry => entry.kind === 'decision' && entry.title === 'Bürgerrat: Einspruch gegen „Mietrecht“')).toBe(true);
    expect(delayed.round - without.round).toBeGreaterThanOrEqual(6);
    // The veto does not stop the bill: the Bundesrat decides after the delay.
    expect(delayed.world.proposals!.find(entry => entry.id === 'bill')!.record.some(entry => entry.kind === 'bundesrat')).toBe(true);
    // Strict rent control: no objection, only the council's month.
    const wanted = decided(placed(world, STRICT_RENT_CONTROL, 'body').world);
    const plain = decided(placed(start, STRICT_RENT_CONTROL, 'bundesrat').world);
    expect(wanted.world.proposals!.find(entry => entry.id === 'bill')!.record.find(entry => entry.kind === 'body')!.delay).toBeUndefined();
    expect(wanted.round - plain.round).toBeLessThanOrEqual(draft.newBody!.months);
    expect(Object.values(delayed.world.variables).every(Number.isFinite)).toBe(true);
  });

  it('keeps a bill on the procedure it was introduced with; a council with a full veto stops what it rejects', () => {
    const start = governmentState(3).world!;
    const pending = placed(start, ABOLISH_RENT_CONTROL, 'bundesrat');
    const draft = councilDraft(start);
    const grown = extendWorld(pending.world, draft, 'Ein ausgeloster Bürgerrat', PROVENANCE);
    const inForce = enactChanges(grown, [{ kind: 'set_parameter', institution: draft.id, parameter: 'established', value: 1 }], { id: 'council', title: 'Bürgerrat' }).world;
    expect(inForce.proposals!.find(entry => entry.id === 'bill')!.procedure).toBe('federal_law');

    const { world } = withCouncil(start, { ...COUNCIL_BODY, newBody: { ...COUNCIL_BODY.newBody, rule: 'veto' } });
    const stopped = decided(placed(world, ABOLISH_RENT_CONTROL, 'body').world).world.proposals!.find(entry => entry.id === 'bill')!;
    expect(stopped.status).toBe('failed');
    expect(stopped.record.at(-1)).toMatchObject({ kind: 'body', passed: false });
  });
});
