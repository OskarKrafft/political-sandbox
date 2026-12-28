"use client";

import { useDeferredValue, useMemo, useState, type ReactNode } from 'react';
import type { GameState } from '@/lib/types/game-state';
import type { Institution } from '@/lib/types/world';
import {
  billActs, billBlockReason, clashText, NO_CHANGE, draftableInstitutions, pendingClash, draftableParameters, monthLabel, parameterStep, pendingPhrase, previewBill, capacityRelief, cheapestDraft, type BillChange, type BillDraft,
} from '@/lib/game-engine/bills';
import { formatFactors } from '@/lib/game-engine/world/situation';
import { FreightComparison } from '@/components/atlas/FreightComparison';
import { internationalEffects } from '@/lib/game-engine/world/international';
import { laenderCutsFor, municipalPart } from '@/lib/game-engine/world/fiscal';
import { useDetailLevel } from '@/lib/store/uiPreferences';
import { asSentence, formatPreview } from '@/lib/game-engine/world/legislation';
import { formatParameter } from '@/lib/game-engine/world/changes';
import { forecastAlternatives, formatForecast, type ForecastItem } from '@/lib/game-engine/world/forecast';
import { bodyPhrase, budgetWords, capacityWords, draftCapacityWords, draftPath, draftVerdict, settingName, settingWords } from '@/lib/game-engine/plain-words';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { FilePen, Plus, RotateCcw, Scale, X } from 'lucide-react';
import { BargainFinder } from './BargainFinder';
import { ForecastView } from './ForecastChips';
import { GlossaryText } from './GlossaryText';
import { scrollToDecision } from './scroll-to-decision';

const de = (value: number, digits = 1) => value.toLocaleString('de-DE', { maximumFractionDigits: digits, minimumFractionDigits: digits });
const bn = (value: number) => `${value > 0.05 ? '+' : value < -0.05 ? '−' : '±'}${de(Math.abs(value))} Mrd. €`;
const euros = (value: number) => `${value >= 0 ? '+' : '−'}${Math.abs(Math.round(value)).toLocaleString('de-DE')} €`;

/** The draft's value for a parameter, or the rule as it stands. */
const valueOf = (changes: BillChange[], institution: Institution, parameter: string) =>
  changes.find(change => change.institution === institution.id && change.parameter === parameter)?.value ?? institution.parameters[parameter];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">{title}</h4>
      <div className="text-sm space-y-1">{children}</div>
    </div>
  );
}

/**
 * "Gesetzeswerkstatt" (maturity level 2): the player sets any parameter of the
 * rules in force within its range and sees, before introducing the bill, what
 * the world would do with it — procedure and today's verdict, constitutional
 * risk, the budget, winners and losers, the interest groups' campaigns and the
 * adviser forecast. Nothing here decides an outcome; the bill goes through the
 * same procedure as any card.
 */
