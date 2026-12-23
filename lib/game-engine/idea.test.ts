// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { GmReading, PartyAction, WorldChange } from '../types/world';
import { GameLoop } from './GameLoop';
import { quickGovernment } from './quick-start';
import { billPath, choose, debrief, debriefNarration, epilogueOf, ideaRoutes, ideaStances, introducePackage, knownReadings, monthNarration, narratedFeed, nextFork, optionBlock, startIdea, stepMonth, withJudgedAhead, withNarration, withWords, type IdeaRun } from './idea';
import { buildBoard, offersFor, officePackages, readingNotes } from './majority';
import { dueJudgements, readingsDue, ruleFirmnessOf } from './game-master';
import { rebuildWorld } from './world/counterfactual';
import { SCENARIO_2025 } from '../game-data/scenario-2025';
import { numbers, splitNumbers, withoutNumbers } from '@/lib/text/model-numbers';
import { recordPersons } from './world/gm-records';
import { partyOptions } from './world/parties';
import { narrationFact } from '../modules/game-master';

const WEALTH_TAX: WorldChange[] = [{ kind: 'set_parameter', institution: 'wealth_tax', parameter: 'ratePct', value: 1 }];
const MINIMUM_WAGE: WorldChange[] = [{ kind: 'set_parameter', institution: 'minimum_wage', parameter: 'hourlyEur', value: 15 }];

/** The autopilot as the screen runs it: months until a fork or the end. */
function autopilot(run: IdeaRun, months = 14): IdeaRun {
  let current = run;
  for (let guard = 0; guard < months && current.outcome === 'running' && !current.fork; guard++) {
    const fork = nextFork(current);
    if (fork) return { ...current, fork };
    current = stepMonth(current);
  }
  return current;
}

/**
 * Plays the wealth tax: as drafted (over the Union's red line nothing is asked
 * before the committee votes), then the cheapest bargain, put to the vote even
 * where the month before warns that it would fail today, to the end.
 */
function playWealthTax(seed = 4): IdeaRun {
  let run = startIdea(quickGovernment(seed), 'Ich möchte die Vermögensteuer wieder einführen.', WEALTH_TAX);
  run = choose(run, 'drafted');
  run = autopilot(run);
  expect(run.fork?.kind).toBe('failed');
  const bargain = run.fork!.options.find(option => option.id.startsWith('bargain'));
  expect(bargain, 'a bargain after the defeat').toBeDefined();
  run = choose(run, bargain!.id);
  run = autopilot(run);
  for (let guard = 0; guard < 3 && run.fork?.kind === 'before'; guard++) run = autopilot(choose(run, 'proceed'));
  return run;
}

