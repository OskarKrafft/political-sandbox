// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { GameState } from '../types/game-state';
import { ACTION_DECKS } from '../game-data/action-cards';
import { GameLoop } from './GameLoop';
import { briefing, chiefOfStaffLine, goalLines, leadStory, monthReport, nextMoves, phaseTitle, recommendations, worldWatch, type MonthReport } from './briefing';
import { goalSuggestions, setGoals } from './goals';
import { governmentState } from './test-helpers';
import { describeBillWords, partyOptions } from './world/parties';

const loop = new GameLoop();
const minimumWageGoal = { text: 'Mindestlohn 15 €', summary: 'Mindestlohn mindestens 15 €', conditions: [{ measure: { kind: 'parameter' as const, institution: 'minimum_wage', parameter: 'hourlyEur' }, op: '>=' as const, target: 15 }] };
const withGoals = (state: GameState): GameState => ({ ...state, world: setGoals(state.world!, [...goalSuggestions(state.world!).slice(0, 2), minimumWageGoal], state.round.number) });
const month = (state: GameState): GameState => { const next = loop.advanceRound(state); return { ...next, campaign: { ...next.campaign, pendingDilemma: null } }; };
const card = ACTION_DECKS.government.find(entry => entry.id === 'gov-minimum-wage')!;

