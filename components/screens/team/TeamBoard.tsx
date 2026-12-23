"use client";

/**
 * The team as faces on their seats (owner, December 22, 2026: "kreativere und interaktivere Darstellungen"): the
 * party's top and the cabinet each on the seat of an office, the reserve on the bench below the line. Whoever is
 * selected shows their links as lines. While someone is being moved, every seat says how well they would fit; taking a
 * seat is tried on the board first: the faces change places, and those who react show it. A projection of the world it
 * is given, which during a trial is the tried one; the board decides nothing.
 */

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { UserPlus } from 'lucide-react';
import type { Person, World } from '@/lib/types/world';
import { Portrait } from '@/components/people/Portrait';
import { appointmentBlockReason } from '@/lib/game-engine/world/people';
import { fitVerdict } from '@/lib/game-engine/team';
import { teamTiers, type AppointmentTrial, type PersonLink, type TeamTile } from '@/lib/game-engine/team-screen';
import { cn } from '@/lib/utils';
import { LINK_STYLE } from './link-style';
import { wingBg } from './wing-colors';

const FACE = 56;
const LABEL = 24;
const SEAT_HEIGHT = 116;
const BENCH_HEIGHT = 66;
/** A face on the bench is this much of its size on a seat. */
const BENCH_SCALE = 0.72;
const BENCH_FACE = FACE * BENCH_SCALE;

const surname = (person: Person) => person.name.split(' ').at(-1)!;
const shortTitle = (title: string) => title.replace(/^Ministerium /, '');

/** How well someone fits a seat, in one word for the face's rim. */
export function fitWord(person: Person, office: NonNullable<TeamTile['office']>): { word: string; tone: 'good' | 'neutral' | 'weak' } {
  const { text, tone } = fitVerdict(person, office);
  return { word: text.includes('fachfremd') ? 'fachfremd' : text.split(',')[0].replace(/^passt (?=.)/, ''), tone };
}

interface Place { x: number; y: number; bench: boolean; office: TeamTile['office']; title: string }

