"use client";

import { PARTY_COLORS } from '@/lib/types/enums';
import { portraitOf } from '@/lib/game-data/portraits';
import { cn } from '@/lib/utils';

export interface PortraitPerson {
  id?: string;
  name: string;
  party?: string;
  real: boolean;
}

const SIZES = { xs: 24, sm: 32, md: 40, lg: 56, xl: 88 } as const;
export type PortraitSize = keyof typeof SIZES;

/** FNV-1a of an id: the same person always looks the same. */
function hash(value: string): number {
  let result = 0x811c9dc5;
  for (let index = 0; index < value.length; index++) {
    result ^= value.charCodeAt(index);
    result = Math.imul(result, 0x01000193);
  }
  return result >>> 0;
}

const SKIN = ['#F3D5BC', '#E8BE9C', '#D29F7B', '#AE7651', '#86573A', '#5E3B27'];
const HAIR = ['#231A16', '#4B3324', '#7B5634', '#C9A266', '#9A9A9A', '#A4512B'];

/** Hair as paths around a head centred at (32, 27) with radius 11. */
const HAIRSTYLES: ((colour: string) => React.ReactNode)[] = [
  // Short crop.
  colour => <path d="M21 27c0-8 5-12.5 11-12.5S43 19 43 27c-1.5-4-4-6.5-11-6.5S22.5 23 21 27z" fill={colour} />,
  // Side part with a fringe.
  colour => <path d="M20.5 28c-.5-9 5-14 11.5-14 7 0 12 4.5 11.5 13-2-3.5-5-5-9-5.5-3 2.5-8 3.5-12 6.5z" fill={colour} />,
  // Bob framing the face.
  colour => <path d="M19.5 34c-1-12 4-19.5 12.5-19.5S45.5 22 44.5 34c-1.5 1-3 1.2-3.5 1V26c-3-2-7-3-9-3s-6 1-9 3v9c-.5 0-2-.2-3.5-1z" fill={colour} />,
  // Long, behind the shoulders.
  colour => <path d="M18.5 44c-2-17 3-29.5 13.5-29.5S47.5 27 45.5 44l-4.5-1V26c-3-2-7-3-9-3s-6 1-9 3v17z" fill={colour} />,
  // Bun.
  colour => <><circle cx="32" cy="12.5" r="4.2" fill={colour} /><path d="M21 27c0-8 5-12.5 11-12.5S43 19 43 27c-1.5-4-4-6.5-11-6.5S22.5 23 21 27z" fill={colour} /></>,
  // Curls.
  colour => <g fill={colour}>{[[23, 20], [27, 16.5], [32, 15], [37, 16.5], [41, 20], [21.5, 25], [42.5, 25]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={4.2} />)}</g>,
  // Receding, with the sides.
  colour => <path d="M21 29c-.5-3 0-5 1-6.5l1.5 4.5c-1 .5-1.8 1.2-2.5 2zm22 0c.5-3 0-5-1-6.5l-1.5 4.5c1 .5 1.8 1.2 2.5 2z" fill={colour} />,
  // Buzz cut.
  colour => <path d="M21.2 26.5c.3-7.5 5-11.7 10.8-11.7s10.5 4.2 10.8 11.7c-2-3.2-5-4.6-10.8-4.6s-8.8 1.4-10.8 4.6z" fill={colour} opacity={0.85} />,
];

/**
 * A politician's portrait (owner: "portraits of politicians"). Three kinds,
 * never a made-up likeness of a real person:
 * - a licensed photo, when one is listed in `lib/game-data/portraits.json`
 *   (with author and licence in the title);
 * - for a real person without one, a monogram of their initials in the party's colour;
 * - for a fictional talent, an illustrated bust whose features follow from
 *   the id (the same person always looks the same), marked by a dashed ring.
 * The ring is the party's colour.
 */