describe('the monthly loop: briefing, month report, advisers (vision pillar 10)', () => {
  it('reports what persons did on their own, and who chose it (G29)', () => {
    const introduced = loop.introduceBill(governmentState(4, 4), { changes: [{ institution: 'wealth_tax', parameter: 'ratePct', value: 1 }] });
    const ruled = monthReport(month(introduced))!;
    expect(ruled.personsBy).toBe('rules');
    expect(ruled.persons.map(line => line.text)).toEqual(expect.arrayContaining([expect.stringMatching(/^Maximilian Huber stellt sich gegen „/)]));
    expect(ruled.events.some(line => line.text.startsWith('Maximilian Huber'))).toBe(false);

    const proposal = introduced.world!.proposals!.at(-1)!;
    const chosen = loop.recordPersons(introduced, [{ person: 'linke-lehmann', action: { kind: 'statement', proposal: proposal.id, stance: 'for' }, reason: 'Wer viel hat, kann mehr beitragen.' }], undefined, { model: 'stub', hash: '1' });
    const report = monthReport(month(chosen))!;
    expect(report.personsBy).toBe('model');
    expect(report.persons).toEqual([expect.objectContaining({ tone: 'neutral', text: expect.stringMatching(/^Jana Lehmann wirbt für „/), detail: expect.stringContaining('„Wer viel hat, kann mehr beitragen.“') })]);
  });

  it('reports what the other parties did, and puts their motions on the agenda with the SPD\'s line (M3, third slice)', () => {
    const start = governmentState(4, 4);
    const action = partyOptions(start.world!, start.world!.meta.round + 1).GRUNE.find(option => option.action.kind === 'bill')!.action;
    const chosen = loop.recordPersons(start, [], undefined, { model: 'stub', hash: '1' }, [{ party: 'GRUNE', action, reason: 'Die Koalition muss Farbe bekennen.' }]);
    const next = month(chosen);
    const report = monthReport(next)!;
    expect(report.partiesBy).toBe('model');
    expect(report.parties).toEqual([expect.objectContaining({ text: expect.stringMatching(/^Die Grünen bringen ein: Antrag der Grünen: /), detail: expect.stringContaining('„Die Koalition muss Farbe bekennen.“') })]);
    // What the motion changes, in words; the model numbers on tap (screen audit 2: „Restriktivität 0,5 → 1 (Index 0–1)“).
    expect(report.parties![0].detail!.startsWith(`${describeBillWords(next.world!, action as Extract<typeof action, { kind: 'bill' }>)}. `)).toBe(true);
    expect(report.events.some(line => line.text.startsWith('Die Grünen bringen ein'))).toBe(false);

    const motion = next.world!.proposals!.find(proposal => proposal.author === 'GRUNE')!;
    const agenda = briefing(next)!.agenda.find(line => line.text.startsWith(motion.title))!;
    expect(agenda.text).not.toContain('(Grüne)');
    expect(agenda.detail).toContain('Unter „Dein Zug“ legst du die Linie der SPD fest.');
    const decided = loop.setLine(next, motion.id, 'free');
    expect(decided.events.at(-1)!.title).toBe(`Die SPD gibt die Abstimmung frei: ${motion.title}`);
    expect(briefing(decided)!.agenda.find(line => line.text.startsWith(motion.title))!.detail).toContain('Linie der SPD: Abstimmung freigegeben.');
    // The line is a logged act; setting it again changes nothing, nor does a line on a bill that is not a motion.
    expect(decided.world!.log.at(-1)).toMatchObject({ kind: 'action', acts: [{ kind: 'line', proposal: motion.id, vote: 'free' }] });
    expect(loop.setLine(decided, motion.id, 'free')).toBe(decided);
    const own = loop.introduceBill(next, { changes: [{ institution: 'wealth_tax', parameter: 'ratePct', value: 1 }] });
    expect(loop.setLine(own, own.world!.proposals!.at(-1)!.id, 'yes')).toBe(own);
  });

  it('folds the groups\' campaigns on one bill into one line of the month report (screen audit 2)', () => {
    const state = month(loop.introduceBill(governmentState(4, 4), { changes: [{ institution: 'wealth_tax', parameter: 'ratePct', value: 1 }] }));
    const world = state.world!;
    const round = world.meta.round;
    const groups = Object.values(world.actors).filter(actor => actor.kind === 'interest_group').slice(0, 3);
    expect(groups).toHaveLength(3);
    const bill = 'Gesetz zur Probe';
    const campaign = (group: (typeof groups)[number], side: 'für' | 'gegen', title = bill) => ({
      id: `test:${group.id}:${title}`, round, kind: 'decision' as const, actor: group.id, title: `${group.displayName}: Kampagne ${side} „${title}“`, description: 'Sie werben um Unterstützung.', tone: 'neutral' as const,
    });
    const log = [...world.log, campaign(groups[0], 'für'), campaign(groups[1], 'für'), campaign(groups[2], 'gegen')];
    const report = monthReport({ ...state, world: { ...world, log } })!;
    expect(report.events.filter(line => line.text.includes(`„${bill}“`))).toEqual([
      expect.objectContaining({ tone: 'neutral', text: `Verbände zu „${bill}“: dafür ${groups[0].displayName} und ${groups[1].displayName}, dagegen ${groups[2].displayName}` }),
    ]);
    // A single campaign keeps its own line and text.
    const alone = monthReport({ ...state, world: { ...world, log: [...world.log, campaign(groups[2], 'gegen', 'Anderes Gesetz')] } })!;
    expect(alone.events).toContainEqual(expect.objectContaining({ text: `${groups[2].displayName}: Kampagne gegen „Anderes Gesetz“`, detail: 'Sie werben um Unterstützung.' }));
    // The real month: no bill has more than one campaign line.
    const bills = report.events.map(line => line.text.match(/Kampagne (?:für|gegen) „(.+)“$/)?.[1]).filter(Boolean);
    expect(new Set(bills).size).toBe(bills.length);
  });

  it('marks the lines that changed the month for the player, so the simple report can lead with them (screen audit 2)', () => {
    const introduced = loop.introduceBill(governmentState(4, 4), { changes: [{ institution: 'wealth_tax', parameter: 'ratePct', value: 1 }] });
    const own = introduced.world!.proposals!.find(proposal => proposal.author === introduced.world!.meta.player)!;
    const state = month(introduced);
    const world = state.world!;
    const round = world.meta.round;
    const group = Object.values(world.actors).find(actor => actor.kind === 'interest_group')!;
    // A goal on a number that crossed its target this month: reached now, not a month ago.
    const variable = Object.keys(world.history).find(id => id.startsWith('poll.') && world.history[id].length >= 2 && Math.abs(world.history[id].at(-1)! - world.history[id].at(-2)!) > 0.05)!;
    const [before, now] = [world.history[variable].at(-2)!, world.history[variable].at(-1)!];
    const crossed = { text: 'Über die Marke', summary: 'Über die Marke', conditions: [{ measure: { kind: 'variable' as const, variable }, op: (now > before ? '>=' : '<=') as '>=' | '<=', target: (before + now) / 2 }] };
    const decision = (id: string, actor: string, title: string, tone?: 'positive' | 'negative' | 'neutral') => ({ id, round, kind: 'decision' as const, actor, title, description: 'Beschreibung.', ...(tone ? { tone } : {}) });
    const log = [
      ...world.log,
      { id: 'test:shock', round, kind: 'shock' as const, issue: 'economy', title: 'Ein Schock', description: 'Er trifft alle.', magnitude: 0.5 },
      decision('test:election', 'SPD', 'Landtagswahl in Bremen: SPD 30,1 %, CDU/CSU 25,0 %, Grüne 14,2 %', 'neutral'),
      decision('test:campaign', group.id, `${group.displayName}: Kampagne gegen „Ein anderes Gesetz“`, 'neutral'),
      decision(`person:${round}:test-a:statement`, 'CDU', `Erika Probe stellt sich gegen „${own.title}“`, 'neutral'),
      decision(`person:${round}:test-b:dissent`, 'GRUENE', 'Max Probe und Abgeordnete der Grünen stimmen gegen „Antrag der Linken: Probe“', 'neutral'),
      decision(`party:${round}:CDU:respond`, 'CDU', 'Die CDU/CSU stellt sich gegen deinen Antrag', 'negative'),
      decision(`party:${round}:GRUENE:motion`, 'GRUENE', 'Die Grünen bringen ein: Antrag der Grünen: Probe', 'neutral'),
    ];
    const report = monthReport({ ...state, world: { ...setGoals(world, [crossed], state.round.number), log } })!;
    const pivotal = (lines: { text: string; pivotal?: boolean }[], text: string) => lines.find(line => line.text === text)?.pivotal ?? false;
    expect(pivotal(report.events, 'Ein Schock')).toBe(true);
    expect(pivotal(report.events, 'Landtagswahl in Bremen: SPD 30,1 %, CDU/CSU 25,0 %, Grüne 14,2 %')).toBe(true);
    expect(pivotal(report.events, `${group.displayName}: Kampagne gegen „Ein anderes Gesetz“`)).toBe(false);
    expect(pivotal(report.persons, `Erika Probe stellt sich gegen „${own.title}“`)).toBe(true);
    expect(pivotal(report.persons, 'Max Probe und Abgeordnete der Grünen stimmen gegen „Antrag der Linken: Probe“')).toBe(false);
    expect(pivotal(report.parties ?? [], 'Die CDU/CSU stellt sich gegen deinen Antrag')).toBe(true);
    expect(pivotal(report.parties ?? [], 'Die Grünen bringen ein: Antrag der Grünen: Probe')).toBe(false);
    expect(report.goals).toEqual([expect.objectContaining({ text: 'Ziel jetzt erfüllt: Über die Marke', pivotal: true })]);
    // A goal that stands where it stood is not news.
    const standing = monthReport({ ...state, world: setGoals(world, [{ ...crossed, conditions: [{ ...crossed.conditions[0], target: crossed.conditions[0].op === '>=' ? 0 : 100 }] }], state.round.number) })!;
    expect(standing.goals).toEqual([expect.objectContaining({ text: 'Ziel auf Kurs: Über die Marke' })]);
    expect(standing.goals[0].pivotal).toBeUndefined();
  });

  it('opens a month with what is on the desk and what deserves watching', () => {
    const state = withGoals(governmentState(1, 42));
    const brief = briefing(state)!;
    expect(brief).toMatchObject({ title: 'Die ersten 100 Tage', month: 'Februar 2025', clock: '1. Legislatur · noch 49 Monate bis zur Wahl' });
    expect(brief.agenda[0]).toMatchObject({ tone: 'warning', text: 'Kein Haushalt für 2025' });
    expect(brief.watch.map(line => line.text)).toEqual(expect.arrayContaining([expect.stringMatching(/^Drängendstes Thema: /), expect.stringMatching(/^Gestaltungskraft: \d+ von \d+ frei$/)]));
    // A pending decision comes first; the budget season is announced two months ahead.
    const pending = { ...state, campaign: { ...state.campaign, pendingDilemma: { instanceId: 'x', dilemmaId: 'first-100-days', round: 1 } } };
    expect(briefing(pending)!.agenda[0].text).toMatch(/^Entscheidung: /);
    expect(briefing({ ...governmentState(3, 42) })!.agenda.map(line => line.text)).toContain('Im Juni: Haushaltsaufstellung für 2026');
    expect(phaseTitle(governmentState(30, 42))).toBe('Die Reformbilanz wächst');
    expect(briefing({ ...state, world: null })).toBeNull();
  });

  it('reports what a month did: a bill moving through its stages, events, goals with their distance (multi-round)', () => {
    let state = withGoals(governmentState(1, 42));
    expect(monthReport(state)).toBeNull();
    state = loop.resolveAction({ ...state, hand: [card] }, card);
    const reports = [];
    for (let i = 0; i < 6; i++) {
      state = month(state);
      reports.push(monthReport(state)!);
    }
    expect(reports[0]).toMatchObject({ round: 2, month: 'Februar 2025' });
    expect(reports[0].laws[0]).toMatchObject({ tone: 'positive', text: 'Gesetz zur Erhöhung des Mindestlohns: Koalitionsausschuss passiert', detail: 'Als Nächstes im Kabinett, Entscheidung frühestens im Juni 2025.' });
    // The month named is the month whose report enacts it, and every report on the way names the same one (month walk,
    // December 23: the reports said July of a law the stage track dated June and the turn enacted in June).
    // The chief of staff says what the bill cleared, so that two good months do not read alike (month walk, December 23).
    expect(chiefOfStaffLine(reports[0])).toMatch(/^„Gesetz zur Erhöhung des Mindestlohns“ ist durch den Koalitionsausschuss\. /);
    expect(chiefOfStaffLine(reports[1])).toMatch(/^„Gesetz zur Erhöhung des Mindestlohns“ ist durchs Kabinett\. /);
    expect(chiefOfStaffLine(reports[0]).split('. ')[1]).not.toBe(chiefOfStaffLine(reports[1]).split('. ')[1]);
    const enactedIn = reports.find(report => report.laws.some(line => line.text === 'Beschlossen: Gesetz zur Erhöhung des Mindestlohns'));
    expect(enactedIn?.month).toBe('Juni 2025');
    for (const report of reports) {
      const line = report.laws.find(entry => entry.text.startsWith('Gesetz zur Erhöhung des Mindestlohns: '));
      if (line) expect(line.detail).toMatch(/Entscheidung frühestens im Juni 2025\.$/);
    }
    // The groups' campaigns on the bill share one line.
    expect(reports[0].events.map(line => line.text)).toEqual(expect.arrayContaining([expect.stringMatching(/^Verbände zu „Gesetz zur Erhöhung des Mindestlohns“: dafür Gewerkschaften/)]));
    // (Motions of the opposition are reported with the laws too; the player's bill is looked up by its title.)
    const decided = reports.flatMap(report => report.laws).find(line => /^(Beschlossen|Gescheitert).*Gesetz zur Erhöhung des Mindestlohns$/.test(line.text))!;
    expect(decided).toBeDefined();
    // Goals carry how far they are from their target.
    expect(reports[0].goals.find(line => line.text.endsWith('Mindestlohn 15 €'))).toMatchObject({ text: 'Ziel offen: Mindestlohn 15 €', detail: expect.stringMatching(/– noch 2,18 €\/h entfernt$/) });
    // Every line is grounded in the world: numbers only when they moved, each with its drivers.
    for (const line of reports.flatMap(report => report.numbers)) expect(line.text).toMatch(/[+−]\d/);
    // Once enacted, the player's law is named when it works in full, and the rule's own line („Wirkt jetzt voll:
    // Gesetzlicher Mindestlohn“) gives way to the law's (December 23, 2026).
    const full = (report: MonthReport) => (report.taking ?? []).find(line => line.text.startsWith('Wirkt jetzt voll: '));
    let later = state;
    for (let i = 0; i < 10 && !full(monthReport(later)!); i++) later = month(later);
    if (decided.text.startsWith('Beschlossen')) {
      expect(full(monthReport(later)!)).toMatchObject({ text: 'Wirkt jetzt voll: Gesetz zur Erhöhung des Mindestlohns', bill: 'Gesetz zur Erhöhung des Mindestlohns', detail: expect.stringMatching(/^Prekär Beschäftigte & Geringverdienende: \+\d+ € im Monat\.$/) });
      expect(monthReport(later)!.inForce.map(line => line.text)).not.toContain('Wirkt jetzt voll: Gesetzlicher Mindestlohn');
    }
  });

  it('watches a Landtag election in the next three months: the Bundesrat may change (G32)', () => {
    const state = governmentState(12, 4);
    const lines = briefing(state)!.watch.map(line => line.text);
    expect(lines).toContain('Landtagswahlen im März 2026: Baden-Württemberg und Rheinland-Pfalz');
    expect(briefing(governmentState(4, 4))!.watch.some(line => line.text.startsWith('Landtagswahl'))).toBe(false);
  });

  it('watches slow developments only once they are unusual: a trade dispute, energy prices, stressed budgets, a captured broadcaster, norm-breaking', () => {
    const state = governmentState(3, 4);
    expect(worldWatch(state.world!)).toEqual([]);
    const world = state.world!;
    const strained = {
      ...world,
      variables: {
        ...world.variables, 'trade.usTariff': 16.5, 'trade.exportGap': -2.1, 'energy.price': 140, 'kommunen.stress': 2.5, 'kommunen.balance': -35.6, 'laender.stress': 1.8, 'laender.balance': -28.7, 'laender.cuts': 6.2,
        'media.capture.oer': 0.55, 'media.reach.oer': 0.7, 'norms.SPD': 1.5, 'norms.AFD': 2.4, 'gg.deficitPct': 3.4, 'eu.excessiveDeficit': 1,
      },
    };
    const lines = worldWatch(strained);
    expect(lines.map(line => line.text)).toEqual([
      'Handelsstreit: US-Zoll 16,5 %',
      'Energiepreise bei 140 (Start 100)',
      'Kassen von Ländern und Kommunen unter Druck',
      'Schuldenbremse der Länder: 6,2 Mrd. € Kürzungen im Jahr',
      'EU-Defizitverfahren läuft (3,4 % des BIP)',
      'ARD/ZDF abhängig von denen, die die Gremien besetzen (55 %)',
      'ARD/ZDF erreicht 70 % seines früheren Publikums',
      'Dein Ruf in Machtfragen: Normbrüche 1,5',
      'AfD greift nach den Regeln des Wettbewerbs',
    ]);
    expect(lines[0].detail).toMatch(/^Die Exporte liegen 2,1 % unter dem Trend/);
    // Before the procedure: a count close to the limit is worth watching, whatever the debt brake allows.
    expect(worldWatch({ ...world, variables: { ...world.variables, 'gg.deficitPct': 2.9 } }).map(line => line.text)).toEqual(['Defizit nahe der EU-Grenze: 2,9 % von höchstens 3,0 %']);
    // The climate target (October 28): today's gap only before the March data, a large one at any time.
    expect(worldWatch({ ...world, meta: { ...world.meta, round: 13 } }).map(line => line.text)).toEqual(['Klimaziel 2030: 30 Mio. t Lücke']);
    expect(worldWatch({ ...world, variables: { ...world.variables, 'emissions.gap': 64.6 } }).map(line => line.text)).toEqual(['Klimaziel 2030: 65 Mio. t Lücke']);
    expect(lines[2].detail).toMatch(/Defizit der Kommunen 35,6 Mrd\. €, der Länder 28,7 Mrd\. € im Jahr.*nur noch \d,\d Mrd\. € Einnahmeausfälle\.$/);
    expect(briefing({ ...state, world: strained })!.watch.map(line => line.text)).toEqual(expect.arrayContaining(lines.map(line => line.text)));
  });

  it('watches the pension rate from September: the formula\'s estimate for January, and what a cap costs the federal budget', () => {
    const world = governmentState(3, 4).world!;
    const october = { ...world, meta: { ...world.meta, round: 9 } };
    // A reserve that ends the year near the floor: the formula must raise the rate.
    const short = { ...october, variables: { ...october.variables, 'pension.reserve': 2, 'pension.balance': -6 } };
    const raise = worldWatch(short).find(line => line.text.startsWith('Rentenbeitrag'))!;
    expect(raise.text).toMatch(/^Rentenbeitrag steigt im Januar 2026 voraussichtlich auf (19|2\d),\d %$/);
    expect(raise.tone).toBe('warning');
    expect(raise.detail).toContain('§ 158 SGB VI');
    // Before September, no estimate; a full reserve, no change.
    expect(worldWatch({ ...short, meta: { ...short.meta, round: 6 } }).some(line => line.text.startsWith('Rentenbeitrag'))).toBe(false);
    expect(worldWatch(october).some(line => line.text.startsWith('Rentenbeitrag'))).toBe(false);
    const capped = worldWatch({ ...world, variables: { ...world.variables, 'pension.extraSubsidy': 7.4, 'pension.neededRate': 20.4 } });
    expect(capped.find(line => line.text.startsWith('Die Beitragsobergrenze'))).toMatchObject({ text: 'Die Beitragsobergrenze kostet den Bund 7,4 Mrd. € im Jahr' });
  });

  it('marks goals that were just met or lost', () => {
    const state = withGoals(governmentState(4, 42));
    const raised = { ...state, world: { ...state.world!, institutions: { ...state.world!.institutions, minimum_wage: {
      ...state.world!.institutions.minimum_wage,
      parameters: { ...state.world!.institutions.minimum_wage.parameters, hourlyEur: 15 },
      history: [...state.world!.institutions.minimum_wage.history, { round: 4, parameter: 'hourlyEur', from: 12.82, to: 15, sourceLogId: 'test' }],
    } } } } as GameState;
    expect(goalLines(raised).find(line => line.text.includes('Mindestlohn'))).toMatchObject({ tone: 'positive', text: 'Ziel jetzt erfüllt: Mindestlohn 15 €' });
  });

  it('lets advisers rank actions by the player\'s goals, today\'s chances and the forecast, including a draft to a goal', () => {
    const state = withGoals(governmentState(1, 42));
    const advice = recommendations(state);
    expect(advice).toHaveLength(3);
    expect(advice[0]).toMatchObject({ kind: 'card', id: 'gov-minimum-wage', title: 'Mindestlohn-Paket einbringen' });
    expect(advice[0].reasons).toEqual(expect.arrayContaining(['bringt dich deinem Ziel näher: Mindestlohn 15 €', 'Einspruchsgesetz: heute mehrheitsfähig']));
    expect(advice[0].forecast.length).toBeGreaterThan(0);
    const draft = advice.find(entry => entry.kind === 'draft')!;
    expect(draft).toMatchObject({ title: 'Gesetzentwurf: Gesetzlicher Mindestlohn auf 15 €/h', draft: { changes: [{ institution: 'minimum_wage', parameter: 'hourlyEur', value: 15 }] } });
    expect(draft.reasons).toContain('kostet keinen Monat, bindet aber Gestaltungskraft');
    // Forecast like a card (December 22, 2026): its law is news too, and the player sees what it would do.
    expect(draft.forecast.length).toBeGreaterThan(0);
    // Deterministic, and silent once the month's card is played or a decision waits.
    expect(recommendations(state).map(entry => entry.id)).toEqual(advice.map(entry => entry.id));
    expect(recommendations({ ...state, actionPlayed: true }).every(entry => entry.kind === 'draft')).toBe(true);
    expect(recommendations({ ...state, campaign: { ...state.campaign, result: { reason: 'election', voteShares: {}, goals: [] } as never } })).toEqual([]);
  });

  it('answers a setback with the moves that remain (vision 9.1)', () => {
    let state = loop.introduceBill(withGoals(governmentState(4, 42)), { changes: [{ institution: 'wealth_tax', parameter: 'ratePct', value: 1 }] });
    state = month(state);
    const laws = monthReport(state)!.laws;
    expect(laws[0]).toMatchObject({ tone: 'negative', text: 'Gescheitert im Koalitionsausschuss: Gesetz zur Änderung: Vermögensteuer' });
    expect(laws[1]).toMatchObject({ tone: 'neutral', text: 'Was jetzt?', detail: expect.stringMatching(/^Die CDU\/CSU hält hier eine rote Linie\. Möglich: in der Werkstatt einen kleineren Schritt prüfen, den Game Master nach einem Weg fragen, bei dem die CDU\/CSU ihr Gesicht wahren kann/) });
  });
});


