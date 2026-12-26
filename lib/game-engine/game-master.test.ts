// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { GameState } from '@/lib/types/game-state';
import type { GmReading, RedLineJudgement, World, WorldChange } from '@/lib/types/world';
import { SCENARIO_2025 } from '@/lib/game-data/scenario-2025';
import { dilemmaFor } from '@/lib/game-data/campaign-events';
import { governmentState } from './test-helpers';
import { GameLoop } from './GameLoop';
import {
  anchorSources, draftCrossings, dueJudgements, gmVocabulary, judgeRequest, localReading, personsRequest, resolveMove, resolveReading, ruleFirmnessOf, stageCrossings, stems,
  toPartyChoices, toPersonChoices,
} from './game-master';
import { gmInterpretUserPrompt, gmPersonsRequestSchema, gmVocabularySchema } from '../modules/game-master';
import { changeImpact, coalitionStance, decideStage, draftProposal } from './world/legislation';
import { directGetter } from './world/fiscal';
import { gmGaps, intents, nextIntentId } from './world/gm-records';
import { rebuildWorld } from './world/counterfactual';
import { monthReport } from './briefing';
import { setModelValue } from './world/settings';

const loop = new GameLoop();
const WEALTH = 'Keine Wiedereinführung der Vermögensteuer';
const set = (institution: string, parameter: string, value: number): WorldChange => ({ kind: 'set_parameter', institution, parameter, value });
const crisis = (world: World): World => ({ ...world, log: [...world.log, { id: 'shock:test', kind: 'shock', round: world.meta.round, issue: 'economy_industry', title: 'Schock', description: '', magnitude: 0.3 }] });
const judged = (factor: number, extra: Partial<RedLineJudgement> = {}): RedLineJudgement[] => [{ actor: 'CDU', line: WEALTH, factor, reason: 'Test', round: 4, ruleFirmness: 1, model: 'test', ...extra }];
const PROVENANCE = { model: 'test-model', hash: 'abcd1234', raw: '{}' };

/** Engine text with its model-number markers (text/model-numbers) removed. */
const plainText = (text: string) => text.replace(/\u2060/g, '');

