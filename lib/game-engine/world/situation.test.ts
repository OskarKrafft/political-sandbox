// @vitest-environment node
import { ministersFactor } from './people-core';
import { describe, expect, it } from 'vitest';
import type { World, WorldChange } from '@/lib/types/world';
import { governmentState } from '../test-helpers';
import { redLineStatus, situationReport } from '../situation-report';
import { stepWorld } from './engine';
import { directGetter } from './fiscal';
import { applyActs } from './engine';
import { changeImpact, coalitionStance, oppositionStance, taxLimitCrossed } from './legislation';
import {
  agendaCapacity, agreementBandNow, billCost, consentedCrossing, electionCloseness, fiscalDisciplineNow, fiscalRedLine, formatFactors,
  monthsToElection, pocketbookWeight, recentCrisis, redLineFirmness, taxIncreaseLimitNow,
} from './situation';

const base = (round = 2): World => governmentState(round, 4).world!;
const set = (institution: string, parameter: string, value: number): WorldChange => ({ kind: 'set_parameter', institution, parameter, value });
const withVariables = (world: World, variables: Record<string, number>): World => ({ ...world, variables: { ...world.variables, ...variables } });
const electionIn = (world: World, months: number): World => ({ ...world, meta: { ...world.meta, electionRound: world.meta.round + months } });
const crisis = (world: World): World => ({ ...world, log: [...world.log, { kind: 'shock', round: world.meta.round, magnitude: 0.3 } as World['log'][number]] });
const labels = (factors: { label: string }[]) => factors.map(factor => factor.label);
const gap = (world: World, bn: number): World => withVariables(world, { 'budget.room': -bn, 'budget.plannedRoom': -bn });
/** No gap under the debt brake, so that only the factor under test moves a fiscal line. */
const balanced = (world: World): World => withVariables(world, { 'budget.room': 10, 'budget.plannedRoom': 10 });
const warm = (world: World): World => ({
  ...withVariables(world, { 'satisfaction.CDU': 80 }),
  actors: { ...world.actors, CDU: { ...world.actors.CDU, memory: [...world.actors.CDU.memory, { from: 'SPD', kind: 'concession', size: 2, round: world.meta.round } as World['actors'][string]['memory'][number]] } },
});

/** Engine text with its model-number markers (text/model-numbers) removed. */
const plainText = (text: string) => text.replace(/\u2060/g, '');

