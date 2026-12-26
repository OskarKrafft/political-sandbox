"use client";

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import type { World } from '@/lib/types/world';
import { ATLAS_LEVELS, atlasLayer, type AtlasDetail, type AtlasFill, type AtlasLayer, type AtlasLevel, type AtlasRow, type AtlasSummary, type AtlasTone, type KreisInfo } from '@/lib/game-engine/atlas';
import { atlasDrafts } from '@/lib/game-engine/international-atlas';
import type { BillDraft } from '@/lib/game-engine/bills';
import { FreightWorkspace, SiteLinks } from './FreightWorkspace';
import { InvestmentComparison } from './InvestmentComparison';
import { AtlasMap, ATLAS, fillColor, type Imagery } from './AtlasMap';
import { LAND_CAPITAL_KREIS, loadGermany } from './geo';
import { cn } from '@/lib/utils';

const TONE_BADGE: Record<AtlasTone, string> = {
  yes: 'bg-[rgba(140,207,193,.18)] text-[#8CCFC1] border-[rgba(140,207,193,.4)]',
  open: 'bg-[#DDAE66] text-[#1A1406] border-[#DDAE66]',
  no: 'bg-[rgba(214,112,100,.18)] text-[#E68C80] border-[rgba(214,112,100,.45)]',
  neutral: 'bg-muted text-muted-foreground border-border',
};

/** A small trend line (presentation of a variable's history; no axis, the value stands beside it). */
export function Sparkline({ values, className }: { values: number[]; className?: string }) {
  const w = 92, h = 28;
  const min = Math.min(...values), max = Math.max(...values);
  const span = max - min || 1;
  const points = values.map((value, index) => [2 + index / (values.length - 1) * (w - 6), h - 4 - (value - min) / span * (h - 8)] as const);
  const last = points[points.length - 1];
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className={cn('shrink-0 text-muted-foreground', className)} aria-hidden="true">
      <path d={`M${points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join('L')}`} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round" />
      <circle cx={last[0]} cy={last[1]} r={2.6} fill="currentColor" />
    </svg>
  );
}

function Rows({ rows }: { rows: AtlasRow[] }) {
  if (!rows.length) return null;
  return (
    <dl className="divide-y divide-border">
      {rows.map(row => (
        <div key={row.label} className="flex items-center gap-3 py-2.5">
          <div className="min-w-0 flex-1">
            <dt className="text-xs text-muted-foreground">{row.label}</dt>
            <dd className="font-numeric text-base font-semibold tabular-nums">{row.value}{row.note && <span className="ml-1.5 text-xs font-normal text-muted-foreground">{row.note}</span>}</dd>
          </div>
          {row.trend && <Sparkline values={row.trend} />}
        </div>
      ))}
    </dl>
  );
}

/** The Bundesrat's 69 (or the Council's 27) as cells, the threshold marked. */
export function Tally({ tally, compact }: { tally: NonNullable<AtlasSummary['tally']>; compact?: boolean }) {
  return (
    <div className="relative" role="img" aria-label={`${tally.yes} von ${tally.required} nötigen ${tally.unit}, ${tally.total} insgesamt`}>
      <div className="flex gap-[2px]">
        {Array.from({ length: tally.total }, (_, index) => (
          <i key={index} className={cn('flex-1 rounded-[2px]', compact ? 'h-2.5' : 'h-3')}
            style={{ background: index < tally.yes ? (tally.against ? 'rgba(222,138,126,.75)' : 'rgba(140,207,193,.68)') : 'repeating-linear-gradient(45deg,rgba(150,160,170,.45) 0 1px,rgba(150,160,170,.08) 1px 4px)' }} />
        ))}
      </div>
      <span className="absolute -bottom-1 -top-1 w-0.5 rounded bg-foreground" style={{ left: `calc(${tally.required / tally.total * 100}% - 1px)` }} />
    </div>
  );
}

function Swatch({ fill }: { fill: AtlasFill }) {
  const style = fill.kind === 'open'
    ? { background: 'repeating-linear-gradient(45deg,rgba(152,162,172,.9) 0 1px,transparent 1px 4px)', border: '1px solid rgba(152,162,172,.7)' }
    : { background: fillColor(fill, ''), border: '1px solid rgba(217,222,226,.25)' };
  return <i className="inline-block h-2.5 w-2.5 rounded-[2px]" style={style} />;
}