describe('the Game Master\'s vocabulary', () => {
  const state = governmentState(4, 4);
  const vocabulary = gmVocabulary(state);

  it('offers every rule in force with its range, the action menu, the team and the bases, under references', () => {
    expect(vocabulary.rules).toContainEqual(expect.objectContaining({ ref: 'rule:wealth_tax.ratePct', min: 0, max: 3, current: 0, unit: '%' }));
    expect(vocabulary.rules.some(rule => rule.ref.startsWith('rule:budget_law'))).toBe(false);
    expect(vocabulary.cards).toContainEqual(expect.objectContaining({ ref: 'card:press_conference', press: true }));
    expect(vocabulary.persons).toContainEqual(expect.objectContaining({ ref: 'person:spd-becker', office: 'office:minister:Verteidigung', free: 1 }));
    expect(vocabulary.persons).toContainEqual(expect.objectContaining({ ref: 'person:spd-kessler', office: 'office:party_chair', free: 2 }));
    expect(vocabulary.persons).toContainEqual(expect.objectContaining({ ref: 'person:spd-dietrich', free: 0 }));
    expect(vocabulary.bases.map(base => base.ref)).toEqual(['wing:jusos', 'wing:seeheimer', 'wing:parlamentarische_linke', 'members']);
    expect(vocabulary.bills).toEqual([]);
  });

  it('carries the law as the world holds it: procedures with their stages, legal bases, the court\'s review standards, and what the world models', () => {
    // The route accepts it: within the contract's limits.
    expect(gmVocabularySchema.safeParse(vocabulary).success).toBe(true);
    const treaty = vocabulary.procedures!.find(procedure => procedure.ref === 'proc:eu_treaty')!;
    expect(treaty.basis).toContain('Art. 48 EUV');
    expect(treaty.stages).toContain('Regierungskonferenz der Mitgliedstaaten (einstimmig)');
    expect(treaty.stages).toContain('Ratifikation in allen Mitgliedstaaten');
    const ecb = vocabulary.laws!.find(law => law.ref === 'rule:ecb_mandate')!;
    expect(ecb).toMatchObject({ procedure: 'proc:eu_treaty' });
    expect(ecb.basis).toMatch(/Art\. 127, 130 AEUV.*Art\. 48 EUV.*Art\. 88 GG/);
    expect(vocabulary.laws!.find(law => law.ref === 'rule:wealth_tax')!.review![0]).toContain('22. Juni 1995');
    expect(vocabulary.laws!.find(law => law.ref === 'rule:debt_brake')!.basis).toContain('Art. 79 Abs. 2 GG');
    // Every procedure a rule names is listed.
    const listed = new Set(vocabulary.procedures!.map(procedure => procedure.ref));
    expect(vocabulary.laws!.every(law => listed.has(law.procedure))).toBe(true);
    expect(vocabulary.world).toContain('Bundesrat: 16 Landesregierungen');
    expect(vocabulary.world).toContain('26 weitere Mitgliedstaaten');
    expect(vocabulary.world).toContain('Bundesverfassungsgericht');
    // Ministry work is offered only where an implementation runs: none at the start.
    expect(vocabulary.persons.some(person => person.ministry)).toBe(false);
    const prompt = gmInterpretUserPrompt('Test', vocabulary);
    for (const rule of vocabulary.rules) {
      const expected = state.world!.institutions[rule.ref.slice(5, rule.ref.lastIndexOf('.'))];
      const procedure = state.world!.procedures![expected.amendment!].label;
      const parameter = rule.ref.slice(rule.ref.lastIndexOf('.') + 1);
      const line = prompt.split('\n').find(line => line.startsWith(rule.ref + ' | '));
      expect(line).toContain(' | ' + expected.label + ': ' + expected.parameterDefinitions[parameter].label + ' | ');
      expect(line?.endsWith(' | ' + procedure)).toBe(true);
    }
    // 42,500 since December 24, 2026 (duties on goods from China, civil aid for Ukraine, civil protection, troops in the Baltic states): one rule more is about 100 tokens of a cached prefix.
    expect(JSON.stringify(vocabulary).length).toBeLessThan(42_500);
    // Anchors the world's law cites are told apart from those only the model names.
    expect(anchorSources(state.world!, ['Art. 127 AEUV', 'Art. 88 GG', 'Art. 3 Abs. 2 GG', 'Art. 23 GG', 'Art. 50 EUV', 'EU-Vertragsänderungsverfahren']))
      .toEqual({ held: ['Art. 127 AEUV', 'Art. 88 GG', 'Art. 3 Abs. 2 GG', 'Art. 23 GG'], named: ['Art. 50 EUV', 'EU-Vertragsänderungsverfahren'] });
  });

  it('briefs the GM on the situation in German', () => {
    expect(vocabulary.situation).toMatch(/1\. Legislatur · noch 46 Monate bis zur Wahl/);
    expect(vocabulary.situation).toMatch(/Die Spielerin führt die SPD; sie regiert mit CDU\/CSU und ist Juniorpartner/);
    expect(vocabulary.situation).toMatch(/SPD \d+,\d %/);
    expect(vocabulary.situation).toContain('Gestaltungskraft für Gesetzentwürfe');
  });

  it('lists the player\'s pending bills with whom to talk to about them', () => {
    const introduced = loop.introduceBill(state, { changes: [{ institution: 'rail_investment', parameter: 'bnPerYear', value: 4 }] });
    const bill = gmVocabulary(introduced).bills[0];
    expect(bill).toMatchObject({ stage: 'Koalitionsausschuss', deciders: [{ ref: 'actor:CDU', name: 'CDU/CSU' }] });
    expect(bill.ref).toMatch(/^bill:proposal:4:\d+$/);
  });
});

