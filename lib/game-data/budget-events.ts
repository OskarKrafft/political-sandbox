import type { CampaignDilemma, DilemmaChoice, PendingDilemma } from '../types/campaign';
import { verbFor, withArticle } from '../game-engine/world/party-names';
import type { ActorAct, World, WorldChange } from '../types/world';

/*
 * The annual budget (vision 4.2: "the budget cycle as a recurring annual
 * drama"). Every summer the finance ministry drafts next year's budget law
 * (Art. 110 GG). The world projects the gap the debt brake leaves; the
 * drafting party decides how to close it — or how to use room it has. The
 * draft is a bill like any other: the coalition committee, the Bundestag and
 * the Bundesrat decide it. Without a budget law at the start of a year the
 * provisional budget applies (Art. 111 GG). Amounts come from the world's
 * projection, never from authored numbers.
 */

export const BUDGET_DRAFT = 'budget-draft';
export const BUDGET_PARTNER = 'budget-partner';

export interface BudgetParams {
  /** Budget year the draft is for (it also covers any earlier year without a budget). */
  year: number;
  /** Projected borrowing beyond the debt brake in that year, € bn (0 if it complies). */
  gap: number;
  /** Projected room under the debt brake, € bn (0 if there is a gap). */
  room: number;
  /** 1 if the coalition partner holds the finance ministry and drafts. */
  partner: number;
  /** First year without a budget that the draft also covers. */
  fromYear: number;
}

const set = (institution: string, parameter: string, value: number): WorldChange => ({ kind: 'set_parameter', institution, parameter, value });
const adjust = (institution: string, parameter: string, by: number): WorldChange => ({ kind: 'adjust_parameter', institution, parameter, by });
const bn = (value: number) => `${value.toLocaleString('de-DE', { maximumFractionDigits: 1 })} Mrd. €`;
const roundUp = (value: number, step = 0.5) => Math.ceil(value / step - 1e-9) * step;

/**
 * Tax measures that raise about the given amount of federal revenue, in the
 * order a finance ministry would reach for them: enforcement, the top rate,
 * then the standard VAT rate. Yields come from the institutions' declared
 * revenue effects.
 */
export function revenuePackage(world: World, amount: number): { changes: WorldChange[]; raised: number } {
  const changes: WorldChange[] = [];
  let raised = 0;
  const federalYield = (institution: string, parameter: string) =>
    (world.institutions[institution]?.revenues ?? []).filter(effect => effect.parameter === parameter && effect.level === 'federal').reduce((sum, effect) => sum + effect.bnPerUnit, 0);
  // Ceilings a finance ministry would not go beyond in one legislature (authored): the rest must come from elsewhere.
  const steps: { institution: string; parameter: string; ceiling: number; step: number }[] = [
    { institution: 'tax_enforcement', parameter: 'strength', ceiling: 0.7, step: 0.05 },
    { institution: 'top_income_tax', parameter: 'topRatePct', ceiling: 48, step: 1 },
    { institution: 'vat', parameter: 'ratePct', ceiling: 21, step: 0.5 },
  ];
  for (const { institution, parameter, ceiling, step } of steps) {
    const remaining = amount - raised;
    const perUnit = federalYield(institution, parameter);
    const rule = world.institutions[institution];
    if (remaining <= 0.05 || perUnit <= 0 || !rule) continue;
    const headroom = Math.min(ceiling, rule.parameterDefinitions[parameter].max) - rule.parameters[parameter];
    const units = Math.min(headroom, roundUp(remaining / perUnit, step));
    if (units <= 0) continue;
    changes.push(adjust(institution, parameter, units));
    raised += units * perUnit;
  }
  return { changes, raised };
}

/** Spending cuts across the ministries (Haushaltsbegleitgesetz). */
const cuts = (amount: number): WorldChange => adjust('spending_restraint', 'cutsBn', roundUp(amount));

function title(params: BudgetParams, suffix = ''): string {
  const years = params.fromYear < params.year ? `Haushalte ${params.fromYear} und ${params.year}` : `Haushalt ${params.year}`;
  return `${years}${suffix ? ` ${suffix}` : ''}`;
}

const law = (params: BudgetParams): WorldChange => set('budget_law', 'enactedForYear', params.year);

/** Tax changes are separate bills (most need the Bundesrat's consent); the budget law itself is an objection law. */
const TAX_INSTITUTIONS = new Set(['vat', 'top_income_tax', 'tax_enforcement', 'solidarity_surcharge', 'corporate_tax', 'wealth_tax']);

function propose(params: BudgetParams, changes: WorldChange[], suffix: string, author?: string): ActorAct[] {
  const taxes = changes.filter(change => TAX_INSTITUTIONS.has(change.institution));
  const rest = changes.filter(change => !TAX_INSTITUTIONS.has(change.institution));
  const by = author ? { author } : {};
  return [
    { kind: 'propose', changes: [law(params), ...rest], title: `Haushaltsgesetz ${params.year}${suffix ? ` (${suffix})` : ''}`, ...by },
    ...(taxes.length ? [{ kind: 'propose' as const, changes: taxes, title: `Steueränderungsgesetz ${params.year}`, ...by }] : []),
  ];
}

