"use client";

import { useMemo } from 'react';
import { useDetailLevel } from '@/lib/store/uiPreferences';
import type { World } from '@/lib/types/world';
import {
  calendarYear, monthLabel, monthsToNextBudgetYear, programmeBudget, projectBudget, worldAssumptions, yieldScenarios, municipalPart,
} from '@/lib/game-engine/world/fiscal';
import { formatRate, mandateInForce } from '@/lib/game-engine/world/monetary';
import { HOME_OWNERS, OWNER_LABELS } from '@/lib/game-engine/world/housing';
import { allianceOf } from '@/lib/game-engine/world/alliances';
import { withArticle } from '@/lib/game-engine/world/party-names';
import { averageTrust, deliveryRecord, UNDECIDED } from '@/lib/game-engine/world/experience';
import { groupSays, groupStandings } from '@/lib/game-engine/world/organisations';
import { DEFENCE_ESCAPE, euDeficit, hasEuRules } from '@/lib/game-engine/world/eu-fiscal';
import { AlertTriangle, CheckCircle2, Landmark, TrendingUp, Users } from 'lucide-react';
import { Sparkline } from '@/components/cockpit/KpiStrip';
import { cn } from '@/lib/utils';

const de = (value: number, digits = 1) => value.toLocaleString('de-DE', { maximumFractionDigits: digits, minimumFractionDigits: digits });
const bn = (value: number) => `${de(value)} Mrd. €`;
/** Homes, counted in thousands: „2,69 Mio.“, „13.000“. */
const millions = (thousand: number) => `${de(thousand / 1000, 2)} Mio.`;
const thousands = (thousand: number) => (Math.round(thousand * 10) * 100).toLocaleString('de-DE');
const signedBn = (value: number) => `${value >= 0 ? '+' : '−'}${bn(Math.abs(value))}`;
const stressText = (points: number) => points < 0.5 ? 'gering' : points < 2 ? 'spürbar' : 'hoch';
const signed = (value: number, unit = '') => `${value > 0 ? '+' : value < 0 ? '−' : '±'}${de(Math.abs(value))}${unit}`;

const DEBT_BRAKE_COMPONENTS: { id: string; label: string }[] = [
  { id: 'structural', label: 'Strukturelle Grenze' },
  { id: 'cyclical', label: 'Konjunkturkomponente' },
  { id: 'defence', label: 'Verteidigung über der Schwelle' },
  { id: 'specialFund', label: 'Sondervermögen (Art. 143h GG)' },
  { id: 'investment', label: 'Investitionsregel' },
  { id: 'emergency', label: 'Notlagenkredite' },
  { id: 'other', label: 'Finanzielle Transaktionen u. a.' },
];

/** A number with its value at the start and, where the world keeps its history, its course since then. */
function Tile({ label, value, start, hint, course }: { label: string; value: string; start?: string; hint?: string; course?: number[] }) {
  return (
    <div className="flex justify-between gap-2 rounded-lg bg-muted/50 p-3" title={hint}>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="font-display text-lg tabular-nums">{value}</p>
        {start && <p className="text-[11px] text-muted-foreground">Start: {start}</p>}
      </div>
      {course && course.length > 2 && <Sparkline values={course} className="mb-1 shrink-0 self-end text-muted-foreground" width={56} />}
    </div>
  );
}

/** Sections that wait behind one line at the simple level and stand open at the others. */
function Fold({ folded, title, children }: { folded: boolean; title: string; children: React.ReactNode }) {
  if (!folded) return <>{children}</>;
  return (
    <details className="group rounded-lg border border-border bg-muted/30 px-4 py-3">
      <summary className="cursor-pointer text-sm font-semibold">{title}</summary>
      <div className="mt-4 space-y-5">{children}</div>
    </details>
  );
}

/** A part of the panel for the Analyse tabs (concept board 2e): the economy, the federal budget, the households. */
export type BudgetPart = 'economy' | 'budget' | 'households';

const PART_TITLE: Record<BudgetPart, string> = { economy: 'Wirtschaft', budget: 'Haushalt des Bundes', households: 'Haushalte' };

/**
 * "Haushalt und Konjunktur": the federal budget and the economy as the world
 * computes them (vision Section 7) — growth, prices, jobs, borrowing, the
 * debt brake with each of its components, next year's projected gap, and the
 * budget lines with what the enacted rules add to them. With `part`, one of
 * the Analyse tabs: Wirtschaft, Haushalt or Haushalte.
 */