export function BillWorkshop({ state, open, onOpenChange, onIntroduce, initialDraft, onGoToDecision = scrollToDecision }: {
  state: GameState;
  /** Leads to the waiting decision once the workshop has closed (the dashboard switches to the month first). */
  onGoToDecision?: () => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onIntroduce: (draft: BillDraft) => void;
  /** A draft to start from (e.g. an adviser's suggestion towards a goal). */
  initialDraft?: BillDraft;
}) {
  const world = state.world;
  const level = useDetailLevel();
  const simple = level === 'simple';
  const institutions = useMemo(() => (world ? draftableInstitutions(world) : []), [world]);
  const [selected, setSelected] = useState<string[]>(() => [...new Set((initialDraft?.changes ?? []).map(change => change.institution))]);
  const [changes, setChanges] = useState<BillChange[]>(() => initialDraft?.changes ?? []);
  const [title, setTitle] = useState(initialDraft?.title ?? '');
  const [choice, setChoice] = useState('');

  const draft: BillDraft = useMemo(() => ({ title, changes }), [title, changes]);
  const deferred = useDeferredValue(draft);
  const preview = useMemo(() => (world ? previewBill(world, deferred) : null), [world, deferred]);
  const expected = useMemo((): ForecastItem[] => {
    if (!world || !preview?.changes.length) return [];
    return forecastAlternatives(world, world.meta.player, [billActs(world, deferred)])[0];
  }, [world, deferred, preview]);
  const forecast = formatForecast(expected);
  const blocked = billBlockReason(state, draft);
  const opposition = !!world && !(world.meta.governingParties as string[]).includes(world.meta.player);

  if (!world) return null;

  const groups = new Map<string, Institution[]>();
  for (const institution of institutions) {
    if (selected.includes(institution.id)) continue;
    const label = world.issues[institution.issue]?.label ?? institution.issue;
    groups.set(label, [...(groups.get(label) ?? []), institution]);
  }
  const setValue = (institution: Institution, parameter: string, value: number) => setChanges(current => [
    ...current.filter(change => !(change.institution === institution.id && change.parameter === parameter)),
    ...(Math.abs(value - institution.parameters[parameter]) > 1e-9 ? [{ institution: institution.id, parameter, value }] : []),
  ]);
  const remove = (id: string) => {
    setSelected(current => current.filter(entry => entry !== id));
    setChanges(current => current.filter(change => change.institution !== id));
  };
  const reset = () => { setSelected([]); setChanges([]); setTitle(''); setChoice(''); };
  // A package from the grand bargain search replaces the draft: the player sees its full preview before introducing it.
  const adopt = (package_: BillDraft) => { setSelected([...new Set(package_.changes.map(change => change.institution))]); setChanges(package_.changes); setTitle(''); };
  const procedure = preview?.procedure;
  const effects = internationalEffects(world, preview?.changes ?? []);
  const winners = [...(procedure?.distribution ?? [])].sort((a, b) => b.euros - a.euros);
  const notable = winners.filter(entry => Math.abs(entry.euros) >= 2);
  const campaigns = preview?.campaigns ?? [];
  const verdict = simple && preview ? draftVerdict(preview) : null;
  const path = simple && preview ? draftPath(world, preview) : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-6xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="font-display text-xl flex items-center gap-2"><FilePen className="w-5 h-5 text-primary" aria-hidden="true" />Gesetzeswerkstatt</DialogTitle>
          <DialogDescription>
            {simple ? 'Such dir eine Regel aus und ändere sie. Bevor du den Entwurf einbringst, siehst du, ob er durchkommt und wen er trifft.'
              : 'Stell geltende Regeln selbst ein – Steuersätze, Programme, Verfassungs- und Vertragsregeln. Das Weltmodell zeigt vorher, welches Verfahren nötig ist, wie es heute ausginge und wen es trifft. Jeder Entwurf bindet Gestaltungskraft, solange er im Verfahren ist.'}
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-6 py-2">
          <section aria-label="Entwurf" className="space-y-4">
            {preview && (
              <div className="rounded-lg bg-muted/40 p-3 text-xs" role="status" aria-label="Gestaltungskraft">
                {simple ? <p className="text-sm">{capacityWords(world)}{preview.cost > 0 && <> <span className={cn(preview.cost > preview.capacity.free ? 'text-warning' : 'text-muted-foreground')}>{draftCapacityWords(preview.cost, preview.capacity)}</span></>}</p>
                : <div className="flex flex-wrap justify-between gap-2">
                  <span className="font-medium">Gestaltungskraft</span>
                  <span className="tabular-nums">{Math.round(preview.capacity.free)} von {Math.round(preview.capacity.total.value)} frei{preview.cost > 0 && <> · dieser Entwurf bindet <strong className={cn(preview.cost > preview.capacity.free && 'text-warning')}>{Math.round(preview.cost)}</strong></>}</span>
                </div>}
                <div className="relative h-1.5 rounded-full bg-muted mt-1.5 overflow-hidden" aria-hidden="true">
                  <div className="absolute inset-y-0 left-0 bg-foreground/30" style={{ width: `${Math.min(100, preview.capacity.bound / Math.max(1, preview.capacity.total.value) * 100)}%` }} />
                  {preview.cost > 0 && <div className={cn('absolute inset-y-0', preview.cost > preview.capacity.free ? 'bg-warning' : 'bg-primary')} style={{ left: `${Math.min(100, preview.capacity.bound / Math.max(1, preview.capacity.total.value) * 100)}%`, width: `${Math.min(100, preview.cost / Math.max(1, preview.capacity.total.value) * 100)}%` }} />}
                </div>
                {!simple && <p className="text-muted-foreground mt-1">{preview.capacity.pending.length ? `${pendingPhrase(preview.capacity.pending.length)} ${Math.round(preview.capacity.bound)}.` : 'Kein eigener Entwurf im Verfahren.'} {opposition ? 'In der Opposition entwirft deine Fraktion die Anträge, ohne Ministerien' : 'Sie hängt von deinen Ministerien und der Stabilität der Koalition ab'}{`: ${Math.round(preview.capacity.total.base)} × ${formatFactors(preview.capacity.total.factors)}.`}</p>}
              </div>
            )}
            {preview && preview.capacity.free + 1e-9 < cheapestDraft(world) && (
              // Persona run Dec 15 (Jonas #32): with nothing free the workshop was a dead end. Say when it comes back and what works meanwhile.
              <section aria-label="Wann wieder Kraft frei wird" className="space-y-2 rounded-xl border border-warning/40 bg-warning/[0.06] p-3 text-sm">
                <p className="font-semibold">{simple ? 'Deine Leute sind gerade voll ausgelastet.' : 'Gerade ist alles gebunden.'}</p>
                <p className="text-muted-foreground">{simple ? 'Zeit für Neues haben sie, sobald einer dieser Entwürfe beschlossen oder gescheitert ist:' : 'Ein Entwurf gibt seine Kraft zurück, sobald er beschlossen ist oder scheitert. Als Nächstes entschieden:'}</p>
                <ul className="space-y-1">
                  {capacityRelief(world).slice(0, 3).map(entry => (
                    <li key={entry.id} className="flex flex-wrap justify-between gap-x-3 rounded-lg border border-border bg-card px-3 py-2">
                      <span className="min-w-0 font-medium">„{entry.title}“</span>
                      <span className="text-xs text-muted-foreground">{entry.stage ? `${entry.stage} ` : ''}{entry.months === 0 ? 'diesen Monat' : entry.months === 1 ? 'in 1 Monat' : `in ${entry.months} Monaten`}{!simple && ` · bindet ${Math.round(entry.cost)}`}</span>
                    </li>
                  ))}
                </ul>
                <p className="text-muted-foreground">Bis dahin {simple ? 'stehen dir' : 'brauchen'} Gespräche im Team, die Presse und die Aktionen des Monats {simple ? 'weiter offen' : 'keine Gestaltungskraft'}.</p>
                <Button size="sm" variant="outline" onClick={() => onOpenChange(false)}>Zurück zur Lage</Button>
              </section>
            )}
            <div className="flex flex-wrap items-end gap-2">
              <label className="flex-1 min-w-[14rem] text-xs text-muted-foreground">
                Regel hinzufügen
                <select
                  className="mt-1 block w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm text-foreground"
                  value={choice}
                  onChange={event => setChoice(event.target.value)}
                >
                  <option value="">Regel wählen …</option>
                  {[...groups.entries()].map(([label, entries]) => (
                    <optgroup key={label} label={label}>
                      {entries.map(institution => <option key={institution.id} value={institution.id}>{institution.label}{pendingClash(world, institution.id) ? ' (im Verfahren)' : ''}</option>)}
                    </optgroup>
                  ))}
                </select>
              </label>
              <Button type="button" variant="outline" size="sm" className="gap-1" disabled={!choice} onClick={() => { setSelected(current => [...current, choice]); setChoice(''); }}>
                <Plus className="w-4 h-4" aria-hidden="true" />Hinzufügen
              </Button>
            </div>

            {selected.length === 0 && <p className="text-sm text-muted-foreground">Wähl eine oder mehrere Regeln. Ein Entwurf kann mehrere Regeln zugleich ändern{simple ? '.' : ' – das strengste Verfahren gilt dann für alle.'}</p>}

            {selected.map(id => {
              const institution = world.institutions[id];
              const clash = changes.filter(change => change.institution === id).map(change => pendingClash(world, id, change.parameter)).find(Boolean) ?? null;
              return (
                <div key={id} className="rounded-lg border border-border p-3 space-y-3" role="group" aria-label={`Regel: ${institution.label}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium">{institution.label}</p>
                      <p className="text-xs text-muted-foreground">{institution.description}</p>
                    </div>
                    <Button type="button" variant="ghost" size="icon" className="h-7 w-7 shrink-0" aria-label={`${institution.label} entfernen`} onClick={() => remove(id)}><X className="w-4 h-4" /></Button>
                  </div>
                  {/* A rule just added stands at today's values: say on the rule what turns it into a change (persona quick
                      check, December 23, 2026: Selin read the grey „Gesetzentwurf einbringen“ as a broken button). */}
                  {!changes.some(change => change.institution === id) && !clash && (
                    <p className="text-xs font-medium text-primary">Noch wie heute: {draftableParameters(institution).every(parameter => institution.parameterDefinitions[parameter].unit === '0/1') && simple ? 'Tipp auf die andere Antwort' : 'Schieb einen Regler'}, dann ändert dein Entwurf diese Regel.</p>
                  )}
                  {/* A rule a pending bill already changes is named on the rule itself, with the way out (quick check 13). */}
                  {clash && (
                    <div className="rounded-md border border-warning/50 bg-warning/5 p-2.5 text-xs" role="note">
                      <p>{clashText(world, clash)}</p>
                      <Button type="button" variant="outline" size="sm" className="mt-2" onClick={() => remove(id)}>Regel herausnehmen</Button>
                    </div>
                  )}
                  {draftableParameters(institution).map(parameter => [parameter, institution.parameterDefinitions[parameter]] as const).map(([parameter, definition]) => {
                    const value = valueOf(changes, institution, parameter);
                    const changed = Math.abs(value - institution.parameters[parameter]) > 1e-9;
                    const words = simple ? settingWords(definition, institution.parameters[parameter], value) : null;
                    if (words?.kind === 'switch') {
                      return (
                        <div key={parameter} role="group" aria-label={`${institution.label}: ${settingName(definition.label)}`}>
                          <p className="text-sm">{settingName(definition.label)}</p>
                          <div className="mt-1.5 flex flex-wrap gap-2">
                            {[1, 0].map(state => {
                              const today = (institution.parameters[parameter] >= 0.5 ? 1 : 0) === state;
                              const chosen = (value >= 0.5 ? 1 : 0) === state;
                              return (
                                <button key={state} type="button" aria-pressed={chosen} onClick={() => setValue(institution, parameter, state)}
                                  className={cn('min-h-11 rounded-lg border px-3 text-sm focus-visible:outline-2 focus-visible:outline-primary', chosen ? 'border-primary bg-primary/10 font-semibold' : 'border-border hover:border-primary/40')}>
                                  {settingWords(definition, state, state).value}{today && <>{' '}<span className="font-normal text-muted-foreground">(gilt heute)</span></>}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    }
                    return (
                      <div key={parameter}>
                        <div className={cn('flex items-baseline justify-between gap-2', simple ? 'flex-wrap text-sm' : 'text-xs')}>
                          <span>{simple ? settingName(definition.label) : definition.label}</span>
                          {words ? <span className={cn(changed && 'font-semibold text-primary')}>{words.value}{words.change && <span className="font-normal text-muted-foreground"> ({words.change})</span>}</span>
                          : <span className={cn('tabular-nums', changed && 'font-semibold text-primary')}>
                            {formatParameter(value, definition.unit)} {definition.unit}
                            {changed && <span className="font-normal text-muted-foreground"> (gilt: {formatParameter(institution.parameters[parameter], definition.unit)})</span>}
                          </span>}
                        </div>
                        <div className="flex items-center gap-2 mt-1">
                          <input
                            type="range"
                            className="w-full accent-primary"
                            aria-label={`${institution.label}: ${simple ? settingName(definition.label) : definition.label}`}
                            aria-valuetext={words ? `${words.value}${words.change ? `, ${words.change}` : ''}` : undefined}
                            min={definition.min}
                            max={definition.max}
                            step={parameterStep(definition)}
                            value={value}
                            onChange={event => setValue(institution, parameter, Number(event.target.value))}
                          />
                          {/* Exact entry for deliberate experiments (review, October 2026). */}
                          {words?.kind !== 'level' && <input
                            type="number"
                            className="w-20 shrink-0 rounded-md border border-border bg-background px-1.5 py-0.5 text-xs tabular-nums"
                            aria-label={`${institution.label}: ${simple ? settingName(definition.label) : definition.label} (genauer Wert)`}
                            min={definition.min}
                            max={definition.max}
                            step={parameterStep(definition)}
                            value={value}
                            onChange={event => { if (event.target.value !== '' && Number.isFinite(Number(event.target.value))) setValue(institution, parameter, Number(event.target.value)); }}
                          />}
                          {changed && (
                            <Button type="button" variant="ghost" size="icon" className="h-6 w-6 shrink-0" aria-label={`${definition.label} zurücksetzen`} onClick={() => setValue(institution, parameter, institution.parameters[parameter])}>
                              <RotateCcw className="w-3.5 h-3.5" />
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })}

            <label className="block text-xs text-muted-foreground">
              Titel des Entwurfs
              <input
                className="mt-1 block w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm text-foreground"
                value={title}
                placeholder={preview?.title ?? 'Gesetzentwurf'}
                onChange={event => setTitle(event.target.value)}
              />
            </label>
          </section>

          <section aria-label="Vorschau des Entwurfs" className="rounded-lg bg-muted/40 p-4 space-y-4">
            {!procedure ? (
              <p className="text-sm text-muted-foreground">{simple ? 'Sobald du eine Regel änderst, steht hier, ob der Entwurf durchkommt, was er kostet und wer gewinnt oder verliert.' : 'Sobald der Entwurf eine Regel ändert, zeigt das Weltmodell hier Verfahren, Kosten, Gewinner und Verlierer, die Reaktion der Verbände und die Beraterprognose.'}</p>
            ) : (
              <>
                <Section title={simple ? 'Kommt das durch?' : 'Verfahren und heutiger Stand'}>
                  <p className={cn(procedure.passes && !procedure.risks.length ? 'text-success' : 'text-warning')}><GlossaryText text={verdict?.text ?? asSentence(formatPreview(procedure))} /></p>
                  {path && <p className="text-xs text-muted-foreground">Sein Weg: {path}.</p>}
                  {preview?.timing && (
                    <p className={cn('text-xs', preview.timing.tooLate ? 'text-warning' : 'text-muted-foreground')} aria-label="Zeitplan">
                      Beschluss frühestens im {monthLabel(world, preview.timing.decidedRound - 1)}
                      {preview.timing.effectiveRound > preview.timing.decidedRound ? `, voll wirksam ab ${monthLabel(world, preview.timing.effectiveRound)}` : ', sofort wirksam'}
                      {preview.timing.validForYear !== undefined && ` · Kreditermächtigung für ${preview.timing.validForYear}`}
                    </p>
                  )}
                  {!simple && <p className="text-xs text-muted-foreground">{procedure.legalBasis}</p>}
                  {!procedure.passes && preview && (
                    <BargainFinder key={JSON.stringify(preview.changes)} world={world} changes={preview.changes} onAdopt={adopt} adoptLabel="In den Entwurf übernehmen" blockOf={candidate => billBlockReason(state, candidate)} />
                  )}
                </Section>
                {procedure.risks.length > 0 && (
                  <Section title={simple ? 'Karlsruhe könnte das kippen' : 'Verfassungsrisiko'}>
                    {procedure.risks.map(rule => (
                      <p key={rule.id} className="flex gap-1.5 text-warning"><Scale className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" /><span>{rule.basis}. {rule.precedent}</span></p>
                    ))}
                  </Section>
                )}
                {preview && preview.promises.length > 0 && (
                  <Section title="Gegen dein eigenes Wort">
                    {preview.promises.map(label => <p key={label} className="text-warning">Bricht dein Versprechen „{label}“ – deine Wählerinnen und Wähler merken es sich, mit der Zeit verblasst es.</p>)}
                  </Section>
                )}
                {world.freight && preview?.changes.some(change => ['freight_grants', 'infrastructure_fund'].includes(change.institution)) &&
                  <FreightComparison world={world} changes={preview.changes} months={12} />}
                {effects.map(effect => <p key={effect} className="rounded-lg bg-primary/10 p-3 text-sm">{effect}</p>)}
                {preview?.fiscal && (
                  <Section title={simple ? 'Was kostet es im Jahr?' : 'Haushalt (pro Jahr, voll wirksam)'}>
                    {simple ? budgetWords(preview.fiscal).map(line => <p key={line}>{line}</p>) : <>
                    <p>Bund: {preview.fiscal.counted > 0.05 ? `${bn(-preview.fiscal.counted)} Saldo – braucht Gegenfinanzierung unter der Schuldenbremse` : preview.fiscal.counted < -0.05 ? `${bn(-preview.fiscal.counted)} Saldo – entlastet den Haushalt` : 'kaum Wirkung auf den Saldo unter der Schuldenbremse'}</p>
                    {preview.fiscal.borrowing - preview.fiscal.counted > 0.5 && <p>Dazu {bn(preview.fiscal.borrowing - preview.fiscal.counted).replace('+', '')} neue Kredite, die die Schuldenbremse ausnimmt (Verteidigung über der Schwelle, Sondervermögen)</p>}
                    {Math.abs(preview.fiscal.laenderRevenue) >= 0.05 && <p>Länder und Gemeinden: {bn(preview.fiscal.laenderRevenue)} Einnahmen{world?.institutions.shared_revenue && `, davon ${bn(municipalPart(world, preview.fiscal.laenderRevenue))} für alle Gemeinden zusammen`}</p>}
                    </>}
                    {world && laenderCutsFor(world, preview.fiscal.laenderRevenue) >= 0.05 && <p className="text-warning">Mehr, als die Länder unter ihrer Schuldenbremse leihen dürfen: Sie müssten {de(laenderCutsFor(world, preview.fiscal.laenderRevenue))} Mrd. € im Jahr kürzen, vor allem an Schulen</p>}
                    {Math.abs(preview.fiscal.allowance) >= 0.05 && <p>{preview.fiscal.allowance > 0 ? 'Lockert die Schuldenbremse' : 'Verschärft die Schuldenbremse'}</p>}
                  </Section>
                )}
                {preview?.climate && (
                  <Section title={`Klima (Projektion für ${preview.climate.year})`}>
                    <p>{preview.climate.changeMt <= -0.5 ? `${de(-preview.climate.changeMt, 0)} Mio. t weniger Treibhausgase im Jahr, wenn der Entwurf voll wirkt` : preview.climate.changeMt >= 0.5 ? `${de(preview.climate.changeMt, 0)} Mio. t mehr Treibhausgase im Jahr, wenn der Entwurf voll wirkt` : 'Kaum Wirkung auf die Emissionen'}{preview.climate.allowed !== null ? ` – ${de(preview.climate.projection, 0)} Mio. t, das Klimaschutzgesetz erlaubt dann ${de(preview.climate.allowed, 0)}.` : '.'}</p>
                  </Section>
                )}
                <Section title="Wer gewinnt, wer verliert (pro Haushalt und Monat)">
                  {notable.length === 0 ? <p className="text-muted-foreground">Kaum spürbar für die Haushalte.</p> : (
                    <ul className="grid sm:grid-cols-2 gap-x-4">{notable.map(entry => (
                      <li key={entry.segment} className="flex justify-between gap-2 text-xs"><span className="truncate">{entry.label}</span><span className="tabular-nums whitespace-nowrap">{euros(entry.euros)}</span></li>
                    ))}</ul>
                  )}
                </Section>
                <Section title={simple ? 'Wer mischt sich ein?' : 'Verbände'}>
                  {campaigns.length === 0 ? <p className="text-muted-foreground">Kein Verband sieht seine Klientel stark genug betroffen, um Kampagne zu machen.</p> : (
                    <p aria-label="Erwartete Kampagnen">{(['for', 'against'] as const).map(side => {
                      const names = campaigns.filter(entry => entry.stance === side).map(entry => entry.label);
                      return names.length ? `${side === 'for' ? 'Dafür werben' : 'Dagegen machen mobil'}: ${names.join(', ')}` : null;
                    }).filter(Boolean).join(' · ')}</p>
                  )}
                </Section>
                {simple ? <ForecastView items={expected} world={world} empty={effects.length ? 'In sechs Monaten ändert sich dadurch hier kaum etwas.' : undefined} /> : <Section title="Beraterprognose (6 Monate)">
                  {forecast.length === 0 ? <p className="text-muted-foreground">{effects.length ? 'Bei den beobachteten Kennzahlen ändert sich in sechs Monaten kaum etwas.' : 'Keine spürbare Wirkung in den nächsten sechs Monaten.'}</p> : (
                    <ul className="list-disc pl-5 text-xs">{forecast.map(line => <li key={line}>{line}</li>)}</ul>
                  )}
                </Section>}
              </>
            )}
          </section>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
          {/* Beside a grey button the reason reads as the reason, not as small print; with rules chosen and none changed, what to do. */}
          <p className={cn(simple ? 'text-sm' : 'text-xs', blocked || simple ? 'text-foreground' : 'text-muted-foreground')}>
            {blocked === NO_CHANGE && selected.length > 0
              ? simple ? 'Noch ist alles wie heute: Ändere oben etwas, dann kannst du den Entwurf einbringen.' : 'Noch gilt überall der heutige Wert: Schieb oben einen Regler, dann kannst du den Entwurf einbringen.'
              : blocked ? <GlossaryText text={blocked} />
              // On a phone the preview lies below the fold: at the simple level the button never stands without the outcome.
              : verdict && procedure ? (verdict.passes ? `Heute käme der Entwurf durch${procedure.risks.length ? ', aber Karlsruhe könnte ihn kippen' : ''}. Bis zur Abstimmung kann sich das noch ändern.`
                : `Heute würde der Entwurf ${bodyPhrase(procedure)} scheitern. Du kannst ihn trotzdem einbringen und bis zur Entscheidung um Zustimmung werben.`)
              : 'Der Entwurf geht in das Verfahren, das die geänderten Regeln verlangen. Die Akteure entscheiden jede Stufe nach der Lage, die dann herrscht.'}
          </p>
          <div className="flex gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={reset} disabled={!selected.length && !title}>Verwerfen</Button>
            {state.campaign.pendingDilemma
              // A waiting decision blocks the bill: lead there and keep the draft, instead of a button that cannot be sent.
              ? <Button type="button" size="sm" onClick={() => { onOpenChange(false); onGoToDecision(); }}>Zur Entscheidung</Button>
              : <Button type="button" size="sm" disabled={!!blocked} onClick={() => { onIntroduce(draft); reset(); onOpenChange(false); }}>Gesetzentwurf einbringen</Button>}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