function DetailView({ detail, pager, onClose, action }: { detail: AtlasDetail; pager?: { label: string; index: number; count: number; go: (step: number) => void }; onClose: () => void; action?: ReactNode }) {
  return (
    <div className="flex min-h-full flex-col">
      <div className="flex items-center gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">{pager ? `${pager.label} · ${pager.index + 1} von ${pager.count}` : detail.eyebrow}</p>
        <span className="flex-1" />
        {pager && pager.count > 1 && (
          <span className="flex gap-1">
            <button type="button" aria-label="Vorheriges" onClick={() => pager.go(-1)} className="grid h-7 w-7 place-items-center rounded-full border border-border text-sm hover:bg-muted">‹</button>
            <button type="button" aria-label="Nächstes" onClick={() => pager.go(1)} className="grid h-7 w-7 place-items-center rounded-full border border-border text-sm hover:bg-muted">›</button>
          </span>
        )}
        <button type="button" aria-label="Schließen" onClick={onClose} className="grid h-7 w-7 place-items-center rounded-full text-muted-foreground hover:bg-muted">×</button>
      </div>
      <h3 className="mt-2 font-serif text-[28px] leading-tight lg:text-[32px]" style={{ fontFamily: 'var(--font-serif, var(--font-display))' }}>{detail.title}</h3>
      {detail.badge && <p className="mt-2"><span className={cn('inline-block rounded-full border px-2.5 py-0.5 text-xs font-semibold', TONE_BADGE[detail.badge.tone])}>{detail.badge.text}</span></p>}
      {detail.sentence && <p className="mt-3 text-sm leading-relaxed text-foreground/85">{detail.sentence}</p>}
      <div className="mt-2"><Rows rows={detail.rows} /></div>
      {detail.note && <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{detail.note}</p>}
      {action && <div className="mt-auto pt-3">{action}</div>}
    </div>
  );
}

function SummaryView({ summary, legend }: { summary: AtlasSummary; legend: AtlasLayer['legend'] }) {
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">{summary.eyebrow}</p>
      <div className="mt-1 flex items-start gap-3">
        <h3 className="flex-1 text-base font-bold leading-snug">{summary.title}</h3>
        {summary.tally && (
          <p className="shrink-0 text-right font-numeric tabular-nums">
            <b className="text-2xl">{summary.tally.yes}<span className="text-sm font-semibold text-muted-foreground">/{summary.tally.required}</span></b>
            <span className="block text-[11px] text-muted-foreground">{summary.tally.unit}</span>
          </p>
        )}
      </div>
      {summary.tally && <div className="mt-3"><Tally tally={summary.tally} compact /></div>}
      <p className="mt-3 text-sm leading-relaxed">{summary.sentence}</p>
      {summary.rows && <div className="mt-1"><Rows rows={summary.rows} /></div>}
      {legend.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-label="Legende">
          {legend.map(entry => <li key={entry.label} className="flex items-center gap-1.5"><Swatch fill={entry.fill} />{entry.label}</li>)}
        </ul>
      )}
    </div>
  );
}

const SEG = 'rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors sm:px-3 sm:text-[13px]';

/**
 * Analyse › Atlas (concept art round 5): the map from the world to the town,
 * with the game's state on it. Levels (Welt, Europa, Deutschland, Kommune), a
 * theme per level, the map or a muted satellite/night layer, a panel that
 * pages through the places that matter (desktop beside the map, phone below
 * it). Self-contained: it needs only the world; `action` adds a move for the
 * selected place (the Game Master's "Eigener Zug", a talk) when the shell
 * provides one.
 */