describe('the media echo names its story (audit, December 15)', () => {
  it('picks the most present story about the player whose tone points the way the number moved', () => {
    const world = governmentState(2, 42).world!;
    const story = (id: string, title: string, intensity: number, tone: number, subject = world.meta.player) => ({ id, round: world.meta.round, title, issue: null, subject, frame: 'conflict' as const, stance: null, channel: 'press' as const, intensity, tones: { bild: tone, faz: tone } });
    const withStories = { ...world, narratives: [story('a', 'Kleiner Erfolg', 0.2, 0.3), story('b', 'Großer Erfolg', 0.6, 0.4), story('c', 'Ärger', 0.9, -0.5), story('d', 'Über die AfD', 1, 0.9, 'AFD')] };
    expect(leadStory(withStories, 1)).toBe('Großer Erfolg');
    expect(leadStory(withStories, -1)).toBe('Ärger');
    expect(leadStory({ ...world, narratives: [] }, 1)).toBeNull();
  });
});

describe('what to do after a defeat names who blocked (walk as the CDU/CSU, December 23, 2026)', () => {
  it('names the partner that holds the red line, or that wants to be asked first', () => {
    expect(nextMoves('coalition', 'SPD blockiert: Rote Linie', 'SPD')).toMatch(/^Die SPD hält hier eine rote Linie\. .* bei dem die SPD ihr Gesicht wahren kann,/);
    expect(nextMoves('coalition', 'Grüne blockiert: Rote Linie', 'Grüne')).toMatch(/^Die Grünen halten hier eine rote Linie\. .* bei dem die Grünen ihr Gesicht wahren können,/);
    expect(nextMoves('coalition', 'BSW blockiert: dient ihren Zielen nicht', 'BSW')).toMatch(/^Möglich: beim nächsten Versuch vorher ein Gespräch mit dem BSW führen \(Auftrag an dein Team\) und seinen Preis erfahren,/);
    expect(nextMoves('coalition', 'CDU/CSU blockiert: dient ihren Zielen nicht')).toMatch(/ein Gespräch mit der CDU\/CSU führen \(Auftrag an dein Team\) und ihren Preis erfahren,/);
  });
});
