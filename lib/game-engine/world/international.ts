/** Model 15. Two limited cases of power outside parliament (G63–65).
 * All preferences, costs and indices are scenario estimates. No live data.
 * Independent keyed draws keep alternative runs on the same local shocks. */
import type { CouncilBallot, GazaState, InternationalState, Lab, World, WorldChange } from '@/lib/types/world';
import type { MechanicDefinition } from './context';
import { clamp, softmax } from './math';
import { seededHash } from './people-model';
import { model } from './settings';

export function initialInternational(round: number): InternationalState {
  return {
    gaza: { next: round + 3, truce: false, access: 0.38, supply: 0.34, held: 1 },
    stock: 0, independent: 0,
    labs: [
      { name: 'Isar Compute', country: 'DE', capability: 90, cash: 2, investment: 0, share: 0.2, exposure: 1.4 },
      { name: 'Cascade Labs', country: 'US', capability: 100, cash: 6, investment: 0, share: 0.5, exposure: 0.6 },
      { name: 'Jade River', country: 'CN', capability: 96, cash: 4, investment: 0, share: 0.3, exposure: 0.9 },
    ],
  };
}

// UN Security Council, 2025 roster frozen for this case. Last column is a
// fictional preferred coupling of ceasefire and release in the negotiated text.
const COUNCIL: [string, string, boolean, number][] = [
  ['us','USA',true,0.86], ['fr','Frankreich',true,0.46], ['gb','Vereinigtes Königreich',true,0.60],
  ['cn','China',true,0.23], ['ru','Russland',true,0.26],
  ['dz','Algerien',false,0.08], ['dk','Dänemark',false,0.48], ['gr','Griechenland',false,0.53],
  ['gy','Guyana',false,0.20], ['pk','Pakistan',false,0.12], ['pa','Panama',false,0.57],
  ['kr','Südkorea',false,0.54], ['sl','Sierra Leone',false,0.31], ['si','Slowenien',false,0.25], ['so','Somalia',false,0.16],
];

export function voteResult(votes: CouncilBallot[]) {
  const veto = votes.filter(v => v.permanent && v.vote === 'no').map(v => v.name);
  const yes = votes.filter(v => v.vote === 'yes').length;
  return { yes, veto, passed: yes >= 9 && !veto.length };
}

const draw = (world: World, round: number, salt: number) => seededHash(world.meta.seed, round, salt) / 4294967296;

/** The text on the table at today's positions. Germany lobbies, never votes. */
export function gazaBallot(world: World, g: GazaState, position = world.institutions.gaza_mediation.effective.linked) {
  const c = model(world).international;
  const draft = 0.5 + 0.24 * (draw(world, g.next, 351) - 0.5);
  const linked = clamp(draft + clamp(c.mediation) * (position - draft));
  const votes = COUNCIL.map(([iso, name, permanent, preference], i): CouncilBallot => {
    const cabinet = world.actors['ms_' + iso]?.election?.cabinet;
    const emphasis = cabinet ? (cabinet.EPP ?? 0) + (cabinet.ECR ?? 0) + (cabinet.PFE ?? 0)
      - (cabinet.SD ?? 0) - (cabinet.LEFT ?? 0) - (cabinet.G ?? 0) : 0;
    const ideal = clamp(preference + emphasis * 0.1 + (draw(world, g.next, 407+i) - 0.5) * 0.16);
    const cost = Math.abs(linked - ideal);
    const urgency = (1 - g.supply) * 0.1;
    return { name, permanent, vote: cost < 0.25 + urgency ? 'yes' : cost < 0.36 + urgency ? 'abstain' : 'no' };
  });
  return { votes, linked, ...voteResult(votes) };
}

const delivered = (access: number, bnPerYear: number) => Math.min(1, access * (0.65 + bnPerYear / 3));
const ownUse = (world: World, open: number) => 1 - Math.exp(-open * model(world).international.substitution);

/** A resolution can add pressure, but a mediated agreement is possible without one.
 * Access caps deliveries. The shares are scenario indices, never population counts. */
export function nextGaza(world: World, previous: GazaState, round = world.meta.round + 1): GazaState {
  const c = model(world).international;
  const g = { ...previous };
  if (g.truce && draw(world, round, 670) < c.breakdown * (0.5 + g.held)) {
    g.truce = false;
    g.next = round + 2;
  }
  if (!g.truce && round >= g.next) {
    const { votes, linked, passed } = gazaBallot(world, g);
    const pressure = passed ? c.compliance : 0;
    // Each side can refuse. A stronger condition reassures one and costs the other.
    const israel = draw(world, round, 672) < clamp(0.1 + 0.5 * (1 - (1 - linked) * g.held) + pressure);
    const hamas = draw(world, round, 673) < clamp(0.12 + 0.48 * (1 - linked * g.held) + pressure);
    g.last = { round, votes, linked, israel, hamas };
    g.truce = israel && hamas;
    g.next = round + 4;
  }
  if (g.truce) g.held = Math.max(0, g.held - 0.08 - (g.last?.linked ?? 0) * 0.16);
  g.access += 0.4 * ((g.truce ? 0.92 : clamp(c.access)) - g.access);
  const delivery = delivered(g.access, world.institutions.gaza_relief.effective.bnPerYear);
  g.supply += (delivery - g.supply) * 0.35;
  return g;
}

/** All firms decide from the same previous month. The Bund yield proxies
 * financing conditions. The private market shrinks with independent provision.
 * A firm cannot invest receipts it doesn't have. No fixed technological winner. */
