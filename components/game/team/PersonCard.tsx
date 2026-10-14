"use client";

import type { Person, PersonDefinition, Skill } from '@/lib/types/world';
import { SKILL_LABELS, SKILLS, skillLevel } from '@/lib/game-engine/world/people-core';
import { formatSkill, grown, personMood } from '@/lib/game-engine/team';
import { useDetailLevel } from '@/lib/store/uiPreferences';
import { cn } from '@/lib/utils';
import { ToneIcon } from '../ReportList';

const WINGS: Record<string, string> = { jusos: 'Jusos', seeheimer: 'Seeheimer Kreis', parlamentarische_linke: 'Parlamentarische Linke' };

export const wingLabel = (wing?: string) => (wing ? WINGS[wing] ?? wing : null);

/** Ring colours by party (literal classes, so the stylesheet keeps them). */
const RINGS: Record<string, string> = {
  SPD: 'ring-party-spd/70', CDU: 'ring-party-cdu/70', GRUNE: 'ring-party-greens/70', LINKE: 'ring-party-linke/70',
  AFD: 'ring-party-afd/70', BSW: 'ring-party-bsw/70', FDP: 'ring-party-fdp/70', SSW: 'ring-party-ssw/70',
};

/** Initials in a ring in the party's colour; a dashed ring marks a fictional person. */
export function Monogram({ person, size = 'md' }: { person: Pick<Person, 'name' | 'real'> & { party?: string }; size?: 'sm' | 'md' | 'lg' }) {
  const initials = person.name.split(' ').map(part => part[0]).filter(Boolean).slice(0, 2).join('');
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full bg-card font-display font-semibold text-foreground ring-2 ring-offset-2 ring-offset-background',
        RINGS[person.party ?? 'SPD'] ?? RINGS.SPD,
        !person.real && 'outline-dashed outline-1 outline-muted-foreground outline-offset-4',
        size === 'sm' ? 'h-8 w-8 text-xs' : size === 'lg' ? 'h-14 w-14 text-lg' : 'h-10 w-10 text-sm',
      )}
    >
      {initials}
    </span>
  );
}

/** A skill as five pips (four points each) with its word; experts also see the number. */
export function SkillMeter({ skill, value, initial }: { skill: Skill; value: number; initial?: number }) {
  const level = useDetailLevel();
  // Pips follow the words: schwach 1–2, solide 3, stark 4, herausragend 5.
  const filled = value >= 16 ? 5 : value >= 12 ? 4 : value >= 8 ? 3 : value >= 4 ? 2 : 1;
  const delta = initial !== undefined ? value - initial : 0;
  return (
    <div className="flex items-center gap-2 text-xs">
      <span className="w-24 shrink-0 text-muted-foreground">{SKILL_LABELS[skill]}</span>
      <span className="flex gap-0.5" role="img" aria-label={`${SKILL_LABELS[skill]}: ${skillLevel(value)} (${formatSkill(value)} von 20)`}>
        {Array.from({ length: 5 }, (_, index) => (
          <span key={index} className={cn('h-2 w-3.5 rounded-[2px]', index < filled ? 'bg-foreground/80' : 'bg-foreground/10')} />
        ))}
      </span>
      <span className="font-medium">{skillLevel(value)}</span>
      {level === 'expert' && <span className="tabular-nums text-muted-foreground">{formatSkill(value)}</span>}
      {delta >= 0.5 && <span className="tabular-nums text-success" aria-label={`seit Spielbeginn um ${formatSkill(delta)} gewachsen`}>+{formatSkill(delta)}</span>}
    </div>
  );
}

/**
 * A politician as a card (vision 4.1: profiles with only the few numbers that
 * matter). The abilities are game estimates; for real people the card shows
 * their office at the start, never invented private matters.
 */
export function PersonCard({ person, role, compact = false, className, beliefs, children }: {
  person: Person | (PersonDefinition & Partial<Pick<Person, 'satisfaction' | 'monthsInOffice' | 'initialSkills'>>);
  /** The office now, or a note such as "ohne Amt". */
  role?: string;
  compact?: boolean;
  className?: string;
  /** Where the person stands apart from their wing, and where that estimate comes from (G29). */
  beliefs?: { lines: string[]; source: string };
  children?: React.ReactNode;
}) {
  const mood = person.satisfaction !== undefined ? personMood({ satisfaction: person.satisfaction }) : null;
  const wing = wingLabel(person.wing);
  const growth = 'initialSkills' in person && person.initialSkills ? grown(person as Person) : [];
  return (
    <article aria-label={`Person: ${person.name}`} className={cn('rounded-xl border border-border bg-background p-3.5', className)}>
      <div className="flex items-start gap-3">
        <Monogram person={person} />
        <div className="min-w-0 flex-1">
          <p className="font-semibold leading-tight">{person.name}{!person.real && <span className="ml-1.5 rounded bg-muted px-1 py-0.5 text-[10px] font-normal text-muted-foreground align-middle">fiktiv</span>}</p>
          {role && <p className="text-xs text-foreground/80 mt-0.5">{role}</p>}
          <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{person.background}{wing ? ` · steht der ${wing} nahe` : ''}</p>
        </div>
      </div>
      <div className={cn('mt-3 space-y-1', compact && 'hidden sm:block')}>
        {SKILLS.map(skill => <SkillMeter key={skill} skill={skill} value={person.skills[skill]} initial={'initialSkills' in person ? person.initialSkills?.[skill] : undefined} />)}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {mood && <span className="inline-flex items-center gap-1"><ToneIcon tone={mood.tone} className="h-3.5 w-3.5" />{mood.word}</span>}
        <span>Beliebtheit <span className="tabular-nums text-foreground">{Math.round(person.popularity)}</span></span>
        {person.monthsInOffice ? <span>{person.monthsInOffice} {person.monthsInOffice === 1 ? 'Monat' : 'Monate'} im Amt</span> : null}
        {growth.length > 0 && <span className="text-success">entwickelt sich</span>}
      </div>
      {beliefs && beliefs.lines.length > 0 && (
        <p className="mt-2 text-xs text-muted-foreground" aria-label="Überzeugungen">
          <span className="text-foreground/80">Überzeugungen</span> ({beliefs.source}): {beliefs.lines.join('; ')}
        </p>
      )}
      {children}
    </article>
  );
}
