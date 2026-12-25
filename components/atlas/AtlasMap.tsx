"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { AtlasFill, AtlasLayer, AtlasLevel, AtlasTone } from '@/lib/game-engine/atlas';
import {
  boxOf, flatProjector, GLOBE_CENTER, globeProjector, grow, labelPoint, loadEurope, loadGermany, loadWorld, LAND_LABEL,
  type Box, type CountryShape, type GermanyGeo, type KreisShape, type Projector, type Shape,
} from './geo';
import { cn } from '@/lib/utils';

export type Imagery = 'map' | 'day' | 'night';

/**
 * The Atlas's own palette: the map card is always dark (concept art round 5, palette v5), whatever the app's theme.
 * Kept soft on purpose (owner, December 15): a slate background rather than black, off-white ink, quiet lines.
 */
export const ATLAS = {
  bg: '#141B21', ocean: '#18222A', ink: '#D9DEE2', line: 'rgba(217,222,226,.3)', faint: 'rgba(217,222,226,.1)',
  yes: 'rgba(140,207,193,.5)', yesLine: 'rgba(140,207,193,.72)', no: 'rgba(214,112,100,.4)', noLine: 'rgba(222,138,126,.7)',
  warn: '#DDAE66', land: 'rgba(217,222,226,.07)', plain: 'rgba(217,222,226,.09)', none: 'rgba(20,27,33,.6)',
} as const;
/** Party colours legible on the dark map (the app's CDU black is not). */
export const MAP_PARTY: Record<string, string> = {
  SPD: '#E0525A', CDU: '#9AA4AE', CSU: '#9AA4AE', GRUNE: '#6DB35F', FDP: '#E6C94A', LINKE: '#D25A8C', AFD: '#3BA9DE', BSW: '#A05484', SSW: '#5C86CC', FW: '#F08A3C',
};

const VIEW: Record<Exclude<AtlasLevel, 'welt' | 'kommune'>, Box> = { europa: [-11, 34.5, 33, 70.5], deutschland: [5.7, 47.25, 15.1, 55.08] };

export function fillColor(fill: AtlasFill, hatch: string): string {
  switch (fill.kind) {
    case 'yes': return ATLAS.yes;
    case 'no': return ATLAS.no;
    case 'open': return `url(#${hatch})`;
    case 'none': return ATLAS.none;
    case 'plain': return ATLAS.plain;
    case 'party': return `color-mix(in srgb, ${MAP_PARTY[fill.party] ?? '#8A949E'} 52%, transparent)`;
    case 'scale': return `rgba(140,207,193,${(0.1 + 0.5 * Math.max(0, Math.min(1, fill.t))).toFixed(2)})`;
    case 'diverging': {
      const t = Math.max(-1, Math.min(1, fill.t));
      if (Math.abs(t) < 0.12) return 'rgba(217,222,226,.14)';
      return t > 0 ? `rgba(140,207,193,${(0.16 + 0.42 * t).toFixed(2)})` : `rgba(214,112,100,${(0.16 + 0.4 * -t).toFixed(2)})`;
    }
  }
}

const strokeOf = (fill: AtlasFill) => (fill.kind === 'yes' ? ATLAS.yesLine : fill.kind === 'no' ? ATLAS.noLine : fill.kind === 'plain' ? ATLAS.faint : ATLAS.line);

export const TONE_SWATCH: Record<AtlasTone, string> = { yes: ATLAS.yesLine, open: 'transparent', no: ATLAS.noLine, neutral: 'rgba(217,222,226,.4)' };

interface Transform { k: number; x: number; y: number }
const IDENTITY: Transform = { k: 1, x: 0, y: 0 };

function useSize<T extends HTMLElement>(): [React.RefObject<T | null>, { width: number; height: number }] {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ width: 900, height: 620 });
  useEffect(() => {
    const element = ref.current;
    if (!element || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) setSize(previous => (Math.abs(previous.width - width) < 1 && Math.abs(previous.height - height) < 1 ? previous : { width: Math.round(width), height: Math.round(height) }));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, size];
}