describe('the idea mode: one idea through the full world (vision Section 10)', () => {
  it('offers routes computed by the world: as drafted, halfway and a bargain, each with its verdict', () => {
    const run = startIdea(quickGovernment(4), 'Vermögensteuer', WEALTH_TAX);
    expect(run.fork?.kind).toBe('route');
    const routes = ideaRoutes(run.state.world!, WEALTH_TAX);
    expect(routes.map(route => route.id).slice(0, 2)).toEqual(['drafted', 'halfway']);
    expect(routes[0]).toMatchObject({ passes: false, verdict: 'Scheitert nach heutigem Stand im Koalitionsausschuss' });
    const bargain = routes.find(route => route.id.startsWith('bargain'));
    expect(bargain?.passes).toBe(true);
    expect(bargain?.prices?.[0].who).toContain('CDU/CSU');
    // Each route says in one line what it means; a bargain names who gets what, so that no two read the same.
    expect(routes[1].headline).toBe('Vermögensteuer: Steuersatz 0 → 0,5 %');
    expect(bargain?.headline).toMatch(/^Deine Idee (ganz|zur Hälfte), dafür kommst du der CDU\/CSU bei [^→]+ entgegen$/);
    expect(new Set(routes.map(route => route.headline)).size).toBe(routes.length);
    expect(bargain?.details?.length).toBeGreaterThan(1);
    expect(run.fork!.options.map(option => option.id)).toEqual(routes.map(route => route.id));
    // Who is for and against today, by each party's own judgement.
    const stances = ideaStances(run.state.world!, WEALTH_TAX);
    expect(stances.pro.map(entry => entry.party)).toEqual(expect.arrayContaining(['SPD', 'GRUNE', 'LINKE']));
    expect(stances.contra.map(entry => entry.party)).toEqual(expect.arrayContaining(['CDU', 'AFD']));
  });

  it('plays on autopilot, stops at forks, and carries a bargain to the law after a defeat (multi-round)', () => {
    const run = playWealthTax();
    expect(run.outcome).toBe('enacted');
    const bill = run.state.world!.proposals!.find(proposal => proposal.id === run.proposals.at(-1))!;
    expect(bill.status).toBe('enacted');
    expect(run.proposals).toHaveLength(2);
    // The world without the idea has neither bill and keeps the old rule.
    expect(run.baseline.world!.proposals?.some(proposal => run.proposals.includes(proposal.id) && proposal.title === bill.title)).toBe(false);
    expect(run.baseline.world!.institutions.wealth_tax.parameters.ratePct).toBe(0);
    expect(run.state.world!.institutions.wealth_tax.parameters.ratePct).toBeGreaterThan(0);
    // The story: months, the coalition committee's no as Stimmkarten, voices and campaigns, the law.
    const votes = run.feed.filter(item => item.kind === 'vote');
    expect(votes[0]).toMatchObject({ kind: 'vote', passed: false });
    const bundesrat = votes.find(item => item.kind === 'vote' && item.body.startsWith('Bundesrat') && item.passed);
    expect(bundesrat).toBeDefined();
    // The Bundesrat's vote comes with the Länder for the map: each with its government, votes and its own vote.
    expect(bundesrat?.kind === 'vote' && bundesrat.lands?.length).toBe(16);
    expect(bundesrat?.kind === 'vote' && bundesrat.lands?.every(land => land.vote)).toBe(true);
    expect(run.feed.some(item => item.kind === 'person')).toBe(true);
    expect(run.feed.some(item => item.kind === 'group')).toBe(true);
    expect(run.feed.some(item => item.kind === 'step' && item.text.startsWith('Beschlossen'))).toBe(true);
    expect(run.history.length).toBeGreaterThan(3);
    // The debrief: what happened, against the world without it, and why.
    const result = debrief(run);
    expect(result.title).toMatch(/^Beschlossen nach \d+ Monaten$/);
    expect(result.path.every(step => step.state === 'passed')).toBe(true);
    expect(result.lessons[0]).toContain('scheiterte im Koalitionsausschuss');
    expect(result.effects.map(effect => effect.label)).toEqual(['SPD in den Umfragen', 'Zufriedenheit der CDU/CSU', 'Stabilität der Koalition']);
    expect(result.lead).toBe('„Gesetz zur Änderung: Vermögensteuer und weiterer Regeln“ ist Gesetz – 5 Regeln ändern sich.');
    expect(result.changes[0]).toMatch(/^Vermögensteuer: Steuersatz 0 → 0,5 %/);
    expect(result.decisions.map(decision => decision.label)[1]).toMatch(/^Neu ansetzen: Tauschgeschäft/);
  });

  it('is deterministic: the same seed and choices tell the same story', () => {
    const first = playWealthTax(8);
    const second = playWealthTax(8);
    expect(JSON.stringify(second.feed)).toBe(JSON.stringify(first.feed));
    expect(second.history).toEqual(first.history);
  }, 20_000);

  it('asks only where there is something to weigh against the vote (persona run, December 22, 2026: "let it vote" was clicked out of duty)', () => {
    // Over the Union's red line no talk moves it, and there is nothing to amend: no card asks before the committee votes.
    // The vote stands in the story, and the defeat's card follows with the ways on.
    const wealth = autopilot(choose(startIdea(quickGovernment(42), 'Vermögensteuer', WEALTH_TAX), 'drafted'));
    expect(wealth.fork?.kind).toBe('failed');
    expect(wealth.decisions.map(decision => decision.label)).not.toContain('Abstimmen lassen');
    expect(wealth.feed.filter(item => item.kind === 'vote').at(-1)).toMatchObject({ body: expect.stringMatching(/^Koalitionsausschuss/), passed: false });
    // Half the idea crosses the same red line: it would fail today too, so it is no option on the card (persona quick
    // check, December 23, 2026: players took it and lost again). It stays a preset in the builder.
    expect(wealth.fork!.routes!.find(route => route.id === 'halfway')?.passes).toBe(false);
    expect(wealth.fork!.options.map(option => option.id)).toEqual(expect.arrayContaining(['rebuild', 'stop']));
    expect(wealth.fork!.options.map(option => option.id)).not.toContain('halfway');
    // The minimum wage as drafted: after a talk the Union names its price, so the card asks, and the talk says what it buys.
    const wage = autopilot(choose(startIdea(quickGovernment(42), 'Mindestlohn', MINIMUM_WAGE), 'drafted'));
    expect(wage.fork?.kind).toBe('before');
    expect(wage.fork!.options.map(option => option.id)).toEqual(['talk', 'proceed']);
    expect(wage.fork!.options[0].label).toMatch(/ spricht mit der CDU\/CSU$/);
    expect(wage.fork!.options[0].preview).toMatch(/^Danach ginge die CDU\/CSU mit, wenn du auf \d+ % abschwächst\.$/);
    // The card says why it would fail; the vote's option says what follows, not the reason again (Murat, PR 105).
    expect(wage.fork!.options[1].preview).toBe('Danach: abgelehnt im Koalitionsausschuss, dann ein neuer Anlauf.');
    // Taking the talk brings the price as its own option at the same decision; the vote stays the alternative.
    const talked = choose(wage, 'talk');
    const again = nextFork(talked);
    expect(again?.kind).toBe('before');
    expect(again!.options.map(option => option.id)).toEqual(expect.arrayContaining(['amend', 'proceed']));
    expect(again!.options.every(option => option.preview !== 'Auch nach dem Gespräch ist kein Kompromiss in Sicht.')).toBe(true);
  }, 20_000);

  it('after a defeat the player builds the next package in the builder, on the world as it stands (multi-round; persona run, December 22, 2026)', () => {
    let run = choose(startIdea(quickGovernment(42), 'Ich möchte die Vermögensteuer wieder einführen.', WEALTH_TAX), 'drafted');
    // The way in the story's head: the stations up to the law, what comes next and when (persona quick check on PR 105).
    expect(billPath(run)!.stations.map(station => station.state)).toEqual(['current', 'open', 'open', 'open']);
    expect(billPath(run)!.line).toMatch(/^Station 1 von 4: Koalitionsausschuss im [A-ZÄÖÜ][a-zäöü]+( 20\d\d)?$/);
    run = autopilot(run);
    expect(run.fork?.kind).toBe('failed');
    expect(billPath(run)).toMatchObject({ line: 'Gescheitert im Koalitionsausschuss', tone: 'negative', stations: [{ state: 'failed' }] });
    // The card: a ready route that carries today first, then the builder, then stop. A route that would fail today too is
    // no option (persona quick check, December 23, 2026: it was a trap); the fork keeps every route for the builder's
    // presets, the idea as drafted too, which just failed and is no option again ("Pur", who pays).
    const routes = run.fork!.routes!;
    const again = routes.filter(route => route.id !== 'drafted');
    expect(routes.map(route => route.id)).toContain('drafted');
    expect(again.some(route => !route.passes)).toBe(true);
    expect(run.fork!.options.map(option => option.id)).toEqual([...again.filter(route => route.passes).map(route => route.id), 'rebuild', 'stop']);
    run = choose(run, 'rebuild');
    expect(run.fork?.kind).toBe('route');
    // The builder reuses the routes the defeat computed on this same world (the bargain search is the slow part of the tap).
    expect(run.fork!.routes).toBe(routes);
    expect(run.fork!.options.map(option => option.id)).toEqual(routes.map(route => route.id));
    expect(run.decisions.at(-1)).toMatchObject({ fork: 'Gescheitert im Koalitionsausschuss', label: 'Selbst ein Paket schnüren' });
    // The chief of staff's suggestion, as the builder sets it with one tap, judged on the world after the defeat.
    const world = run.state.world!;
    const offers = offersFor(world, WEALTH_TAX);
    const preset = officePackages(run, offers).find(entry => entry.label.startsWith('Tausch:'))!;
    const board = buildBoard(world, WEALTH_TAX, preset.share, offers, preset.offers)!;
    expect(board.today).toBe(true);
    run = introducePackage(run, board.changes, board.title, `Dein Paket: ${preset.label}`);
    expect(run.fork).toBeNull();
    expect(run.proposals).toHaveLength(2);
    // The story names the package's concessions, their numbers on tap; the idea's own rule stays in full.
    const introduced = run.feed.filter(item => item.kind === 'step').at(-1)!;
    expect(introduced.kind === 'step' && withoutNumbers(introduced.text)).toMatch(/^Die SPD bringt „[^“]+“ ein: Vermögensteuer: Steuersatz 0 → 0,5 %; dazu (ein Zugeständnis|\d Zugeständnisse)(: [^→]+)?\.$/);
    expect(introduced.kind === 'step' && splitNumbers(introduced.text).filter(part => part.kind === 'numbers')).toHaveLength(1);
    expect(billPath(run)!.stations.map(station => station.state)).toEqual(['current', 'open', 'open', 'open']);
    for (let guard = 0; guard < 4 && run.outcome === 'running'; guard++) {
      run = autopilot(run);
      if (run.fork?.kind !== 'before') break;
      run = choose(run, 'proceed');
    }
    expect(run.outcome).toBe('enacted');
    expect(billPath(run)).toMatchObject({ line: 'Beschlossen: Deine Idee ist Gesetz', tone: 'positive' });
    expect(billPath(run)!.stations.every(station => station.state === 'passed')).toBe(true);
    expect(debrief(run).decisions.map(decision => decision.label)).toEqual(['Wie gedacht: Vermögensteuer: Steuersatz 0 → 1 %', 'Selbst ein Paket schnüren', `Dein Paket: ${preset.label}`]);
  }, 30_000);

  it('weighs the Game Master\'s reading of a red line before the package goes in, takes it onto the bill and the next one, and the committee decides as the builder said (multi-round; persona run, December 22, 2026)', () => {
    const start = startIdea(quickGovernment(42), 'Ich möchte die Vermögensteuer wieder einführen.', WEALTH_TAX);
    const world = start.state.world!;
    const offers = offersFor(world, WEALTH_TAX);
    const preset = officePackages(start, offers).find(entry => entry.label.startsWith('Tausch:'))!;
    const board = buildBoard(world, WEALTH_TAX, preset.share, offers, preset.offers)!;
    expect(board.today).toBe(true);
    // The Union's line on the wealth tax can decide the coalition committee: its reading is due before the package goes in.
    const due = readingsDue(world, board.changes, board.title)!;
    const line = due.crossings.find(crossing => crossing.actor === 'CDU' && crossing.matters)!;
    expect(line.line).toBe('Keine Wiedereinführung der Vermögensteuer');
    const judged = (factor: number) => ({
      lines: [{ actor: 'CDU', line: line.line, factor, reason: 'Die Union hat im Wahlkampf ein klares Nein versprochen.' }],
      ruleFirmness: ruleFirmnessOf([line]), provenance: { model: 'gpt-test', hash: `h${factor}` },
    });

    // A soft reading keeps the verdict, and the committee passes the package as the builder said.
    const soft = withJudgedAhead(start, judged(0.5));
    expect(buildBoard(world, WEALTH_TAX, preset.share, offers, preset.offers, [], [], knownReadings(soft))!.today).toBe(true);
    const passed = autopilot(introducePackage(soft, board.changes, board.title, 'Dein Paket'));
    const passedBill = passed.state.world!.proposals!.find(proposal => proposal.id === passed.proposals[0])!;
    expect(passedBill.record.find(record => record.stage === 0)?.passed).toBe(true);

    // A hard reading turns it: the builder judges with it, as the committee will, and says so in words, the factor on tap.
    const hard = withJudgedAhead(start, judged(2));
    const reread = buildBoard(world, WEALTH_TAX, preset.share, offers, preset.offers, [], [], knownReadings(hard))!;
    expect(reread.today).toBe(false);
    expect(reread.failsAt?.label).toBe('Koalitionsausschuss');
    const notes = readingNotes(world, reread.changes, reread.title, knownReadings(hard));
    expect(notes).toHaveLength(1);
    expect(notes[0]).toMatchObject({ actor: 'CDU', harder: true, model: 'gpt-test', reason: 'Die Union hat im Wahlkampf ein klares Nein versprochen.' });
    expect(withoutNumbers(notes[0].text)).toBe('Die CDU/CSU liest ihre rote Linie „Keine Wiedereinführung der Vermögensteuer“ härter als nach den Regeln');
    // A small reading is said as one, "so fest wie nach den Regeln" only where it moves nothing (live check, December 23,
    // 2026: ×1,08 read so, and turned a package that carried only just).
    const way = (factor: number) => withoutNumbers(readingNotes(world, reread.changes, reread.title, knownReadings(withJudgedAhead(start, judged(factor))))[0].text).split('“ ')[1];
    expect([1.08, 1, 0.95, 0.5].map(way)).toEqual(['etwas härter als nach den Regeln', 'so fest wie nach den Regeln', 'etwas weicher als nach den Regeln', 'weicher als nach den Regeln']);
    // One reading per party and line for the idea: it is not asked again while the situation holds.
    expect(readingsDue(world, board.changes, board.title, knownReadings(hard))).toBeNull();

    // Put in anyway: the bill takes the reading with its provenance; the month's judge does not ask again; the committee says no.
    let run = introducePackage(hard, reread.changes, reread.title, 'Dein Paket');
    expect(run.judgedAhead).toBeUndefined();
    const first = run.proposals[0];
    expect(run.state.world!.proposals!.find(proposal => proposal.id === first)!.judgements).toEqual([expect.objectContaining({ actor: 'CDU', line: line.line, factor: 2, model: 'gpt-test' })]);
    expect(run.state.world!.log.filter(entry => entry.kind === 'judgement')).toEqual([expect.objectContaining({ proposal: first, model: 'gpt-test', hash: 'h2' })]);
    expect(dueJudgements(run.state.world!).flatMap(entry => entry.crossings).some(crossing => crossing.actor === 'CDU' && crossing.line === line.line)).toBe(false);
    run = autopilot(run);
    expect(run.fork?.kind).toBe('failed');
    expect(run.fork?.title).toBe('Gescheitert im Koalitionsausschuss');

    // After the defeat the routes and the next bill weigh the same reading: it is carried over, logged, with no model asked.
    run = choose(run, 'rebuild');
    const after = run.state.world!;
    expect(knownReadings(run)).toEqual([expect.objectContaining({ actor: 'CDU', line: line.line, factor: 2 })]);
    // The builder says why no lever carries now, also on the idea alone, where the partner's no stands at any reading.
    const pure = buildBoard(after, WEALTH_TAX, 1, offers, [], [], [], knownReadings(run))!;
    expect(readingNotes(after, pure.changes, pure.title, knownReadings(run)).map(note => note.actor)).toEqual(['CDU']);
    const again = buildBoard(after, WEALTH_TAX, preset.share, offers, preset.offers, [], [], knownReadings(run))!;
    expect(again.today).toBe(false);
    run = introducePackage(run, again.changes, again.title, 'Dein Paket');
    const second = run.state.world!.proposals!.find(proposal => proposal.id === run.proposals[1])!;
    expect(second.judgements).toEqual([expect.objectContaining({ actor: 'CDU', line: line.line, factor: 2, model: 'gpt-test' })]);
    expect(run.state.world!.log.filter(entry => entry.kind === 'judgement').at(-1)).toMatchObject({ proposal: second.id, hash: `carried:${first}` });
    expect(dueJudgements(run.state.world!).flatMap(entry => entry.crossings).some(crossing => crossing.actor === 'CDU' && crossing.line === line.line)).toBe(false);
    run = autopilot(run);
    expect(run.fork?.title).toBe('Gescheitert im Koalitionsausschuss');
    // A replay applies the readings from the log and asks no model.
    expect(rebuildWorld(run.state.world!, SCENARIO_2025)!.proposals).toEqual(run.state.world!.proposals);
  }, 40_000);

  it('asks the narrator about a month from its facts and places her answer beside the story, never in the worlds', () => {
    let run = startIdea(quickGovernment(4), 'Ich möchte die Vermögensteuer wieder einführen.', WEALTH_TAX);
    expect(monthNarration(run)).toBeNull();
    run = choose(run, 'drafted');
    run = autopilot(run);
    expect(run.fork?.kind).toBe('failed');
    // The reason in one sentence (persona run 3): where, who, why.
    expect(run.fork?.body).toMatch(/^Gescheitert im Koalitionsausschuss: CDU\/CSU sagt Nein, denn „Keine Wiedereinführung der Vermögensteuer“ ist für sie eine rote Linie\./);
    const asked = monthNarration(run)!;
    expect(asked.ask).toMatchObject({ occasion: 'month', idea: 'Ich möchte die Vermögensteuer wieder einführen.', headlines: true });
    expect(asked.ask.facts.some(fact => fact.startsWith('Koalitionsausschuss: ') && fact.includes('abgelehnt'))).toBe(true);
    expect(asked.ask.facts.at(-1)).toBe('Die Spielerin muss jetzt entscheiden: Gescheitert im Koalitionsausschuss');
    expect(asked.ask.standing).toMatch(/^SPD in den Umfragen: \d+,\d % \(ohne die Idee: \d+,\d %\)/);
    expect(asked.ask.previous.length).toBeGreaterThan(0);

    const before = JSON.stringify({ state: run.state, baseline: run.baseline });
    const answer = { aside: 'So nicht, sagt die Union. Das heißt: anders vielleicht.', headlines: [{ outlet: 'BILD' as const, text: 'UNION STOPPT STEUER!' }, { outlet: 'FAZ' as const, text: 'Koalition vertagt Vermögensteuer' }], provenance: { model: 'gpt-test' } };
    const narrated = withNarration(run, asked.at, answer);
    const month = narrated.feed.slice(narrated.feed.findLastIndex(item => item.kind === 'month'));
    // Her line replaces the game's own; the headlines come before it.
    expect(month.filter(item => item.kind === 'aside')).toEqual([{ kind: 'aside', round: expect.any(Number), text: answer.aside, by: 'gpt-test' }]);
    expect(month.slice(-3).map(item => item.kind)).toEqual(['press', 'press', 'aside']);
    // Once per month; the worlds are untouched, and the overlay gives the same feed.
    expect(withNarration(narrated, asked.at, { ...answer, aside: 'Noch einmal.' })).toBe(narrated);
    expect(monthNarration(narrated)).toBeNull();
    expect(JSON.stringify({ state: narrated.state, baseline: narrated.baseline })).toBe(before);
    expect(narratedFeed(run, { [asked.at]: answer })).toEqual(narrated.feed);
    // A month without a line from the model keeps the game's own.
    expect(withNarration(run, asked.at, { aside: null, headlines: answer.headlines, provenance: answer.provenance }).feed.filter(item => item.kind === 'aside')).toEqual(run.feed.filter(item => item.kind === 'aside'));

    // The last word: the debrief's facts, no headlines; the game's own line without a model.
    const end = debriefNarration(run)!;
    expect(end).toMatchObject({ occasion: 'debrief', headlines: false });
    expect(end.facts[0]).toMatch(/^Gescheitert\. /);
    expect(epilogueOf(run).text).toContain('Gescheitert ist eine Idee erst');
    expect(epilogueOf(run, { text: 'Nächstes Mal mit Paket.', by: 'gpt-test' })).toEqual({ text: 'Nächstes Mal mit Paket.', by: 'gpt-test' });
  });

  it('gives the narrator facts in words and within the request\'s limit, cut at a word (December 23, 2026)', () => {
    expect(narrationFact(`CDU/CSU: trägt es mit · wackelt ${numbers('Festigkeit 0,76: Lücke unter der Schuldenbremse ×0,85')}, inhaltlich vertretbar`)).toBe('CDU/CSU: trägt es mit · wackelt, inhaltlich vertretbar');
    const long = narrationFact(`Koalitionsausschuss: angenommen. Gründe: ${'Druck von Wirtschaftsverbänden, '.repeat(30)}SPD: eigener Vorschlag`);
    expect(long.length).toBeLessThanOrEqual(500);
    expect(long).toMatch(/^Koalitionsausschuss: angenommen\. Gründe: Druck von .*\S…$/);
    expect(long).not.toMatch(/ …$/);
  });

  it('asks for the SPD\'s line when the opposition tables the same rule, and turns the player\'s words into moves', () => {
    const government = quickGovernment(4);
    const start = government.world!;
    // The idea is a rule the Left also wants to move; the Left tables its motion first (a logged choice of the party).
    const left = (partyOptions(start, start.meta.round + 1).LINKE ?? []).find(option => option.action.kind === 'bill')!.action as Extract<PartyAction, { kind: 'bill' }>;
    const idea: WorldChange[] = [{ kind: 'set_parameter', institution: left.institution, parameter: left.parameter, value: left.value }];
    let run = startIdea(government, 'Wie die Linke, nur mit uns', idea);
    const tabled = { ...run.state, world: recordPersons(start, [], undefined, { model: 'stub', hash: '1' }, [{ party: 'LINKE', action: left, reason: 'Jetzt oder nie.' }]) };
    run = { ...run, state: new GameLoop().advanceRound(tabled) };
    expect(run.state.world!.proposals!.some(proposal => proposal.author === 'LINKE')).toBe(true);
    run = choose(run, 'drafted');
    run = autopilot(run, 2);
    expect(run.fork?.kind).toBe('motion');
    expect(run.fork!.options.map(option => option.id)).toEqual(['no', 'yes', 'free']);
    run = choose(run, 'free');
    expect(run.feed.at(-1)).toMatchObject({ kind: 'step', text: 'Die SPD-Linie: Abstimmung freigeben.' });
    expect(run.state.world!.proposals!.find(proposal => proposal.author === 'LINKE')!.lines?.SPD).toBe('free');
    // The motion is not asked about twice.
    expect(nextFork(run)?.kind).not.toBe('motion');

    // At a fork the Game Master's moves join the options, checked like any move: a second bill on the same rule clashes.
    const fork = { id: 'test', kind: 'before' as const, round: run.state.round.number, title: 'Test', body: '', options: [] };
    const reading: GmReading = {
      summary: 'Du willst nachlegen.', level: 'Bundesgesetz', anchors: [], gaps: ['Ein Volksentscheid auf Bundesebene'], note: '',
      moves: [{ kind: 'bill', label: 'Nachlegen', rationale: 'Mehr Druck.', changes: [{ institution: left.institution, parameter: left.parameter, value: left.value }] }],
    };
    const answered = withWords({ ...run, fork }, reading);
    const option = answered.fork!.options.find(entry => entry.id === 'gm:0');
    expect(option?.label).toContain('Gesetzentwurf');
    expect(optionBlock(answered, option!)).toMatch(/ändert diese Regel schon und ist im Verfahren/);
    expect(answered.fork!.words).toEqual({ summary: 'Du willst nachlegen.', gaps: ['Ein Volksentscheid auf Bundesebene'] });
  });
});

describe('reasonWords', () => {
  it('turns a coalition reason list into a short clause, reasons against only', async () => {
    const { reasonWords } = await import('./idea');
    expect(reasonWords('gegen ihre Linie, Druck von Wirtschaftsverbände, Stimmen aus den eigenen Reihen (dagegen: Konrad Berger) · greift in ihr Vertragsfeld ein'))
      .toBe('der Inhalt passt nicht zu ihr, Druck von außen (Wirtschaftsverbände) und Konrad Berger ist dagegen');
    expect(reasonWords('inhaltlich vertretbar, hilft, die Schuldenbremse einzuhalten, angespanntes Koalitionsklima')).toBe('das Koalitionsklima ist angespannt');
    expect(reasonWords('')).toBe('');
  });
});
