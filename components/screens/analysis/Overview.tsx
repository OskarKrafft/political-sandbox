'use client';

import { useMemo } from 'react';
import type { Proposal, World } from '@/lib/types/world';
import { Panel, PanelLink } from '@/components/shell/primitives';
import { Sparkline } from '@/components/cockpit/KpiStrip';
import { focusBill } from '@/components/screens/FocusBill';
import { changeImpact } from '@/lib/game-engine/world/legislation';
import { distributionImpact, type DistributionEntry } from '@/lib/game-engine/world/distribution';
import { atlasLayer } from '@/lib/game-engine/atlas';
import { calendarYear, fiscalImpact } from '@/lib/game-engine/world/fiscal';
import { monthLabel } from '@/lib/game-engine/bills';
import { cn } from '@/lib/utils';

/** The Analyse tabs an overview card leads to. */
export type OverviewTarget = 'wirtschaft' | 'haushalt' | 'haushalte' | 'atlas';

/** German decimals with a typographic minus ("−0,9"). */
const de = (value: number, digits = 1) => value.toLocaleString('de-DE', { minimumFractionDigits: digits, maximumFractionDigits: digits }).replace('-', '−');
/** "+18 €", "−3 €", "±0 €". */
const euros = (value: number) => {
  const rounded = Math.round(value);
  return `${rounded > 0 ? '+' : rounded < 0 ? '−' : '±'}${Math.abs(rounded).toLocaleString('de-DE')} €`;
};

/**
 * The player's pending bills, the one "Dein Gesetz" on Lage shows first: a
 * card about a bill's money shows the first of them that moves any.
 */
function ownBills(world: World): Proposal[] {
  const focus = focusBill(world)?.proposal;
  if (!focus) return [];
  const others = (world.proposals ?? [])
    .filter(proposal => proposal !== focus && proposal.status === 'pending' && proposal.author === world.meta.player && world.procedures?.[proposal.procedure])
    .sort((a, b) => a.createdRound - b.createdRound || a.id.localeCompare(b.id));
  return [focus, ...others];
}

/**
 * "Wirtschaft seit …" (concept board 2e): the headline numbers of the economy,
 * each with its course since the start of the game. Values are the world's,
 * computed every month; nothing here is authored.
 */