describe('moves in the live game', () => {
  const state = governmentState(4, 4);

  it('checks each move by the rules a hand-made move faces', () => {
    const bill = resolveMove(state, { kind: 'bill', label: 'Ambitioniert', rationale: '', changes: [{ institution: 'wealth_tax', parameter: 'ratePct', value: 1 }] });
    expect(bill).toMatchObject({ kindLabel: 'Gesetzentwurf', title: 'Gesetz zur Änderung: Vermögensteuer', block: null, draft: { changes: [{ institution: 'wealth_tax', parameter: 'ratePct', value: 1 }] } });
    expect(resolveMove(state, { kind: 'bill', label: 'x', rationale: '', changes: [{ institution: 'wealth_tax', parameter: 'ratePct', value: 0 }] }).block).toBe('Der Entwurf ändert noch nichts an den geltenden Regeln.');
    const played = { ...state, actionPlayed: true };
    expect(resolveMove(played, { kind: 'card', card: 'media-tv-interview', rationale: '' })).toMatchObject({ title: 'Bilanz vorstellen', block: 'Diesen Monat hast du schon eine Karte gespielt.' });
    expect(resolveMove(state, { kind: 'card', card: 'invented', rationale: '' }).block).toBe('Diese Aktion gibt es nicht mehr.');
    expect(resolveMove(state, { kind: 'assignment', person: 'spd-dietrich', task: { kind: 'appearance', issue: 'labour' }, rationale: '' }).block).toMatch(/hat kein Amt/);
    expect(resolveMove(state, { kind: 'assignment', person: 'spd-becker', task: { kind: 'appearance', issue: 'security_defence' }, rationale: '' }))
      .toMatchObject({ kindLabel: 'Auftrag', title: 'Torsten Becker: Auftritt zu Sicherheit & Verteidigung', block: null });
    expect(resolveMove(state, { kind: 'appointment', office: 'minister:Verteidigung', person: 'spd-becker', rationale: '' }).block).toMatch(/bereits/);
    expect(resolveMove(state, { kind: 'appointment', office: 'minister:Verteidigung', person: 'spd-dietrich', rationale: '' })).toMatchObject({ kindLabel: 'Personalentscheidung', block: null });
    // The chair is elected by the party conference: the GM cannot propose to replace it either.
    expect(resolveMove(state, { kind: 'appointment', office: 'party_chair', person: 'spd-dietrich', rationale: '' }).block).toMatch(/^Den Parteivorsitz wählt der Parteitag/);
  });
});

describe('the Game Master without a model: keyword search', () => {
  const state = governmentState(4, 4);
  const bills = (text: string) => localReading(state, text).moves.flatMap(move => move.kind === 'bill' ? move.changes : []);

  it('finds the rule and guesses a value from the words or a number in them', () => {
    expect(bills('Ich möchte die Vermögensteuer wieder einführen')).toEqual([{ institution: 'wealth_tax', parameter: 'ratePct', value: 0.75 }]);
    expect(bills('Mindestlohn auf 15 Euro anheben')).toEqual([{ institution: 'minimum_wage', parameter: 'hourlyEur', value: 15 }]);
    expect(bills('Schuldenbremse abschaffen')[0]).toEqual({ institution: 'debt_brake', parameter: 'inForce', value: 0 });
    expect(bills('Rente stabilisieren bei 50 Prozent')).toEqual([{ institution: 'pension_level', parameter: 'levelPct', value: 50 }]);
    const reading = localReading(state, 'Mindestlohn auf 15 Euro anheben');
    expect(reading.moves).toContainEqual(expect.objectContaining({ kind: 'card', card: 'gov-minimum-wage' }));
    expect(reading.moves[0]).toMatchObject({ rationale: expect.stringContaining('„Mindestlohn“') });
    expect(reading.summary).toMatch(/^Ohne KI: Stichwortsuche/);
  });

  it('sends a named person on TV or to the base, without noise from rules merely named', () => {
    expect(localReading(state, 'Becker soll in eine Talkshow zur Verteidigung').moves).toEqual([
      expect.objectContaining({ kind: 'assignment', person: 'spd-becker', task: { kind: 'appearance', issue: 'security_defence' } }),
    ]);
    expect(localReading(state, 'Lorenz soll die Basis mobilisieren').moves).toEqual([
      expect.objectContaining({ kind: 'assignment', person: 'spd-lorenz', task: { kind: 'base', target: 'members' } }),
    ]);
  });

  it('offers an alliance to a group named in the text, for the rule asked for (L10, T3)', () => {
    const moves = localReading(state, 'Bündnis mit dem Mieterbund für eine strengere Mietpreisbremse').moves;
    expect(moves).toContainEqual(expect.objectContaining({ kind: 'assignment', task: { kind: 'alliance', group: 'mieterbund', demand: expect.objectContaining({ institution: 'rent_regulation' }) } }));
    const move = moves.find(entry => entry.kind === 'assignment')!;
    expect(resolveMove(state, move)).toMatchObject({ block: null, title: expect.stringMatching(/Bündnis mit dem Deutschen Mieterbund$/) });
    expect(gmVocabulary(state).allies!.map(ally => ally.ref)).toContain('actor:mieterbund');
  });

  it('never answers "not supported": it records what it could not find as a gap', () => {
    const reading = localReading(state, 'Mehr Glück für alle');
    expect(reading.moves).toEqual([]);
    expect(reading.gaps).toEqual(['Zu „Mehr Glück für alle“ fand die Stichwortsuche keine Regel, Aktion oder Person.']);
    expect(reading.note).toContain('Werkstatt');
    expect(stems('Die Vermögensteuer wieder einführen')).toEqual(['vermögensteu', 'einführ']);
  });
});