export function TeamBoard({ world, real, trial, selected, touched, links, moving, target, bench, onFace, onSeat, onPick, onDropped, onFill, linkMenu }: {
  /** The world as it stands; during a trial `trial.world` is what the board shows. */
  real: World;
  world: World;
  trial: AppointmentTrial | null;
  selected: string;
  /** The player has chosen someone: only then do the others step back. */
  touched: boolean;
  links: PersonLink[];
  /** Who is being moved, if anyone. */
  moving: Person | null;
  target: string | null;
  /** The people on the bench, in the order of the world as it stands. */
  bench: Set<string>;
  onFace: (person: string) => void;
  onSeat: (office: string) => void;
  /** Someone is picked up with the mouse. */
  onPick: (person: string) => void;
  /** The mouse let go of them: over a seat or not. */
  onDropped: (onSeat: boolean) => void;
  onFill: (office: string) => void;
  linkMenu: (link: PersonLink, close: () => void) => ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(330);
  const [menu, setMenu] = useState<string | null>(null);
  useEffect(() => {
    if (!box.current || typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(entries => { const next = entries[0]?.contentRect.width; if (next) setWidth(next); });
    watch.observe(box.current);
    return () => watch.disconnect();
  }, []);

  const wide = width >= 560;
  const tiers = teamTiers(world), standing = teamTiers(real);
  const columns = Math.max(4, Math.min(8, Math.floor(width / (wide ? 96 : 80))));
  const benchColumns = Math.max(5, Math.floor(width / (wide ? 84 : 64)));
  // Rows are centred, as people line up for a photo.
  const lay = (tiles: TeamTile[], top: number, perRow: number, height: number, onBench: boolean): Place[] => tiles.map((tile, index) => {
    const row = Math.floor(index / perRow), inRow = Math.min(perRow, tiles.length - row * perRow), cell = width / perRow;
    return { x: width / 2 + ((index % perRow) - (inRow - 1) / 2) * cell, y: top + row * height, bench: onBench, office: tile.office, title: tile.title };
  });
  const rows = (count: number, perRow: number) => Math.ceil(count / perRow);
  const cabinetTop = LABEL + rows(tiers.top.length, columns) * SEAT_HEIGHT;
  const benchLine = cabinetTop + (tiers.cabinet.length ? LABEL + rows(tiers.cabinet.length, columns) * SEAT_HEIGHT : 0);
  // Someone who loses their seat in a trial joins the bench, and the one who leaves it makes room.
  const waiting = tiers.reserve.filter(tile => bench.has(tile.person!.id) || (trial && tile.person!.id in trial.moods && !standing.reserve.some(entry => entry.person!.id === tile.person!.id)));
  const seats = [...lay(tiers.top, LABEL, columns, SEAT_HEIGHT, false), ...lay(tiers.cabinet, cabinetTop + LABEL, columns, SEAT_HEIGHT, false)];
  const seated = [...tiers.top, ...tiers.cabinet];
  const benchPlaces = lay(waiting, benchLine + LABEL + 6, benchColumns, BENCH_HEIGHT, true);
  // The bench keeps a place free for whoever a trial would put there, so that the page stays still.
  const height = benchLine + LABEL + 6 + rows(bench.size + 1, benchColumns) * BENCH_HEIGHT;

  // Each face once, by person; someone with two offices shows again on the second seat.
  const faces = new Map<string, { person: Person; place: Place }>();
  [...seated.map((tile, index) => ({ tile, place: seats[index] })), ...waiting.map((tile, index) => ({ tile, place: benchPlaces[index] }))].forEach(({ tile, place }) => {
    if (!tile.person) return;
    faces.set(faces.has(tile.person.id) ? `${tile.person.id}#2` : tile.person.id, { person: tile.person, place });
  });
  // The order in the page is that of the world as it stands: a trial moves the faces, not the elements.
  const order = [...standing.top, ...standing.cabinet, ...standing.reserve].map(tile => tile.person?.id);
  const listed = [...faces.entries()].sort(([a], [b]) => order.indexOf(a.replace('#2', '')) - order.indexOf(b.replace('#2', '')) || a.localeCompare(b));

  const linked = new Set(links.map(link => link.other.id));
  const from = faces.get(selected);
  const middle = (place: Place) => ({ x: place.x, y: place.y + (place.bench ? BENCH_FACE : FACE) / 2 });
  const lines = !moving && from ? links.flatMap(link => { const to = faces.get(link.other.id); return to ? [{ link, a: middle(from.place), b: middle(to.place) }] : []; }) : [];
  const barred = (office: TeamTile['office']) => !!moving && !!office && real.people!.offices[office.id]?.holder !== moving.id && !!appointmentBlockReason(real, office.id, moving.id);
  const dropOn = (office: TeamTile['office']) => (moving && office ? {
    onDragOver: (event: React.DragEvent) => event.preventDefault(),
    onDrop: (event: React.DragEvent) => { event.preventDefault(); onSeat(office.id); },
  } : {});
  const heading = (text: string, top: number) => <p className="absolute left-0 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground" style={{ top }}>{text}</p>;

  return (
    <div ref={box} className="relative" style={{ height }}>
      {heading('Spitze', 0)}
      {tiers.cabinet.length > 0 && heading('Kabinett', cabinetTop)}
      <span aria-hidden="true" className="absolute inset-x-0 h-0.5 bg-foreground/40" style={{ top: benchLine }} />
      {heading('Reserve', benchLine + 8)}

      <svg className="pointer-events-none absolute inset-0" width={width} height={height} aria-hidden="true">
        {lines.map(({ link, a, b }) => <line key={link.other.id} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={LINK_STYLE[link.kind].stroke} strokeWidth={2} strokeDasharray={LINK_STYLE[link.kind].dash} />)}
      </svg>

      {seated.map((tile, index) => {
        const { x, y } = seats[index], office = tile.office!;
        const fit = moving && !barred(office) && real.people!.offices[office.id].holder !== moving.id ? fitWord(moving, office) : null;
        const style = { left: x - width / columns / 2, top: y, width: width / columns, height: SEAT_HEIGHT };
        const chosen = target === office.id;
        const seat = (
          <>
            <span aria-hidden="true" className={cn('mx-auto flex shrink-0 items-center justify-center rounded-full border-2 transition-colors',
              chosen ? 'border-foreground' : fit?.tone === 'good' ? 'border-primary' : fit?.tone === 'weak' ? 'border-dashed border-warning' : fit ? 'border-muted-foreground' : tile.person ? 'border-transparent' : 'border-dashed border-warning/70')}
              style={{ width: FACE + 12, height: FACE + 12, marginTop: -6 }}>
              {!tile.person && !moving && <UserPlus className="h-5 w-5 text-primary" />}
            </span>
            <span className={cn('block hyphens-auto px-0.5 text-center text-[11px] leading-tight text-muted-foreground', tile.person ? 'mt-[14px] line-clamp-2' : 'mt-0')}>
              {!tile.person && <span className="block text-xs font-semibold text-warning">unbesetzt</span>}{shortTitle(tile.title)}
            </span>
          </>
        );
        return tile.person
          ? <div key={office.id} data-seat={office.id} aria-hidden="true" className="absolute scroll-mt-20 max-xl:scroll-mb-[24rem]" style={style} {...dropOn(office)}>{seat}</div>
          : <button key={office.id} type="button" data-seat={office.id} className="absolute flex scroll-mt-20 flex-col items-center justify-start rounded-xl focus-visible:outline-2 focus-visible:outline-primary max-xl:scroll-mb-[24rem]" style={style} title={tile.selfFill ? `Sonst wählt ${tile.selfFill}.` : undefined}
              aria-label={moving ? `${tile.title}: ${fit?.word ?? 'nicht möglich'}, unbesetzt` : `${tile.title} besetzen`} onClick={() => (moving ? onSeat(office.id) : onFill(office.id))} {...dropOn(office)}>{seat}</button>;
      })}

      {listed.map(([key, { person, place }]) => {
        const { bench: onBench, office } = place;
        const cell = width / (onBench ? benchColumns : columns);
        const isMoving = moving?.id === person.id;
        const stopped = moving && !isMoving && (!office || barred(office));
        const dim = moving ? stopped && !trial?.moods[person.id] : touched && links.length > 0 && person.id !== selected && !linked.has(person.id);
        const fit = moving && !isMoving && office && !stopped ? fitWord(moving, office) : null;
        const mood = trial?.moods[person.id];
        const unhappy = !trial && person.satisfaction < 40 && (!!office || person.ambition > 10);
        const label = fit ? `${place.title}: ${fit.word}, heute ${real.people!.persons[real.people!.offices[office!.id].holder ?? '']?.name ?? 'unbesetzt'}`
          : `${person.name}, ${office ? place.title : 'ohne Amt'}${unhappy ? ', unzufrieden' : ''}`;
        return (
          <button key={key} type="button" data-person-id={person.id} aria-label={label} aria-pressed={person.id === selected}
            draggable onDragStart={event => { event.dataTransfer.setData('text/plain', person.id); event.dataTransfer.effectAllowed = 'move'; window.setTimeout(() => onPick(person.id)); }}
            onDragEnd={event => onDropped(event.dataTransfer.dropEffect !== 'none')} {...dropOn(office)}
            onClick={() => { setMenu(null); if (moving && office && !isMoving) onSeat(office.id); else onFace(person.id); }}
            className={cn('absolute flex flex-col items-center justify-start rounded-xl transition-[left,top,width] duration-700 ease-in-out focus-visible:outline-2 focus-visible:outline-primary', isMoving && 'z-10')}
            style={{ left: place.x - cell / 2, top: place.y, width: cell, height: onBench ? BENCH_HEIGHT - 4 : FACE + 20 }}>
            <span className={cn('relative block shrink-0 origin-top transition-[transform,opacity] duration-500', dim && 'opacity-45')} style={{ width: FACE, height: FACE, transform: onBench ? `scale(${BENCH_SCALE})` : undefined }}>
              <span className={cn('pointer-events-none flex rounded-full transition-shadow', person.id === selected && 'shadow-[0_0_0_4px_var(--color-card),0_0_0_7px_var(--color-foreground)]')}><Portrait person={person} size="lg" /></span>
              {mood && <span className={cn('absolute -right-2 -top-1 flex h-5 w-5 items-center justify-center rounded-full border-2 border-card text-[10px] leading-none text-background', mood === 'up' ? 'bg-primary' : 'bg-destructive')}>{mood === 'up' ? '▲' : '▼'}</span>}
              {unhappy && <span className="absolute -right-0.5 -top-0.5 h-3.5 w-3.5 rounded-full border-2 border-card bg-warning" />}
              {fit && !(target === office!.id) && <span className={cn('absolute -bottom-0.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border bg-card px-1.5 text-[10.5px] font-semibold leading-[15px]', fit.tone === 'good' ? 'border-primary text-primary' : fit.tone === 'weak' ? 'border-warning text-warning' : 'border-input text-foreground')}>{fit.word}</span>}
            </span>
            <span className={cn('absolute inset-x-0 flex items-center justify-center gap-1 px-0.5 text-xs font-semibold leading-tight', onBench && 'text-[11px] font-medium')} style={{ top: onBench ? BENCH_FACE + 5 : FACE + 7 }}>
              {person.wing && <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', wingBg(person.wing))} />}
              <span className="truncate">{wide && !onBench ? person.name : surname(person)}</span>
            </span>
          </button>
        );
      })}

      {wide && lines.map(({ link, a, b }) => (
        <div key={link.other.id} className={cn('absolute -translate-x-1/2 -translate-y-1/2', menu === link.other.id ? 'z-30' : 'z-20')} style={{ left: (a.x + b.x) / 2, top: (a.y + b.y) / 2 }}>
          <button type="button" onClick={() => setMenu(current => (current === link.other.id ? null : link.other.id))} aria-expanded={menu === link.other.id}
            className={cn('whitespace-nowrap rounded-full border bg-card px-2 py-0.5 text-[11px] font-medium shadow-sm', LINK_STYLE[link.kind].pill)}>{link.label}</button>
          {menu === link.other.id && <div className="absolute left-1/2 top-full mt-2 -translate-x-1/2">{linkMenu(link, () => setMenu(null))}</div>}
        </div>
      ))}
    </div>
  );
}
