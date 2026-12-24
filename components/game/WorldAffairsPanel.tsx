"use client";

import { useMemo } from 'react';
import type { World } from '@/lib/types/world';
import { worldAffairs, type GaugeView, type WorldAffairs } from '@/lib/game-engine/world/geopolitics';
import { abroad, answerSentence, type AbroadView } from '@/lib/game-engine/world/abroad';
import { attackAnswerSentence, attackView, COURSE_LABELS } from '@/lib/game-engine/world/attack';
import { chinaTrade } from '@/lib/game-engine/world/china-trade';
import { monthLabel } from '@/lib/game-engine/world/fiscal';
import { cn } from '@/lib/utils';

const de = (value: number, digits = 1) => value.toLocaleString('de-DE', { maximumFractionDigits: digits });

/** Whether a gauge has moved for the better or the worse since the start (for its colour and arrow). */
function direction(gauge: GaugeView): 'better' | 'worse' | 'same' {
  const moved = gauge.value - gauge.start;
  if (Math.abs(moved) < 0.03) return 'same';
  return (moved > 0) === (gauge.good === 'up') ? 'better' : 'worse';
}

/** A 0–1 gauge with its start marked, its reading in words and whether it got better or worse (never colour alone). */
export function Gauge({ gauge, compact }: { gauge: GaugeView; compact?: boolean }) {
  const moved = direction(gauge);
  const at = (value: number) => `${Math.max(0, Math.min(1, value)) * 100}%`;
  const trend = moved === 'better' ? '↑ besser als zu Beginn' : moved === 'worse' ? '↓ schlechter als zu Beginn' : 'wie zu Beginn';
  return (
    <div className={cn('space-y-1', compact && 'space-y-0.5')}>
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className={cn('font-medium', compact && 'text-xs')}>{gauge.label}</span>
        <span className={cn('text-xs font-semibold', moved === 'worse' ? 'text-destructive' : moved === 'better' ? 'text-success' : 'text-muted-foreground')}>{gauge.words}</span>
      </div>
      <div className="relative h-2 rounded-full bg-muted" role="img" aria-label={`${gauge.label}: ${gauge.words}, ${trend}`}>
        <span className={cn('absolute inset-y-0 left-0 rounded-full', moved === 'worse' ? 'bg-destructive/70' : moved === 'better' ? 'bg-success/70' : 'bg-muted-foreground/50')} style={{ width: at(gauge.value) }} />
        <span className="absolute -top-0.5 h-3 w-0.5 rounded bg-foreground/60" style={{ left: at(gauge.start) }} title="Stand zu Beginn" />
      </div>
      {!compact && <p className="text-[11px] text-muted-foreground">{trend}</p>}
    </div>
  );
}

const MOOD_STYLE: Record<string, string> = {
  'eng verbunden': 'bg-success/15 text-success', freundlich: 'bg-success/10 text-success',
  abwartend: 'bg-muted text-muted-foreground', verstimmt: 'bg-destructive/10 text-destructive', feindselig: 'bg-destructive/10 text-destructive font-semibold',
};

/** Thousands of jobs in words: „−65.000“, „unverändert“ below half a thousand. */
const jobs = (thousand: number) => Math.abs(thousand) < 0.5 ? 'unverändert' : `${thousand > 0 ? '+' : '−'}${de(Math.round(Math.abs(thousand)) * 1000, 0)}`;

const ACCOUNTS = [['state', 'Staat'], ['economy', 'Wirtschaft'], ['people', 'Menschen']] as const;

/** An account against the start in one sign and number: „+4“, „−7“, „±0“. No colour: a stronger state is not good or bad by itself. */
function Account({ value }: { value: number }) {
  const change = Math.round(value - 100);
  return <span className={cn('font-numeric text-lg font-semibold', change === 0 && 'text-muted-foreground')}>{change === 0 ? '±0' : `${change > 0 ? '+' : '−'}${Math.abs(change)}`}</span>;
}