/** Geodata for a level, loaded on demand (the Kreise only when Germany or a Kommune is shown). */
function useGeo(level: AtlasLevel) {
  const [germany, setGermany] = useState<GermanyGeo | null>(null);
  const [europe, setEurope] = useState<CountryShape[] | null>(null);
  const [world, setWorld] = useState<CountryShape[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    const fail = () => live && setFailed(true);
    if ((level === 'deutschland' || level === 'kommune') && !germany) loadGermany().then(data => live && setGermany(data), fail);
    if (level === 'europa' && !europe) loadEurope().then(data => live && setEurope(data), fail);
    if (level === 'welt' && !world) loadWorld().then(data => live && setWorld(data), fail);
    return () => { live = false; };
  }, [level, germany, europe, world]);
  return { germany, europe, world, failed };
}

interface Drawn { id: string; d: string; region: boolean; at?: [number, number] | null }

/**
 * The map itself (Analyse › Atlas): a calm vector map with an optional muted
 * satellite or night layer under it, label pills, hover card, pan and zoom
 * (wheel, drag, pinch, buttons). Presentation only: what each region shows
 * comes from `atlasLayer`.
 */
export function AtlasMap({ layer, kreis, imagery, selected, onSelect, onKreis, className }: {
  layer: AtlasLayer;
  /** The Kreis the Kommune level shows (AGS). */
  kreis?: string;
  imagery: Imagery;
  selected: string | null;
  onSelect: (id: string | null) => void;
  /** A Kreis was picked on the Kommune level. */
  onKreis?: (id: string, info: KreisShape) => void;
  className?: string;
}) {
  const level = layer.level;
  const [ref, { width, height }] = useSize<HTMLDivElement>();
  const geo = useGeo(level);
  const uid = useId().replace(/:/g, '');
  const hatch = `${uid}-hatch`, hatchSel = `${uid}-hatch-sel`;
  // A new level or Kreis starts unzoomed: the transform belongs to the view it was made in.
  const viewKey = `${level}:${kreis ?? ''}`;
  const [viewState, setViewState] = useState<{ key: string; t: Transform }>({ key: viewKey, t: IDENTITY });
  const view = viewState.key === viewKey ? viewState.t : IDENTITY;
  const setView = useCallback((next: Transform | ((t: Transform) => Transform)) => setViewState(previous => {
    const current = previous.key === viewKey ? previous.t : IDENTITY;
    return { key: viewKey, t: typeof next === 'function' ? next(current) : next };
  }), [viewKey]);
  const [hover, setHover] = useState<{ id: string; x: number; y: number } | null>(null);
  // The day and night images have a fixed centre. Rotate the vector globe only.
  const rotate = level === 'welt' && imagery === 'map';
  const [center, setCenter] = useState(GLOBE_CENTER);
  const dragStart = useRef(GLOBE_CENTER);
  const turn = (from: [number, number], lon: number, lat: number) => {
    setCenter([((from[0] + lon + 540) % 360 + 360) % 360 - 180, Math.max(-85, Math.min(85, from[1] + lat))]);
  };
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ moved: boolean; start: Transform; origin: { x: number; y: number }; pinch?: { distance: number; mid: { x: number; y: number } } } | null>(null);


  const kreisShape = useMemo(() => (kreis ? geo.germany?.kreise.find(entry => entry.id === kreis) : undefined), [geo.germany, kreis]);

  // Room at the top for the controls that float over the map (two rows on a phone).
  const top = width < 640 ? 96 : 60;
  const projector: Projector | null = useMemo(() => {
    if (level === 'welt') return globeProjector(width, height, top, rotate ? center : GLOBE_CENTER);
    if (level === 'europa') return flatProjector(VIEW.europa, width, height, 12, 'europe', top);
    if (level === 'deutschland') return flatProjector(VIEW.deutschland, width, height, 18, 'germany', top);
    if (!kreisShape) return null;
    return flatProjector(grow(boxOf([kreisShape]), 2.6), width, height, 24, 'germany', top);
  }, [level, width, height, kreisShape, top, rotate, center]);

  // Paths are computed once per level and frame; pan and zoom only move a transform.
  const drawn = useMemo(() => {
    const base: Drawn[] = [], regions: Drawn[] = [], lines: Drawn[] = [], borders: Drawn[] = [];
    if (!projector) return { base, regions, lines, borders };
    const country = (shape: CountryShape) => ({ id: shape.iso, d: projector.path(shape), region: !!layer.regions[shape.iso], at: projector.point(labelPoint(shape)) });
    if (level === 'welt' && geo.world) for (const shape of geo.world) (layer.regions[shape.iso] ? regions : base).push(country(shape));
    if (level === 'europa' && geo.europe) for (const shape of geo.europe) (layer.regions[shape.iso] ? regions : base).push(country(shape));
    if (level === 'deutschland' && geo.germany) {
      // City states last, so Berlin and Bremen sit on top of the Länder around them.
      const order = [...geo.germany.laender].sort((a, b) => Number(['be', 'hb', 'hh'].includes(a.id)) - Number(['be', 'hb', 'hh'].includes(b.id)));
      for (const land of order) regions.push({ id: land.id, d: projector.path(land), region: true, at: projector.point(LAND_LABEL[land.id] ?? labelPoint(land)) });
      for (const entry of geo.germany.kreise) lines.push({ id: entry.id, d: projector.path(entry), region: false });
    }
    if (level === 'kommune' && geo.germany && kreisShape) {
      const [a, b, c, d] = grow(boxOf([kreisShape]), 3.4);
      const near = geo.germany.kreise.filter(entry => entry.c[0] > a && entry.c[0] < c && entry.c[1] > b && entry.c[1] < d);
      for (const entry of near) regions.push({ id: entry.id, d: projector.path(entry), region: true, at: projector.point(entry.c) });
      for (const land of geo.germany.laender) borders.push({ id: land.id, d: projector.path(land), region: false });
    }
    return { base, regions, lines, borders };
  }, [projector, level, geo.world, geo.europe, geo.germany, kreisShape, layer.regions]);

  const kreisById = useMemo(() => new Map((geo.germany?.kreise ?? []).map(entry => [entry.id, entry])), [geo.germany]);

  // ---- pan and zoom
  const clamp = useCallback((t: Transform): Transform => {
    const k = Math.max(1, Math.min(8, t.k));
    const x = Math.min(width * 0.4, Math.max(width * 0.6 - width * k, t.x));
    const y = Math.min(height * 0.4, Math.max(height * 0.6 - height * k, t.y));
    return k === 1 ? { k, x: Math.max(-width * 0.25, Math.min(width * 0.25, t.x)), y: Math.max(-height * 0.25, Math.min(height * 0.25, t.y)) } : { k, x, y };
  }, [width, height]);
  const zoomAt = useCallback((factor: number, px: number, py: number) => setView(t => {
    const k = Math.max(1, Math.min(8, t.k * factor));
    const f = k / t.k;
    return clamp({ k, x: px - (px - t.x) * f, y: py - (py - t.y) * f });
  }), [clamp, setView]);
  const local = (event: { clientX: number; clientY: number }) => {
    const rect = ref.current?.getBoundingClientRect();
    return { x: event.clientX - (rect?.left ?? 0), y: event.clientY - (rect?.top ?? 0) };
  };
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = element.getBoundingClientRect();
      zoomAt(Math.exp(-event.deltaY * 0.0018), event.clientX - rect.left, event.clientY - rect.top);
    };
    element.addEventListener('wheel', wheel, { passive: false });
    return () => element.removeEventListener('wheel', wheel);
  }, [ref, zoomAt]);

  const onPointerDown = (event: ReactPointerEvent) => {
    const p = local(event);
    pointers.current.set(event.pointerId, p);
    const points = [...pointers.current.values()];
    if (points.length === 2) {
      const [a, b] = points;
      gesture.current = { moved: true, start: view, origin: p, pinch: { distance: Math.hypot(a.x - b.x, a.y - b.y), mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } } };
    } else {
      dragStart.current = center;
      gesture.current = { moved: false, start: view, origin: p };
    }
  };
  const onPointerMove = (event: ReactPointerEvent) => {
    const p = local(event);
    if (event.pointerType === 'mouse' && !gesture.current) {
      const target = (event.target as Element).closest?.('[data-region]');
      const id = target?.getAttribute('data-region');
      setHover(id ? { id, x: p.x, y: p.y } : null);
    }
    if (!pointers.current.has(event.pointerId) || !gesture.current) return;
    pointers.current.set(event.pointerId, p);
    const g = gesture.current;
    const points = [...pointers.current.values()];
    if (g.pinch && points.length === 2) {
      const [a, b] = points;
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      const k = Math.max(1, Math.min(8, g.start.k * distance / g.pinch.distance));
      const f = k / g.start.k;
      setView(clamp({ k, x: g.pinch.mid.x - (g.pinch.mid.x - g.start.x) * f, y: g.pinch.mid.y - (g.pinch.mid.y - g.start.y) * f }));
      return;
    }
    const dx = p.x - g.origin.x, dy = p.y - g.origin.y;
    if (!g.moved && Math.hypot(dx, dy) < 5) return;
    if (!g.moved) (event.currentTarget as Element).setPointerCapture?.(event.pointerId);
    g.moved = true;
    setHover(null);
    if (rotate && g.start.k <= 1.01 && !g.pinch) {
      const degrees = 180 / Math.max(100, Math.min(width, height));
      turn(dragStart.current, -dx * degrees, dy * degrees);
      return;
    }
    setView(clamp({ k: g.start.k, x: g.start.x + dx, y: g.start.y + dy }));
  };
  const onPointerUp = (event: ReactPointerEvent) => {
    const g = gesture.current;
    pointers.current.delete(event.pointerId);
    if (pointers.current.size === 0) gesture.current = null;
    if (!g || g.moved) return;
    const target = (event.target as Element).closest?.('[data-region]');
    const id = target?.getAttribute('data-region') ?? null;
    pick(id);
  };
  const pick = (id: string | null) => {
    if (id && level === 'kommune') {
      const info = kreisById.get(id);
      if (info && id !== kreis) { onKreis?.(id, info); return; }
    }
    onSelect(id && (layer.regions[id] || layer.markers.some(m => m.id === id)) ? (id === selected ? null : id) : null);
  };

  // ---- label pills, the most important first, none on top of another
  const pills = useMemo(() => {
    if (!projector) return [];
    const order = new Map(layer.focus.ids.map((id, index) => [id, index]));
    const candidates: { id: string; text: string; x: number; y: number; tone?: AtlasTone; rank: number; marker?: boolean }[] = [];
    for (const entry of drawn.regions) {
      const region = layer.regions[entry.id];
      const text = region?.pill ?? (level === 'kommune' ? kreisById.get(entry.id)?.name : undefined);
      if (!text || !entry.at) continue;
      candidates.push({ id: entry.id, text, x: entry.at[0], y: entry.at[1], tone: region?.tone, rank: entry.id === selected || entry.id === kreis ? -2 : order.get(entry.id) ?? 50 });
    }
    for (const marker of layer.markers) {
      const at = projector.point(marker.at);
      if (at) candidates.push({ id: marker.id, text: marker.pill, x: at[0], y: at[1], tone: marker.tone, rank: marker.id === selected ? -2 : -1, marker: true });
    }
    candidates.sort((a, b) => a.rank - b.rank);
    const placed: { x0: number; y0: number; x1: number; y1: number }[] = [];
    const shown: (typeof candidates[number] & { sx: number; sy: number })[] = [];
    for (const pill of candidates) {
      const sx = pill.x * view.k + view.x, sy = pill.y * view.k + view.y;
      const w = pill.text.length * 6.4 + 26, h = 22;
      if (sx < 0 || sy < 0 || sx > width || sy > height) continue;
      // Tiny, neighbouring conflict sites share a hemisphere. Anchor the
      // place itself and offset its label, including when zoomed on a phone.
      if (layer.theme === 'konflikte' && pill.marker) {
        const sign = pill.id === 'kyiv' ? -1 : 1;
        const x = Math.max(w / 2 + 6, Math.min(width - w / 2 - 6, sx + sign * (w / 2 + 22)));
        const y = Math.max(top, Math.min(height - 74, sy + (pill.id === 'baltic' ? -30 : 14)));
        shown.push({ ...pill, sx: x, sy: y });
        continue;
      }
      const boxed = { x0: sx - w / 2, y0: sy - h / 2, x1: sx + w / 2, y1: sy + h / 2 };
      if (placed.some(o => boxed.x0 < o.x1 && boxed.x1 > o.x0 && boxed.y0 < o.y1 && boxed.y1 > o.y0)) continue;
      placed.push(boxed);
      shown.push({ ...pill, sx, sy });
    }
    return shown;
  }, [projector, drawn.regions, layer, level, kreisById, selected, kreis, view, width, height, top]);

  const loading = !projector || (level === 'welt' && !geo.world) || (level === 'europa' && !geo.europe) || ((level === 'deutschland' || level === 'kommune') && !geo.germany);
  const hoveredRegion = hover ? layer.regions[hover.id] : undefined;
  const hoveredKreis = hover && !hoveredRegion && level === 'kommune' ? kreisById.get(hover.id) : undefined;
  const satellite = imagery !== 'map' && projector?.image;

  return (
    <div
      ref={ref}
      className={cn('relative h-full w-full cursor-grab touch-none select-none overflow-hidden active:cursor-grabbing', className)}
      style={{ background: ATLAS.bg }}
      onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}
      onPointerLeave={() => setHover(null)}
      data-testid="atlas-map"
    >
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="absolute inset-0 block" role="img" aria-label={`Karte: ${layer.summary.title}`}>
        <defs>
          <pattern id={hatch} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="6" height="6" fill="rgba(20,27,33,.35)" />
            <line x1="0" y1="0" x2="0" y2="6" stroke="rgba(217,222,226,.3)" strokeWidth="1.2" />
          </pattern>
          <pattern id={hatchSel} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="6" stroke="rgba(221,174,102,.85)" strokeWidth="1.4" />
          </pattern>
        </defs>
        <g transform={`translate(${view.x},${view.y}) scale(${view.k})`}>
          {projector?.sphere && <circle cx={projector.sphere.cx} cy={projector.sphere.cy} r={projector.sphere.r} fill={satellite ? 'none' : ATLAS.ocean} stroke="rgba(143,184,200,.18)" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />}
          {satellite && <image href={projector.image!.href(imagery === 'night' ? 'night' : 'day')} x={projector.image!.x} y={projector.image!.y} width={projector.image!.width} height={projector.image!.height} preserveAspectRatio="none" opacity={0.95} />}
          {projector?.graticule && <path d={projector.graticule} fill="none" stroke="rgba(217,222,226,.045)" vectorEffect="non-scaling-stroke" />}
          <g strokeLinejoin="round">
            {drawn.base.map(entry => <path key={entry.id} d={entry.d} fill={satellite ? 'rgba(20,27,33,.18)' : ATLAS.land} stroke={ATLAS.faint} strokeWidth={0.6} vectorEffect="non-scaling-stroke" />)}
          </g>
          <g strokeLinejoin="round">
            {drawn.regions.map(entry => {
              const region = layer.regions[entry.id];
              const fill = region?.fill ?? { kind: 'none' as const };
              const isSel = entry.id === selected || (level === 'kommune' && entry.id === kreis);
              const color = level === 'kommune' && !region ? (satellite ? 'rgba(20,27,33,.25)' : 'rgba(217,222,226,.05)') : fillColor(fill, isSel && fill.kind === 'open' ? hatchSel : hatch);
              return (
                <path
                  key={entry.id} d={entry.d} data-region={entry.id}
                  fill={color} fillOpacity={satellite && fill.kind !== 'open' ? 0.85 : 1}
                  stroke={isSel ? ATLAS.warn : level === 'kommune' && !region ? 'rgba(217,222,226,.22)' : strokeOf(fill)}
                  strokeWidth={isSel ? 2.2 : 0.9} vectorEffect="non-scaling-stroke"
                  className={cn('transition-[fill-opacity] duration-150', hover?.id === entry.id && 'brightness-125')}
                  style={hover?.id === entry.id ? { filter: 'brightness(1.25)' } : undefined}
                />
              );
            })}
          </g>
          {drawn.lines.length > 0 && (
            <g fill="none" stroke="rgba(217,222,226,.12)" strokeWidth={0.5} pointerEvents="none" opacity={view.k >= 1.6 ? 1 : 0.55}>
              {drawn.lines.map(entry => <path key={entry.id} d={entry.d} vectorEffect="non-scaling-stroke" />)}
            </g>
          )}
          {drawn.borders.length > 0 && (
            <g fill="none" stroke="rgba(217,222,226,.34)" strokeWidth={1.4} strokeDasharray="5 3" pointerEvents="none">
              {drawn.borders.map(entry => <path key={entry.id} d={entry.d} vectorEffect="non-scaling-stroke" />)}
            </g>
          )}
          {/* The selected region's outline once more on top, so neighbours never cover the gold. */}
          {(() => {
            const top = drawn.regions.find(entry => entry.id === (level === 'kommune' ? kreis : selected));
            return top ? <path d={top.d} fill="none" stroke={ATLAS.warn} strokeWidth={2.4} vectorEffect="non-scaling-stroke" pointerEvents="none" /> : null;
          })()}
        </g>
        {layer.theme === 'konflikte' && pills.map(pill => {
          const x = pill.x * view.k + view.x, y = pill.y * view.k + view.y;
          const color = pill.id === selected ? '#DDAE66' : '#D9DEE2';
          return <g key={pill.id} data-region={pill.id} stroke={color} fill={color}>
            <line x1={x} y1={y} x2={pill.sx} y2={pill.sy} opacity={0.75} />
            <circle cx={x} cy={y} r={8} fillOpacity={0.16} strokeOpacity={0.4} />
            <circle cx={x} cy={y} r={2.5} />
          </g>;
        })}
      </svg>

      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        {pills.map(pill => {
          const isSel = pill.id === selected || (level === 'kommune' && pill.id === kreis);
          return (
            <span
              key={pill.id}
              data-region={pill.id}
              className={cn(pill.marker && 'pointer-events-auto cursor-pointer', 'absolute flex -translate-x-1/2 -translate-y-1/2 items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-semibold leading-4', isSel ? 'border-[#DDAE66]/80 bg-[rgba(221,174,102,.88)] text-[#1A1406]' : 'border-white/10 bg-[rgba(24,32,39,.82)] text-[#D9DEE2]')}
              style={{ left: pill.sx, top: pill.sy }}
            >
              {!isSel && pill.tone && pill.tone !== 'neutral' && (
                <i className="inline-block h-2 w-2 rounded-[2px]" style={pill.tone === 'open' ? { border: '1px solid rgba(217,222,226,.5)', background: 'repeating-linear-gradient(45deg,rgba(217,222,226,.6) 0 1px,transparent 1px 3px)' } : { background: TONE_SWATCH[pill.tone] }} />
              )}
              {pill.text}
            </span>
          );
        })}
      </div>

      {hover && (hoveredRegion || hoveredKreis) && (
        <div className="pointer-events-none absolute z-10 max-w-[240px] rounded-xl border border-white/10 bg-[rgba(24,32,39,.94)] px-3 py-2 text-[#D9DEE2] shadow-lg backdrop-blur" style={{ left: Math.min(hover.x + 14, width - 250), top: Math.max(8, hover.y - 12) }} role="status">
          <p className="text-sm font-semibold">{hoveredRegion ? hoveredRegion.detail.title : hoveredKreis!.name}</p>
          {hoveredRegion?.detail.badge && <p className="text-xs text-[#C9D0D6]">{hoveredRegion.detail.badge.text}</p>}
          {hoveredKreis && <p className="text-xs text-[#C9D0D6]">{hoveredKreis.bez} · antippen zum Hineinzoomen</p>}
        </div>
      )}

      {loading && !geo.failed && <p className="absolute inset-0 grid place-items-center text-sm text-[#98A2AC]">Karte wird geladen …</p>}
      {geo.failed && <p className="absolute inset-0 grid place-items-center text-sm text-[#98A2AC]">Die Karte ließ sich nicht laden.</p>}

      {rotate && <div role="group" aria-label="Globus drehen" className="absolute bottom-7 left-3 z-[3] flex overflow-hidden rounded-xl border border-white/10 bg-[rgba(24,32,39,.88)] text-[#D9DEE2]"
        onPointerDown={event => event.stopPropagation()} onPointerUp={event => event.stopPropagation()}>
        <button type="button" className="h-10 w-10 hover:bg-white/10" aria-label="Nach Westen drehen" onClick={() => turn(center, -45, 0)}>←</button>
        <button type="button" className="h-10 px-2 text-xs hover:bg-white/10" onClick={() => { setCenter(GLOBE_CENTER); setView(IDENTITY); }}>Zentrieren</button>
        <button type="button" className="h-10 w-10 hover:bg-white/10" aria-label="Nach Osten drehen" onClick={() => turn(center, 45, 0)}>→</button>
      </div>}
      <div className="absolute bottom-7 right-3 z-[3] flex flex-col overflow-hidden rounded-xl border border-white/10 bg-[rgba(24,32,39,.84)] text-[#D9DEE2] backdrop-blur" onPointerDown={event => event.stopPropagation()} onPointerUp={event => event.stopPropagation()}>
        <button type="button" aria-label="Hineinzoomen" className="grid h-9 w-9 place-items-center text-lg hover:bg-white/10" onClick={() => zoomAt(1.6, width / 2, height / 2)}>+</button>
        <button type="button" aria-label="Herauszoomen" className="grid h-9 w-9 place-items-center border-t border-white/10 text-lg hover:bg-white/10" onClick={() => zoomAt(1 / 1.6, width / 2, height / 2)}>−</button>
        {view.k > 1.01 && <button type="button" aria-label="Ansicht zurücksetzen" className="grid h-9 w-9 place-items-center border-t border-white/10 text-xs hover:bg-white/10" onClick={() => setView(IDENTITY)}>⟲</button>}
      </div>
      <p className="pointer-events-none absolute bottom-1.5 right-3 z-[3] text-[9px] text-white/30">
        {satellite ? `${imagery === 'night' ? 'NASA Black Marble' : 'NASA Blue Marble'}, gedämpft · ` : ''}{level === 'deutschland' || level === 'kommune' ? '© GeoBasis-DE / BKG (2026)' : 'Natural Earth'}
      </p>
    </div>
  );
}

export type { Shape };