describe('behaviour as disposition × situation (owner\'s design rule)', () => {
  it('knows how close the election is: nothing a year before, everything in its month', () => {
    const world = base();
    expect(monthsToElection(world)).toBe(54);
    expect(electionCloseness(world)).toBe(0);
    expect(electionCloseness(electionIn(world, 12))).toBe(0);
    expect(electionCloseness(electionIn(world, 6))).toBe(0.5);
    expect(electionCloseness(electionIn(world, 0))).toBe(1);
    const unknown = { ...world, meta: { ...world.meta, electionRound: undefined } };
    expect(monthsToElection(unknown)).toBeNull();
    expect(electionCloseness(unknown)).toBe(0);
  });

  it('makes fiscal discipline a disposition the situation moves: budget pressure, the finance ministry, a crisis, the election', () => {
    const world = base();
    const get = directGetter(world);
    // The SPD holds the finance ministry: stricter than its programme alone.
    const spd = fiscalDisciplineNow(world, world.actors.SPD, get);
    expect(spd.base).toBe(0.4);
    expect(labels(spd.factors)).toContain('führt das Finanzministerium');
    expect(spd.value).toBeCloseTo(0.48, 1);
    // Visible budget pressure makes everyone stricter; a crisis and the coming election make them looser.
    const pressed = withVariables(world, { 'problem.budget_taxes': world.variables['reference.problem.budget_taxes'] + 0.3 });
    const cdu = (w: World) => fiscalDisciplineNow(w, w.actors.CDU, directGetter(w));
    expect(cdu(pressed).value).toBeCloseTo(1.3);
    expect(labels(cdu(pressed).factors)).toEqual(['wachsender Haushaltsdruck']);
    expect(cdu(crisis(world)).value).toBeCloseTo(0.6 * cdu(world).value);
    expect(labels(cdu(crisis(world)).factors)).toContain('Krise');
    expect(cdu(electionIn(world, 0)).value).toBeCloseTo(0.7 * cdu(world).value);
    // Pressure is bounded: discipline never more than halves or grows by half from it.
    expect(cdu(withVariables(world, { 'problem.budget_taxes': 5 })).value).toBeCloseTo(1.5 * cdu(world).base, 1);
  });

  it('lets a gap and a crisis widen the tolerance for tax increases, and the election narrow it', () => {
    const world = base();
    const get = directGetter(world);
    expect(taxIncreaseLimitNow(world, world.actors.SPD, get)).toBeNull();
    const now = taxIncreaseLimitNow(world, world.actors.CDU, get)!;
    expect(now.base).toBe(0.2);
    expect(labels(now.factors)).toEqual(['Lücke unter der Schuldenbremse']);
    expect(now.value).toBeGreaterThan(now.base);
    const inCrisis = taxIncreaseLimitNow(crisis(world), world.actors.CDU, get)!;
    expect(inCrisis.value).toBeCloseTo(1.5 * now.value);
    const beforeElection = taxIncreaseLimitNow(electionIn(world, 0), world.actors.CDU, get)!;
    expect(beforeElection.value).toBeCloseTo(0.5 * now.value);
    expect(formatFactors(beforeElection.factors)).toMatch(/^Lücke unter der Schuldenbremse ×1,\d+ · Wahl naht ×0,5$/);
  });

  it('lets the coalition climate and the election decide how far the agreement reaches', () => {
    const world = base();
    expect(agreementBandNow(world, 'medium', { goodwill: 0, reciprocity: 0 })).toEqual({ base: 0.12, value: 0.12, factors: [] });
    expect(agreementBandNow(world, 'medium', { goodwill: 1, reciprocity: 1 })).toMatchObject({ value: 0.18, factors: [{ label: 'gutes Koalitionsklima', value: 1.5 }] });
    expect(agreementBandNow(world, 'medium', { goodwill: -1, reciprocity: -1 })).toMatchObject({ value: 0.06, factors: [{ label: 'angespanntes Koalitionsklima', value: 0.5 }] });
    expect(agreementBandNow(electionIn(world, 0), 'high', { goodwill: 0, reciprocity: 0 }).value).toBeCloseTo(0.2 * 0.6);
    // A bill beyond the narrowed band names what narrowed it.
    const tense = withVariables(electionIn(world, 2), { 'satisfaction.CDU': 20 });
    tense.meta = { ...tense.meta, agreement: { ...tense.meta.agreement, klima_umwelt_infrastruktur: { level: 'medium', owningParty: 'SPD' } } };
    const moderate = changeImpact(tense, [set('rail_investment', 'bnPerYear', 12)]);
    expect(Math.abs(moderate.course.infrastructure)).toBeLessThan(0.12);
    const calm = { ...world, meta: { ...world.meta, agreement: tense.meta.agreement } };
    expect(coalitionStance(calm, 'CDU', 'SPD', changeImpact(calm, [set('rail_investment', 'bnPerYear', 12)])).reason).toContain('im Koalitionsvertrag vereinbart');
    expect(coalitionStance(tense, 'CDU', 'SPD', moderate).reason).toMatch(/geht über den Koalitionsvertrag hinaus, der Spielraum ist enger: angespanntes Koalitionsklima, Wahl naht \u2060\(angespanntes Koalitionsklima ×0,\d+ · Wahl naht ×0,\d+\)\u2060/);
  });

  it('weighs the own wallet by the household budget, losses, the cost of living and the election', () => {
    const world = base();
    const get = directGetter(world);
    const tight = pocketbookWeight(world, world.actors.precarious, 4, 1, get);
    const cushioned = pocketbookWeight(world, world.actors.self_employed, 4, 1, get);
    expect(tight.factors[0]).toMatchObject({ label: 'knappes Budget' });
    expect(cushioned.factors[0]).toMatchObject({ label: 'finanzielles Polster' });
    expect(tight.value).toBeGreaterThan(cushioned.value);
    // Losses weigh twice as much as gains.
    expect(pocketbookWeight(world, world.actors.precarious, 4, -1, get).value).toBeCloseTo(2 * tight.value);
    // Rising prices make every euro count more, up to twice.
    const dear = withVariables(world, { 'problem.money': world.variables['reference.problem.money'] + 0.25 });
    expect(pocketbookWeight(dear, world.actors.precarious, 4, 1, directGetter(dear)).factors).toContainEqual({ label: 'Teuerung drückt', value: 1.5 });
    expect(pocketbookWeight(electionIn(world, 0), world.actors.precarious, 4, 1, get).value).toBeCloseTo(1.5 * tight.value);
    // Without the assumption there is nothing to weigh.
    expect(pocketbookWeight(world, world.actors.precarious, 0, 1, get).value).toBe(0);
  });

  it('measures what a government can carry and what each bill binds', () => {
    const world = base();
    expect(billCost(world, 'executive', {})).toBe(15);
    expect(billCost(world, 'federal_law', { labour: 0.1 })).toBe(35);
    expect(billCost(world, 'constitutional_amendment', { budget_taxes: -0.9 })).toBe(80);
    expect(billCost(world, null, {})).toBe(25);
    const impactOf = () => ({ procedure: 'federal_law', course: {} });
    const full = agendaCapacity(world, impactOf);
    expect(full).toMatchObject({ bound: 0, pending: [] });
    // Seven of twelve ministries, a stable coalition, and the ministers' expertise in office.
    const ministers = ministersFactor(world)!;
    expect(ministers.value).toBeGreaterThan(0.95);
    expect(ministers.value).toBeLessThan(1.1);
    expect(full.total.value).toBeCloseTo(100 * (0.6 + 0.9 * 7 / 12) * ministers.value, 0);
    // Fewer ministries and a shaky coalition mean less to carry.
    const junior = { ...world, meta: { ...world.meta, player: 'CDU' as const } };
    expect(agendaCapacity(junior, impactOf).total.value).toBeLessThan(full.total.value);
    const shaky = withVariables(world, { 'coalition.stability': 20 });
    expect(agendaCapacity(shaky, impactOf).total.factors).toContainEqual({ label: 'Stabilität der Koalition', value: expect.closeTo(0.71, 2) });
  });

  it('shows every situational value with its disposition and factors (transparent where it shapes play)', () => {
    const world = crisis(electionIn(base(), 3));
    const report = situationReport(world);
    expect(report.map(section => section.id)).toEqual(['capacity', 'persons', 'discipline', 'tax_limit', 'red_lines', 'forbearance', 'agreement', 'pocketbook']);
    expect(labels(report.find(section => section.id === 'persons')!.rows[0].factors)).toEqual(expect.arrayContaining(['Krise', 'Wahl naht']));
    const discipline = report.find(section => section.id === 'discipline')!;
    expect(discipline.rows.find(row => row.subject === 'SPD')).toMatchObject({ base: '0,4' });
    expect(labels(discipline.rows.find(row => row.subject === 'SPD')!.factors)).toEqual(expect.arrayContaining(['führt das Finanzministerium', 'Krise', 'Wahl naht']));
    const tax = report.find(section => section.id === 'tax_limit')!;
    expect(tax.rows.map(row => row.subject)).toEqual(['CDU/CSU', 'FDP', 'AfD']);
    expect(tax.rows[0].base).toMatch(/^0,2 % des BIP \([\d,]+ Mrd\. €\)$/);
    expect(report.find(section => section.id === 'agreement')!.rows[0].subject).toMatch(/\((hohe|mittlere|niedrige) Priorität, (SPD|CDU\/CSU)\)$/);
    expect(report.find(section => section.id === 'pocketbook')!.rows).toHaveLength(8);
    // Forbearance in the rules of competition (vision L7): every other party, the game's estimate as the disposition.
    const restraint = report.find(section => section.id === 'forbearance')!;
    expect(restraint.rows.map(row => row.subject)).not.toContain('SPD');
    expect(restraint.rows.find(row => row.subject === 'AfD')).toMatchObject({ base: '0,35', now: '0,35', factors: [] });
    expect(restraint.rows.find(row => row.subject === 'CDU/CSU')).toMatchObject({ base: '0,85' });
    // Without fiscal core, procedures, partner, assumptions and people only the red lines and the restraint in power remain.
    expect(situationReport({ ...world, fiscal: undefined, assumptions: {}, procedures: undefined, people: undefined, meta: { ...world.meta, partner: null } } as World).map(section => section.id)).toEqual(['red_lines', 'forbearance']);
  });

  it('turns the same tax increase from tolerated to a red line as the election comes closer, month by month', () => {
    // Multi-round: the world runs on; only the calendar moves the Union's tolerance (up to the month before the election:
    // in the election month itself the vote is held and the next election is four years away).
    // No foreign crisis either (December 14): only the calendar may move the tolerance here.
    let world = electionIn({ ...base(), crises: [] }, 15);
    const vat = [set('vat', 'ratePct', 19.7)];
    const verdicts: (string | null)[] = [];
    const tolerances: number[] = [];
    const election: number[] = [];
    for (let month = 0; month < 14; month++) {
      world = stepWorld(world);
      const get = directGetter(world);
      const limit = taxIncreaseLimitNow(world, world.actors.CDU, get)!;
      tolerances.push(limit.value);
      election.push(limit.factors.find(factor => factor.label === 'Wahl naht')?.value ?? 1);
      verdicts.push(taxLimitCrossed(world, world.actors.CDU, changeImpact(world, vat), get));
      expect(recentCrisis(world, get)).toBe(false);
    }
    expect(verdicts[0]).toBeNull();
    expect(plainText(verdicts.at(-1) ?? '')).toMatch(/^Rote Linie: keine Steuererhöhung dieser Größenordnung \([\d,]+ Mrd\. € pro Jahr, toleriert [\d,]+ Mrd\. € \(.*Wahl naht ×0,5\d*\)\)$/);
    // The calendar narrows the tolerance every month; a new budget year's gap can widen it again for a while.
    expect(election.every((value, month) => month === 0 || value <= election[month - 1])).toBe(true);
    expect(election.at(-1)).toBeLessThan(0.56);
    expect(tolerances.at(-1)!).toBeLessThan(tolerances[0] * 0.75);
    // Deterministic: the same months give the same values.
    let again = electionIn({ ...base(), crises: [] }, 15);
    for (let month = 0; month < 14; month++) again = stepWorld(again);
    expect(again.variables).toEqual(world.variables);
  });

  it('makes red lines firm, not absolute: crises and budget gaps soften them, the election hardens them', () => {
    const world = balanced(base(4));
    const get = directGetter(world);
    const [, migration] = world.actors.CDU.redLines!;
    const wealth = world.actors.CDU.redLines!.find(line => line.institution === 'wealth_tax')!;
    expect(fiscalRedLine(world, wealth)).toBe(true);
    expect(fiscalRedLine(world, migration)).toBe(false);
    expect(redLineFirmness(world, migration, get)).toEqual({ base: 1, value: 1, factors: [] });
    // A crisis softens every line, a budget gap only those on the budget; the tax limit's own threshold already moves with both.
    const pressed = gap(crisis(world), 60);
    const g = directGetter(pressed);
    expect(labels(redLineFirmness(pressed, migration, g).factors)).toEqual(['Krise']);
    expect(labels(redLineFirmness(pressed, wealth, g).factors)).toEqual(['Krise', 'Lücke unter der Schuldenbremse']);
    expect(redLineFirmness(pressed, null, g).factors).toEqual([]);
    // The election hardens a line by up to half; a law the party carried itself rankles half as much.
    expect(redLineFirmness(electionIn(world, 0), migration, get).value).toBeCloseTo(1.5);
    expect(redLineFirmness(world, wealth, get, true).factors).toEqual([{ label: 'selbst mitgetragen', value: 0.5 }]);
  });

  it('lets the Union swallow a wealth tax only when crisis, gap and a good coalition climate together outweigh its promise', () => {
    const world = base(4);
    const tax = [set('wealth_tax', 'ratePct', 0.5)];
    const judge = (w: World) => coalitionStance(w, 'CDU', 'SPD', changeImpact(w, tax), directGetter(w));
    expect(judge(world)).toMatchObject({ vote: 'no', reason: expect.stringMatching(/^Rote Linie: Keine Wiedereinführung der Vermögensteuer/) });
    // Crisis and gap soften the line, but without a good climate the Union still says no.
    expect(judge(gap(crisis(world), 60))).toMatchObject({ vote: 'no', reason: expect.stringMatching(/\(Festigkeit 0,\d+: Krise ×0,6 · Lücke unter der Schuldenbremse ×0,6\)\u2060$/) });
    // Goodwill and concessions alone do not buy the line either …
    expect(judge(warm(balanced(world))).vote).toBe('no');
    // … all together do.
    const accepted = judge(warm(gap(crisis(world), 60)));
    expect(accepted.vote).toBe('yes');
    expect(plainText(accepted.reason ?? '')).toMatch(/^überschreitet ihre rote Linie „Keine Wiedereinführung der Vermögensteuer“, trägt es aber mit · [a-zäöü ]+ \(Festigkeit 0,\d+: Krise ×0,6 · Lücke unter der Schuldenbremse ×0,6\), gegen ihre Linie, gutes Koalitionsklima, frühere Zugeständnisse/);
    // On the eve of the election the line is half again as firm; without the crisis the deal is off.
    expect(judge(electionIn(warm(gap(crisis(world), 60)), 0)).reason).toContain('Wahl naht ×1,5');
    expect(judge(electionIn(warm(gap(world, 60)), 0))).toMatchObject({ vote: 'no', reason: expect.stringContaining('Wahl naht ×1,5') });
    // The opposition weighs its lines the same way, without a coalition climate.
    expect(oppositionStance(balanced(world), 'AFD', changeImpact(world, tax))).toMatchObject({ vote: 'no', reason: 'Rote Linie: Keine Vermögensteuer' });
  });

  it('remembers who carried the law that crossed a line, and shows every line with its firmness', () => {
    const world = base(4);
    expect(consentedCrossing(world, 'CDU', world.actors.CDU.redLines!.find(line => line.institution === 'wealth_tax')!)).toBe(false);
    const enacted = applyActs(world, 'SPD', [{ kind: 'propose', title: 'Vermögensteuer', changes: [set('wealth_tax', 'ratePct', 0.5)] }], { id: 'x', title: 'x' }).world;
    const law = enacted.proposals!.at(-1)!;
    const carried: World = {
      ...balanced(enacted),
      institutions: { ...enacted.institutions, wealth_tax: { ...enacted.institutions.wealth_tax, parameters: { ...enacted.institutions.wealth_tax.parameters, ratePct: 0.5 } } },
      proposals: [{ ...law, status: 'enacted', record: [{ stage: 0, kind: 'coalition', round: 4, passed: true, note: '', votes: { byActor: { CDU: { vote: 'yes', weight: 1, reason: '' } }, yes: 1, no: 0, abstain: 0, required: 1, total: 1 } }] }],
    };
    const wealth = carried.actors.CDU.redLines!.find(line => line.institution === 'wealth_tax')!;
    expect(consentedCrossing(carried, 'CDU', wealth)).toBe(true);
    expect(consentedCrossing(carried, 'FDP', wealth)).toBe(false);
    const status = redLineStatus(carried, 'CDU');
    expect(status.find(line => line.label === wealth.label)).toMatchObject({ crossed: true, firmness: { value: 0.5, factors: [{ label: 'selbst mitgetragen', value: 0.5 }] } });
    expect(status.at(-1)).toMatchObject({ label: 'Keine größeren Steuererhöhungen', crossed: false });
    const rows = situationReport(carried).find(section => section.id === 'red_lines')!.rows;
    expect(rows.map(row => row.subject)).toEqual(expect.arrayContaining(['CDU/CSU: Keine Wiedereinführung der Vermögensteuer (überschritten)', 'AfD: Keine Vermögensteuer (überschritten)', 'FDP: Keine größeren Steuererhöhungen']));
    expect(rows.some(row => row.subject.startsWith('SPD'))).toBe(false);
  });
});