export function AtlasScreen({ world, initialLevel = 'deutschland', action, onWorkshop, blocked, className }: {
  world: World;
  initialLevel?: AtlasLevel;
  onWorkshop?: (draft: BillDraft) => void;
  blocked?: string | null;
  action?: (selection: { level: AtlasLevel; id: string; detail: AtlasDetail }) => ReactNode;
  className?: string;
}) {
  const [level, setLevel] = useState<AtlasLevel>(initialLevel);
  const [themes, setThemes] = useState<Partial<Record<AtlasLevel, string>>>({});
  const [imagery, setImagery] = useState<Imagery>('map');
  const [selected, setSelected] = useState<string | null>(null);
  const [kreis, setKreis] = useState<KreisInfo | null>(null);
  // Resolve named destinations through the same geodata as a tap on the map.
  const [destination, setDestination] = useState('11000');
  const [atSite, setAtSite] = useState(false);
  const visit = (id: string) => {
    setKreis(null);
    setDestination(id);
    setSelected(null);
    setLevel('kommune');
  };

  // The Kommune level opens on a Kreis: the one picked, else the capital of the selected Land, else Berlin.
  useEffect(() => {
    if (level !== 'kommune' || kreis) return;
    let live = true;
    loadGermany().then(geo => {
      const found = geo.kreise.find(entry => entry.id === destination);
      if (live && found) setKreis({ id: found.id, name: found.name, bez: found.bez, land: found.land });
    }, () => undefined);
    return () => { live = false; };
  }, [level, kreis, destination]);

  const layer = useMemo(() => atlasLayer(world, level, themes[level], kreis ?? undefined), [world, level, themes, kreis]);
  // The Kommune level shows its Kreis unless a neighbour is picked.
  const shownId = selected ?? (level === 'kommune' ? kreis?.id ?? null : null);
  const region = shownId ? layer.regions[shownId] ?? null : null;
  const marker = shownId ? layer.markers.find(entry => entry.id === shownId) ?? null : null;
  const detail = region?.detail ?? marker?.detail ?? null;
  const index = selected ? layer.focus.ids.indexOf(selected) : -1;

  const changeLevel = (next: AtlasLevel) => {
    if (next === level) return;
    // Going down from a Land opens its capital's Kreis; elsewhere the selection does not carry over.
    if (next === 'kommune' && level === 'deutschland' && selected && LAND_CAPITAL_KREIS[selected] && kreis?.land !== selected) return visit(LAND_CAPITAL_KREIS[selected]);
    setLevel(next);
    setSelected(null);
  };
  const pickKreis = (info: KreisInfo) => { setKreis(info); setSelected(null); };
  const openSite = (id: string) => { setAtSite(true); visit(id); };
  const district = kreis?.id ?? destination;
  const site = district === '05112' ? 'duisburg' : district === '14713' ? 'leipzig' : null;
  const localProjects = world.freight && world.institutions.freight_grants && world.institutions.infrastructure_fund && onWorkshop;
  const go = (step: number) => {
    const ids = layer.focus.ids;
    if (!ids.length) return;
    setSelected(ids[((index < 0 ? 0 : index + step) % ids.length + ids.length) % ids.length]);
  };

  const pager = index >= 0 ? { label: layer.focus.label, index, count: layer.focus.ids.length, go } : undefined;
  const kreisButton = level === 'deutschland' && selected && LAND_CAPITAL_KREIS[selected]
    ? <button type="button" onClick={() => visit(LAND_CAPITAL_KREIS[selected])} className="w-full rounded-xl border border-border px-4 py-2.5 text-sm font-semibold hover:bg-muted">Kreise und Städte ansehen ›</button>
    : null;
  const extra = detail && shownId && action ? action({ level, id: shownId, detail }) : null;
  if (localProjects && atSite && level === 'kommune' && site) {
    return <FreightWorkspace world={world} city={site} visit={openSite} back={() => setAtSite(false)}
      onWorkshop={onWorkshop} blocked={blocked} extra={extra} />;
  }
  const drafts = shownId && onWorkshop ? atlasDrafts(world, level, layer.theme, shownId) : [];
  const panelAction = extra || kreisButton || drafts.length > 0 ? <div className="space-y-2">
    {kreisButton}
    {drafts.length > 0 && <div className="space-y-2">
      <p className="text-xs text-muted-foreground">{blocked || 'In der Werkstatt anpassen und die Mehrheit prüfen'}</p>
      {drafts.map(({ label, draft }) => <button key={label} type="button" disabled={!!blocked} onClick={() => onWorkshop?.(draft)}
        className="w-full rounded-xl border border-primary/40 bg-primary/10 px-3 py-2.5 text-sm font-semibold text-primary hover:bg-primary/20 disabled:opacity-50">{label} ›</button>)}
    </div>}
    {extra}
  </div> : undefined;

  const panel = detail
    ? <DetailView detail={detail} pager={pager} onClose={() => (level === 'kommune' ? setLevel('deutschland') : setSelected(null))} action={panelAction} />
    : (
      <div className="flex h-full flex-col">
        <SummaryView summary={layer.summary} legend={layer.legend} />
        {layer.focus.ids.length > 0 && level !== 'kommune' && (
          <button type="button" onClick={() => setSelected(layer.focus.ids[0])} className="mt-4 w-full rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90">
            {layer.focus.label} ansehen ›
          </button>
        )}
      </div>
    );

  return (
    <section aria-label="Atlas" className={cn('space-y-4', className)}>
      <header>
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">Analyse › Atlas · {layer.summary.eyebrow}</p>
        <h2 className="mt-1 text-2xl leading-tight sm:text-3xl" style={{ fontFamily: 'var(--font-serif, var(--font-display))' }}>{HEADLINE[level](layer)}</h2>
      </header>
      {localProjects && (level === 'deutschland' || level === 'kommune') && <SiteLinks visit={openSite} />}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="relative h-[62vh] min-h-[380px] overflow-hidden rounded-2xl border border-border lg:h-[688px]" style={{ background: ATLAS.bg }}>
          <AtlasMap layer={layer} kreis={kreis?.id} imagery={imagery} selected={level === 'kommune' ? (selected === kreis?.id ? null : selected) : selected}
            onSelect={setSelected} onKreis={(id, info) => pickKreis({ id, name: info.name, bez: info.bez, land: info.land })} />
          <div className="absolute left-2 right-2 top-2 z-[4] flex flex-wrap items-start gap-1.5 text-[#D9DEE2] sm:left-3 sm:right-3 sm:top-3 sm:gap-2">
            <div role="tablist" aria-label="Ebene" className="flex rounded-xl border border-white/10 bg-[rgba(24,32,39,.84)] p-0.5 backdrop-blur">
              {ATLAS_LEVELS.map(entry => (
                <button key={entry.id} type="button" role="tab" aria-selected={level === entry.id} onClick={() => changeLevel(entry.id)}
                  className={cn(SEG, level === entry.id ? 'bg-[rgba(140,207,193,.2)] text-[#D9DEE2]' : 'text-[#98A2AC] hover:text-[#D9DEE2]')}>{entry.label}</button>
              ))}
            </div>
            {layer.themes.length > 1 && (
              <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-[rgba(24,32,39,.84)] px-2.5 py-1.5 text-xs backdrop-blur sm:px-3" aria-label="Thema">
                <span className="hidden text-[#98A2AC] sm:inline">Thema</span>
                <select value={layer.theme} onChange={event => { setThemes(previous => ({ ...previous, [level]: event.target.value })); setSelected(null); }}
                  className="max-w-[104px] truncate bg-transparent sm:max-w-[170px] font-semibold text-[#D9DEE2] outline-none [&>option]:bg-[#171E24]">
                  {layer.themes.map(entry => <option key={entry.id} value={entry.id}>{entry.label}</option>)}
                </select>
              </label>
            )}
            <span className="hidden flex-1 sm:block" />
            <div role="group" aria-label="Kartenbild" className="flex rounded-xl border border-white/10 bg-[rgba(24,32,39,.84)] p-0.5 backdrop-blur">
              {([['map', 'Karte'], ['day', 'Satellit'], ['night', 'Nacht']] as const).map(([id, label]) => (
                <button key={id} type="button" aria-pressed={imagery === id} onClick={() => setImagery(id)}
                  className={cn(SEG, imagery === id ? 'bg-[rgba(140,207,193,.2)] text-[#D9DEE2]' : 'text-[#98A2AC] hover:text-[#D9DEE2]')}>{label}</button>
              ))}
            </div>
          </div>
          {layer.summary.tally && (
            <div className="absolute bottom-3 left-3 z-[3] hidden w-[330px] rounded-xl border border-white/10 bg-[rgba(24,32,39,.86)] px-3.5 py-3 text-[#D9DEE2] backdrop-blur lg:block">
              <div className="flex text-xs"><b className="font-semibold">{layer.summary.tally.yes} von {layer.summary.tally.required} {layer.summary.tally.unit}</b><span className="flex-1" /><span className="text-[#98A2AC]">{layer.summary.tally.total} {level === 'europa' ? 'im Rat' : 'im Bundesrat'}</span></div>
              <div className="mt-2.5 [--color-foreground:#fff]"><Tally tally={layer.summary.tally} compact /></div>
              <ul className="mt-2.5 flex gap-3.5 text-[11px] text-[#98A2AC]">
                {layer.legend.map(entry => <li key={entry.label} className="flex items-center gap-1.5"><Swatch fill={entry.fill} />{entry.label}</li>)}
                <li className="flex items-center gap-1.5"><i className="inline-block h-2.5 w-0.5 bg-white" />{layer.summary.tally.required} nötig</li>
              </ul>
            </div>
          )}
        </div>
        <div role="region" aria-label={detail ? detail.title : 'Überblick'} aria-live="polite" data-testid="atlas-panel" className="rounded-2xl border border-border bg-card p-5 lg:h-[688px] lg:overflow-y-auto">
          {level === 'welt' && (layer.theme === 'konflikte' || layer.theme === 'technik') && (
            <div role="group" aria-label={layer.focus.label} className="mb-4 flex flex-wrap gap-1.5 border-b border-border pb-3">
              {layer.focus.ids.map(id => <button type="button" key={id} aria-pressed={selected === id} onClick={() => setSelected(selected === id ? null : id)}
                className={cn(SEG, 'min-h-10', selected === id ? 'bg-primary text-primary-foreground' : 'bg-muted hover:bg-muted/70')}>
                {layer.regions[id]?.detail.title ?? layer.markers.find(m => m.id === id)?.pill}
              </button>)}
            </div>
          )}
          {onWorkshop && !localProjects && (level === 'kommune' || (level === 'deutschland' && !selected)) &&
            <InvestmentComparison world={world} district={level === 'kommune' ? kreis?.id : undefined}
              visit={visit} onWorkshop={onWorkshop} blocked={blocked} />}
          {panel}
        </div>
      </div>
    </section>
  );
}

