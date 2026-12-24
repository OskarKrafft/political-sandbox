// @vitest-environment node
/**
 * L10, T5, first part: the mechanisms of T1–T4 outside housing (G60). A right
 * to take part at work changes who organises where, employers fight it with
 * the same campaigns as landlords, and what follows for a later labour bill is
 * computed, not written. The rule smith's own rules carry such a right too.
 */
import { describe, expect, it } from 'vitest';
import type { World, WorldChange } from '@/lib/types/world';
import { scenario2025 } from '@/lib/game-data/scenario-2025';
import { governmentState } from '../test-helpers';
import { applyActs, createWorld, enactChanges, setAssumption, stepWorld } from './engine';
import { rebuildWorld } from './counterfactual';
import { latestExplanation } from './explain';
import { coalitionAssessment, changeImpact, oppositionAssessment, draftProposal, expectedCampaigns, previewEveryStage } from './legislation';
import { whatChanged } from './attempts';
import { checkRuleDraft, describeRule, extendWorld, ruleCatalog, ruleRoutes } from './extensions';
import { parseRuleDraft } from '@/lib/modules/rule-smith';
import { withoutLaw } from '../without-law';

const set = (institution: string, parameter: string, value: number): WorldChange => ({ kind: 'set_parameter', institution, parameter, value });
const MORE = set('works_councils', 'say', 0.9);
const LESS = set('works_councils', 'say', 0.1);
const base = (seed = 4): World => governmentState(2, seed).world!;
const enact = (world: World, ...changes: WorldChange[]) => enactChanges(world, changes, { id: `law:${world.meta.round}`, title: 'Gesetz' }).world;
const months = (world: World, count: number, each?: (world: World) => void): World => {
  let next = world;
  for (let i = 0; i < count; i++) { next = stepWorld(next); each?.(next); }
  return next;
};
const introduce = (world: World, title: string, ...changes: WorldChange[]) => applyActs(world, 'SPD', [{ kind: 'propose', changes, title }], { id: title, title }).world;
const members = (world: World, group = 'gewerkschaften') => world.variables[`organisation.members.${group}`];
const focus = (world: World, group = 'gewerkschaften') => world.variables[`organisation.focus.${group}`];
const stances = (world: World, ...changes: WorldChange[]) => Object.fromEntries(expectedCampaigns(world, changes, 'SPD').map(entry => [entry.group, entry.stance]));
/** Whether the coalition committee would let the SPD's bill through now. */
const expectedAtCommittee = (world: World, change: WorldChange) => previewEveryStage(world, draftProposal(world, 'SPD', [change], 'Entwurf')!).every(stage => stage.passed);
/** The same game under an earlier version of the model. */
const earlier = (model: number): World => createWorld(scenario2025('SPD'), { ...structuredClone(base().meta.start!), model });

describe('a right to take part at work (L10, T5)', () => {
  it('at today’s rules nobody joins or leaves because of it', () => {
    // Laws the unions fight over still move members; the right itself, as old as the game, does not, whatever it is taken to do.
    const world = months(base(), 12, now => expect(latestExplanation(now, 'organisation.members.gewerkschaften')?.drivers.some(driver => driver.id === 'say') ?? false).toBe(false));
    expect(members(world)).toBe(members(months(setAssumption(base(), 'workplace_say', 'strong'), 12)));
    expect(focus(world)).toBe(0);
  });

  it('multi-round: more of it lets the unions grow, less of it shrinks them, and the unions choose where they recruit', () => {
    const more = months(enact(base(), MORE), 48);
    const less = months(enact(base(), LESS), 48);
    const as = months(base(), 48);
    expect(members(more)).toBeGreaterThan(1.02 * members(as));
    expect(members(less)).toBeLessThan(0.98 * members(as));
    expect(focus(more)).toBeGreaterThan(0.3);
    expect(focus(less)).toBe(0);
    const story = latestExplanation(more, 'organisation.members.gewerkschaften')!;
    expect(story.drivers.find(driver => driver.id === 'say')?.label).toMatch(/Betriebsr/);
    expect(more.log.some(entry => entry.kind === 'decision' && entry.actor === 'gewerkschaften' && /Betriebsrat/.test(entry.title))).toBe(true);
  }, 60_000);

  it('what it does for the unions is contested: nothing, a lot, or the opposite', () => {
    const grown = (option: string) => members(months(enact(setAssumption(base(), 'workplace_say', option), MORE), 48));
    expect(grown('replaces')).toBeLessThan(grown('none'));
    expect(grown('none')).toBeLessThan(grown('partly'));
    expect(grown('strong')).toBeGreaterThan(grown('partly'));
  }, 60_000);

  it('unions and employers fight over it on opposite sides, as the preview says', () => {
    const start = base();
    expect(stances(start, MORE)).toEqual({ gewerkschaften: 'for', wirtschaftsverbaende: 'against' });
    expect(stances(start, LESS)).toEqual({ gewerkschaften: 'against', wirtschaftsverbaende: 'for' });
    expect(stances(start, set('works_councils', 'say', 0.45))).toEqual({});
    const foreseen = expectedCampaigns(start, [MORE], 'SPD');
    const bill = stepWorld(introduce(start, 'Betriebsräte', MORE)).proposals!.find(proposal => proposal.title === 'Betriebsräte')!;
    expect(bill.campaigns!.map(({ actor, stance, strength }) => ({ actor, stance, strength }))).toEqual(foreseen.map(({ group, stance, strength }) => ({ actor: group, stance, strength })));
  });

  it('a later campaign on wages is stronger for it, on the unions’ side only', () => {
    const wage = set('minimum_wage', 'hourlyEur', 15);
    const strength = (world: World, group: string) => expectedCampaigns(world, [wage], 'SPD').find(entry => entry.group === group)?.strength ?? 0;
    const before = months(base(), 48);
    const after = months(enact(base(), MORE), 48);
    expect(strength(after, 'gewerkschaften')).toBeGreaterThan(strength(before, 'gewerkschaften'));
    expect(strength(after, 'wirtschaftsverbaende')).toBeCloseTo(strength(before, 'wirtschaftsverbaende'), 6);
  }, 60_000);
});