export function Portrait({ person, size = 'md', className }: { person: PortraitPerson; size?: PortraitSize; className?: string }) {
  const px = SIZES[size];
  const party = person.party ?? 'SPD';
  const ring = (PARTY_COLORS as Record<string, string>)[party] ?? 'var(--color-muted-foreground)';
  const photo = person.id ? portraitOf(person.id) : null;
  const initials = person.name.split(/\s+/).map(part => part[0]).filter(Boolean).slice(0, 2).join('');
  const frame = cn('relative inline-flex shrink-0 overflow-hidden rounded-full', !person.real && 'outline-dashed outline-1 outline-offset-2 outline-muted-foreground', className);

  if (photo) {
    return (
      <span className={frame} style={{ width: px, height: px, boxShadow: `0 0 0 2px ${ring}` }} title={`Foto: ${photo.author}, ${photo.license}`} aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element -- local, licensed thumbnails; no optimisation service offline */}
        <img src={`/portraits/${photo.file}`} alt="" width={px} height={px} className="h-full w-full object-cover" loading="lazy" />
      </span>
    );
  }

  const seed = hash(person.id ?? person.name);
  const background = `color-mix(in oklab, ${ring} 16%, var(--color-card))`;
  const clothes = `color-mix(in oklab, ${ring} 75%, #000)`;
  return (
    <span className={frame} style={{ width: px, height: px }} aria-hidden="true">
      <svg viewBox="0 0 64 64" width={px} height={px} className="block">
        <circle cx="32" cy="32" r="32" fill={background} />
        {person.real ? (
          <>
            {/* A monogram in the party's colour (October 28): never a made-up likeness of a real person. */}
            <path d="M14 64c1.5-10 8.5-15.5 18-15.5S48.5 54 50 64z" fill={`color-mix(in oklab, ${ring} 22%, var(--color-card))`} />
            <text x="32" y="38.5" textAnchor="middle" fontSize="21" fontWeight="700" letterSpacing="-0.5" fill={`color-mix(in oklab, ${ring} 78%, var(--color-foreground))`} className="font-display">{initials}</text>
          </>
        ) : (() => {
          const skin = SKIN[seed % SKIN.length];
          const hair = HAIR[(seed >>> 3) % HAIR.length];
          const style = (seed >>> 6) % HAIRSTYLES.length;
          const glasses = ((seed >>> 9) % 4) === 0;
          const collar = ((seed >>> 11) % 2) === 0;
          return (
            <>
              {style === 3 && HAIRSTYLES[3](hair)}
              <path d="M10 64c1-13 10-20.5 22-20.5S53 51 54 64z" fill={clothes} />
              {collar ? <path d="M26 44.5l6 7 6-7-2.5-1.5h-7z" fill="#F4F1EA" /> : <path d="M27 44l5 4.5 5-4.5z" fill="#F4F1EA" />}
              <rect x="28.5" y="34" width="7" height="10" rx="3" fill={skin} />
              <circle cx="32" cy="27" r="11" fill={skin} />
              {style !== 3 && HAIRSTYLES[style](hair)}
              {style === 3 && <path d="M21 27c0-8 5-12.5 11-12.5S43 19 43 27c-1.5-4-4-6.5-11-6.5S22.5 23 21 27z" fill={hair} />}
              <circle cx="28" cy="28" r="1.1" fill="#2A211C" />
              <circle cx="36" cy="28" r="1.1" fill="#2A211C" />
              <path d="M29 33c1.8 1.2 4.2 1.2 6 0" stroke="#5B3A2A" strokeWidth="1.1" fill="none" strokeLinecap="round" />
              {glasses && <g fill="none" stroke="#2A211C" strokeWidth="1"><circle cx="28" cy="28" r="3" /><circle cx="36" cy="28" r="3" /><path d="M31 28h2" /></g>}
            </>
          );
        })()}
        <circle cx="32" cy="32" r="31" fill="none" stroke={ring} strokeWidth="2.5" />
      </svg>
    </span>
  );
}
