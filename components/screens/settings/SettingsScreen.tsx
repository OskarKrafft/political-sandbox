"use client";

import { useMemo, useState, type ReactNode } from 'react';
import { ChevronDown, Cpu, Settings } from 'lucide-react';
import type { World } from '@/lib/types/world';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { AiSettingsDialog } from '@/components/settings/AiSettings';
import { DetailLevelSwitch } from '@/components/game/DetailLevel';
import { ThemeSwitch } from '@/components/ThemeSwitch';
import { ModelSettingsPanel } from '@/components/game/ModelSettingsPanel';
import { useAiSettings } from '@/lib/store/aiSettings';
import { cn } from '@/lib/utils';
import { assumptionViews, gmSettings, LOOP_LABELS, THEME_LABELS, type AssumptionTheme, type AssumptionView, type LoopNode } from '@/lib/game-engine/settings-screen';
import { Panel, PanelTitle, ScreenHeader, SubTabs } from '../parts';

type View = 'annahmen' | 'dynamik' | 'gm' | 'spiel' | 'darstellung';

export interface SettingsActions {
  onAssumption: (id: string, option: string) => void;
  onModelValue: (id: string, value: number) => void;
}

/** One assumption: collapsed as a row with its current option, open as radio cards with reason and source. */
function AssumptionCard({ view, open, onToggle, onChoose }: { view: AssumptionView; open: boolean; onToggle: () => void; onChoose: (option: string) => void }) {
  const { assumption } = view;
  const current = assumption.options.find(option => option.id === assumption.current);
  return (
    <li className={cn('border-b border-border last:border-b-0', open && 'pb-4')}>
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-center gap-3 py-3 text-left">
        <ChevronDown className={cn('h-4 w-4 shrink-0 text-muted-foreground transition-transform', !open && '-rotate-90')} aria-hidden="true" />
        <span className="min-w-0 flex-1">
          {open && <span className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">{THEME_LABELS[view.theme]}</span>}
          <span className={cn('block', open ? 'font-serif text-xl leading-snug' : 'text-sm')}>{assumption.question}</span>
        </span>
        {!open && <span className="hidden shrink-0 text-xs text-muted-foreground md:inline">{view.actsOn.join(', ')}</span>}
        {view.touches && <span className="shrink-0 rounded-md border border-warning/60 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-warning">trifft gerade dein Spiel</span>}
        {!open && <span className={cn('shrink-0 text-sm font-medium', view.changed ? 'text-warning' : 'text-primary')}>{current?.label}</span>}
      </button>
      {open && (
        <div className="space-y-3 pl-7">
          <div role="radiogroup" aria-label={assumption.question} className="grid gap-3 md:grid-cols-3">
            {assumption.options.map(option => {
              const chosen = option.id === assumption.current;
              return (
                <button key={option.id} type="button" role="radio" aria-checked={chosen} onClick={() => onChoose(option.id)}
                  className={cn('flex flex-col justify-start rounded-xl border p-3 text-left transition-colors', chosen ? 'border-primary/70 bg-primary/10' : 'border-border hover:border-primary/40')}>
                  <span className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 font-semibold">
                      <span aria-hidden="true" className={cn('grid h-4 w-4 place-items-center rounded-full border', chosen ? 'border-primary' : 'border-muted-foreground')}>{chosen && <span className="h-2 w-2 rounded-full bg-primary" />}</span>
                      {option.label}
                    </span>
                    {option.id === assumption.defaultOption && <span className="text-[11px] text-primary">Standard</span>}
                  </span>
                  <span className="mt-1.5 block text-xs">{option.rationale}</span>
                  <span className="mt-1.5 block text-[11px] italic text-muted-foreground">{option.sources.length ? option.sources.join('; ') : 'ohne Quelle'}</span>
                </button>
              );
            })}
          </div>
          <p className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-muted-foreground">
            <span>Wirkt auf <span className="text-foreground">{view.actsOn.join(', ')}</span></span>
            {view.touches && <span>In deinem Spiel <span className="text-foreground">{view.touches}</span></span>}
            <span className="ml-auto">Gilt ab dem nächsten Monat; das Spiel merkt sich den Wechsel und spielt ihn beim Nachspielen gleich.</span>
          </p>
        </div>
      )}
    </li>
  );
}

const NODES: Record<LoopNode, { x: number; y: number }> = {
  parliament: { x: 90, y: 70 }, laws: { x: 230, y: 20 }, money: { x: 370, y: 70 },
  households: { x: 370, y: 170 }, opinion: { x: 230, y: 215 }, parties: { x: 90, y: 170 }, media: { x: 230, y: 115 },
};
const RING: LoopNode[] = ['parliament', 'laws', 'money', 'households', 'opinion', 'parties'];

/** The month as a loop (concept art "Spieldynamik"): the nodes an assumption acts on are marked. */
function DynamicsLoop({ marked, compact }: { marked: LoopNode[]; compact?: boolean }) {
  return (
    <svg viewBox="0 0 460 240" className={cn('w-full', compact ? 'max-h-56' : 'max-h-80')} role="img"
      aria-label={`Jeden Monat dreht sich der Kreis Parlament, Gesetze, Geld, Haushalte, Meinung, Parteien einmal; Medien wirken überall hinein.${marked.length ? ` Hier wirkt: ${marked.map(node => LOOP_LABELS[node]).join(', ')}.` : ''}`}>
      <defs><marker id="loop-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z" fill="var(--color-muted-foreground)" /></marker></defs>
      {RING.map((node, index) => {
        const from = NODES[node];
        const to = NODES[RING[(index + 1) % RING.length]];
        const dx = to.x - from.x; const dy = to.y - from.y; const length = Math.hypot(dx, dy);
        const pad = 34;
        return <line key={node} x1={from.x + dx / length * pad} y1={from.y + dy / length * 18} x2={to.x - dx / length * pad} y2={to.y - dy / length * 18} stroke="var(--color-muted-foreground)" strokeOpacity={0.6} markerEnd="url(#loop-arrow)" />;
      })}
      <line x1={NODES.media.x} y1={NODES.media.y + 12} x2={NODES.opinion.x} y2={NODES.opinion.y - 14} stroke="var(--color-muted-foreground)" strokeOpacity={0.5} strokeDasharray="3 4" />
      {(Object.keys(NODES) as LoopNode[]).map(node => {
        const { x, y } = NODES[node];
        const on = marked.includes(node);
        const width = LOOP_LABELS[node].length * 8 + 26;
        return (
          <g key={node}>
            <rect x={x - width / 2} y={y - 14} width={width} height={28} rx={14} fill="var(--color-card)" stroke={on ? 'var(--color-primary)' : 'var(--color-border)'} strokeWidth={on ? 2 : 1} strokeDasharray={node === 'media' ? '4 3' : undefined} />
            <text x={x} y={y + 4.5} textAnchor="middle" fontSize="13" fill={on ? 'var(--color-primary)' : 'var(--color-foreground)'} fontWeight={on ? 600 : 400}>{LOOP_LABELS[node]}</text>
          </g>
        );
      })}
    </svg>
  );
}

function GmCard({ world, actions }: { world: World; actions: SettingsActions }) {
  const gm = gmSettings(world);
  const [aiOpen, setAiOpen] = useState(false);
  const model = useAiSettings(state => state.roles.gm?.model) || 'Standard des Servers';
  const toggle = (id: string, on: boolean) => actions.onModelValue(id, on ? 1 : 0);
  return (
    <Panel label="Game Master" className="space-y-3">
      <PanelTitle right={`${gm.translated} ${gm.translated === 1 ? 'Zug' : 'Züge'} übersetzt${gm.grown ? ` · ${gm.grown} neue Regeln` : ''}`}>Game Master</PanelTitle>
      <p className="text-sm">Übersetzt deine eigenen Züge in Regeln der Welt. Er ändert keine Zahlen direkt; er schlägt Vorhaben, Akteure und Verfahren vor, und die Welt rechnet die Folgen.</p>
      {gm.maxFactor && (
        <div>
          <div className="flex items-baseline justify-between gap-2 text-sm"><span className="font-medium">Spielraum bei roten Linien</span><span className="text-xs text-muted-foreground">bis ×{gm.maxFactor.value.toLocaleString('de-DE', { maximumFractionDigits: 2 })}</span></div>
          <Slider className="mt-2" aria-label="Spielraum bei roten Linien" min={1} max={gm.maxFactor.max} step={0.25} value={[gm.maxFactor.value]} onValueChange={([value]) => actions.onModelValue('gm.maxFactor', value)} />
          <div className="mt-1 flex justify-between text-[11px] text-muted-foreground"><span>nur die Regeln urteilen</span><span>er darf rote Linien stark verhärten</span></div>
        </div>
      )}
      <ul className="divide-y divide-border text-sm">
        <li className="flex items-center justify-between gap-3 py-2.5"><span>Jede Übersetzung prüfen und speichern</span><span className="flex items-center gap-2 text-xs text-muted-foreground">immer an<Switch checked disabled aria-label="Jede Übersetzung prüfen und speichern" /></span></li>
        {gm.judgeAll && <li className="flex items-center justify-between gap-3 py-2.5"><span>Bei jeder roten Linie urteilen, nicht nur wo es zählt</span><Switch checked={gm.judgeAll.value >= 0.5} onCheckedChange={on => toggle('gm.judgeAll', on)} aria-label="Bei jeder roten Linie urteilen" /></li>}
        {gm.talents && <li className="flex items-center justify-between gap-3 py-2.5"><span>Neue Talente bekommen ihre Überzeugungen vom Game Master</span><Switch checked={gm.talents.value >= 0.5} onCheckedChange={on => toggle('persons.talentsByGm', on)} aria-label="Überzeugungen neuer Talente vom Game Master" /></li>}
        <li className="flex items-center justify-between gap-3 py-2.5"><span>Modell</span><button type="button" onClick={() => setAiOpen(true)} className="flex items-center gap-1.5 text-xs text-primary"><Cpu className="h-3.5 w-3.5" aria-hidden="true" />{model} ›</button></li>
      </ul>
      <AiSettingsDialog open={aiOpen} onOpenChange={setAiOpen} />
    </Panel>
  );
}

/**
 * The settings screen (concept art round 5, "Wie die Welt rechnet"), behind
 * the gear: the contested assumptions with their options, reasons and
 * sources (vision pillar 4), the month as a loop that shows where an
 * assumption acts, what the Game Master may do, and the game's presentation.
 */
export function SettingsScreen({ world, actions, game }: {
  world: World; actions: SettingsActions;
  /** The app's own game controls (saves, tour, step-by-step start, leave the game, the rules), shown under "Spiel". */
  game?: ReactNode;
}) {
  const views = useMemo(() => assumptionViews(world), [world]);
  const [view, setView] = useState<View>('annahmen');
  const [theme, setTheme] = useState<AssumptionTheme | 'all'>('all');
  const [open, setOpen] = useState<string | null>(views[0]?.assumption.id ?? null);
  const [all, setAll] = useState(false);
  const shown = views.filter(entry => theme === 'all' || entry.theme === theme);
  const visible = all ? shown : shown.slice(0, 7);
  const opened = views.find(entry => entry.assumption.id === open);
  const changed = views.filter(entry => entry.changed);
  const themes = (Object.keys(THEME_LABELS) as AssumptionTheme[]).filter(key => views.some(entry => entry.theme === key));
  return (
    <section aria-label="Einstellungen" className="space-y-5">
      <ScreenHeader eyebrow={<><Settings className="mr-1.5 inline h-3.5 w-3.5 align-[-2px]" aria-hidden="true" />Einstellungen · Modell und Game Master</>} title="Wie die Welt" accent="rechnet"
        right={<>
          <span className="flex items-center gap-2 text-xs text-muted-foreground">Detailstufe <DetailLevelSwitch className="flex" /></span>
          <span className="text-xs text-muted-foreground">Seed <span className="font-semibold tabular-nums text-foreground">{world.meta.seed}</span> · gleiche Wahl, gleiche Welt</span>
          <Button variant="outline" size="sm" disabled={!changed.length} onClick={() => changed.forEach(entry => actions.onAssumption(entry.assumption.id, entry.assumption.defaultOption))}>Auf Standard zurück</Button>
        </>} />
      <SubTabs label="Einstellungen" value={view} onChange={setView} items={[
        { value: 'annahmen', label: 'Annahmen', badge: views.length },
        { value: 'dynamik', label: 'Spieldynamik' },
        { value: 'gm', label: 'Game Master' },
        { value: 'spiel', label: 'Spiel' },
        { value: 'darstellung', label: 'Darstellung' },
      ]} />
      {view === 'annahmen' && (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_440px]">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">Wo Fachleute streiten, wählst du, welcher Schule das Modell folgt.</p>
              <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Thema">
                {(['all', ...themes] as const).map(key => (
                  <button key={key} type="button" role="radio" aria-checked={theme === key} onClick={() => setTheme(key)}
                    className={cn('rounded-lg border px-2.5 py-1 text-xs', theme === key ? 'border-primary/60 bg-primary/10 font-semibold text-foreground' : 'border-border text-muted-foreground hover:text-foreground')}>
                    {key === 'all' ? 'Alle' : THEME_LABELS[key]}
                  </button>
                ))}
              </div>
            </div>
            <Panel label="Annahmen" className="py-1 sm:py-1">
              <ul>
                {visible.map(entry => (
                  <AssumptionCard key={entry.assumption.id} view={entry} open={open === entry.assumption.id}
                    onToggle={() => setOpen(current => (current === entry.assumption.id ? null : entry.assumption.id))}
                    onChoose={option => actions.onAssumption(entry.assumption.id, option)} />
                ))}
              </ul>
              {shown.length > visible.length && (
                <button type="button" onClick={() => setAll(true)} className="flex w-full items-baseline justify-between gap-4 py-3 text-left text-sm text-muted-foreground hover:text-foreground">
                  <span className="line-clamp-1">und {shown.length - visible.length} weitere: {shown.slice(visible.length, visible.length + 3).map(entry => entry.assumption.question.replace(/\?$/, '')).join(' · ')} …</span>
                  <span className="shrink-0 text-foreground">alle zeigen ›</span>
                </button>
              )}
            </Panel>
          </div>
          <div className="space-y-4">
            <Panel label="Spieldynamik">
              <PanelTitle right={<button type="button" className="text-primary" onClick={() => setView('dynamik')}>Ganze Übersicht ›</button>}>Spieldynamik</PanelTitle>
              <p className="mb-2 text-sm">Jeden Monat dreht sich dieser Kreis einmal.{opened ? ' Markiert ist, wo die geöffnete Annahme wirkt.' : ''}</p>
              <DynamicsLoop marked={opened?.nodes ?? []} compact />
            </Panel>
            <GmCard world={world} actions={actions} />
          </div>
        </div>
      )}
      {view === 'dynamik' && (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_420px]">
          <Panel label="Spieldynamik">
            <PanelTitle>Ein Monat in der Welt</PanelTitle>
            <DynamicsLoop marked={opened?.nodes ?? []} />
            <ol className="mt-3 grid gap-2 text-sm md:grid-cols-2">
              <li><span className="font-medium">Parlament → Gesetze:</span> Entwürfe gehen durch ihre Verfahren; jede Stufe entscheiden Akteure nach ihren Interessen.</li>
              <li><span className="font-medium">Gesetze → Geld:</span> Was gilt, kostet oder bringt Geld; die Wirtschaft antwortet mit Verzögerung.</li>
              <li><span className="font-medium">Geld → Haushalte:</span> Einkommen, Mieten, Preise und Probleme verschieben sich, je nach Gruppe.</li>
              <li><span className="font-medium">Haushalte → Meinung:</span> Wer gewinnt oder verliert, urteilt über die Regierung, mit Trägheit.</li>
              <li><span className="font-medium">Meinung → Parteien:</span> Umfragen, Flügel und Partner reagieren; Koalitionen werden stabiler oder wackeln.</li>
              <li><span className="font-medium">Medien:</span> rahmen jede Station: welches Thema oben steht und wem es zugeschrieben wird.</li>
            </ol>
          </Panel>
          <Panel label="Annahmen im Kreis">
            <PanelTitle>Wo welche Annahme wirkt</PanelTitle>
            <ul className="space-y-1.5 text-sm">
              {views.map(entry => (
                <li key={entry.assumption.id}>
                  <button type="button" onClick={() => setOpen(entry.assumption.id)} className={cn('w-full rounded-lg px-2 py-1.5 text-left hover:bg-muted', open === entry.assumption.id && 'bg-primary/10 text-primary')}>
                    {entry.assumption.question} <span className="text-xs text-muted-foreground">· {entry.nodes.map(node => LOOP_LABELS[node]).join(', ')}</span>
                  </button>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      )}
      {view === 'gm' && <div className="max-w-2xl"><GmCard world={world} actions={actions} /></div>}
      {view === 'spiel' && (
        <div className="space-y-4">
          {game}
          <Panel label="Spiel">
            <PanelTitle>Diese Welt</PanelTitle>
            <p className="text-sm">Seed <span className="font-semibold tabular-nums">{world.meta.seed}</span>: Mit demselben Seed und denselben Entscheidungen entsteht dieselbe Welt. Eine neue Welt mit diesem Seed startest du über <code>?seed={world.meta.seed}</code> in der Adresse.</p>
          </Panel>
          <Panel>
            <PanelTitle>Modellwerte</PanelTitle>
            <p className="mb-3 text-sm text-muted-foreground">Für Fortgeschrittene: Koeffizienten, Haltungen der Akteure, Fähigkeiten. Jede Änderung wird gespeichert und in der Bilanz genannt.</p>
            <ModelSettingsPanel world={world} onChange={actions.onModelValue} />
          </Panel>
        </div>
      )}
      {view === 'darstellung' && (
        <Panel label="Darstellung" className="max-w-2xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3"><span className="text-sm">Hell, dunkel oder wie das Gerät</span><ThemeSwitch /></div>
          <p className="text-xs text-muted-foreground">Die Detailstufe wählst du oben auf dieser Seite: Sie gilt für alle Reiter.</p>
        </Panel>
      )}
    </section>
  );
}