export function BudgetPanel({ world, part }: { world: World; part?: BudgetPart }) {
  const level = useDetailLevel();
  const show = (which: BudgetPart) => !part || part === which;
  const v = world.variables;
  const history = world.history;
  const first = (id: string) => history[id]?.[0] ?? v[id];
  const year = calendarYear(world);
  const tenantSay = groupSays(world, 'mieterbund', worldAssumptions(world)).find(say => say.right.owners);
  const lived = deliveryRecord(world, 'public_housing');
  const trust = averageTrust(world, 'public_housing');
  const groups = groupStandings(world, worldAssumptions(world));
  const lines = world.fiscal?.lines ?? [];
  const programmes = useMemo(() => programmeBudget(world, institution => institution.effective, v['macro.gdp'], worldAssumptions(world)), [world, v]);
  const projection = useMemo(() => projectBudget(world, monthsToNextBudgetYear(world)), [world]);
  const yields = useMemo(() => part && part !== 'budget' ? [] : yieldScenarios(world), [world, part]);
  const debtBrake = world.institutions.debt_brake;
  const inForce = !!debtBrake && debtBrake.effective.inForce >= 0.5;
  const enactedFor = world.institutions.budget_law?.parameters.enactedForYear ?? year;
  const provisional = v['budget.provisional'] >= 0.5;
  const borrowing = v['budget.borrowing'];
  const allowed = v['budget.allowed'];
  const gap = v['budget.gap'];
  const spending = lines.filter(line => line.kind === 'spending');
  const revenue = lines.filter(line => line.kind === 'revenue');
  const largest = Math.max(1, ...lines.map(line => Math.abs(v[`line.${line.id}`] ?? 0)));
  const households = Object.values(world.actors)
    .filter(actor => actor.kind === 'voter_segment' && actor.household && v[`income.${actor.id}`] !== undefined)
    .map(actor => ({ id: actor.id, label: actor.displayName, euros: v[`income.${actor.id}`], percent: v[`incomeShare.${actor.id}`], income: actor.household!.netIncomeEur }))
    .sort((a, b) => b.euros - a.euros);
  const maxIncomeChange = Math.max(5, ...households.map(entry => Math.abs(entry.euros)));
  const mixedIncomes = households.some(entry => entry.euros >= 0.5) && households.some(entry => entry.euros <= -0.5);
  const ecb = v['ecb.policyRate'] !== undefined;
  const mandate = mandateInForce(world);
  const eu = hasEuRules(world) ? euDeficit(world, id => v[id]) : null;
  const escape = world.institutions[DEFENCE_ESCAPE]?.parameters.exemptPct ?? 0;
  const procedure = v['eu.excessiveDeficit'] >= 0.5;

  return (
    <section className="rounded-2xl border border-border bg-card p-5 space-y-5" aria-label={part ? PART_TITLE[part] : 'Haushalt und Konjunktur'}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-lg font-semibold flex items-center gap-2">{(() => { const Icon = part === 'economy' ? TrendingUp : part === 'households' ? Users : Landmark; return <Icon className="w-5 h-5 text-primary" aria-hidden="true" />; })()}{part ? PART_TITLE[part] : 'Haushalt und Konjunktur'}</h2>
        {show('budget') && (
          <span className={cn('flex items-center gap-1.5 rounded-full px-3 py-1 text-xs', provisional ? 'bg-warning/10 text-warning' : 'bg-success/10 text-success')}>
            {provisional ? <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" /> : <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />}
            {provisional ? `Vorläufige Haushaltsführung: kein Haushalt für ${year}` : `Haushalt beschlossen bis ${enactedFor}`}
          </span>
        )}
      </div>

      {(show('economy') || show('budget')) && (
        <div className={cn('grid grid-cols-2 gap-2 sm:grid-cols-3', !part && 'xl:grid-cols-6')}>
          {show('economy') && <>
            <Tile label="Wachstum (real)" value={`${de(v['macro.growth'])} %`} start={`${de(first('macro.growth'))} %`} hint="Jahresrate; folgt der Produktionslücke" course={part ? history['macro.growth'] : undefined} />
            <Tile label="Arbeitslosenquote" value={`${de(v['macro.unemployment'])} %`} start={`${de(first('macro.unemployment'))} %`} course={part ? history['macro.unemployment'] : undefined} />
            <Tile label="Inflation" value={`${de(v['macro.inflation'])} %`} start={`${de(first('macro.inflation'))} %`} course={part ? history['macro.inflation'] : undefined} />
          </>}
          {show('budget') && <>
            <Tile label="Neuverschuldung" value={bn(borrowing)} start={bn(first('budget.borrowing'))} hint="Kernhaushalt und Sondervermögen, Jahresrate" course={part ? history['budget.borrowing'] : undefined} />
            <Tile label="Schulden des Bundes" value={`${de(v['debt.ratio'])} % des BIP`} start={`${de(first('debt.ratio'))} %`} course={part ? history['debt.ratio'] : undefined} />
            <Tile label="Zinsausgaben" value={bn(v['line.interest'])} hint={`Durchschnittszins ${de(v['debt.effectiveRate'], 2)} %, Rendite zehnjähriger Anleihen ${de(v['macro.bondYield'], 2)} %`} />
          </>}
        </div>
      )}

      {yields.length > 0 && <details className="rounded-xl border border-border p-3 text-sm">
        <summary className="cursor-pointer font-semibold">Kapitalmarkt · Was kosten neue Schulden?</summary>
        <p className="mt-3 leading-relaxed">Der Bund zahlt auf bestehende Schulden im Schnitt {de(v['debt.effectiveRate'], 2)} %. Zehnjährige Anleihen bringen heute {de(v['macro.bondYield'], 2)} %. Der neue Zins greift erst bei Anschlussfinanzierung oder neuen Krediten.</p>
        <h3 className="mt-4 font-semibold">In zwölf Monaten bei gleicher Politik</h3>
        <p className="my-2 text-xs text-muted-foreground">Wie stark reagieren Anleger auf einen Prozentpunkt mehr Schuldenquote? Ein Basispunkt entspricht 0,01 Prozentpunkten.</p>
        <dl className="divide-y divide-border">
          {yields.map(row => <div key={row.label} className="flex flex-wrap justify-between gap-2 py-2">
            <dt>{row.label} · {de(row.sensitivity * 100, 0)} Basispunkte{row.selected && <strong className="block text-xs text-primary">Deine Annahme</strong>}</dt>
            <dd className="tabular-nums">{de(row.yield, 2)} % Rendite · {de(row.interest, 2)} Mrd. € Zinsen im Jahr</dd>
          </div>)}
        </dl>
        <p className="mt-2 text-xs text-muted-foreground">Die Rechnung hält EZB-Zins, Inflationserwartungen und Glaubwürdigkeit konstant. Sie unterstellt vollständige Umsetzung und keine neuen Schocks.{world.international && procedure && ' Das laufende EU-Defizitverfahren verteuert Kredite zusätzlich.'}</p>
      </details>}

      {show('budget') && <div role="region" aria-label="Schuldenbremse">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-sm font-semibold">Schuldenbremse {year}</h3>
          {inForce
            ? <span className={cn('text-xs', gap > 0.05 ? 'text-warning' : 'text-muted-foreground')}>
              Kreditaufnahme {bn(borrowing)} · erlaubt {bn(allowed)} · {gap > 0.05 ? `Lücke ${bn(gap)}` : `Spielraum ${bn(Math.max(0, v['budget.room']))}`}
            </span>
            : <span className="text-xs text-muted-foreground">außer Kraft</span>}
        </div>
        {inForce && <>
          <div className="relative h-2 rounded-full bg-muted mt-2 overflow-hidden" aria-hidden="true">
            <div className="absolute inset-y-0 left-0 bg-primary/70" style={{ width: `${Math.min(100, allowed / Math.max(allowed, borrowing) * 100)}%` }} />
            {gap > 0.05 && <div className="absolute inset-y-0 bg-warning" style={{ left: `${allowed / borrowing * 100}%`, right: 0 }} />}
          </div>
          {level !== 'simple' && <ul className="mt-2 grid sm:grid-cols-2 gap-x-6 gap-y-0.5 text-xs">
            {DEBT_BRAKE_COMPONENTS.filter(component => Math.abs(v[`debtBrake.${component.id}`] ?? 0) >= 0.05).map(component => (
              <li key={component.id} className="flex justify-between gap-2"><span className="text-muted-foreground">{component.label}</span><span className="tabular-nums">{bn(v[`debtBrake.${component.id}`])}</span></li>
            ))}
          </ul>}
        </>}
        {projection && (
          <p className={cn('text-xs mt-2', projection.gap > 0.05 ? 'text-warning' : 'text-muted-foreground')}>
            Projektion für {projection.year} bei beschlossenen Regeln: {projection.gap > 0.05 ? `Lücke von ${bn(projection.gap)}` : inForce ? `Spielraum von ${bn(Math.max(0, projection.room))}` : 'keine Grenze'}; Neuverschuldung {bn(projection.borrowing)}, Schulden {de(projection.debtRatio)} % des BIP.
          </p>
        )}
      </div>}

      {show('households') && households.length > 0 && (
        <div role="region" aria-label="Wer gewinnt, wer verliert">
          <h3 className="text-sm font-semibold">Wer gewinnt, wer verliert</h3>
          <p className="text-xs text-muted-foreground mt-0.5">Veränderung des Nettoeinkommens pro Haushalt und Monat durch die umgesetzten Regeln seit Regierungsbeginn.</p>
          {households.every(entry => Math.abs(entry.euros) < 0.5)
            ? <p className="text-xs text-muted-foreground mt-2">Noch hat keine umgesetzte Regel die Einkommen einer Gruppe spürbar verändert.</p>
            : <ul className="mt-2 space-y-1.5">{households.map(entry => (
            <li key={entry.id} className="grid grid-cols-[minmax(0,13rem)_1fr_7.5rem] items-center gap-3 text-xs" title={`${entry.label}: ${signed(entry.euros, ' €')} pro Monat (${signed(entry.percent, ' %')} des Nettoeinkommens von rund ${de(entry.income, 0)} €)`}>
              <span className="hyphens-auto leading-tight">{entry.label}</span>
              {/* Gains in sage, losses in muted red; around a middle line only when some gain and some lose. */}
              <span className="relative h-2 rounded-full bg-muted overflow-hidden" aria-hidden="true">
                <span className={cn('absolute top-0 h-full rounded-full', entry.euros >= 0 ? 'bg-primary/70' : 'bg-destructive/60', !mixedIncomes ? 'left-0' : entry.euros >= 0 ? 'left-1/2' : 'right-1/2')}
                  style={{ width: `${Math.abs(entry.euros) / maxIncomeChange * (mixedIncomes ? 50 : 100)}%` }} />
              </span>
              <span className="text-right tabular-nums">{signed(entry.euros, ' €')} <span className="text-muted-foreground">({signed(entry.percent, ' %')})</span></span>
            </li>
          ))}</ul>}
        </div>
      )}

      {show('households') && world.housing && (
        <div role="region" aria-label="Mietwohnungen in Deutschland">
          <h3 className="text-sm font-semibold">Mietwohnungen in Deutschland</h3>
          <p className="text-xs text-muted-foreground mt-0.5">Wem die rund {de(HOME_OWNERS.reduce((sum, owner) => sum + v[`housing.homes.${owner}`], 0) / 1000)} Millionen vermieteten Wohnungen gehören und was deine Zeit daran ändert. Bundesweite Zahlen: Zwischen Stadt und Land unterscheidet das Modell nicht.</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2">
            {HOME_OWNERS.map(owner => <Tile key={owner} label={OWNER_LABELS[owner]} value={millions(v[`housing.homes.${owner}`])} start={millions(v[`reference.housing.homes.${owner}`])} hint="Stand Zensus 2022; dazu kommt, was seit dem Start fertig wurde oder den Eigentümer wechselte" />)}
            <Tile label="Mit bezahlbarer Bindung" value={millions(v['housing.bound'])} start={millions(v['reference.housing.bound'])} hint="Sozialwohnungen Ende 2024; läuft eine Bindung aus, bleibt die Wohnung stehen, aber ihre Miete steigt auf Marktniveau" />
          </div>
          {v['housing.completed'] + v['housing.building'] > 0.05 && <p className="text-xs mt-2">Aus neuen Mitteln: {v['housing.completed'] > 0.05 ? `${thousands(v['housing.completed'])} fertig, davon ${thousands(v['housing.occupied'])} bezogen; ${thousands(v['housing.building'])} im Bau.` : `${thousands(v['housing.building'])} im Bau, noch keine fertig.`}</p>}
          {(v['housing.bought'] ?? 0) + (v['housing.sold'] ?? 0) > 0.05 && <p className="text-xs mt-2">Eigentümer gewechselt: {thousands(v['housing.bought'])} von der öffentlichen Hand gekauft, {thousands(v['housing.sold'])} von ihr verkauft.</p>}
          {lived && trust !== null && <p className="text-xs mt-2">Bis heute sollten {thousands(lived.announced)} neue Wohnungen bezogen sein, {thousands(lived.occupied)} sind es. {trust > UNDECIDED + 0.03 ? 'Wer zur Miete wohnt, traut dem öffentlichen Bauen mehr zu als zum Start und wünscht es sich eher.' : trust < UNDECIDED - 0.03 ? 'Wer zur Miete wohnt, traut dem öffentlichen Bauen weniger zu als zum Start und wünscht es sich seltener.' : 'Das Urteil der Menschen, die zur Miete wohnen, hat sich dadurch noch kaum bewegt.'}</p>}
          {tenantSay && <p className="text-xs mt-2">Mieterräte gibt es in {millions(tenantSay.people)} Wohnungen{tenantSay.level < 0.995 ? `, mit ${Math.round(tenantSay.level * 100)} % der vollen Rechte` : ''}.</p>}
        </div>
      )}

      {show('households') && groups.length > 0 && (
        <div role="region" aria-label="Wer sich organisiert">
          <h3 className="text-sm font-semibold">Wer sich organisiert</h3>
          <p className="text-xs text-muted-foreground mt-0.5">Mitglieder und Kampagnenkasse der Verbände. Beides entscheidet, wie viel Druck sie bei der nächsten Abstimmung machen. Ihre Ziele wählen sie selbst.</p>
          <ul className="mt-2 divide-y divide-border/60">
            {groups.map(group => {
              const alliance = allianceOf(world, group.id);
              return (
              <li key={group.id} className="py-2 text-xs">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-sm">{group.name}</span>
                  <span className="shrink-0 text-right tabular-nums">{thousands(group.members)} {group.unit}{Math.abs(group.growth - 1) >= 0.0005 && <span className="text-muted-foreground"> ({signed((group.growth - 1) * 100, ' %')})</span>}</span>
                </div>
                <p className="mt-0.5 text-muted-foreground">{[
                  `Die Kasse reicht für ${de(group.campaigns, 0)} ${Math.round(group.campaigns) === 1 ? 'Kampagne' : 'Kampagnen'}.`,
                  alliance ? `Im Bündnis mit ${withArticle(world.actors[alliance.party]?.displayName ?? alliance.party, 'dative')} bis ${monthLabel(world, alliance.until)}: wirbt mehr und spart an Kampagnen.` : '',
                  ...group.says.map(say => `${say.body}: ${say.change > 0 ? 'mehr' : 'weniger'} Mitsprache als zum Start.`),
                  group.focus > 0 ? `Wirbt gezielt ${group.place}.` : '',
                  group.echo >= 0.05 ? 'Nach einem umkämpften Gesetz treten mehr ein.' : group.echo <= -0.05 ? 'Nach einem gewonnenen Gesetz treten weniger ein.' : '',
                ].filter(Boolean).join(' ')}</p>
              </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* At the simple level the rest waits one click away (October 28: decisions before detail); the other levels show it. */}
      <Fold folded={level === 'simple' && !part} title="Mehr Zahlen: EZB, Handel und Energie, Länder und Kommunen, Sozialversicherungen, EU-Fiskalregeln">
      {show('economy') && ecb && (
        <div role="region" aria-label="Geldpolitik der EZB">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-sm font-semibold">Geldpolitik der EZB</h3>
            <span className="text-xs text-muted-foreground">
              {mandate.independence >= 0.999 ? 'unabhängig' : `Weisungen der Regierungen möglich (Unabhängigkeit ${de(mandate.independence * 100, 0)} %)`} · {mandate.outputWeight > 0.75 ? 'Wachstum und Beschäftigung gleichrangig' : mandate.outputWeight < 0.25 ? 'allein der Preisstabilität verpflichtet' : 'Preisstabilität vorrangig'}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2">
            <Tile label="Einlagesatz" value={formatRate(v['ecb.policyRate'])} start={formatRate(first('ecb.policyRate'))} hint="Leitzins des Euroraums; die EZB entscheidet nach Inflation und Konjunktur im ganzen Euroraum" course={part ? history['ecb.policyRate'] : undefined} />
            <Tile label="Inflation im Euroraum" value={`${de(v['euro.inflation'])} %`} hint="Ziel der EZB: 2 % mittelfristig" />
            <Tile label="Inflationserwartungen" value={`${de(v['macro.inflationExpectations'])} %`} start={`${de(first('macro.inflationExpectations'))} %`} hint="Langfristige Erwartungen; verankert, solange die EZB glaubwürdig ist" />
            <Tile label="Glaubwürdigkeit der EZB" value={`${de(v['ecb.credibility'] * 100, 0)} %`} hint="Wie sehr Menschen und Märkte darauf vertrauen, dass die EZB ihr Ziel erreicht – eine umstrittene Annahme im Lagebild" />
          </div>
          {v['ecb.doubt'] > 0.05 && (
            <p className="text-xs text-warning mt-2">Zweifel an der Unabhängigkeit der EZB: Anleger verlangen höhere Inflationsaufschläge; die Rendite zehnjähriger Bundesanleihen liegt bei {de(v['macro.bondYield'], 2)} %.</p>
          )}
        </div>
      )}

      {show('economy') && v['trade.exportGap'] !== undefined && (
        <div role="region" aria-label="Handel und Energie">
          <h3 className="text-sm font-semibold">Handel und Energie</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2">
            <Tile label="Exporte gegenüber dem Trend" value={`${v['trade.exportGap'] >= 0 ? '+' : '−'}${de(Math.abs(v['trade.exportGap']))} %`} hint="Folgen US-Zöllen, dem Euro und der Nachfrage im übrigen Euroraum; ein Viertel der Wirtschaftsleistung hängt am Export" />
            <Tile label="US-Zoll auf EU-Waren" value={`${de(v['trade.usTariff'])} %`} start={`${de(v['reference.trade.usTariff'])} %`} hint="Durchschnitt; steigt mit einem Handelsstreit und sinkt, wenn Verhandlungen ihn abbauen" />
            <Tile label="Euro in US-Dollar" value={de(v['fx.eurUsd'], 2)} start={de(v['reference.fx.eurUsd'], 2)} hint="Steigt mit dem Zins der EZB, fällt, wenn sie an Glaubwürdigkeit verliert; ein schwacher Euro hilft dem Export und verteuert Importe" />
            <Tile label="Energiepreise" value={de(v['energy.price'], 0)} start="100" hint="Index, Start = 100; ein Preisschock treibt die Inflation und kostet Wirtschaftsleistung, bis er abklingt" />
          </div>
        </div>
      )}

      {show('budget') && v['laender.balance'] !== undefined && (
        <div role="region" aria-label="Länder und Kommunen">
          <h3 className="text-sm font-semibold">Länder und Kommunen</h3>
          {world.institutions.shared_revenue && <p className="mt-2 text-sm">Die Aufteilung der Umsatzsteuer lässt sich mit Zustimmung des Bundesrats ändern. Bei 10 Mrd. € mehr für Länder und Kommunen erhalten die Gemeinden zusammen {bn(municipalPart(world, 10))}. Dem Bund fehlen die vollen 10 Mrd. €.</p>}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 mt-2">
            <Tile label="Saldo der Länder" value={signedBn(v['laender.balance'])} start={signedBn(v['reference.laender.revenue'] - v['reference.laender.spending'])} hint="Alle Länder mit Extrahaushalten, pro Jahr; Steuern folgen der Konjunktur und den Bundesgesetzen, die ihre Einnahmen ändern" />
            <Tile label="Saldo der Kommunen" value={signedBn(v['kommunen.balance'])} start={signedBn(v['reference.kommunen.revenue'] - v['reference.kommunen.spending'])} hint="Alle Gemeinden, pro Jahr; 2024 das größte Defizit seit 1990 (Destatis)" />
            <Tile label="Sozialausgaben der Kommunen" value={bn(v['kommunen.social'])} start={bn(v['reference.kommunen.social'])} hint="Steigen mit der Arbeitslosigkeit; was sie verschlingen, fehlt für Straßen, Brücken und Schwimmbäder" />
            <Tile label="Haushaltsdruck" value={stressText(Math.max(v['laender.stress'], v['kommunen.stress']))} hint="Defizitquote über dem Start, vor Kürzungen: knappe Kommunen investieren weniger – und im Bundesrat schwindet die Geduld der Länder mit Einnahmeausfällen" />
            {v['laender.cuts'] !== undefined && (v['laender.cuts'] > 0.05
              ? <Tile label="Kürzungen der Länder" value={bn(v['laender.cuts'])} hint="Ihre Schuldenbremse (Art. 109 GG) erlaubt zusammen 0,35 % des BIP und was der Abschwung nimmt; was darüber fehlt, kürzen sie binnen eines Jahres – vor allem an Schulen" />
              : <Tile label="Spielraum der Länder" value={bn(Math.max(0, v['laender.allowed'] + v['laender.balance']))} hint="Was sie unter ihrer Schuldenbremse (Art. 109 GG: zusammen 0,35 % des BIP und die Konjunkturkomponente) noch leihen dürften; nimmt ein Bundesgesetz ihnen mehr, kürzen sie" />)}
          </div>
        </div>
      )}

      {show('budget') && v['pension.rate'] !== undefined && (
        <div role="region" aria-label="Rentenversicherung">
          <h3 className="text-sm font-semibold">Rentenversicherung</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2">
            <Tile label="Beitragssatz" value={`${de(v['pension.rate'])} %`} start={`${de(v['reference.pension.rate'])} %`} hint="Setzt jeden Januar die Formel des § 158 SGB VI, je zur Hälfte von Arbeitnehmern und Arbeitgebern gezahlt; ein höherer Satz kostet Löhne und Gewinne" />
            <Tile label="Rücklage" value={`${de(v['pension.reserveMonths'])} Monate`} hint={`${bn(v['pension.reserve'])}; muss Ende jedes Jahres zwischen 0,2 und 1,5 Monatsausgaben liegen, sonst ändert sich der Beitrag`} />
            <Tile label="Bundeszuschüsse" value={bn(v['pension.grants'])} start={bn(v['reference.pension.grants'])} hint="Wachsen mit den Löhnen und dem Beitragssatz; zahlt der Bund aus dem Sozialetat" />
            {v['pension.extraSubsidy'] > 0.05
              ? <Tile label="Über der Obergrenze" value={bn(v['pension.extraSubsidy'])} hint={`Die Formel verlangte ${de(v['pension.neededRate'])} %; den Unterschied zahlt der Bund zusätzlich`} />
              : <Tile label="Rentenalter, das gilt" value={`${de(v['pension.retirementAge'])} Jahre`} hint="Folgt dem Gesetz um zwei Monate je Jahr: Wer später in Rente geht, zahlt länger ein und bezieht kürzer" />}
          </div>
        </div>
      )}

      {show('budget') && v['health.rate'] !== undefined && (
        <div role="region" aria-label="Kranken- und Pflegeversicherung">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-sm font-semibold">Kranken- und Pflegeversicherung</h3>
            <span className="text-xs text-muted-foreground" title="Rente, Kranken-, Pflege- und Arbeitslosenversicherung, je etwa zur Hälfte von Beschäftigten und Arbeitgebern">Sozialabgaben zusammen {de(v['social.contributionRate'])} % des Bruttolohns</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2">
            <Tile label="Krankenversicherung" value={`${de(v['health.rate'])} %`} start={`${de(v['reference.health.rate'])} %`} hint={`14,6 % allgemein und ${de(v['health.addOn'])} % Zusatzbeitrag, den die Kassen jeden Januar so setzen, dass Beiträge und Bundeszuschuss die Ausgaben decken; die Ausgaben wachsen schneller als die Löhne`} />
            <Tile label="Ausgaben der Kassen" value={bn(v['health.spending'])} start={bn(v['reference.health.spending'])} hint={`Bundeszuschuss ${bn(v['health.grant'])}; eine Kostendämpfung senkt die Ausgaben – und die Versorgung`} />
            <Tile label="Pflegeversicherung" value={`${de(v['care.rate'])} %`} start={`${de(v['reference.care.rate'])} %`} hint={`Der Beitrag steht im Gesetz; Saldo ${signedBn(v['care.balance'])} im Jahr, Rücklage ${bn(v['care.reserve'])}`} />
            {v['care.loans'] > 0.05
              ? <Tile label="Darlehen des Bundes" value={bn(v['care.loans'])} hint="Fällt die Rücklage unter einen halben Monat Ausgaben, leiht der Bund; ein höherer Beitrag oder ein Bundeszuschuss schließt die Lücke" />
              : <Tile label="Saldo der Pflege" value={signedBn(v['care.balance'])} hint={`Rücklage ${bn(v['care.reserve'])}; darunter leiht der Bund`} />}
          </div>
        </div>
      )}

      {show('budget') && eu && (
        <div role="region" aria-label="EU-Fiskalregeln">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-sm font-semibold">EU-Fiskalregeln</h3>
            <span className={cn('text-xs', procedure ? 'text-warning' : 'text-muted-foreground')}>
              {procedure ? 'Defizitverfahren läuft' : 'kein Defizitverfahren'} · die Kommission bewertet im Juni
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2">
            <Tile label="Defizit des Staates" value={`${de(eu.deficit)} % des BIP`} start={`${de(first('gg.deficitPct'))} %`} hint="Bund, Länder, Kommunen und Sozialversicherungen zusammen, wie die Volkswirtschaftliche Gesamtrechnung es zählt – die Schuldenbremse des Bundes misst nur den Bund" />
            <Tile label="Davon zählt" value={`${de(eu.counted)} %`} hint={`Referenzwert ${de(eu.limit)} % des BIP (Art. 126 AEUV); liegt das Defizit eines Jahres darüber, eröffnet die EU im Juni darauf ein Verfahren – Anleger verlangen einen Aufschlag, und wer auf Konsolidierung pocht, pocht lauter. Vorjahr: ${de(v['eu.lastYearDeficit'])} %`} />
            <Tile label="Schulden des Staates" value={`${de(v['gg.debtRatio'])} % des BIP`} start={`${de(first('gg.debtRatio'))} %`} hint="Maastricht-Schuldenstand von Bund, Ländern und Kommunen; Referenzwert 60 %" />
            <Tile label="Ausweichklausel Verteidigung" value={escape > 0 ? `bis ${de(escape)} % des BIP` : 'nicht aktiviert'} hint={escape > 0 ? `Mehrausgaben für Verteidigung seit dem Start zählen bis zu diesem Anteil nicht; derzeit ${de(eu.exempt)} % des BIP` : 'Der Rat aktiviert sie auf Antrag der Bundesregierung (Art. 26 der Verordnung (EU) 2024/1263); dann zählen Mehrausgaben für Verteidigung bis zu einem Anteil des BIP nicht'} />
          </div>
        </div>
      )}

      </Fold>

      {show('budget') && level !== 'simple' && <details>
        <summary className="cursor-pointer text-sm font-semibold">Haushaltsposten des Bundes (Mrd. € pro Jahr)</summary>
        <div className="grid lg:grid-cols-2 gap-6 mt-3">
          {[{ title: 'Ausgaben', list: spending, total: v['budget.spending'] }, { title: 'Einnahmen', list: revenue, total: v['budget.revenue'] }].map(group => (
            <div key={group.title}>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">{group.title} · {bn(group.total)}</h4>
              <ul className="space-y-2">{group.list.map(line => {
                const value = v[`line.${line.id}`] ?? 0;
                const change = line.kind === 'spending' ? programmes.spending[line.id] ?? 0 : line.id === 'taxes' ? programmes.federalRevenue : 0;
                return (
                  <li key={line.id} className="text-xs" title={`${line.label}: ${bn(value)}${Math.abs(change) >= 0.05 ? `, davon ${signed(change)} Mrd. € durch beschlossene Regeln` : ''}`}>
                    <div className="flex justify-between gap-2"><span>{line.label}</span><span className="tabular-nums">{de(value)}{Math.abs(change) >= 0.05 && <span className="text-muted-foreground"> ({signed(change)} durch Regeln)</span>}</span></div>
                    <div className="h-1.5 rounded-full bg-muted mt-1 overflow-hidden" aria-hidden="true"><div className="h-full rounded-full bg-primary/60" style={{ width: `${Math.abs(value) / largest * 100}%` }} /></div>
                  </li>
                );
              })}</ul>
            </div>
          ))}
        </div>
        {Math.abs(programmes.laenderRevenue) >= 0.05 && <p className="text-xs text-muted-foreground mt-3">Länder und Gemeinden: {signed(programmes.laenderRevenue)} Mrd. € pro Jahr durch beschlossene Steuerregeln.</p>}
        <p className="text-xs text-muted-foreground mt-3">Vereinfachte Gliederung von Kernhaushalt und Sondervermögen des Bundes. Wie stark Ausgaben die Konjunktur anschieben und wie Anleger auf Schulden reagieren, sind umstrittene Annahmen – im Lagebild einstellbar.</p>
      </details>}
    </section>
  );
}