/** One number of the war beside what it was at the start. */
function Toll({ label, value, start }: { label: string; value: string; start?: string }) {
  return (
    <div>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="font-numeric text-xl font-semibold">{value}</dd>
      {start && <dd className="text-xs text-muted-foreground">Februar 2025: {start}</dd>}
    </div>
  );
}

/** Talks under way or how the last ones ended: the terms, and each side's own answer. */
function Talks({ world, war }: { world: World; war: AbroadView['war'] }) {
  if (war.table) {
    return (
      <div className="space-y-1 rounded-lg bg-muted/50 p-3 text-sm">
        <p><span className="font-medium">Es wird verhandelt.</span> Auf dem Tisch: {war.table.terms}. Entscheidung im {monthLabel(world, war.table.decides)}.</p>
        <p className="text-muted-foreground">Stand heute: {war.table.answers.map(answerSentence).join(' ')}</p>
      </div>
    );
  }
  if (war.phase === 'ceasefire') {
    return (
      <p className="rounded-lg bg-muted/50 p-3 text-sm"><span className="font-medium">Waffenruhe seit {monthLabel(world, war.since)}.</span> Vereinbart: {war.terms}. Dass sie bricht: etwa {de(war.breakdown * 100)} % im Monat.</p>
    );
  }
  if (!war.last) return null;
  return (
    <p className="rounded-lg bg-muted/50 p-3 text-sm"><span className="font-medium">Verhandelt im {monthLabel(world, war.last.round)}, {war.last.agreed ? 'geeinigt' : 'gescheitert'}:</span> {war.last.terms}. {war.last.answers.filter(answer => answer.accepts === war.last!.agreed).map(answerSentence).join(' ')}</p>
  );
}

/**
 * The war as people live it, and three countries with three accounts each
 * that are never added up (T5.3): a state can grow stronger while its people
 * live worse. It gives no verdict.
 */