export function labStep(world: World, labs: Lab[], yieldPct: number, contracted: number, independent = 0) {
  const c = model(world).international;
  const best = Math.max(...labs.map(l => l.capability));
  const next = labs.map(lab => {
    const revenue = 1.5 * lab.share * (1 - independent);
    const available = lab.cash + revenue;
    const catchUp = c.race * (best - lab.capability) / Math.max(1, best);
    const finance = 1 + c.finance * lab.exposure * Math.max(0, yieldPct);
    const investment = Math.min(available, (0.04 * lab.cash + 0.8 * revenue + catchUp) / finance);
    const effort = investment + contracted * lab.share / 12;
    const gain = Math.sqrt(effort) * (1 + (best - lab.capability) / 20) / Math.sqrt(lab.capability / 100);
    return { ...lab, cash: available - investment, capability: lab.capability + gain, investment };
  });
  const choices = softmax(next.map(l => (l.capability - best) / 9));
  return next.map((l,i) => ({ ...l, share: 0.85 * l.share + 0.15 * choices[i] }));
}

/** Comparative statics at today's access, political positions and stock.
 * These are conditional estimates. The actual decision can come months later. */
export function internationalEffects(world: World, changes: WorldChange[]): string[] {
  const state = world.international;
  if (!state) return [];
  const notes: string[] = [];
  const percent = (value: number) => (value * 100).toLocaleString('de-DE', { maximumFractionDigits: 1 }) + ' %';
  for (const change of changes) {
    if (change.kind !== 'set_parameter') continue;
    const { institution, parameter, value } = change;
    if (institution === 'gaza_relief') {
      notes.push(`Bei heutigem Zugang decken die Lieferungen nach Umsetzung ${percent(delivered(state.gaza.access, value))} des Modellbedarfs. Bis sich die Versorgung anpasst, vergehen mehrere Monate.`);
    }
    if (institution === 'gaza_mediation') {
      if (state.gaza.truce) notes.push('Eine Waffenruhe gilt bereits. Der Kurs zählt bei neuen Gesprächen.');
      else {
        const vote = gazaBallot(world, state.gaza, value);
        const reason = vote.veto.length ? 'Veto von ' + vote.veto.join(', ') : vote.passed ? 'Mehrheit ohne Veto' : 'Mehrheit fehlt';
        notes.push(`Wenn diese Position heute gälte, wären im UN-Sicherheitsrat ${vote.yes} von 15 dafür. ${reason}. Beide Konfliktparteien können die Waffenruhe ablehnen.`);
      }
    }
    if (institution === 'compute_access' && parameter === 'bnPerYear') {
      notes.push('Erst wenn der Haushalt den Ausbau zulässt, wächst der Bestand. Bestehende Anlagen bleiben nach einem Förderstopp und verlieren mit der Zeit an Wert.');
    }
    if (institution === 'compute_access' && parameter === 'openPct') {
      notes.push(state.stock > 0
        ? `Mit dem heutigen Bestand und diesem Zugang könnten ${percent(ownUse(world, state.stock * value / 100))} der Nutzungen außerhalb der drei Anbieter laufen.`
        : 'Ohne öffentliche Rechner bleibt die Zugangsregel zunächst wirkungslos. Du kannst im selben Entwurf den Ausbau finanzieren.');
    }
  }
  return notes;
}

export const internationalMechanic: MechanicDefinition = {
  id: 'international', label: 'Sicherheitsrat und KI-Investitionen', phase: 88,
  reads: ['macro.bondYield'], writes: [], assumptions: [], capabilities: ['international','log'],
  run(ctx) {
    const { world } = ctx;
    const old = world.international;
    if (!old) return;
    const round = world.meta.round;
    const gaza = nextGaza(world, old.gaza, round);
    if (gaza.last?.round === round) {
      const { yes, veto, passed } = voteResult(gaza.last.votes);
      const refusal = [!gaza.last.israel && 'Israels Regierung', !gaza.last.hamas && 'Hamas'].filter(Boolean).join(' und ');
      ctx.appendLog({
        id: 'un-gaza:' + round, round, kind: 'decision', actor: 'un_security_council',
        title: 'Gaza · ' + (passed ? 'UN-Resolution angenommen' : veto.length ? 'Veto im Sicherheitsrat' : 'Keine Mehrheit im Sicherheitsrat'),
        description: `${yes} von 15 Stimmen dafür. ${veto.length ? 'Veto von ' + veto.join(', ') + '. ' : ''}${gaza.truce ? 'Beide Seiten stimmen der Waffenruhe zu.' : 'Abgelehnt wurde die Waffenruhe von ' + refusal + '.'}`,
        tone: 'neutral',
      });
    } else if (old.gaza.truce && !gaza.truce) {
      ctx.appendLog({ id: 'un-break:' + round, round, kind: 'decision', actor: 'un_security_council',
        title: 'Gaza · Waffenruhe gebrochen', description: 'Die Kämpfe erschweren den Zugang für humanitäre Hilfe erneut.', tone: 'neutral' });
    }
    const { bnPerYear, openPct } = world.institutions.compute_access.effective;
    const c = model(world).international;
    const stock = old.stock * (1 - clamp(c.depreciation)) + bnPerYear / 12;
    const open = stock * openPct / 100;
    const independent = ownUse(world, open);
    const labs = labStep(world, old.labs, ctx.get('macro.bondYield'), stock - open, independent);
    ctx.setInternational({ gaza, labs, stock, independent });
  },
};
