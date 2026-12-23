"use client";

/**
 * A reaction is tried before it is made: who speaks, and how sharp. The outlets walk to where the statement would take
 * them; it is said only with „Abschicken“.
 */

import type { InterviewAnswer, PersonId } from '@/lib/types/world';
import type { Responder, StatementLine } from '@/lib/game-engine/press-screen';
import { Portrait } from '@/components/people/Portrait';
import { Segmented } from '@/components/shell/primitives';
import { cn } from '@/lib/utils';

export interface Trial { person: PersonId; line: InterviewAnswer['line'] }

const STEP: Record<InterviewAnswer['line'], string> = { bridge: 'Brücke', course: 'Kurs', sharpen: 'Zuspitzen' };

export function Reaction({ party, voices, lines, trial, onTry, onSend, waiting }: {
  party: string;
  voices: Responder[];
  lines: StatementLine[];
  trial: Trial | null;
  onTry: (trial: Trial | null) => void;
  onSend: () => void;
  /** Why nobody can speak now (a decision of the month waits). */
  waiting: string | null;
}) {
  const line = lines.find(entry => entry.line === trial?.line);
  return (
    <div>
      <h3 className="text-sm font-semibold">Wer antwortet?</h3>
      {waiting && <p className="mt-1 text-xs text-warning">{waiting}</p>}
      <div className="mt-2 grid grid-cols-2 gap-2">
        {voices.map((voice, index) => {
          const on = trial?.person === voice.person.id, blocked = waiting ?? voice.blocked;
          return (
            <button key={voice.person.id} type="button" disabled={!!blocked} aria-pressed={on} aria-label={`${voice.person.name}, ${voice.role}${voice.blocked ? `: ${voice.blocked}` : ''}`}
              onClick={() => onTry(on ? null : { person: voice.person.id, line: index === 0 ? 'course' : lines.some(entry => entry.line === 'bridge') ? 'bridge' : 'course' })}
              className={cn('flex min-w-0 items-center gap-2.5 rounded-xl border p-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50', on ? 'border-primary bg-primary/10' : 'border-border hover:border-primary/50')}>
              <Portrait person={{ ...voice.person, party }} size="md" />
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold">{voice.person.name.split(' ').at(-1)}</span>
                <span className="line-clamp-2 hyphens-auto text-xs leading-tight text-muted-foreground [overflow-wrap:anywhere]">{voice.blocked && !waiting ? voice.blocked : voice.role}</span>
              </span>
            </button>
          );
        })}
      </div>
      {trial && line && (
        <div className="tab-in mt-3 space-y-3">
          <Segmented className="flex [&>button]:min-h-11 [&>button]:flex-1" label="Tonfall" value={trial.line} onChange={next => onTry({ ...trial, line: next })} options={lines.map(entry => ({ value: entry.line, label: entry.line === 'course' && entry.title.startsWith('Zum Gesetz') ? 'Gesetz' : STEP[entry.line] }))} />
          <p className="min-h-[3.2rem] font-serif text-lg leading-snug">„{line.quote}“</p>
          {line.hints.length > 0 && <p className="text-xs text-muted-foreground">{line.hints.join(' · ')}</p>}
          <div className="flex gap-2">
            <button type="button" onClick={onSend} className="min-h-11 flex-1 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">Abschicken</button>
            <button type="button" onClick={() => onTry(null)} className="min-h-11 rounded-lg border border-input px-4 text-sm font-semibold hover:bg-foreground/5 focus-visible:outline-2 focus-visible:outline-primary">Zurück</button>
          </div>
        </div>
      )}
    </div>
  );
}