function AbroadCard({ world }: { world: World }) {
  const view = abroad(world);
  if (!view) return null;
  const { ukraine: ua } = view;
  const hundreds = (value: number) => de(Math.round(value / 10) * 10, 0);
  return (
    <div role="region" aria-label="Krieg und Menschen" className="rounded-2xl border border-border bg-card p-4 space-y-4">
      <h3 className="font-display text-base font-semibold">Der Krieg und die Menschen</h3>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Toll label="Zivilisten getötet oder verletzt, im Monat" value={hundreds(ua.harm)} start={hundreds(ua.harmStart)} />
        <Toll label="Aus ihrem Zuhause vertrieben" value={`${de(ua.displaced)} Mio.`} start={`${de(ua.displacedStart)} Mio.`} />
        <Toll label="Unter russischer Besatzung" value={`${de(ua.occupied)} %`} start={`${de(ua.occupiedStart)} %`} />
        <Toll label="Strom, Kliniken, Schulen, Renten" value={`${de(ua.services, 0)} %`} start="100 %" />
      </dl>
      <Talks world={world} war={view.war} />
      <table className="w-full text-sm">
        <caption className="pb-2 text-left text-xs text-muted-foreground">Veränderung seit Februar 2025 in Punkten, geschätzt</caption>
        <thead>
          <tr className="text-left text-muted-foreground"><th scope="col" className="font-normal"><span className="sr-only">Land</span></th>{ACCOUNTS.map(([id, label]) => <th key={id} scope="col" className="pb-1 text-right font-normal">{label}</th>)}</tr>
        </thead>
        <tbody>
          {view.countries.map(country => (
            <tr key={country.id} className="border-t border-border">
              <th scope="row" className="py-1.5 text-left font-medium">{country.name}</th>
              {ACCOUNTS.map(([id]) => <td key={id} className="py-1.5 text-right"><Account value={country[id]} /></td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * A possible Russian attack in Europe (T5.3): how likely, and what is ready
 * if it comes. Once it has come: civilians, evacuated and occupied stay
 * three numbers. It gives no verdict.
 */
function AttackCard({ world }: { world: World }) {
  const view = attackView(world);
  if (!view) return null;
  const { attack } = view;
  const hundreds = (value: number) => de(Math.round(value / 100) * 100, 0);
  return (
    <div role="region" aria-label="Möglicher Angriff im Baltikum" className="rounded-2xl border border-border bg-card p-4 space-y-4">
      <h3 className="font-display text-base font-semibold">{attack && !attack.ended ? 'Krieg im Baltikum' : 'Greift Russland im Baltikum an?'}</h3>
      {attack && (
        <>
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Toll label="Zivilisten getötet oder verletzt, seit dem Angriff" value={hundreds(attack.toll)} />
            <Toll label="Derzeit im Monat" value={hundreds(attack.harm)} />
            <Toll label="Aus ihrem Zuhause geholt" value={hundreds(attack.evacuatedPeople)} />
            <Toll label="Vom Grenzgebiet besetzt" value={`${de(attack.occupied, 0)} %`} />
          </dl>
          <p className="rounded-lg bg-muted/50 p-3 text-sm">
            {attack.ended
              ? <><span className="font-medium">{attack.ended.how === 'repelled' ? 'Die russischen Truppen sind vertrieben' : 'Die Kämpfe enden an der heutigen Linie'}</span>, {monthLabel(world, attack.ended.round)}. Der Angriff begann im {monthLabel(world, attack.since)}.</>
              : <><span className="font-medium">Angriff seit {monthLabel(world, attack.since)}.</span> Berlins Kurs: {COURSE_LABELS[attack.course]}.{attack.answers && ` Stand heute: ${attack.answers.map(attackAnswerSentence).join(' ')}`}</>}
          </p>
        </>
      )}
      {(!attack || attack.ended) && (
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Toll label="Risiko innerhalb eines Jahres, geschätzt" value={`${de(view.riskYear)} %`} start={`${de(view.riskYearStart)} %`} />
          <Toll label="Verteidigung vor Ort" value={`${de(view.strength * 100, 0)} von 100`} start={de(view.strengthStart * 100, 0)} />
          <Toll label="Zivilschutz, der steht" value={`${de(view.readiness * 100, 0)} von 100`} start={de(view.readinessStart * 100, 0)} />
        </dl>
      )}
    </div>
  );
}

/**
 * Trade with China (T5.2): what the same goods save at the till and cost in
 * the factories, side by side, and how much of the raw materials other
 * suppliers can deliver by now. It gives no verdict.
 */
function ChinaTradeCard({ world }: { world: World }) {
  const trade = chinaTrade(world);
  if (!trade) return null;
  const { suppliers } = trade;
  const saved = Math.round(trade.savedEur);
  const worst = Math.max(...trade.sectors.map(sector => Math.abs(sector.change / sector.jobs)), 0.01);
  return (
    <div role="region" aria-label="Handel mit China" className="rounded-2xl border border-border bg-card p-4 space-y-4">
      <h3 className="font-display text-base font-semibold">Handel mit China: an der Kasse und im Werk</h3>
      <dl className="grid grid-cols-2 gap-3">
        <div>
          <dt className="text-sm text-muted-foreground">Ein Haushalt {saved < 0 ? 'zahlt mehr' : 'spart'}</dt>
          <dd className={cn('font-numeric text-2xl font-semibold', saved > 0 ? 'text-success' : saved < 0 ? 'text-destructive' : '')}>{de(Math.abs(saved), 0)} €<span className="text-sm font-normal text-muted-foreground"> im Monat</span></dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">Industriestellen seit dem Start</dt>
          <dd className={cn('font-numeric text-2xl font-semibold', trade.jobs <= -0.5 ? 'text-destructive' : trade.jobs >= 0.5 ? 'text-success' : '')}>{jobs(trade.jobs)}</dd>
        </div>
      </dl>
      {Math.abs(trade.jobs) >= 0.5 && (
        <ul className="space-y-1.5" aria-label="Stellen nach Branchen">
          {trade.sectors.map(sector => (
            <li key={sector.id} className="grid grid-cols-[8.5rem_1fr_4.5rem] items-center gap-2 text-sm">
              <span className="truncate">{sector.label}</span>
              <span className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden><span className={cn('block h-full rounded-full', sector.change < 0 ? 'bg-destructive/70' : 'bg-success/70')} style={{ width: `${Math.abs(sector.change / sector.jobs) / worst * 100}%` }} /></span>
              <span className="text-right font-numeric">{de(sector.change / sector.jobs * 100)} %</span>
            </li>
          ))}
        </ul>
      )}
      <div className="space-y-1.5">
        <p className="text-sm">Kritische Rohstoffe: <strong className="font-numeric">{de(suppliers.available * 100, 0)} %</strong> des Bedarfs können andere Lieferanten decken.</p>
        <div className="flex h-2 overflow-hidden rounded-full bg-muted" role="img" aria-label={`${de(suppliers.available * 100, 0)} % lieferbar, ${de(suppliers.building * 100, 0)} % im Aufbau`}>
          <span className="h-full bg-primary" style={{ width: `${suppliers.available * 100}%` }} />
          <span className="h-full bg-primary/30" style={{ width: `${suppliers.building * 100}%` }} />
        </div>
        {suppliers.next !== null && <p className="text-xs text-muted-foreground">Weitere {de(suppliers.building * 100, 0)} % sind im Aufbau. Die ersten liefern ab {monthLabel(world, suppliers.next)}, bis dahin schützen sie nicht.</p>}
      </div>
    </div>
  );
}

/**
 * The world outside (December 14, 2026): what the United States, Russia,
 * China and Ukraine are doing and how they see Berlin, the four readings that
 * matter for Germany, the crises of the last year and the rules the world
 * outside reads — every number from the `geopolitics` mechanic.
 */
export function WorldAffairsPanel({ world, onAssumption }: { world: World; onAssumption?: (id: string, option: string) => void }) {
  const affairs = useMemo(() => worldAffairs(world), [world]);
  if (!affairs) return <p className="text-sm text-muted-foreground">Dieser Spielstand kennt die Welt außerhalb Deutschlands noch nicht. Ein neues Spiel bringt sie mit.</p>;
  const assumptions = ['countertariff_response', 'china_shock', 'russia_escalation', 'arms_spiral'].map(id => world.assumptions[id]).filter(Boolean);
  const gap = affairs.defence.demand - affairs.defence.pctGdp;
  return (
    <section aria-label="Welt und Sicherheit" className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-semibold">Welt & Sicherheit</h2>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          Vier Regierungen handeln nach eigenen Motiven. Was sie tun, hängt auch davon ab, was Berlin tut: Waffen, Geld, Zölle, Gesten. Krisen kommen nicht nach Drehbuch – ihre Wahrscheinlichkeit folgt der Lage.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {affairs.powers.map(power => (
          <article key={power.id} className="rounded-2xl border border-border bg-card p-4">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="font-display text-lg font-semibold">{power.name}</h3>
              <span className={cn('rounded-full px-2 py-0.5 text-xs font-medium', MOOD_STYLE[power.mood])} title="Wie diese Regierung Berlin gerade sieht: aus den Gesten der Bundesregierung, die mit der Zeit verblassen">{power.mood}</span>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">{power.doing}</p>
          </article>
        ))}
      </div>

      <div className="rounded-2xl border border-border bg-card p-4 space-y-4">
        <h3 className="font-display text-base font-semibold">Die Lage</h3>
        <div className="grid gap-4 sm:grid-cols-2">{affairs.gauges.map(gauge => <Gauge key={gauge.id} gauge={gauge} />)}</div>
        {affairs.looming && (
          <p className="rounded-lg bg-destructive/5 p-3 text-sm"><span className="font-medium">Am ehesten droht als Nächstes:</span> {affairs.looming.title} (etwa {Math.max(1, Math.round(affairs.looming.chance * 100))} % im Monat)</p>
        )}
      </div>

      <AbroadCard world={world} />

      <AttackCard world={world} />

      <ChinaTradeCard world={world} />

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
          <h3 className="font-display text-base font-semibold">Deine Hebel</h3>
          <p className="text-sm">
            Verteidigung: <strong className="font-numeric">{de(affairs.defence.pctGdp)} %</strong> des BIP, die NATO verlangt <strong className="font-numeric">{de(affairs.defence.demand)} %</strong>.
            {gap > 0.05 ? ` Die Lücke von ${de(gap)} Punkten hält den Druck aus Washington hoch.` : ' Das Ziel ist erreicht.'}
          </p>
          <dl className="divide-y divide-border text-sm">
            {affairs.levers.map(lever => (
              <div key={`${lever.institution}:${lever.label}`} className="flex flex-wrap items-baseline justify-between gap-x-3 py-1.5">
                <dt>{lever.label}</dt>
                <dd className="font-numeric font-medium">{lever.value}{lever.value !== lever.start && <span className="ml-1 text-xs font-normal text-muted-foreground">(Start: {lever.start})</span>}</dd>
              </div>
            ))}
          </dl>
          <p className="text-xs text-muted-foreground">Ändern kannst du sie in der Gesetzeswerkstatt oder wenn eine Krise dich fragt. Waffen und zivile Hilfe entscheidet die Bundesregierung, Verteidigungsausgaben der Bundestag, Zölle die EU.</p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
          <h3 className="font-display text-base font-semibold">Krisen der letzten zwölf Monate</h3>
          {affairs.crises.length ? (
            <ol className="space-y-2">
              {affairs.crises.map(crisis => (
                <li key={crisis.id} className="text-sm">
                  <p className="font-medium">{crisis.title}</p>
                  <p className="text-xs text-muted-foreground">{monthLabel(world, crisis.round)}{crisis.power ? ` · ${crisis.power}` : ''}</p>
                </li>
              ))}
            </ol>
          ) : <p className="text-sm text-muted-foreground">Bisher ruhig. Das bleibt nicht so: Je mehr Druck sich aufbaut, desto eher kommt die nächste.</p>}
        </div>
      </div>

      {assumptions.length > 0 && (
        <div className="rounded-2xl border border-border bg-card p-4 space-y-4">
          <div>
            <h3 className="font-display text-base font-semibold">Umstritten: Was die Welt mit uns macht</h3>
            <p className="text-sm text-muted-foreground">Darüber streiten Fachleute. Du entscheidest, in welcher Welt du spielst.</p>
          </div>
          {assumptions.map(assumption => (
            <fieldset key={assumption.id} className="space-y-1.5">
              <legend className="text-sm font-medium">{assumption.question}</legend>
              <div className="flex flex-wrap gap-2">
                {assumption.options.map(option => (
                  <button key={option.id} type="button" aria-pressed={assumption.current === option.id} disabled={!onAssumption}
                    onClick={() => onAssumption?.(assumption.id, option.id)} title={option.rationale}
                    className={cn('rounded-lg border px-3 py-1.5 text-sm', assumption.current === option.id ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:bg-muted')}>
                    {option.label}
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">{assumption.options.find(option => option.id === assumption.current)?.rationale}</p>
            </fieldset>
          ))}
        </div>
      )}
    </section>
  );
}

/** The world outside at a glance, for the month's side column: three readings and the latest crisis. */
export function WorldGlance({ world, onOpen }: { world: World; onOpen?: () => void }) {
  const affairs: WorldAffairs | null = useMemo(() => worldAffairs(world), [world]);
  if (!affairs) return null;
  const latest = affairs.crises[0];
  return (
    <section aria-label="Weltlage" className="rounded-2xl border border-border bg-card p-4 space-y-3">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="font-display text-base font-semibold">Weltlage</h3>
        {onOpen && <button type="button" onClick={onOpen} className="text-xs font-medium text-primary hover:underline">Welt & Sicherheit →</button>}
      </div>
      {affairs.gauges.slice(0, 3).map(gauge => <Gauge key={gauge.id} gauge={gauge} compact />)}
      {latest && <p className="text-xs text-muted-foreground"><span className="font-medium text-foreground">Zuletzt:</span> {latest.title}</p>}
    </section>
  );
}
