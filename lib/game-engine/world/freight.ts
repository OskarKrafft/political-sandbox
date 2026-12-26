import type { FreightCity, FreightLedger, FreightProject, Institution, World, WorldChange } from '@/lib/types/world';
import { applyChange, rampValue } from './changes';
import type { MechanicDefinition } from './context';
import { clamp } from './math';
import { model, type ModelConstants } from './settings';

// Fictional, equal-cost construction sections. The two operators can decline
// each successive section. G66: no employment, city tax or rent effects yet.
const SITES = {
  duisburg: { name: 'Hafenbahn Duisburg', cost: 80, months: 10 },
  leipzig: { name: 'Güterhof Leipzig', cost: 60, months: 8 },
};
export const FREIGHT_CITIES = ['duisburg', 'leipzig'] as const;
type Economics = ModelConstants['freight'];
type Offer = { bnPerYear: number; pilotPct: number; duisburgPct: number; grantPct: number; yieldPct: number; provisional: boolean };

export function initialFreight(): FreightLedger {
  const empty = (): FreightProject => ({ public: 0, private: 0, status: 'idle' });
  return { duisburg: empty(), leipzig: empty(), additional: 0, elsewhere: 0 };
}

export function freightSite(ledger: FreightLedger, city: FreightCity) {
  const site = ledger[city];
  const cost = SITES[city].cost;
  const built = site.public + site.private;
  return { ...site, cost, built, progress: site.status === 'open' ? 1 : clamp(built / cost) };
}

/** What the next tranche earns versus the return on the capital at risk.
 * The operator supplies its own equipment alongside the federal works.
 * Values in percentage points per year, relative to total construction cost. */
export function operatorTerms(city: FreightCity, grantPct: number, yieldPct: number, economics: Economics) {
  const margin = city === 'duisburg' ? economics.duisburgMargin : economics.leipzigMargin;
  const rate = Math.max(0, yieldPct + economics.premium);
  const hurdle = (1 - grantPct / 100) * rate;
  return { margin, rate, hurdle, accepts: margin + 1e-10 >= hurdle, minimum: rate ? Math.ceil(clamp(1 - margin / rate) * 100 - 1e-9) : 0 };
}

export function freightOffer(world: World, city: FreightCity, grantPct: number) {
  return operatorTerms(city, grantPct, world.variables['macro.bondYield'], model(world).freight);
}

/** Both cities see the same month's offer. Unused money goes to the wider
 * programme, never to the other site. No second charge to the budget. */
export function advanceFreight(previous: FreightLedger, terms: Offer, economics: Economics): FreightLedger {
  const additional = terms.bnPerYear * 1000 / 12;
  const envelope = additional * terms.pilotPct / 100;
  const grant = terms.grantPct / 100;
  const next = { ...previous, additional: previous.additional + additional };
  let used = 0;
  for (const city of FREIGHT_CITIES) {
    const site = previous[city];
    if (site.status === 'open') continue;
    const { cost, months } = SITES[city];
    const available = envelope * (city === 'duisburg' ? terms.duisburgPct : 100 - terms.duisburgPct) / 100;
    const waiting = (status: FreightProject['status']) => { next[city] = { ...site, status }; };
    if (terms.provisional && site.public === 0 && available > 0) { waiting('budget'); continue; }
    if (!grant || available <= 0) { waiting('idle'); continue; }
    if (!operatorTerms(city, terms.grantPct, terms.yieldPct, economics).accepts) { waiting('refused'); continue; }
    const remaining = cost - site.public - site.private;
    const work = Math.min(available / grant, cost / months, remaining);
    const paid = work * grant;
    next[city] = {
      public: site.public + paid, private: site.private + (work - paid),
      status: remaining - work < 1e-8 ? 'open' : 'building',
    };
    used += paid;
  }
  next.elsewhere = previous.elsewhere + (additional - used);
  return next;
}

function terms(bnPerYear: number, rule: Record<string, number>, yieldPct: number, provisional: boolean): Offer {
  return { bnPerYear, pilotPct: rule.pilotPct, duisburgPct: rule.duisburgPct, grantPct: rule.grantPct, yieldPct, provisional };
}

/** Conditional engineering comparison, not a forecast of the vote or the economy.
 * As if enacted now with a budget, no further decisions and a fixed bond yield.
 * Carry any pre-existing implementation ramps through both alternatives. */
export function freightProjection(world: World, changes: WorldChange[], months: number): FreightLedger | null {
  let state = world.freight;
  if (!state || !world.institutions.infrastructure_fund || !world.institutions.freight_grants) return null;
  const institutions = structuredClone({
    infrastructure_fund: world.institutions.infrastructure_fund, freight_grants: world.institutions.freight_grants,
  });
  const copy = { ...world, institutions };
  for (const change of changes) {
    if (Object.hasOwn(institutions, change.institution)) applyChange(copy, change, 'preview');
  }
  const economics = model(world).freight;
  const { infrastructure_fund: fund, freight_grants: grants } = institutions;
  const value = (rule: Institution, parameter: string, round: number) => {
    const ramp = rule.ramps[parameter];
    return ramp ? rampValue(ramp, rule.implementationLag, round) : rule.effective[parameter];
  };
  for (let i = 1; i <= months; i++) {
    const round = world.meta.round + i;
    const rates = Object.fromEntries(Object.keys(grants.parameters).map(key => [key, value(grants, key, round)]));
    state = advanceFreight(state, terms(value(fund, 'bnPerYear', round), rates, world.variables['macro.bondYield'], false), economics);
  }
  return state;
}

export const freightMechanic: MechanicDefinition = {
  id: 'freight', label: 'Hafenbahn und Güterhof', phase: 27.5,
  reads: ['macro.bondYield', 'budget.provisional'], writes: [], assumptions: [], capabilities: ['freight', 'log'],
  run(ctx) {
    const { world } = ctx;
    const before = world.freight;
    const { infrastructure_fund: fund, freight_grants: grants } = world.institutions;
    if (!before || !fund || !grants) return;
    const offer = terms(fund.effective.bnPerYear, grants.effective, ctx.get('macro.bondYield'), ctx.get('budget.provisional') >= 0.5);
    const after = advanceFreight(before, offer, model(world).freight);
    ctx.setFreight(after);
    for (const city of FREIGHT_CITIES) {
      const project = after[city];
      if (before[city].status === project.status) continue;
      const title = { open: 'In Betrieb', building: 'Bau läuft', refused: 'Betreiber lehnt ab', budget: 'Haushalt fehlt', idle: 'Kein Abruf' }[project.status];
      const money = (n: number) => n.toLocaleString('de-DE', { maximumFractionDigits: 2 });
      ctx.appendLog({
        id: 'freight:' + city + ':' + world.meta.round, round: world.meta.round, kind: 'decision', actor: 'freight_grants',
        title: SITES[city].name + ' · ' + title, tone: 'neutral',
        description: 'Bisher verbaut: ' + money(project.public) + ' Mio. € vom Bund und ' + money(project.private) + ' Mio. € vom Betreiber. Analyse → Atlas.',
      });
    }
  },
};
