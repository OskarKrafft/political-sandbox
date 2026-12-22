"use client";

import { GlossaryText } from '@/components/game/GlossaryText';
import { withoutNumbers } from '@/lib/text/model-numbers';

import { useId, useState } from 'react';
import type { LandBloc, LandView } from '@/lib/game-engine/laender-view';
import { GERMANY_VIEWBOX, LAND_SHAPES } from '@/lib/game-data/geo/laender';
import { PARTY_COLORS, partyDisplayName } from '@/lib/types/enums';
import { cn } from '@/lib/utils';

export type MapMode = 'government' | 'bloc' | 'vote' | 'result';

const VOTE_WORD = { yes: 'Ja', no: 'Nein', abstain: 'Enthaltung' } as const;
const BLOC_WORD: Record<LandBloc, string> = { coalition: 'nur Koalitionsparteien', mixed: 'Koalitionspartei mit anderen', opposition: 'ohne Koalitionsparteien' };

const partyColor = (party: string) => (PARTY_COLORS as Record<string, string>)[party] ?? 'var(--color-muted-foreground)';
const governmentWords = (land: LandView) => land.landNames.join(', ');

function fillOf(land: LandView | undefined, mode: MapMode, pattern: string): string {
  if (!land) return 'var(--color-muted)';
  if (mode === 'result') return land.result ? partyColor(land.result.party) : 'var(--color-muted)';
  if (mode === 'vote') return land.vote === 'yes' ? 'var(--color-ja)' : land.vote === 'no' ? 'var(--color-nein)' : land.vote === 'abstain' ? `url(#${pattern}-abstain)` : 'var(--color-muted)';
  // Gold, the majority's colour: the votes the coalition can count on (not the Ja blue of a vote).
  if (mode === 'bloc') return land.bloc === 'coalition' ? 'var(--color-majority)' : land.bloc === 'mixed' ? `url(#${pattern}-mixed)` : 'var(--color-muted)';
  return `color-mix(in oklab, ${partyColor(land.lead)} 70%, var(--color-card))`;
}

/** What a Land says in words: name, votes, government, and the vote with its reason. */
export function landSentence(land: LandView, mode: MapMode): string {
  if (mode === 'result') return `${land.name}: ${land.result ? `${land.result.label} vorn` : 'kein Ergebnis'}`;
  const base = `${land.name}: ${land.votes} Stimmen, ${governmentWords(land)}`;
  if (mode === 'vote') return `${base} – ${land.vote ? VOTE_WORD[land.vote] : 'keine Stimme'}${land.reason ? ` (${withoutNumbers(land.reason)})` : ''}`;
  if (mode === 'bloc') return `${base} – ${BLOC_WORD[land.bloc]}`;
  return base;
}

/**
 * The map of Germany (design system: maps as the third view of the world):
 * the sixteen Länder by government, by their place in the Bundesrat's
 * arithmetic, by their vote on a bill, or on election night by the party
 * that led there. Each Land can be focused or hovered
 * for its government, votes and reason; the same reads as a list for screen
 * readers. Presentation only: the votes come from the world.
 */
