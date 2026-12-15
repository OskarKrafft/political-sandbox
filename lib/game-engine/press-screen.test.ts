import { describe, expect, it } from 'vitest';
import type { World } from '@/lib/types/world';
import { governmentState } from './test-helpers';
import { stepWorld } from './world/engine';
import { answerCounterpart, answerLine, assign, assignmentBlockReason } from './world/people';
import { adviserNote, interviewQuestions, lineOfTheWeek, mediaClimate, ownAppearances, pressItems, pressTopics, tvSlot } from './press-screen';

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
