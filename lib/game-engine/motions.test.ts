// @vitest-environment node
import { beforeAll, describe, expect, it } from 'vitest';
import type { Proposal, World, WorldChange } from '@/lib/types/world';
import { governmentState } from './test-helpers';
import { formWithoutPlayer } from './formation';
import { applyActs, stepWorld } from './world/engine';
import { decideStage, draftProposal } from './world/legislation';
import { motionView, pendingMotions } from './motions';

const toElection = (world: World): World => {
  const round = world.meta.electionRound!;
  let current = world;
  while (current.meta.round < round) current = stepWorld(current);
  return current;
};

/** Lower basic income support: a consent law (the Jobcenter run by Länder and municipalities), drafted by the government. */
const TAX_CUT: WorldChange[] = [{ kind: 'set_parameter', institution: 'basic_income_support', parameter: 'generosity', value: 0.4 }];
/** More generous basic income support: a consent law the SPD would carry on its own judgement. */
const RAISE: WorldChange[] = [{ kind: 'set_parameter', institution: 'basic_income_support', parameter: 'generosity', value: 0.6 }];
/** More defence spending: an objection law, which the Länder can only delay. */
const DEFENCE: WorldChange[] = [{ kind: 'set_parameter', institution: 'defence_budget', parameter: 'pctGdp', value: 2.5 }];
/** A tax whose whole revenue goes to the Länder (Art. 106 Abs. 2 GG). */
const WEALTH_TAX: WorldChange[] = [{ kind: 'set_parameter', institution: 'wealth_tax', parameter: 'ratePct', value: 1 }];

let opposition: World;
beforeAll(() => { opposition = formWithoutPlayer(toElection(governmentState(2, 42).world!)); });

function atBundesrat(world: World, changes: WorldChange[] = TAX_CUT, title = 'Bürgergeldreform der Regierung'): { world: World; proposal: Proposal } {
  const author = world.meta.governingParties[0];
  const draft = draftProposal(world, author, changes, title)!;
  const stage = world.procedures![draft.procedure].stages.findIndex(entry => entry.kind === 'bundesrat');
  const proposal: Proposal = { ...draft, id: 'gov-bill', sourceLogId: 'gov-bill', stage, stageStartedRound: world.meta.round };
  return { world: { ...world, proposals: [...(world.proposals ?? []), proposal] }, proposal };
}