describe('a later labour bill (L10, T5)', () => {
  it('multi-round: the comparison says what the law did to it, and more or less say at work pull the partner’s judgement in different directions', () => {
    const wage = set('minimum_wage', 'hourlyEur', 18);
    const play = (say: number) => {
      const world = months(introduce(introduce(base(), 'Mitbestimmung', set('works_councils', 'say', say)), 'Mindestlohn', wage), 32);
      const bill = (title: string) => world.proposals!.filter(proposal => proposal.title === title).at(-1)!;
      expect(bill('Mitbestimmung').status).toBe('enacted');
      expect(bill('Mindestlohn').status).toBe('failed');
      expect(whatChanged(world, bill('Mindestlohn'))!.decider!.id).toBe('CDU');
      const answer = withoutLaw(world, bill('Mindestlohn').id, bill('Mitbestimmung').id)!;
      expect(answer.text).toMatch(/^Ohne „Mitbestimmung“/);
      expect(answer.passes).toBe(expectedAtCommittee(world, wage));
      return { world, answer };
    };
    const more = play(0.7);
    const less = play(0.1);
    // Each group that lost gains members by it; the unions shrink or grow by the right itself.
    expect(members(more.world, 'wirtschaftsverbaende')).toBeGreaterThan(members(less.world, 'wirtschaftsverbaende'));
    expect(members(more.world)).toBeGreaterThan(members(less.world));
    // Protection taken away leaves the partner room for a higher wage; protection added does not. Nothing in the bill knows of the other law.
    expect(less.answer.actual).toBeGreaterThan(less.answer.without);
    expect(less.answer.actual).toBeGreaterThan(more.answer.actual);
  }, 60_000);
});

/** A right as the Game Master might draft it: elected councils in care homes, organised by the social associations. */
const CARE = {
  possible: true, label: 'Räte in Pflegeheimen', description: 'Bewohnerinnen, Bewohner und Angehörige wählen Räte, die über Entgelte und Personal mitentscheiden.',
  legalLevel: 'statute', procedure: 'procedure:federal_law', basis: 'Art. 74 Abs. 1 Nr. 7 GG', issue: 'issue:care_health', lag: 12,
  parameters: [{ key: 'rights', label: 'Rechte der Räte', unit: '%', min: 0, max: 100, reference: 0 }],
  positions: [{ issue: 'issue:care_health', parameter: 'rights', perUnit: 0.001 }],
  participation: { parameter: 'rights', group: 'group:sozialverbaende', against: ['group:wirtschaftsverbaende', 'group:unbekannt'], people: 4000, body: 'Pflegeheimräte', place: 'in Heimen mit Rat' },
  routes: [{ label: 'Halbe Rechte', values: { rights: 50 } }],
  uncertainty: 'Wie viele sich beteiligen, ist offen.', sources: ['Heimmitwirkungsverordnung'],
};
const draftFor = (world: World, answer: object = CARE) => {
  const result = parseRuleDraft(answer, { catalog: ruleCatalog(world) });
  if (!result || !('draft' in result)) throw new Error('no draft');
  return result.draft;
};