export function GermanyMap({ lands, mode, label, numbers = true, className, legend = true }: {
  lands: LandView[];
  mode: MapMode;
  /** The map's accessible name ("Bundesrat: Gesetz …"). */
  label: string;
  /** The Bundesrat votes on each Land. */
  numbers?: boolean;
  legend?: boolean;
  className?: string;
}) {
  const id = useId().replace(/:/g, '');
  const [active, setActive] = useState<string | null>(null);
  const byId = new Map(lands.map(land => [land.id, land]));
  const shown = active ? byId.get(active) : undefined;
  const ordered = LAND_SHAPES.filter(shape => byId.has(shape.id));

  return (
    <figure className={cn('space-y-2', className)}>
      <svg viewBox={`0 0 ${GERMANY_VIEWBOX.width} ${GERMANY_VIEWBOX.height}`} role="group" aria-label={label} className="mx-auto block h-auto w-full max-w-[340px] overflow-visible">
        <defs>
          <pattern id={`${id}-mixed`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="6" height="6" fill="var(--color-muted)" />
            <rect width="3" height="6" fill="color-mix(in oklab, var(--color-majority) 60%, var(--color-card))" />
          </pattern>
          <pattern id={`${id}-abstain`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="6" height="6" fill="var(--color-card)" />
            <rect width="1.5" height="6" fill="var(--color-border)" />
          </pattern>
        </defs>
        {ordered.map(shape => {
          const land = byId.get(shape.id)!;
          return (
            <path
              key={shape.id}
              d={shape.d}
              fill={fillOf(land, mode, id)}
              fillRule="evenodd"
              stroke="var(--color-card)"
              strokeWidth={active === shape.id ? 2.5 : 1}
              className="cursor-pointer outline-none transition-[stroke-width] focus-visible:stroke-[var(--color-foreground)]"
              style={active === shape.id ? { stroke: 'var(--color-foreground)' } : undefined}
              tabIndex={0}
              role="img"
              aria-label={landSentence(land, mode)}
              onMouseEnter={() => setActive(shape.id)}
              onMouseLeave={() => setActive(current => (current === shape.id ? null : current))}
              onFocus={() => setActive(shape.id)}
              onBlur={() => setActive(current => (current === shape.id ? null : current))}
            />
          );
        })}
        {numbers && ordered.map(shape => {
          const land = byId.get(shape.id)!;
          const at = shape.callout ?? shape.label;
          const dark = mode === 'vote' && (land.vote === 'yes' || land.vote === 'no');
          return (
            <g key={`label-${shape.id}`} aria-hidden="true" className="pointer-events-none">
              {shape.callout && <line x1={shape.label.x} y1={shape.label.y} x2={at.x} y2={at.y} stroke="var(--color-foreground)" strokeWidth={0.8} />}
              {(shape.callout || !dark) && <circle cx={at.x} cy={at.y} r={8} fill="var(--color-card)" stroke={shape.callout ? 'var(--color-foreground)' : 'none'} strokeWidth={0.8} />}
              <text x={at.x} y={at.y + 3.2} textAnchor="middle" fontSize={9.5} fontWeight={700} fill={!shape.callout && dark ? 'var(--color-primary-foreground)' : 'var(--color-foreground)'} className="font-numeric">{land.votes}</text>
            </g>
          );
        })}
      </svg>
      <figcaption className="min-h-[2.5rem] text-xs" aria-live="polite">
        {shown && mode === 'result' ? (
          <span><strong>{shown.name}</strong> · {shown.result ? `${shown.result.label} vorn` : 'kein Ergebnis'}</span>
        ) : shown ? (
          <span><strong>{shown.name}</strong> · {shown.votes} Stimmen · {governmentWords(shown)}{mode === 'vote' && shown.vote && <> · <strong className={shown.vote === 'yes' ? 'text-ja' : shown.vote === 'no' ? 'text-nein' : ''}>{VOTE_WORD[shown.vote]}</strong>{shown.reason && <span className="block text-muted-foreground"><GlossaryText text={shown.reason} /></span>}</>}{mode === 'bloc' && <span className="block text-muted-foreground">{BLOC_WORD[shown.bloc]}</span>}</span>
        ) : legend ? <Legend lands={lands} mode={mode} /> : <span className="text-muted-foreground">Ein Land antippen oder mit Tab wählen.</span>}
      </figcaption>
    </figure>
  );
}

function Legend({ lands, mode }: { lands: LandView[]; mode: MapMode }) {
  const sum = (filter: (land: LandView) => boolean) => lands.filter(filter).reduce((total, land) => total + land.votes, 0);
  const item = (swatch: string, text: string) => (
    <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm border border-border" style={{ background: swatch }} aria-hidden="true" />{text}</span>
  );
  if (mode === 'result') {
    const parties = [...new Set(lands.map(land => land.result?.party).filter((party): party is string => !!party))];
    const count = (party: string) => lands.filter(land => land.result?.party === party).length;
    return <span className="flex flex-wrap gap-x-3 gap-y-1 text-muted-foreground">{parties.sort((a, b) => count(b) - count(a)).map(party => <span key={party}>{item(partyColor(party), `${partyDisplayName(party)} ${count(party)}`)}</span>)}</span>;
  }
  if (mode === 'vote') {
    return <span className="flex flex-wrap gap-x-3 gap-y-1 text-muted-foreground">{item('var(--color-ja)', `Ja ${sum(land => land.vote === 'yes')}`)}{item('var(--color-nein)', `Nein ${sum(land => land.vote === 'no')}`)}{item('var(--color-card)', `Enthaltung ${sum(land => land.vote === 'abstain')}`)}</span>;
  }
  if (mode === 'bloc') {
    return (
      <span className="flex flex-wrap gap-x-3 gap-y-1 text-muted-foreground">
        {item('var(--color-majority)', `Nur Koalition ${sum(land => land.bloc === 'coalition')}`)}
        {item('color-mix(in oklab, var(--color-majority) 60%, var(--color-card))', `Gemischt ${sum(land => land.bloc === 'mixed')}`)}
        {item('var(--color-muted)', `Ohne Koalition ${sum(land => land.bloc === 'opposition')}`)}
      </span>
    );
  }
  const leads = [...new Set(lands.map(land => land.lead))];
  return <span className="flex flex-wrap gap-x-3 gap-y-1 text-muted-foreground">{leads.map(party => <span key={party}>{item(`color-mix(in oklab, ${partyColor(party)} 70%, var(--color-card))`, `${lands.find(land => land.lead === party)?.names[0] ?? partyDisplayName(party)} führt ${lands.filter(land => land.lead === party).length}`)}</span>)}</span>;
}