export function EconomyCard({ world, onOpen }: { world: World; onOpen?: (target: OverviewTarget) => void }) {
  const v = world.variables;
  const rows = [
    { id: 'macro.growth', label: 'Wachstum, aufs Jahr', value: `${de(v['macro.growth'])} %` },
    { id: 'macro.inflation', label: 'Inflation', value: `${de(v['macro.inflation'])} %` },
    { id: 'macro.unemployment', label: 'Arbeitslosenquote', value: `${de(v['macro.unemployment'])} %` },
    { id: 'macro.bondYield', label: 'Bundesanleihe, 10 Jahre', value: `${de(v['macro.bondYield'])} %` },
    { id: 'ecb.policyRate', label: 'Leitzins der EZB', value: `${de(v['ecb.policyRate'] ?? 0, 2)} %` },
  ].filter(row => v[row.id] !== undefined);
  const since = monthLabel(world, world.meta.startRound ?? 0);
  return (
    <Panel title="Wirtschaft" hint={`seit ${since}`} action={onOpen && <PanelLink onClick={() => onOpen('wirtschaft')}>Wirtschaft</PanelLink>}>
      <ul className="divide-y divide-border" aria-label="Wirtschaft in Zahlen">
        {rows.map(row => (
          <li key={row.id} className="flex items-center gap-3 py-2 text-sm">
            <span className="min-w-0 flex-1">{row.label}</span>
            {(world.history[row.id]?.length ?? 0) > 1 && <Sparkline values={world.history[row.id]} className="text-muted-foreground" width={64} />}
            <span className="w-16 text-right font-numeric font-semibold tabular-nums">{row.value}</span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/**
 * Bars of euros per household and month: gains in sage, losses in muted red.
 * Around a middle line when some gain and some lose, from the left edge when
 * all go the same way (the whole width then carries the differences).
 */
function GainBars({ rows }: { rows: { id: string; label: string; euros: number }[] }) {
  const largest = Math.max(5, ...rows.map(row => Math.abs(row.euros)));
  const mixed = rows.some(row => row.euros >= 0.5) && rows.some(row => row.euros <= -0.5);
  return (
    <ul className="space-y-1.5" aria-label="Euro im Monat je Haushalt">
      {rows.map(row => (
        <li key={row.id} className="grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_3.5rem] items-center gap-2 text-xs" title={`${row.label}: ${euros(row.euros)} im Monat`}>
          <span className="hyphens-auto leading-tight">{row.label}</span>
          <span className="relative h-2" aria-hidden="true">
            {mixed && <span className="absolute inset-y-0 left-1/2 w-px bg-border" />}
            <span className={cn('absolute inset-y-0 rounded-full', row.euros >= 0 ? 'bg-primary/80' : 'bg-destructive/60', !mixed ? 'left-0' : row.euros >= 0 ? 'left-1/2' : 'right-1/2')}
              style={{ width: `${Math.abs(row.euros) / largest * (mixed ? 50 : 100)}%` }} />
          </span>
          <span className={cn('text-right font-numeric tabular-nums', Math.abs(row.euros) < 0.5 && 'text-muted-foreground')}>{euros(row.euros)}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * What a bill that changes no household's income does instead: the problem it
 * eases or worsens most, and how long its rules take to work in full (they
 * ramp in over the institution's implementation lag).
 */
function indirectEffect(world: World, parameters: { institution: string; parameter: string; from: number; to: number }[]): string | null {
  const moved = new Map<string, number>();
  let lag = 0;
  for (const change of parameters) {
    const institution = world.institutions[change.institution];
    for (const effect of institution?.problemEffects ?? []) {
      if (effect.parameter !== change.parameter) continue;
      moved.set(effect.issue, (moved.get(effect.issue) ?? 0) + effect.perUnit * (change.to - change.from));
      lag = Math.max(lag, institution.implementationLag);
    }
  }
  const [issue, value] = [...moved].filter(([, amount]) => Math.abs(amount) > 1e-6).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0] ?? [];
  const label = issue ? world.issues[issue]?.problemLabel : undefined;
  if (!label || value === undefined) return null;
  return `Es ${value < 0 ? 'lindert' : 'verschärft'} das Problem „${label}“${lag >= 2 ? `, voll erst rund ${lag} Monate nach dem Inkrafttreten` : ''}.`;
}

/**
 * The first of the player's pending bills that changes household incomes, with
 * its gains per group; if none does, the first bill and what it does instead.
 */
function billGains(world: World): { proposal: Proposal; entries: DistributionEntry[] | null; instead: string | null } | null {
  const bills = ownBills(world);
  if (!bills.length) return null;
  for (const proposal of bills) {
    const entries = distributionImpact(world, changeImpact(world, proposal.changes).parameters);
    if (entries.some(entry => Math.abs(entry.euros) >= 0.5)) return { proposal, entries, instead: null };
  }
  return { proposal: bills[0], entries: null, instead: indirectEffect(world, changeImpact(world, bills[0].changes).parameters) };
}

/**
 * "Wer gewinnt durch dein Gesetz?" (concept board 2e): for the player's bill
 * that needs them most, what it would bring each household group once in
 * force. A bill that changes no income says what it does instead. Without a
 * bill, what the rules in force have brought since the start. Both are the
 * distribution model's numbers (an assumption the player can change in the
 * settings).
 */
export function GainsCard({ world, onOpen, onSettings, billOnly }: {
  world: World; onOpen?: (target: OverviewTarget) => void; onSettings?: () => void;
  /** Only the player's bill (the Haushalte tab, which shows the incomes since the start below): nothing without one. */
  billOnly?: boolean;
}) {
  const bill = useMemo(() => billGains(world), [world]);
  const since = Object.values(world.actors)
    .filter(actor => actor.kind === 'voter_segment' && actor.household && world.variables[`income.${actor.id}`] !== undefined)
    .map(actor => ({ id: actor.id, label: actor.displayName, euros: world.variables[`income.${actor.id}`] }))
    .sort((a, b) => b.euros - a.euros);
  const sinceQuiet = since.every(row => Math.abs(row.euros) < 0.5);
  if (!bill && (billOnly || !since.length)) return null;
  const note = (
    <p className="mt-3 text-[11px] text-muted-foreground">
      Modellrechnung; sie hängt an Annahmen, die du ändern kannst.{onSettings && <> <button type="button" onClick={onSettings} className="font-medium text-primary hover:underline">Einstellungen ›</button></>}
    </p>
  );
  const action = onOpen && <PanelLink onClick={() => onOpen('haushalte')}>Haushalte</PanelLink>;
  if (bill?.entries) {
    const rows = bill.entries.map(entry => ({ id: entry.segment, label: entry.label, euros: entry.euros })).sort((a, b) => b.euros - a.euros);
    return (
      <Panel title="Wer gewinnt durch dein Gesetz?" hint={`„${bill.proposal.title}“, Euro im Monat je Haushalt`} action={action}>
        <GainBars rows={rows} />
        {note}
      </Panel>
    );
  }
  if (bill) {
    return (
      <Panel title="Wer gewinnt durch dein Gesetz?" hint={`„${bill.proposal.title}“`} action={action}>
        <p className="text-sm">Direkt im Geldbeutel ändert es für keine Gruppe etwas.</p>
        {bill.instead && <p className="mt-1.5 text-sm text-muted-foreground">{bill.instead}</p>}
        {!sinceQuiet && !billOnly && <>
          <p className="mb-2 mt-4 text-xs font-semibold">Seit Regierungsbeginn, Euro im Monat je Haushalt</p>
          <GainBars rows={since} />
        </>}
        {note}
      </Panel>
    );
  }
  return (
    <Panel title="Wer gewonnen hat" hint="seit Regierungsbeginn, Euro im Monat je Haushalt" action={action}>
      {sinceQuiet
        ? <p className="text-sm text-muted-foreground">Noch hat keine Regel die Einkommen einer Gruppe spürbar verändert.</p>
        : <GainBars rows={since} />}
      {note}
    </Panel>
  );
}

/** One column of a waterfall: from one level to the next, in Mrd. €. */
interface Step { label: string; title: string; from: number; to: number; tone: string; delta?: boolean }

/** Columns that rise and fall from one level to the next around a zero line (concept board 2e, "Haushalt"). */
function Waterfall({ steps, label }: { steps: Step[]; label: string }) {
  const values = steps.flatMap(step => [step.from, step.to]);
  const top = Math.max(0, ...values);
  const bottom = Math.min(0, ...values);
  const span = Math.max(0.5, top - bottom);
  const y = (value: number) => (top - value) / span * 100;
  const shown = (step: Step) => step.delta ? signedBn(step.to - step.from) : de(step.to);
  return (
    <figure aria-label={label} className="pt-5">
      <div className="relative h-24" role="img" aria-label={steps.map(step => `${step.label}: ${shown(step)} Mrd. €`).join(', ')}>
        <span className="absolute inset-x-0 h-px bg-border" style={{ top: `${y(0)}%` }} />
        <div className="absolute inset-0 grid gap-2" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
          {steps.map(step => (
            <div key={step.label} className="relative" title={step.title}>
              <div className={cn('absolute inset-x-1.5 rounded-[3px]', step.tone)}
                style={{ top: `${y(Math.max(step.from, step.to))}%`, height: `max(2px, ${Math.abs(step.to - step.from) / span * 100}%)` }} />
              <span className="absolute inset-x-0 -translate-y-full pb-0.5 text-center font-numeric text-[11px] font-semibold tabular-nums"
                style={{ top: `${y(Math.max(step.from, step.to))}%` }}>{shown(step)}</span>
            </div>
          ))}
        </div>
      </div>
      <figcaption className="mt-1.5 grid gap-2 text-center text-[11px] leading-tight text-muted-foreground" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
        {steps.map(step => <span key={step.label}>{step.label}</span>)}
      </figcaption>
    </figure>
  );
}

/** "+1,2", "−5,0" (Mrd. €, no unit). */
const signedBn = (value: number) => `${value > 0.05 ? '+' : value < -0.05 ? '−' : '±'}${de(Math.abs(value))}`;

/** The first of the player's pending bills that changes what counts against the debt brake, with that change (Mrd. € a year; positive = needs financing). */
function pricedBill(world: World): { proposal: Proposal; cost: number } | null {
  for (const proposal of ownBills(world)) {
    const fiscal = fiscalImpact(world, changeImpact(world, proposal.changes).parameters);
    if (fiscal && Math.abs(fiscal.counted) >= 0.05) return { proposal, cost: fiscal.counted };
  }
  return null;
}

/**
 * "Haushalt {Jahr} · Spielraum" (concept board 2e): the room under the debt
 * brake, what the player's bill would take from it and what is left. The room
 * is the stricter of this year's and the next budget year's, the one the
 * parties judge a bill against ("nicht gegenfinanziert"). Without a bill that
 * costs or saves money, the room this year and next. The concept's tax-estimate
 * step needs a budget plan the world does not keep (gap G53).
 */
export function BudgetCard({ world, onOpen }: { world: World; onOpen?: (target: OverviewTarget) => void }) {
  const v = world.variables;
  const priced = useMemo(() => pricedBill(world), [world]);
  if (v['budget.borrowing'] === undefined) return null;
  const year = calendarYear(world);
  const inForce = (world.institutions.debt_brake?.effective.inForce ?? 0) >= 0.5;
  const action = onOpen && <PanelLink onClick={() => onOpen('haushalt')}>Haushalt</PanelLink>;
  if (!inForce) {
    return (
      <Panel title={`Haushalt ${year}`} hint="Mrd. € im Jahr" action={action}>
        <p className="text-sm">Neue Kredite: <span className="font-numeric font-semibold tabular-nums">{de(v['budget.borrowing'])} Mrd. €</span></p>
        <p className="mt-2 text-sm font-medium text-muted-foreground">Die Schuldenbremse ist außer Kraft.</p>
      </Panel>
    );
  }
  const room = v['budget.room'] ?? 0;
  const planned = v['budget.plannedRoom'] ?? room;
  const free = Math.min(room, planned);
  const cost = priced?.cost ?? null;
  const left = free - (cost ?? 0);
  const steps: Step[] = cost !== null
    ? [
      { label: 'Spielraum', title: `Spielraum unter der Schuldenbremse ohne dein Gesetz, das Knappere von ${year} und dem nächsten Haushaltsjahr`, from: 0, to: free, tone: free >= 0 ? 'bg-muted-foreground/60' : 'bg-destructive/60' },
      { label: 'dein Gesetz', title: `„${priced!.proposal.title}“ im Jahr`, from: free, to: left, tone: cost > 0 ? 'bg-destructive/60' : 'bg-primary/80', delta: true },
      { label: 'bleibt', title: 'Spielraum, wenn dein Gesetz gilt', from: 0, to: left, tone: left >= 0 ? 'bg-primary/80' : 'bg-destructive/60' },
    ]
    : [
      { label: String(year), title: `Spielraum unter der Schuldenbremse ${year}`, from: 0, to: room, tone: room >= 0 ? 'bg-primary/80' : 'bg-destructive/60' },
      { label: 'nächstes Jahr', title: 'Geplanter Spielraum im nächsten Haushaltsjahr, bei beschlossenen Regeln', from: 0, to: planned, tone: planned >= 0 ? 'bg-primary/80' : 'bg-destructive/60' },
    ];
  const tight = left >= 0 && left < Math.max(1, 0.25 * Math.max(free, 0));
  const when = planned < room ? 'im nächsten Haushaltsjahr' : 'dieses Jahr';
  const sentence = cost !== null
    ? free >= 0 && left >= 0 ? `Die Schuldenbremse hält auch mit deinem Gesetz${tight ? ', knapp' : ''}.`
      : free >= 0 ? `Mit deinem Gesetz reißt die Schuldenbremse ${when} um ${de(-left)} Mrd. €${left < -0.5 ? ': Wer auf solide Finanzen achtet, nennt es nicht gegenfinanziert' : ''}.`
        : left >= 0 ? `Ohne dein Gesetz fehlen ${when} ${de(-free)} Mrd. €; mit ihm hält die Schuldenbremse${tight ? ', knapp' : ''}.`
          : cost < 0 ? `Ohne dein Gesetz fehlen ${when} ${de(-free)} Mrd. €, mit ihm noch ${de(-left)}.`
            : `Schon ohne dein Gesetz fehlen ${when} ${de(-free)} Mrd. €, mit ihm ${de(-left)}.`
    : room >= 0 && planned >= 0 ? `Die Schuldenbremse hält${tight ? ', knapp' : ''}.`
      : room >= 0 ? `Dieses Jahr hält die Schuldenbremse; im nächsten fehlen ${de(-planned)} Mrd. €.`
        : planned >= 0 ? `Dieses Jahr reißt die Schuldenbremse um ${de(-room)} Mrd. €; im nächsten hält sie.`
          : `Die Schuldenbremse reißt: dieses Jahr um ${de(-room)}, im nächsten um ${de(-planned)} Mrd. €.`;
  return (
    <Panel title={`Haushalt ${year}`} hint="Spielraum, Mrd. €" action={action}>
      <Waterfall steps={steps} label={`Haushalt ${year}: Spielraum unter der Schuldenbremse`} />
      {priced && <p className="mt-1 truncate text-[11px] text-muted-foreground" title={priced.proposal.title}>dein Gesetz: „{priced.proposal.title}“</p>}
      <p className={cn('mt-3 text-sm font-medium', left < 0 || free < 0 ? 'text-warning' : 'text-muted-foreground')}>{sentence}</p>
    </Panel>
  );
}

/** "Atlas · Bundesrat heute" (concept board 2e): today's count in the Länderkammer, one tap from the map. */
export function AtlasCard({ world, onOpen }: { world: World; onOpen?: (target: OverviewTarget) => void }) {
  const summary = useMemo(() => atlasLayer(world, 'deutschland').summary, [world]);
  const tally = summary.tally;
  return (
    <Panel title="Atlas" hint={summary.eyebrow} action={onOpen && <PanelLink onClick={() => onOpen('atlas')}>Atlas öffnen</PanelLink>}>
      <p className="text-sm font-semibold">{summary.title}</p>
      {tally && (
        <div className="mt-2">
          <div className="flex items-baseline gap-4 font-numeric tabular-nums">
            <span><span className={cn('text-2xl font-semibold', tally.against ? (tally.yes >= tally.required ? 'text-destructive' : 'text-foreground') : 'text-primary')}>{tally.yes}</span> <span className="text-xs text-muted-foreground">{tally.unit}</span></span>
            <span><span className="text-2xl font-semibold">{tally.required}</span> <span className="text-xs text-muted-foreground">nötig</span></span>
          </div>
          <div className="relative mt-2 h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
            {/* An objection's votes are the threat: they fill in red, and reaching the line is the bad outcome. */}
            <div className={cn('h-full rounded-full', tally.against ? 'bg-destructive/70' : tally.yes >= tally.required ? 'bg-primary/80' : 'bg-warning/70')} style={{ width: `${Math.min(100, tally.yes / Math.max(1, tally.total) * 100)}%` }} />
            <span className="absolute inset-y-0 w-0.5 bg-foreground" style={{ left: `${Math.min(100, tally.required / Math.max(1, tally.total) * 100)}%` }} />
          </div>
        </div>
      )}
      <p className="mt-2 line-clamp-3 text-xs text-muted-foreground">{summary.sentence}</p>
    </Panel>
  );
}