describe('a right to take part the rule smith drafts (L10, T5)', () => {
  it('enters with people the group can reach, sides, and an assumption the player can change; the card says so', () => {
    const world = base();
    expect(ruleCatalog(world).groups.map(group => group.ref)).toEqual(expect.arrayContaining(['group:gewerkschaften', 'group:sozialverbaende']));
    const draft = draftFor(world);
    expect(draft.participation).toEqual({ parameter: 'rights', people: 4000, group: 'sozialverbaende', against: ['wirtschaftsverbaende'], assumption: draft.id, body: 'Pflegeheimräte', place: 'in Heimen mit Rat' });
    expect(draft.assumption).toMatchObject({ id: draft.id, defaultOption: 'einiges' });
    expect(describeRule(world, draft).organising).toEqual(['Pflegeheimräte: Sich bei den Sozialverbänden zu organisieren wird leichter (je nach Annahme)', 'Boden verlieren: Wirtschaftsverbände']);
    // The world checks the draft again and finds nothing to change.
    expect(checkRuleDraft(world, draft)!.participation).toEqual(draft.participation);
    // For the unions the world has a reading already.
    expect(draftFor(world, { ...CARE, participation: { ...CARE.participation, group: 'Gewerkschaften', people: 90000 } }).participation).toMatchObject({ group: 'gewerkschaften', assumption: 'workplace_say', people: 42000 });
    // Nobody to organise, nobody it applies to: the rule stays, without a right.
    for (const wrong of [{ group: 'group:kegelclub' }, { people: 0 }]) {
      const rest = draftFor(world, { ...CARE, participation: { ...CARE.participation, ...wrong } });
      expect(rest.participation).toBeUndefined();
      expect(rest.notes.join(' ')).toMatch(/Mitspracherecht/);
    }
  });

  it('multi-round: works like a rule of the library, and replays without a model', () => {
    const start = base();
    const adopt = (answer: object) => extendWorld(start, draftFor(start, answer), 'Räte in Pflegeheimen', { model: 'gpt-test', hash: 'abc' });
    const { id } = draftFor(start);
    const [route] = ruleRoutes(draftFor(start));
    const changes = (route as { changes: { institution: string; parameter: string; value: number }[] }).changes.map(change => set(change.institution, change.parameter, change.value));
    expect(stances(adopt(CARE), ...changes)).toEqual({ sozialverbaende: 'for', wirtschaftsverbaende: 'against' });
    // Against the employers the CDU/CSU blocks it; where nobody loses ground by it, it passes.
    const contested = months(introduce(adopt(CARE), 'Heimräte', ...changes), 6);
    expect(contested.proposals!.find(proposal => proposal.title === 'Heimräte')!.status).toBe('failed');
    const grown = adopt({ ...CARE, participation: { ...CARE.participation, against: [] } });
    const played = months(introduce(grown, 'Heimräte', ...changes), 36);
    expect(played.proposals!.find(proposal => proposal.title === 'Heimräte')!.status).toBe('enacted');
    expect(focus(played, 'sozialverbaende')).toBeGreaterThan(0);
    const without = months(introduce(setAssumption(grown, id, 'nichts'), 'Heimräte', ...changes), 36);
    expect(members(played, 'sozialverbaende')).toBeGreaterThan(members(without, 'sozialverbaende'));
    expect(rebuildWorld(JSON.parse(JSON.stringify(played)) as World, scenario2025('SPD'))!.variables).toEqual(played.variables);
  }, 60_000);
});

describe('older games and replay (L10, T5)', () => {
  it('a game begun before has no such rule, and its rebuild is the same', () => {
    const world = earlier(8);
    expect(world.institutions.works_councils).toBeUndefined();
    expect(world.assumptions.workplace_say).toBeUndefined();
    const played = months(world, 6);
    expect(rebuildWorld(played, scenario2025('SPD'))!.variables).toEqual(played.variables);
  });

  it('save, reload and rebuild give the same choices and members', () => {
    const played = months(introduce(base(), 'Betriebsräte', set('works_councils', 'say', 0.6)), 20);
    const reloaded = JSON.parse(JSON.stringify(played)) as World;
    expect(stepWorld(reloaded).variables).toEqual(stepWorld(played).variables);
    expect(rebuildWorld(reloaded, scenario2025('SPD'))!.variables).toEqual(played.variables);
  }, 60_000);
});

describe('parties anticipate the influence a right creates (L10)', () => {
  it('distinguishes a close group from a rival’s, holding the policy fixed', () => {
    const world = base();
    const impact = changeImpact(world, [MORE]);
    const assess = (w: World) => coalitionAssessment(w, 'CDU', 'SPD', impact);
    const reform = assess(world);
    expect(reform.parts.organising).toBeLessThan(0);
    expect(reform.vote.reason).toContain('Gewerkschaften');
    expect(oppositionAssessment(world, 'SPD', impact).parts.organising).toBeGreaterThan(0);
    expect(assess(setAssumption(world, 'workplace_say', 'replaces')).parts.organising).toBeGreaterThan(0);
    for (const neutral of [setAssumption(world, 'membership_power', 'none'), setAssumption(world, 'workplace_say', 'none'), earlier(13)]) {
      const other = assess(neutral);
      expect(other.parts.organising ?? 0).toBe(0);
      expect(other.parts.policy).toBe(reform.parts.policy);
      expect(reform.score - other.score).toBeCloseTo(reform.parts.organising!, 9);
    }
    expect(coalitionAssessment(world, 'CDU', 'SPD', changeImpact(world, [MORE, set('works_councils', 'say', 0.4)])).parts.organising ?? 0).toBe(0);
  });
});