describe('the Game Master as judge of red lines', () => {
  const world = governmentState(4, 4).world!;
  const tax = [set('wealth_tax', 'ratePct', 0.5)];
  const cdu = (w: World, judgements?: RedLineJudgement[]) => coalitionStance(w, 'CDU', 'SPD', changeImpact(w, tax), directGetter(w), undefined, judgements);

  it('moves a line\'s firmness by its factor, within the bounds, and the vote follows from the model', () => {
    expect(cdu(world).vote).toBe('no');
    // Judged soft (the Union can save face), the line no longer outweighs what the agreement and the climate give.
    const soft = cdu(world, judged(0.25));
    expect(soft.vote).toBe('yes');
    expect(plainText(soft.reason)).toMatch(/ \(Festigkeit 0,\d+: Lücke unter der Schuldenbremse ×0,\d+ · Einschätzung des Game Masters ×0,25\)/);
    // Judged firm, it stays a no; a factor beyond the bounds is held at them.
    expect(cdu(world, judged(2)).vote).toBe('no');
    expect(cdu(world, judged(0.01)).reason).toContain('Einschätzung des Game Masters ×0,25');
    // The bounds are model values the player can set.
    const narrow = setModelValue(world, 'gm.minFactor', 0.8);
    expect(cdu(narrow, judged(0.25)).vote).toBe('no');
    // Another actor's or another line's judgement does not count.
    expect(cdu(world, judged(0.25, { actor: 'FDP' })).vote).toBe('no');
    expect(cdu(world, judged(0.25, { line: 'Eine andere Linie' })).vote).toBe('no');
  });

  it('asks for a judgement only where it can matter, and again when the situation or the bill has moved', () => {
    const state = governmentState(4, 4);
    const introduced = loop.introduceBill(state, { changes: [{ institution: 'wealth_tax', parameter: 'ratePct', value: 0.5 }] });
    const proposal = introduced.world!.proposals!.at(-1)!;
    const due = dueJudgements(introduced.world!);
    expect(due).toHaveLength(1);
    expect(due[0].stages.map(stage => stage.kind)).toEqual(['coalition']);
    expect(due[0].crossings).toEqual([expect.objectContaining({ actor: 'CDU', line: WEALTH, judged: null, stale: true, softVote: 'yes' })]);
    // A bill no line touches needs no judge.
    const rail = loop.introduceBill(state, { changes: [{ institution: 'rail_investment', parameter: 'bnPerYear', value: 4 }] });
    expect(dueJudgements(rail.world!)).toEqual([]);

    // Judged: no new request while the situation holds.
    const ruleFirmness = ruleFirmnessOf(due[0].crossings);
    const recorded = loop.recordJudgements(introduced, proposal.id, [{ actor: 'CDU', line: WEALTH, factor: 0.6, reason: 'Gesichtswahrend als Solidarabgabe.' }], ruleFirmness, PROVENANCE);
    const bill = recorded.world!.proposals!.find(entry => entry.id === proposal.id)!;
    expect(bill.judgements).toEqual([expect.objectContaining({ actor: 'CDU', line: WEALTH, factor: 0.6, reason: 'Gesichtswahrend als Solidarabgabe.', round: 4, model: 'test-model' })]);
    expect(recorded.world!.log.at(-1)).toMatchObject({ kind: 'judgement', proposal: proposal.id, model: 'test-model', hash: 'abcd1234' });
    expect(dueJudgements(recorded.world!)).toEqual([]);
    const stage = recorded.world!.procedures![bill.procedure].stages[0];
    expect(stageCrossings(recorded.world!, bill, stage)[0]).toMatchObject({ stale: false, judged: expect.objectContaining({ factor: 0.6 }) });
    // A crisis moves the rule-based firmness by more than a quarter: the GM judges again.
    expect(dueJudgements(crisis(recorded.world!))[0]?.crossings[0]).toMatchObject({ stale: true, judged: expect.objectContaining({ factor: 0.6 }) });
    // The decision uses the judgement.
    expect(decideStage(recorded.world!, bill).votes!.byActor.CDU.reason).toContain('Einschätzung des Game Masters ×0,6');
  });

  it('judges every crossed line by default, or only where it could decide when the player sets that', () => {
    const state = governmentState(4, 4);
    // At 1 % the Union says no even to a soft line: a judgement could not change the decision.
    const introduced = loop.introduceBill(state, { changes: [{ institution: 'wealth_tax', parameter: 'ratePct', value: 1 }] });
    const [due] = dueJudgements(introduced.world!);
    expect(due.crossings).toEqual([expect.objectContaining({ actor: 'CDU', line: WEALTH, softVote: 'no', matters: false })]);
    const selective = { ...introduced, world: setModelValue(introduced.world!, 'gm.judgeAll', 0) };
    expect(dueJudgements(selective.world!)).toEqual([]);
  });

  it('reports the judgements that entered the month\'s decisions in the month report', () => {
    const state = governmentState(4, 4);
    const introduced = loop.introduceBill(state, { changes: [{ institution: 'wealth_tax', parameter: 'ratePct', value: 0.5 }] });
    const [due] = dueJudgements(introduced.world!);
    const judgedState = loop.recordJudgements(introduced, due.proposal.id, [{ actor: 'CDU', line: WEALTH, factor: 0.25, reason: 'Als befristete Solidarabgabe trägt die Union es mit' }], ruleFirmnessOf(due.crossings), PROVENANCE);
    const report = monthReport(loop.advanceRound(judgedState))!;
    expect(report.laws).toContainEqual({ tone: 'neutral', text: `Game Master zu CDU/CSU: „${WEALTH}“`, detail: 'Festigkeit ×0,25 – Als befristete Solidarabgabe trägt die Union es mit.' });
  });

  it('builds the judge\'s request from the bill, the situation and each crossing', () => {
    const state = governmentState(4, 4);
    const introduced = loop.introduceBill(state, { changes: [{ institution: 'wealth_tax', parameter: 'ratePct', value: 0.5 }] });
    const [due] = dueJudgements(introduced.world!);
    const request = judgeRequest(introduced.world!, due.proposal, due.crossings, due.stages);
    expect(request).toMatchObject({
      task: 'judge', bill: { title: 'Gesetz zur Änderung: Vermögensteuer', stage: 'Koalitionsausschuss', changes: ['Vermögensteuer: Steuersatz 0 → 0,5 %'] },
      crossings: [{ actor: 'CDU', name: 'CDU/CSU', line: WEALTH, withoutLine: 'bei weicher Linie (×0,25): dafür' }],
      bounds: { min: 0.25, max: 2 },
    });
    expect(request.situation).toMatch(/noch \d+ Monate bis zur Bundestagswahl/);
    expect(request.crossings[0].identity.length).toBeGreaterThan(20);
  });

  it('judges a draft before it is introduced, and the bill keeps that judgement', () => {
    const state = governmentState(4, 4);
    // A small wealth tax draws no campaign: the CDU's red line alone decides, so a judgement could matter.
    const draft = draftProposal(state.world!, 'SPD', [set('wealth_tax', 'ratePct', 0.1)], 'Vermögensteuer')!;
    const crossings = draftCrossings(state.world!, draft);
    // The player sees every line the draft crosses on its way; the GM is asked only where a judgement could matter.
    expect(crossings.filter(crossing => crossing.matters).map(crossing => `${crossing.actor}: ${crossing.line}`)).toEqual([`CDU: ${WEALTH}`]);
    expect(crossings).toContainEqual(expect.objectContaining({ actor: 'AFD', line: 'Keine Vermögensteuer', matters: false }));
    // At half a per cent the business associations campaign against it (the preview counts the campaigns a bill will draw):
    // their pressure keeps the CDU against it however soft the line, so no judgement could change the vote.
    const larger = draftProposal(state.world!, 'SPD', tax, 'Vermögensteuer')!;
    expect(larger.campaigns?.map(campaign => `${campaign.actor}:${campaign.stance}`)).toContain('wirtschaftsverbaende:against');
    expect(draftCrossings(state.world!, larger).filter(crossing => crossing.matters)).toEqual([]);
    const introduced = loop.introduceBill(state, { changes: [{ institution: 'wealth_tax', parameter: 'ratePct', value: 0.5 }] }, {
      judgements: { lines: [{ actor: 'CDU', line: WEALTH, factor: 0.3, reason: 'Befristet und mit Freibeträgen.' }], ruleFirmness: ruleFirmnessOf(crossings), provenance: PROVENANCE },
    });
    const bill = introduced.world!.proposals!.at(-1)!;
    expect(bill.judgements?.[0]).toMatchObject({ factor: 0.3, ruleFirmness: crossings[0].ruleFirmness });
    expect(dueJudgements(introduced.world!)).toEqual([]);
  });
});