function playerChoices(world: World, params: BudgetParams): DilemmaChoice[] {
  const gap = roundUp(params.gap);
  if (gap > 0) {
    const half = revenuePackage(world, gap / 2);
    const all = revenuePackage(world, gap);
    return [
      { id: 'balanced', title: 'Ausgewogen konsolidieren', description: `Die Lücke von ${bn(gap)} je zur Hälfte mit Kürzungen und höheren Einnahmen schließen.`, acts: [
        ...propose(params, [cuts(gap - half.raised), ...half.changes], 'Konsolidierung'),
      ] },
      { id: 'cuts', title: 'Ausgaben kürzen', description: `${bn(gap)} quer durch die Ressorts einsparen, wie es die Union verlangt.`, acts: [
        ...propose(params, [cuts(gap)], 'Kürzungen'),
        { kind: 'interact', target: world.meta.partner ?? 'CDU', interaction: 'cooperation', size: 1, issue: 'budget_taxes' },
      ] },
      { id: 'taxes', title: 'Einnahmen erhöhen', description: `Steuervollzug, Spitzensteuersatz und notfalls die Mehrwertsteuer sollen bis zu ${bn(gap)} einbringen.`, acts: [
        ...propose(params, all.changes, 'Steuererhöhungen'),
      ] },
      { id: 'emergency', title: 'Eine Notlage erklären', description: `Kredite über ${bn(gap)} jenseits der Schuldenbremse; der Bundestag muss mit der Mehrheit seiner Mitglieder eine außergewöhnliche Notsituation feststellen.`, acts: [
        ...propose(params, [set('emergency_borrowing', 'amountBn', gap), set('emergency_borrowing', 'validForYear', params.year)], 'Notlagenkredite'),
      ] },
    ];
  }
  const room = Math.max(1, Math.floor(params.room));
  return [
    { id: 'plain', title: 'Haushalt ohne neue Vorhaben', description: 'Den Spielraum als Reserve behalten.', acts: [...propose(params, [], '')] },
    { id: 'invest', title: 'Spielraum für Investitionen nutzen', description: `${bn(room)} zusätzlich für Schiene und Wohnungsbau.`, acts: [
      ...propose(params, [adjust('rail_investment', 'bnPerYear', room / 2), adjust('public_housing', 'bnPerYear', room / 2)], 'Investitionen'),
    ] },
    { id: 'relief', title: 'Spielraum für Entlastungen nutzen', description: `${bn(room)} für niedrigere Strompreise.`, acts: [
      ...propose(params, [adjust('energy_relief', 'bnPerYear', room)], 'Entlastungen'),
    ] },
  ];
}

function partnerChoices(world: World, params: BudgetParams): DilemmaChoice[] {
  const partner = world.meta.partner ?? 'CDU';
  const gap = roundUp(params.gap);
  if (gap > 0) {
    const enforcement = revenuePackage(world, Math.min(gap * 0.4, 4));
    return [
      { id: 'agree', title: 'Dem Sparhaushalt zustimmen', description: `Die Union schließt die Lücke von ${bn(gap)} allein mit Kürzungen.`, acts: [
        ...propose(params, [cuts(gap)], 'Kürzungen', partner),
        { kind: 'interact', target: partner, interaction: 'concession', size: 1, issue: 'budget_taxes' },
      ] },
      { id: 'soften', title: 'Nachverhandeln', description: 'Weniger Kürzungen, dafür ein schärferer Steuervollzug.', acts: [
        ...propose(params, [cuts(gap - enforcement.raised), ...enforcement.changes], 'Kompromiss', partner),
        { kind: 'interact', target: partner, interaction: 'cooperation', size: 1, issue: 'budget_taxes' },
      ] },
      { id: 'block', title: 'Den Entwurf blockieren', description: 'Kein Haushalt mit diesen Kürzungen — notfalls gilt ab Januar die vorläufige Haushaltsführung.', acts: [
        { kind: 'interact', target: partner, interaction: 'public_conflict', size: 2, issue: 'budget_taxes' },
      ] },
    ];
  }
  const room = Math.max(1, Math.floor(params.room));
  const soli = world.institutions.solidarity_surcharge;
  const soliCut = soli ? Math.min(soli.parameters.ratePct, roundUp(room / Math.max(0.1, (soli.revenues ?? []).reduce((sum, effect) => sum + effect.bnPerUnit, 0)), 0.5)) : 0;
  return [
    { id: 'agree', title: 'Entlastungen der Union mittragen', description: `Die Union will den Spielraum von ${bn(room)} für einen niedrigeren Solidaritätszuschlag nutzen.`, acts: [
      ...propose(params, soliCut > 0 ? [adjust('solidarity_surcharge', 'ratePct', -soliCut)] : [], 'Entlastungen', partner),
      { kind: 'interact', target: partner, interaction: 'concession', size: 1, issue: 'budget_taxes' },
    ] },
    { id: 'soften', title: 'Haushalt ohne neue Vorhaben', description: 'Den Spielraum als Reserve behalten.', acts: [
      ...propose(params, [], '', partner),
      { kind: 'interact', target: partner, interaction: 'cooperation', size: 1, issue: 'budget_taxes' },
    ] },
    { id: 'block', title: 'Den Entwurf blockieren', description: 'Öffentlich gegen die Prioritäten des Finanzministers stellen.', acts: [
      { kind: 'interact', target: partner, interaction: 'public_conflict', size: 2, issue: 'budget_taxes' },
    ] },
  ];
}