describe('the SPD in opposition through the Länder it governs (vision 4.2: opposition is a full role)', () => {
  it('lets the leadership\'s line bind the SPD in Land governments: a Land whose coalition disagrees abstains', () => {
    const { world, proposal } = atBundesrat(opposition);
    expect(world.procedures![proposal.procedure].stages[proposal.stage].rule).toBe('consent');
    const spdLands = Object.values(world.actors).filter(actor => actor.kind === 'land_government' && (actor.government ?? []).includes('SPD'));
    expect(spdLands.length).toBeGreaterThan(0);
    const yes = decideStage(world, { ...proposal, lines: { SPD: 'yes' } });
    const no = decideStage(world, { ...proposal, lines: { SPD: 'no' } });
    for (const land of spdLands) {
      expect(no.votes!.byActor[land.id].vote).not.toBe('yes');
      if (land.government!.length === 1) expect(no.votes!.byActor[land.id].vote).toBe('no');
    }
    expect(no.votes!.yes).toBeLessThan(yes.votes!.yes);
    expect(no.votes!.yes).toBeLessThanOrEqual(yes.votes!.yes - Math.min(...spdLands.map(land => land.weight)));
  });

  it('puts the government\'s bill at the Bundesrat on the SPD\'s card, with today\'s outcome for each line', () => {
    const { world, proposal } = atBundesrat(opposition);
    expect(pendingMotions(world).map(entry => entry.id)).toContain(proposal.id);
    const view = motionView(world, proposal);
    expect(view).toMatchObject({ chamber: 'bundesrat', standing: 'free', government: true });
    expect(view.lands.length).toBeGreaterThan(0);
    expect(view.options.map(option => option.label)).toEqual(['Im Bundesrat blockieren', 'Deine Landesregierungen zustimmen lassen', 'Den Ländern überlassen']);
    expect(view.options[0].outcome).toMatch(/^(angenommen|gescheitert) \(\d+ von 69 Stimmen dafür, nötig 35\)$/);
    expect(view.options[0].consequence).toMatch(/merkt sich die Blockade/);
  });

  it('words an objection law as an objection the Bundestag can override, not as consent', () => {
    const { world, proposal } = atBundesrat(opposition, DEFENCE, 'Wehretat der Regierung');
    expect(world.procedures![proposal.procedure].stages[proposal.stage].rule).toBe('objection');
    const view = motionView(world, proposal);
    expect(view.options[0].label).toBe('Einspruch einlegen');
    for (const option of view.options) expect(option.outcome).toMatch(/^(kein Einspruch \(\d+ von 69 Stimmen dagegen, Einspruch ab 35\)|Einspruch \(\d+ von 69 Stimmen dagegen\), der Bundestag kann ihn (nicht )?zurückweisen|Einspruch \(\d+ von 69 Stimmen dagegen\), vom Bundestag zurückgewiesen)$/);
    expect(view.options[0].consequence).toMatch(/merkt sich den Einspruch/);
    expect(view.options[0].consequence).toMatch(/einen Einspruch kann der Bundestag mit absoluter Mehrheit zurückweisen/);
  });

  it('leaves a memory of the blockade with the government when the line stops its bill (multi-round)', () => {
    const { world, proposal } = atBundesrat(opposition);
    const lined = applyActs(world, 'SPD', [{ kind: 'line', proposal: proposal.id, vote: 'no' }], { id: 'line:gov-bill', title: 'Blockade' }).world;
    // In this world the SPD sits in most Land governments after the Landtag elections: its line stops the bill.
    expect(decideStage(lined, lined.proposals!.find(entry => entry.id === proposal.id)!).passed).toBe(false);
    let next = lined;
    for (let month = 0; month < 3 && next.proposals!.find(entry => entry.id === proposal.id)!.status === 'pending'; month++) next = stepWorld(next);
    expect(next.proposals!.find(entry => entry.id === proposal.id)!.status).toBe('failed');
    expect(next.actors[proposal.author].memory.some(entry => entry.from === 'SPD' && entry.note === 'Die SPD blockiert „Bürgergeldreform der Regierung“ im Bundesrat')).toBe(true);
    // A blockade is news about the SPD; outlets that want the bill are the harshest.
    const story = next.narratives.find(narrative => narrative.id.startsWith(`blockade:${proposal.id}:`))!;
    expect(story).toMatchObject({ subject: 'SPD', frame: 'conflict', title: 'SPD blockiert im Bundesrat: Bürgergeldreform der Regierung' });
  });

  it('sends a refused bill to the mediation committee once: a weaker compromise, and the SPD decides again (Art. 77 GG, multi-round)', () => {
    // A bill the SPD's Länder would carry on their own judgement, blocked by the leadership's line.
    const { world, proposal } = atBundesrat(opposition, RAISE, 'Bürgergeldreform der Regierung');
    expect(decideStage(world, proposal).passed).toBe(true);
    const lined = applyActs(world, 'SPD', [{ kind: 'line', proposal: proposal.id, vote: 'no' }], { id: 'line:gov-bill', title: 'Blockade' }).world;
    const find = (current: World) => current.proposals!.find(entry => entry.id === proposal.id)!;
    let next = lined;
    for (let month = 0; month < 3 && !find(next).mediated; month++) next = stepWorld(next);
    const compromise = find(next);
    expect(compromise).toMatchObject({ status: 'pending', title: 'Bürgergeldreform der Regierung (Vermittlungsausschuss)', stage: proposal.stage });
    expect(compromise.lines).toBeUndefined();
    expect(compromise.mediated!.scale).toBeLessThan(1);
    // Weaker than the refused bill: the generosity rises by less.
    const value = (entry: Proposal) => (entry.changes[0] as Extract<WorldChange, { kind: 'set_parameter' }>).value;
    expect(value(compromise)).toBeLessThan(value(proposal));
    expect(value(compromise)).toBeGreaterThan(0.5);
    expect(next.log.some(entry => entry.kind === 'decision' && entry.title === 'Vermittlungsausschuss: Kompromiss zu „Bürgergeldreform der Regierung“')).toBe(true);
    expect(pendingMotions(next).map(entry => entry.id)).toContain(proposal.id);
    // Blocked again, it fails for good: there is no second mediation.
    let again = applyActs(next, 'SPD', [{ kind: 'line', proposal: proposal.id, vote: 'no' }], { id: 'line:again', title: 'Erneut blockiert' }).world;
    for (let month = 0; month < 3 && find(again).status === 'pending'; month++) again = stepWorld(again);
    expect(find(again).status).toBe('failed');
    // Left to the Länder, the compromise passes the Bundesrat.
    let accepted = next;
    for (let month = 0; month < 3 && find(accepted).status === 'pending' && find(accepted).stage === proposal.stage; month++) accepted = stepWorld(accepted);
    expect(find(accepted).record.at(-1)).toMatchObject({ kind: 'bundesrat', passed: true });
  });

  it('lets the Länder put their revenue before the party\'s line: no blockade of a tax that fills their budgets', () => {
    const { world, proposal } = atBundesrat(opposition, WEALTH_TAX, 'Vermögensteuer der Regierung');
    const no = decideStage(world, { ...proposal, lines: { SPD: 'no' } });
    const reasons = Object.values(no.votes!.byActor).map(vote => vote.reason).join(' ');
    expect(reasons).toMatch(/Landesinteresse vor Parteilinie \(Mehreinnahmen der Länder [\d,]+ Mrd\. € pro Jahr\)/);
    expect(reasons).not.toMatch(/SPD: Linie der Bundespartei: Ablehnung/);
  });
});

describe('an opposition motion while the player governs (audit, December 15: every option names its gain and its price)', () => {
  it('says who stays calm with a yes or a free vote, and that the coalition holds with a no', () => {
    const world = governmentState(2, 42).world!;
    const draft = draftProposal(world, 'LINKE', [{ kind: 'set_parameter', institution: 'wealth_tax', parameter: 'ratePct', value: 1.5 }], 'Antrag der Linken: Vermögensteuer')!;
    const stage = world.procedures![draft.procedure].stages.findIndex(entry => entry.kind === 'bundestag');
    const proposal: Proposal = { ...draft, id: 'linke-motion', sourceLogId: 'linke-motion', stage, stageStartedRound: world.meta.round };
    const view = motionView({ ...world, proposals: [...(world.proposals ?? []), proposal] }, proposal);
    const [no, yes, free] = view.options;
    expect(no.consequence).toMatch(/sich das Nein; die Koalition bleibt geschlossen\./);
    expect(yes.consequence).toMatch(/bleib(t|en) ruhig; die CDU\/CSU nimmt die wechselnde Mehrheit übel/);
    expect(free.consequence).toMatch(/bleib(t|en) ruhig; die CDU\/CSU nimmt es übel/);
    // The outcome is the same either way: the card says the line decides whom the player annoys.
    expect(view.options.every(option => !option.passes)).toBe(true);
  });
});
