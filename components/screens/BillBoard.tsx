"use client";

/**
 * The bills on their way (owner, December 22, 2026: "kreativere und interaktivere Darstellungen"): every bill of the
 * term is a sheet of paper with its author's colour, standing at the station it has reached; what was refused lies
 * below the line, under the station that refused it. A tap takes a sheet up (its row opens in the list); an outline
 * shows how far it would come today. The handle takes all of them back through the months. A projection: places come
 * from the bills' records, the outlook from today's preview.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown } from 'lucide-react';
import type { Proposal, World } from '@/lib/types/world';
import { PARTY_COLORS } from '@/lib/types/enums';
import { billAt, billNews, stationOf, stationsFor, type StationId } from '@/lib/game-engine/bill-course';
import { previewProcedure } from '@/lib/game-engine/world/legislation';
import { billOutlook } from '@/lib/game-engine/bill-outlook';
import { monthLabel } from '@/lib/game-engine/world/fiscal';
import { MonthHandle } from '@/components/common/MonthHandle';
import { cn } from '@/lib/utils';

const SHEET = { width: 24, height: 30 };
/** The room above the line and below it, in pixels. */
const STAND = 136;
const FALLEN_ROOM = 66;
const LABELS = 34;

export function BillBoard({ world, bills, lit, selected, onSelect, onShow }: {
  world: World;
  bills: Proposal[];
  /** The bills the list's filter lets through; the others step back. */
  lit: Set<string>;
  selected: string | null;
  onSelect: (id: string) => void;
  /** Brings the selected bill's row into view. */
  onShow: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(340);
  useEffect(() => {
    if (!box.current) return;
    const watch = new ResizeObserver(entries => { const next = entries[0]?.contentRect.width; if (next) setWidth(next); });
    watch.observe(box.current);
    return () => watch.disconnect();
  }, []);
  const [ago, setAgo] = useState(0);
  const last = world.meta.round - world.meta.startRound;
  const round = world.meta.round - Math.min(ago, last);
  const stations = useMemo(() => stationsFor(world, bills), [world, bills]);
  const column = width / stations.length;
  const perRow = Math.max(1, Math.floor((column - 2) / (SHEET.width + 4)));

  const outlooks = useMemo(() => new Map(bills.filter(bill => bill.status === 'pending').map(bill => {
    const failed = previewProcedure(world, bill).find(entry => !entry.passed);
    return [bill.id, { word: billOutlook(world, bill, failed).word, station: failed ? stationOf(world, bill, failed.stage) : 'enacted' as StationId, fails: !!failed }];
  })), [world, bills]);

  // The room below the line is only there once something lies in it, or would.
  const fallenRoom = bills.some(bill => bill.status === 'failed' || outlooks.get(bill.id)?.fails) ? FALLEN_ROOM : 4;

  const places = new Map(bills.map(bill => [bill.id, billAt(world, bill, round)]));
  const piles = new Map<string, Proposal[]>();
  // The sheet that came to a place last lies on top.
  for (const bill of bills) {
    const place = places.get(bill.id);
    if (place) { const key = `${place.station}:${place.failed}`; piles.set(key, [...(piles.get(key) ?? []), bill]); }
  }
  const left = (station: StationId, index: number, count: number) => {
    const inRow = Math.min(perRow, count - Math.floor(index / perRow) * perRow);
    return stations.findIndex(entry => entry.id === station) * column + column / 2 + ((index % perRow) - (inRow - 1) / 2) * (SHEET.width + 4) - SHEET.width / 2;
  };
  const height = (failed: boolean, row: number, rows: number) => {
    const step = rows > 1 ? Math.min(SHEET.height + 4, ((failed ? FALLEN_ROOM - 12 : STAND) - SHEET.height) / (rows - 1)) : 0;
    return failed ? LABELS + STAND + 8 + row * step : LABELS + STAND - SHEET.height - 2 - row * step;
  };
  const spot = (bill: Proposal) => {
    const place = places.get(bill.id);
    // Not brought in yet: it waits, out of sight, where it will start.
    if (!place) return { left: left(billAt(world, bill, bill.createdRound)!.station, 0, 1), top: LABELS - 14, hidden: true, failed: false, order: 0 };
    const pile = piles.get(`${place.station}:${place.failed}`)!;
    const index = pile.indexOf(bill), row = Math.floor(index / perRow), rows = Math.ceil(pile.length / perRow);
    return {
      left: left(place.station, index, pile.length), hidden: false, failed: place.failed, order: place.failed ? row : rows - row,
      top: height(place.failed, row, rows),
    };
  };
  const count = (test: (bill: Proposal) => boolean) => bills.filter(bill => places.get(bill.id) && test(bill)).length;
  const enacted = count(bill => places.get(bill.id)!.station === 'enacted');
  const failed = count(bill => places.get(bill.id)!.failed);
  const current = bills.find(bill => bill.id === selected);
  const outlook = current && outlooks.get(current.id);
  // Where the selected bill would end today: the next free place on that pile.
  const goal = (() => {
    if (ago > 0 || !outlook) return null;
    const pile = piles.get(`${outlook.station}:${outlook.fails}`)?.length ?? 0, row = Math.floor(pile / perRow);
    return { left: left(outlook.station, pile, pile + 1), top: height(outlook.fails, row, row + 1) };
  })();
  const news = ago > 0 ? billNews(world, bills, round) : [];

  return (
    <div>
      <div ref={box} className="relative" style={{ height: LABELS + STAND + fallenRoom }}>
        {stations.map((station, index) => {
          const here = [...places.values()].filter(place => place && place.station === station.id && !place.failed).length;
          return (
            <div key={station.id} aria-hidden="true" className={cn('absolute top-0 border-l border-border/70 text-center first:border-l-0', station.id === 'enacted' && 'bg-primary/[0.07]')}
              style={{ left: index * column, width: column, height: LABELS + STAND }}>
              <p className="truncate text-[11px] font-semibold leading-tight tracking-tight">{station.label}</p>
              <p className="font-numeric text-[11px] leading-tight text-muted-foreground">{here}</p>
            </div>
          );
        })}
        <span aria-hidden="true" className="absolute inset-x-0 h-0.5 bg-foreground/60" style={{ top: LABELS + STAND }} />
        {fallenRoom === FALLEN_ROOM && <span aria-hidden="true" className="absolute right-1 text-[11px] text-muted-foreground" style={{ top: LABELS + STAND + 8 }}>gescheitert</span>}
        {goal && outlook && (
          <span aria-hidden="true" className={cn('absolute rounded-[3px] border-2 border-dashed bg-card/75 transition-[left,top] duration-500', outlook.fails ? 'border-warning' : 'border-primary')}
            style={{ left: goal.left, top: goal.top, width: SHEET.width, height: SHEET.height, zIndex: 39 }} />
        )}
        {bills.map(bill => {
          const { left: x, top, hidden, failed: fallen, order } = spot(bill);
          const risk = ago === 0 && outlooks.get(bill.id)?.fails;
          const tilt = fallen ? ((bill.id.length * 7 + bill.createdRound * 13) % 25) - 12 : 0;
          return (
            <button key={bill.id} type="button" onClick={() => onSelect(bill.id)} tabIndex={-1} aria-hidden="true" title={bill.title} data-bill={bill.id}
              className={cn('absolute overflow-hidden rounded-[3px] border border-black/40 bg-[#DCD8CE] transition-[left,top,opacity,transform] duration-700 ease-in-out before:absolute before:-inset-1',
                hidden && 'pointer-events-none opacity-0', !hidden && !lit.has(bill.id) && 'opacity-25', bill.id === selected && !hidden && 'opacity-100 ring-2 ring-foreground ring-offset-2 ring-offset-card')}
              style={{ left: x, top, width: SHEET.width, height: SHEET.height, zIndex: bill.id === selected ? 40 : order + 1, transform: `rotate(${tilt}deg)${bill.id === selected && !fallen ? ' translateY(-3px)' : ''}` }}>
              <span className="absolute inset-x-0 top-0 h-[7px]" style={{ background: (PARTY_COLORS as Record<string, string>)[bill.author] ?? 'var(--color-muted-foreground)' }} />
              <span className="absolute inset-x-1 top-[11px] h-[2px] bg-black/35" /><span className="absolute left-1 right-2 top-[15px] h-[2px] bg-black/35" /><span className="absolute left-1 right-1.5 top-[19px] h-[2px] bg-black/35" />
              {risk && <span className="absolute bottom-0 right-0 h-2 w-2 bg-warning [clip-path:polygon(100%_0,100%_100%,0_100%)]" />}
            </button>
          );
        })}
      </div>

      <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span><b className="text-foreground">{enacted}</b> in Kraft</span>
        <span><b className="text-foreground">{count(() => true) - enacted - failed}</b> im Verfahren</span>
        <span><b className="text-foreground">{failed}</b> gescheitert</span>
      </p>
      {current && (
        <button type="button" onClick={onShow} className="mt-2 flex min-h-11 w-full items-center gap-3 rounded-lg bg-background/60 px-3 py-2 text-left hover:bg-foreground/5 focus-visible:outline-2 focus-visible:outline-primary">
          <i aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: (PARTY_COLORS as Record<string, string>)[current.author] ?? 'var(--color-muted-foreground)' }} />
          <span className="min-w-0 flex-1 text-sm font-semibold leading-snug">{current.title}</span>
          <span className={cn('shrink-0 text-xs font-semibold', current.status === 'failed' ? 'text-destructive' : outlook?.fails ? 'text-warning' : 'text-primary')}>{outlook?.word ?? (current.status === 'enacted' ? 'in Kraft' : 'gescheitert')}</span>
          <ArrowDown className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        </button>
      )}
      {last >= 2 && (
        <div className="mt-1">
          <MonthHandle ago={Math.min(ago, last)} last={last} onMove={setAgo} label="Gesetze zurück durch die Monate" name={ago >= last ? 'Zum Start' : ago > 0 ? `Anfang ${monthLabel(world, round)}` : monthLabel(world, round)}>
            {ago > 0 && ago < last ? (news.length ? <>{news[0]}{news.length > 1 && ` · ${news.length - 1}\u00a0weitere`}</> : 'nichts bewegt') : undefined}
          </MonthHandle>
        </div>
      )}
    </div>
  );
}
