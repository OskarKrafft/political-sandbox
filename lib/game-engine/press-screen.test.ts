import { describe, expect, it } from 'vitest';
import type { World } from '@/lib/types/world';
import { governmentState } from './test-helpers';
import { applyActs, stepWorld } from './world/engine';
import { answerCounterpart, answerLine, assign, assignmentBlockReason, billIssue } from './world/people';
import { GameLoop } from './GameLoop';
import { adviserNote, interviewQuestions, lineOfTheWeek, mediaClimate, ownAppearances, pressItems, pressTopics, responders, statementLines, tryStatement, tvSlot, usersSplit } from './press-screen';
import { quickGovernment } from './quick-start';
import { makeNarrative } from './world/engine';

const chairOf = (world: World) => Object.values(world.people!.offices).find(office => office.kind === 'party_chair')!.holder!;
const secretaryOf = (world: World) => Object.values(world.people!.offices).find(office => office.kind === 'general_secretary')!.holder!;

describe('the press screen (concept art round 5)', () => {
  it('measures the coverage by issue and reads every outlet towards the player, from the stories the world computed', () => {
    const world = stepWorld(governmentState(2, 4).world!);
    const topics = pressTopics(world);
    expect(topics.length).toBeGreaterThan(0);
    expect(topics.reduce((sum, topic) => sum + topic.share, 0)).toBeLessThanOrEqual(1.0001);
    const items = pressItems(world);
    for (const item of items) {
      expect(item.readings.length).toBeGreaterThan(0);
      // The lead outlet is the loudest reading either way.
      expect(Math.abs(item.lead.tone)).toBe(Math.max(...item.readings.map(reading => Math.abs(reading.tone))));
    }
    expect(mediaClimate(world).map(outlet => outlet.id).sort()).toEqual(['bild', 'faz', 'oer', 'social', 'taz']);
  });

  it('tries a statement as the engine will make it: the same tones and headlines, and the world stays as it is', () => {
    const world = stepWorld(governmentState(2, 4).world!);
    const issue = pressItems(world).find(item => item.issue && responders(world, item.issue).voice)!.issue!;
    const person = responders(world, issue).voice!.person.id;
    const before = JSON.stringify(world);
    const lines = statementLines(world, issue);
    expect(lines.map(line => line.line)).toEqual(['bridge', 'course', 'sharpen']);
    const heard = lines.map(({ line }) => {
      const echo = tryStatement(world, person, issue, line)!;
      const said = pressItems(assign(world, person, { kind: 'statement', issue, line }), [], 99).find(item => item.own && item.issue === issue && item.title.includes('Erklärung'))!;
      expect(echo).toEqual(said.readings);
      return echo.find(reading => reading.id === 'oer')!.headline;
    });
    expect(heard[0]).toContain('Kompromiss');
    expect(heard[2]).toMatch(/ nach$/);
    expect(new Set(heard).size).toBe(3);
    expect(JSON.stringify(world)).toBe(before);
    // Whoever has no slot left cannot try one either.
    let busy = world;
    for (let turn = 0; turn < 5; turn++) busy = assign(busy, person, { kind: 'statement', issue, line: 'course' });
    expect(tryStatement(busy, person, issue, 'sharpen')).toBeNull();
  });

  it('says which users cheer and which rage when social media are split, largest group first (G55, December 22, 2026)', () => {
    const world = governmentState(2, 4).world!;
    const story = (issue: string, step: number) => {
      const from = world.variables[`policy.${issue}`];
      return makeNarrative(world, { id: `test:${issue}`, round: world.meta.round, title: 'Test', issue, subject: 'government', frame: 'achievement', stance: from + step, from, channel: 'press', intensity: 0.8 });
    };
    // A pension cut: the young, who pay for it, cheer; those who will need a pension most rage.
    expect(usersSplit(world, story('pensions_social', -0.1))).toBe('Soziale Medien: Junge Erwachsene begeistert, Prekär Beschäftigte & Geringverdienende empört.');
    // A tax rise for more spending: almost every user cheers, no split to name.
    expect(usersSplit(world, story('budget_taxes', 0.1))).toBe('');
    // A story without a stance, and a save from before, have none.
    expect(usersSplit(world, { issue: null, stance: null, frame: 'accountability' })).toBe('');
    const old = structuredClone(world);
    delete old.actors.social.traits.userVoice;
    expect(usersSplit(old, story('pensions_social', -0.1))).toBe('');
    // The press screen carries it with the story.
    const shown = pressItems({ ...world, narratives: [story('pensions_social', -0.1)] });
    expect(shown[0].users).toBe(usersSplit(world, story('pensions_social', -0.1)));
  });

  it('folds the groups\' campaigns on one bill into one story, read as their attention-weighted mean (second audit)', () => {
    const tabled = applyActs(governmentState(2, 4).world!, 'LINKE', [{ kind: 'propose', changes: [{ kind: 'set_parameter', institution: 'wealth_tax', parameter: 'ratePct', value: 1 }], title: 'Vermögensteuer der Linken' }], { id: 'linke-wealth', title: 'Vermögensteuer der Linken' }).world;
    const world = stepWorld(tabled);
    const campaigns = world.narratives.filter(story => story.id.startsWith('campaign:') && story.title.endsWith('„Vermögensteuer der Linken“'));
    expect(campaigns.length).toBeGreaterThan(1);
    const items = pressItems(world, [], 20).filter(item => item.id.startsWith('campaign:') && item.title.includes('„Vermögensteuer der Linken“'));
    expect(items).toHaveLength(1);
    expect(items[0].title).toMatch(/^Verbände zu „Vermögensteuer der Linken“: (dafür .+, dagegen .+|dafür .+|dagegen .+)$/);
    expect(items[0]).toMatchObject({ subject: 'LINKE', about: 'other' });
    // The papers say what the groups do; who is for and who against stays as the detail.
    expect(items[0].fact).toMatch(/^Verbände (streiten über|machen mobil für|laufen Sturm gegen) „Vermögensteuer der Linken“$/);
    expect(items[0].sides).toMatch(/^(Dafür|Dagegen) /);
    const weight = campaigns.reduce((sum, story) => sum + story.intensity, 0);
    const bild = campaigns.reduce((sum, story) => sum + story.intensity * story.tones.bild, 0) / weight;
    expect(items[0].readings.find(reading => reading.id === 'bild')!.tone).toBeCloseTo(bild, 2);
  });

  it('shows one message on several issues once, carried by its loudest issue', () => {
    const world = stepWorld(governmentState(2, 4).world!);
    const round = world.meta.round;
    const story = (issue: string, intensity: number) => ({ id: `test:${issue}`, round, title: 'Parteitag fordert ein sichtbares Profil', issue, subject: 'SPD', frame: 'profile' as const, stance: 0.6, channel: 'party' as const, intensity, tones: { bild: 0.4, taz: 0.9, faz: -0.2, oer: 0.3, social: 0.2 } });
    const items = pressItems({ ...world, narratives: [...world.narratives, story('housing', 0.3), story('labour', 0.5), story('pensions_social', 0.4)] }, [], 20);
    const profile = items.filter(item => item.title === 'Parteitag fordert ein sichtbares Profil');
    expect(profile).toHaveLength(1);
    expect(profile[0].issue).toBe('labour');
  });

  it('a story is answered by the minister in charge of its issue, not by one who merely shares the field (December 22, 2026)', () => {
    const world = quickGovernment(42).world!;
    const holder = (ministry: string) => Object.values(world.people!.offices).find(office => office.kind === 'minister' && office.ministry === ministry)?.holder;
    for (const [issue, ministry] of [['housing', 'Wohnen'], ['labour', 'Arbeit & Soziales'], ['pensions_social', 'Arbeit & Soziales'], ['democracy_society', 'Bildung'], ['infrastructure', 'Verkehr']] as const) {
      expect(world.issues[issue].ministry).toBe(ministry);
      const { expert } = responders(world, issue);
      expect(expert?.person.id, issue).toBe(holder(ministry));
      expect(expert?.role).toBe(ministry);
    }
    // Without the ministry in charge, a minister of the same field answers (climate belongs to the economy ministry, a partner's).
    expect(responders(world, 'climate_energy').expert?.role).toBe('Verkehr');
  });

  it('lines differ: a bridge moves towards the partner, a sharpened answer away from it', () => {
    const world = governmentState(2, 4).world!;
    const partner = answerCounterpart(world)!;
    expect(partner).toBeTruthy();
    const issue = 'housing';
    const own = world.actors[world.meta.player].preferences.ideal[issue];
    const other = world.actors[partner].preferences.ideal[issue];
    const course = answerLine(world, { issue, line: 'course' });
    const bridge = answerLine(world, { issue, line: 'bridge' });
    const sharpen = answerLine(world, { issue, line: 'sharpen' });
    expect(course.stance).toBe(own);
    expect(Math.abs(bridge.stance - other)).toBeLessThan(Math.abs(own - other));
    expect(Math.abs(sharpen.stance - other)).toBeGreaterThan(Math.abs(own - other));
    expect([course.frame, bridge.frame, sharpen.frame]).toEqual(['profile', 'unity', 'mobilisation']);
  });

  it('an interview takes the TV slot, sends one message per answer and is replayed from the log', () => {
    const world = governmentState(2, 4).world!;
    const chair = chairOf(world);
    const questions = interviewQuestions(world, chair);
    expect(questions.length).toBe(3);
    expect(new Set(questions.map(question => question.issue)).size).toBe(3);
    expect(questions[0].options.map(option => option.line)).toEqual(['course', 'bridge', 'sharpen']);
    expect(adviserNote(world, chair, questions[0]).by?.id).not.toBe(chair);

    const answers = questions.map((question, index) => ({ issue: question.issue, line: question.options[index % 3].line }));
    const before = world.narratives.length;
    const after = assign(world, chair, { kind: 'appearance', issue: answers[0].issue, answers });
    const stories = after.narratives.slice(before);
    expect(stories.map(story => story.issue)).toEqual(answers.map(answer => answer.issue));
    expect(stories.every(story => story.channel === 'tv' && story.subject === world.meta.player)).toBe(true);
    // Later answers reach less far than the first.
    expect(stories[2].intensity).toBeLessThanOrEqual(stories[0].intensity);
    expect(after.people!.assignments.at(-1)!.outcome).toMatch(/Fragen zu/);
    expect(tvSlot(after).usedBy).toBe(after.people!.persons[chair].name);
    // The slot is gone for the month; a statement still works.
    const secretary = secretaryOf(after);
    expect(assignmentBlockReason(after, secretary, { kind: 'appearance', issue: 'housing' })).toMatch(/Sendeplätze/);
    expect(assignmentBlockReason(after, secretary, { kind: 'statement', issue: 'housing', line: 'bridge' })).toBeNull();
    const stated = assign(after, secretary, { kind: 'statement', issue: 'housing', line: 'bridge' });
    expect(stated.narratives.at(-1)!.channel).toBe('press');
    expect(stated.narratives.at(-1)!.frame).toBe('unity');
    expect(ownAppearances(stated).length).toBe(2);
    expect(lineOfTheWeek(stated)).not.toBeNull();
    // Invalid answers are refused.
    expect(assignmentBlockReason(world, chair, { kind: 'appearance', issue: 'housing', answers: [] })).toMatch(/Antworten/);
    expect(assignmentBlockReason(world, chair, { kind: 'appearance', issue: 'housing', answers: [{ issue: 'nope', line: 'course' }] })).toMatch(/Thema/);
  });

  it('stands by the player\'s own bill: on its issue every answer starts from where the bill takes the course (screen audit 2)', () => {
    const state = new GameLoop().introduceBill(governmentState(3, 4), { changes: [{ institution: 'spending_restraint', parameter: 'cutsBn', value: 20 }] });
    let world = state.world!;
    const player = world.meta.player;
    const bill = (world.proposals ?? []).find(proposal => proposal.status === 'pending' && proposal.author === player)!;
    expect(bill).toBeTruthy();
    expect(billIssue(world, bill)).toBe('budget_taxes');
    // The bill cuts: the course it stands for lies below today's, while the party's ideal lies above.
    const today = world.variables['policy.budget_taxes'];
    const course = answerLine(world, { issue: 'budget_taxes', line: 'course' });
    expect(course.bill).toMatchObject({ proposal: bill.id, direction: -1 });
    expect(course.stance).toBeLessThan(today);
    expect(world.actors[player].preferences.ideal.budget_taxes).toBeGreaterThan(today);
    // The interview asks about the bill, and holding course means standing by it, in the direction it moves.
    const chair = chairOf(world);
    const question = interviewQuestions(world, chair).find(entry => entry.issue === 'budget_taxes')!;
    expect(question.lead).toContain(bill.title);
    const stand = question.options.find(option => option.line === 'course')!;
    expect(stand).toMatchObject({ title: 'Zum Gesetz stehen', short: 'Gesetz', stance: course.stance });
    expect(stand.quote).toBe(`Zu ‚${bill.title}‘ stehen wir: Bei Steuern und Haushalt geht es damit Richtung Steuersenkungen und Konsolidierung.`);
    // A bridge and a sharpening start from the bill too: towards the partner, or away from it.
    const other = world.actors[answerCounterpart(world)!].preferences.ideal.budget_taxes;
    const bridge = answerLine(world, { issue: 'budget_taxes', line: 'bridge' });
    const sharpen = answerLine(world, { issue: 'budget_taxes', line: 'sharpen' });
    expect(Math.abs(bridge.stance - other)).toBeLessThan(Math.abs(course.stance - other));
    expect(Math.abs(sharpen.stance - other)).toBeGreaterThan(Math.abs(course.stance - other));
    // Other issues keep the party's platform.
    expect(answerLine(world, { issue: 'housing', line: 'course' })).toMatchObject({ stance: world.actors[player].preferences.ideal.housing, bill: null });

    // On air, the answer says what the bill announced when it was introduced (`billActs`): the party's profile on the
    // issue stays with the bill instead of being pulled back toward the platform, and the outcome says so.
    const profile = `profile.${player}.budget_taxes`;
    world = assign(world, chair, { kind: 'appearance', issue: 'budget_taxes', answers: [{ issue: 'budget_taxes', line: 'course' }] });
    expect(world.narratives.at(-1)!.stance).toBeCloseTo(course.stance, 9);
    expect(world.variables[profile]).toBeCloseTo(course.stance, 9);
    expect(world.people!.assignments.at(-1)!.outcome).toMatch(/zum eigenen Gesetz gestanden/);
    // Months later the line follows the bill only while it is still in the procedure.
    for (let month = 0; month < 4; month++) world = stepWorld(world);
    const later = answerLine(world, { issue: 'budget_taxes', line: 'course' });
    const pending = world.proposals?.find(proposal => proposal.id === bill.id)?.status === 'pending';
    expect(later.bill?.proposal ?? null).toBe(pending ? bill.id : null);
    if (!pending) expect(later.stance).toBe(world.actors[player].preferences.ideal.budget_taxes);
  });

  it('runs on for several months after an interview (the slot frees up again, the stories fade)', () => {
    let world = governmentState(2, 4).world!;
    const chair = chairOf(world);
    const questions = interviewQuestions(world, chair);
    world = assign(world, chair, { kind: 'appearance', issue: questions[0].issue, answers: questions.map(question => ({ issue: question.issue, line: 'bridge' as const })) });
    const id = world.narratives.at(-1)!.id;
    const first = world.narratives.at(-1)!.intensity;
    for (let month = 0; month < 3; month++) world = stepWorld(world);
    expect(tvSlot(world).usedBy).toBeNull();
    const faded = world.narratives.find(story => story.id === id);
    expect(faded ? faded.intensity : 0).toBeLessThan(first);
    expect(interviewQuestions(world, chairOf(world)).length).toBe(3);
  });
});