const HEADLINE: Record<AtlasLevel, (layer: AtlasLayer) => ReactNode> = {
  welt: layer => layer.theme === 'konflikte' ? <>Konflikte und <em className="text-primary">Vermittlung</em></>
    : layer.theme === 'technik' ? <>Wer die <em className="text-primary">KI</em> betreibt</>
    : layer.theme === 'handel' ? <>Mit wem wir <em className="text-primary">handeln</em></>
    : layer.theme === 'buendnisse' ? <>Mit wem wir <em className="text-primary">verbündet</em> sind</> : <>Was draußen <em className="text-primary">wirkt</em></>,
  europa: layer => layer.theme.startsWith('rat:') ? <>Wer im Rat <em className="text-primary">fehlt</em></> : <>Europa, <em className="text-primary">27 Regierungen</em></>,
  deutschland: layer => layer.theme.startsWith('bundesrat:') ? <>Wo fehlen die <em className="text-primary">Stimmen?</em></>
    : layer.theme === 'bloecke' ? <>Wer trägt den <em className="text-primary">Bundesrat?</em></>
      : layer.theme === 'wahlen' ? <>Wo als Nächstes <em className="text-primary">gewählt</em> wird</>
        : layer.theme === 'umfragen' ? <>Wo deine Partei <em className="text-primary">stark</em> ist</> : <>Wer in den Ländern <em className="text-primary">regiert</em></>,
  kommune: layer => <>{layer.summary.title === 'Wähle einen Kreis' ? 'Vor Ort' : layer.summary.title}, <em className="text-primary">vor Ort</em></>,
};