describe('a campaign with the Game Master, replayed without a model', () => {
  /** Eight months: a reading, a bill from it with a judgement on the draft, a judgement at a month's end, cards and situations. */
  function played(): GameState {
    let state = loop.advanceRound(governmentState(1, 9));
    // (A situation may take a month: the reading and the second intent come in the first free month from the second and fourth on.)
    let asked = false;
    let council = false;
    for (let month = 0; month < 8 && !state.campaign.result; month++) {
      const pending = state.campaign.pendingDilemma;
      if (pending) {
        state = loop.resolveDilemma(state, pending.instanceId, dilemmaFor(pending, state.world)!.choices[0].id);
        continue;
      }
      if (month >= 1 && !asked) {
        asked = true;
        const text = 'Ich möchte die Vermögensteuer wieder einführen';
        const reading: GmReading = localReading(state, text);
        const id = nextIntentId(state.world!);
        state = loop.recordIntent(state, text, reading, { model: 'local', hash: '00000000' });
        const [move] = resolveReading(state, reading);
        state = loop.introduceBill(state, move.draft!, { intent: { id, text } });
      }
      if (month >= 3 && !council) {
        council = true;
        const reading: GmReading = { summary: 'Ein Bürgerrat', level: 'Grundgesetzänderung', anchors: [], moves: [], gaps: ['Ein Bürgerrat per Los existiert nicht.'], note: '' };
        state = loop.recordIntent(state, 'Ich möchte einen Bürgerrat per Los', reading, PROVENANCE);
      }
      // Before the month ends, the GM judges whatever red lines are due (here: a fixed answer).
      for (const due of dueJudgements(state.world!)) {
        state = loop.recordJudgements(state, due.proposal.id, due.crossings.map(crossing => ({ actor: crossing.actor, line: crossing.line, factor: 0.5, reason: 'Test' })), ruleFirmnessOf(due.crossings), PROVENANCE);
      }
      state = loop.advanceRound(state);
    }
    return state;
  }

  const state = played();
  const world = state.world!;

  it('carries the player\'s idea on the bill and records readings, gaps and judgements in the log', () => {
    const bill = world.proposals!.find(proposal => proposal.intent)!;
    expect(bill.intent).toEqual({ id: expect.stringMatching(/^intent:\d+:\d+$/), text: 'Ich möchte die Vermögensteuer wieder einführen' });
    expect(intents(world).map(entry => entry.text)).toEqual(['Ich möchte die Vermögensteuer wieder einführen', 'Ich möchte einen Bürgerrat per Los']);
    expect(intents(world)[0].id).toBe(bill.intent!.id);
    expect(gmGaps(world)).toEqual([expect.objectContaining({ gap: 'Ein Bürgerrat per Los existiert nicht.', intent: 'Ich möchte einen Bürgerrat per Los' })]);
    expect(world.log.filter(entry => entry.kind === 'judgement').length).toBeGreaterThan(0);
    expect(bill.judgements?.length).toBeGreaterThan(0);
    expect(bill.record[0].votes?.byActor.CDU.reason).toContain('Einschätzung des Game Masters ×0,5');
  });

  it('rebuilds the exact world from its start and log: no model is asked again (L9)', () => {
    const rebuilt = rebuildWorld(world, SCENARIO_2025)!;
    expect(rebuilt.variables).toEqual(world.variables);
    expect(rebuilt.proposals).toEqual(world.proposals);
    expect(rebuilt.actors).toEqual(world.actors);
    expect(rebuilt.log).toEqual(world.log);
  });
});