/** The budget situation as a dilemma; its amounts were fixed when it arose (stored with the pending situation). */
export function budgetDilemma(world: World, params: BudgetParams): CampaignDilemma {
  const partner = params.partner >= 0.5;
  const partnerName = world.meta.partner ? world.actors[world.meta.partner]?.displayName ?? world.meta.partner : 'CDU/CSU';
  const gap = roundUp(params.gap);
  const id = partner ? BUDGET_PARTNER : BUDGET_DRAFT;
  const situation = gap > 0
    ? `Nach der Projektion des Finanzministeriums fehlen ${bn(gap)}, um die Schuldenbremse einzuhalten.`
    : `Die Projektion lässt einen Spielraum von ${bn(Math.max(0, params.room))} unter der Schuldenbremse.`;
  return {
    id,
    title: partner ? `${title(params)}: der Entwurf ${withArticle(partnerName, 'genitive')}` : `${title(params)}: Ihr Entwurf`,
    description: `${situation} ${partner ? `Das Finanzministerium ${verbFor(partnerName, 'führt', 'führen')} ${withArticle(partnerName, 'nominative')}; ${verbFor(partnerName, 'sie legt ihren', 'sie legen ihren')} Entwurf vor.` : 'Als Finanzministerium legen Sie den Entwurf vor.'} Das Haushaltsgesetz durchläuft Koalitionsausschuss, Kabinett, Bundestag und Bundesrat. Fehlt zu Jahresbeginn ein Haushalt, ruhen neue Vorhaben (vorläufige Haushaltsführung).`,
    trigger: { kind: 'budget', year: params.year },
    choices: partner ? partnerChoices(world, params) : playerChoices(world, params),
  };
}

export const isBudgetDilemma = (pending: Pick<PendingDilemma, 'dilemmaId'>): boolean =>
  pending.dilemmaId === BUDGET_DRAFT || pending.dilemmaId === BUDGET_PARTNER;

/**
 * The budget of a government without the SPD (several legislative terms): the
 * party that holds the finance ministry drafts it by its own line on taxes and
 * spending — cuts if it wants a lean state, enforcement and the top rate if it
 * wants more public spending, half and half in between. A decision of an AI
 * actor, logged as its act; the procedure decides it like any budget.
 */
export function governmentBudgetActs(world: World, params: BudgetParams, author: string): ActorAct[] {
  const gap = roundUp(params.gap);
  if (gap <= 0) return propose(params, [], '', author);
  return propose(params, ...budgetMix(world, gap, coalitionBudgetLine(world, params, author)), author);
}

/**
 * The line the finance ministry drafts on (December 3, 2026). Self-play found
 * an AI-led government that never passed a budget: the ministry drafted on its
 * own party's line alone, and the partner blocked the same draft year after
 * year. A ministry drafts for its coalition: the governing parties' lines
 * weighted by seats, and after each failed draft for the same year it moves
 * halfway towards the partner furthest from it — the price of getting a budget.
 */
export function coalitionBudgetLine(world: World, params: Pick<BudgetParams, 'year'>, author: string): number {
  const governing = world.meta.governingParties as string[];
  const lineOf = (party: string) => world.actors[party]?.preferences.ideal.budget_taxes ?? 0.5;
  const seats = (party: string) => Math.max(1, world.variables[`seats.${party}`] ?? 1);
  const total = governing.reduce((sum, party) => sum + seats(party), 0);
  let line = governing.length ? governing.reduce((sum, party) => sum + lineOf(party) * seats(party), 0) / total : lineOf(author);
  const failed = (world.proposals ?? []).filter(proposal => proposal.status === 'failed' && proposal.title.includes(String(params.year))
    && proposal.changes.some(change => change.institution === 'budget_law')).length;
  const furthest = governing.reduce((far, party) => Math.abs(lineOf(party) - line) > Math.abs(far - line) ? lineOf(party) : far, line);
  for (let attempt = 0; attempt < failed; attempt++) line += (furthest - line) / 2;
  return line;
}

function budgetMix(world: World, gap: number, line: number): [WorldChange[], string] {
  if (line < 0.45) return [[cuts(gap)], 'Kürzungen'];
  if (line > 0.6) {
    const all = revenuePackage(world, gap);
    return [[...(all.raised < gap ? [cuts(gap - all.raised)] : []), ...all.changes], 'Steuererhöhungen'];
  }
  const half = revenuePackage(world, gap / 2);
  return [[cuts(gap - half.raised), ...half.changes], 'Konsolidierung'];
}