describe('the persons\' month with the Game Master (G29)', () => {
  const state = loop.introduceBill(governmentState(4, 4), { changes: [{ institution: 'wealth_tax', parameter: 'ratePct', value: 1 }] });
  const world = state.world!;
  const proposal = world.proposals!.at(-1)!;

  it('asks about every person with an action on offer, most motivated first, and about talents whose convictions are open', () => {
    const asked = personsRequest(world)!;
    expect(gmPersonsRequestSchema.safeParse(asked.request).success).toBe(true);
    const { persons, talents } = asked.request;
    expect(persons.map(person => person.id)).toEqual(expect.arrayContaining(['csu-huber', 'linke-lehmann']));
    const best = persons.map(person => person.options[0].motive);
    expect([...best].sort((a, b) => b - a)).toEqual(best);
    const soeder = persons.find(person => person.id === 'csu-huber')!;
    expect(soeder.options).toContainEqual(expect.objectContaining({ ref: `statement:${proposal.id}:against` }));
    expect(soeder.profile).toMatch(/Vorsitzender der CSU\. Ehrgeiz 16\/20, Loyalität 11\/20/);
    expect(soeder.profile).toContain('Überzeugungen: Migration');
    expect(talents.map(talent => talent.id)).toContain('talent-hartwig');
    expect(talents[0].issues[0]).toMatchObject({ id: expect.any(String), wing: expect.any(Number) });
    expect(asked.request.situation).toContain('Der Spieler führt die SPD');
    // The player can leave talents to the rules.
    expect(personsRequest(setModelValue(world, 'persons.talentsByGm', 0))!.request.talents).toEqual([]);
  });

  it('asks about the parties too: each other party with its offered motions, initiatives and campaigns, and the month\'s limit', () => {
    const { request, partyOptions } = personsRequest(world)!;
    const ids = request.parties.map(party => party.id);
    expect(ids).not.toContain('SPD');
    expect(ids).toEqual(expect.arrayContaining(['GRUNE', 'LINKE']));
    const grune = request.parties.find(party => party.id === 'GRUNE')!;
    expect(grune).toMatchObject({ name: 'Grüne', role: 'Opposition' });
    expect(grune.profile).toMatch(/Umfrage [\d,]+ %/);
    expect(grune.options.map(option => option.ref)).toEqual(partyOptions.GRUNE.map(option => option.ref));
    expect(request.limits.parties).toBeGreaterThan(0);

    const ref = grune.options[0].ref;
    const choices = toPartyChoices(partyOptions, [
      { party: 'GRUNE', ref, reason: 'Die Koalition muss Farbe bekennen.' },
      { party: 'LINKE', ref: 'bill:no_such.rule=1', reason: 'nicht angeboten' },
    ]);
    expect(choices).toEqual([{ party: 'GRUNE', action: partyOptions.GRUNE[0].action, reason: 'Die Koalition muss Farbe bekennen.' }]);
  });

  it('turns the model\'s refs back into the actions on offer', () => {
    const asked = personsRequest(world)!;
    const choices = toPersonChoices(asked.options, [
      { person: 'csu-huber', ref: `statement:${proposal.id}:against`, reason: 'Nicht mit Bayern.' },
      { person: 'csu-huber', ref: 'defect:AFD', reason: 'nicht angeboten' },
      { person: 'niemand', ref: 'resign', reason: '' },
    ]);
    expect(choices).toEqual([{ person: 'csu-huber', action: { kind: 'statement', proposal: proposal.id, stance: 'against' }, reason: 'Nicht mit Bayern.' }]);
  });
});
