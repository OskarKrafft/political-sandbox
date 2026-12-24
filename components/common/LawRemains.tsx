"use client";

/**
 * What became of a law and what is different today because of it (L10, T6). The rule's fate comes from the record; the
 * comparison runs the game again without the law in the engine worker, so it is asked, not shown at once. A view: every
 * number comes from `remains.ts`. What voters credit the player with is another question and stands in „Deine Bilanz“.
 */

import { useState } from 'react';
import type { World } from '@/lib/types/world';
import type { Remaining, RuleFate, WhatRemains } from '@/lib/game-engine/remains';
import { remainsFor } from '@/lib/advisers-client';
import { monthLabel } from '@/lib/game-engine/world/fiscal';
import { Button } from '@/components/ui/button';

export const FATE_WORDS: Record<RuleFate['state'], string> = { stands: 'steht', changed: 'verändert', undone: 'zurückgenommen' };

const thousands = (value: number) => Math.round(value).toLocaleString('de-DE');
const euros = (value: number) => `${value > 0 ? '+' : value < 0 ? '−' : ''}${Math.abs(Math.round(value)).toLocaleString('de-DE')} €`;

/** Where a rule of the law stands: "Mindestlohn 15 → 12,82 €/h: zurückgenommen von CDU/CSU, März 2031". */
export function fateText(world: World, fate: RuleFate): string {
  if (fate.state === 'stands') return 'steht unverändert';
  const by = fate.by === world.actors[world.meta.player]?.displayName ? 'dich' : fate.by;
  return `${FATE_WORDS[fate.state]}${by ? ` durch ${by}` : ''}${fate.round !== undefined ? `, ${monthLabel(world, fate.round - 1)}` : ''}`;
}

/** One difference in words: what is, and what would be without the law. */
function lineOf(entry: Remaining): { today: string; without: string } {
  switch (entry.unit) {
    case 'homes': return { today: `${thousands(entry.today)} Tsd. Mietwohnungen`, without: `${thousands(entry.without)} Tsd.` };
    case 'members': return { today: `${thousands(entry.today)} Tsd. Mitglieder`, without: `${thousands(entry.without)} Tsd.` };
    case 'euros': return { today: `${euros(entry.today)} im Monat seit Beginn`, without: euros(entry.without) };
    case 'yesno': return { today: entry.today ? 'hätte heute eine Mehrheit' : 'hätte heute keine Mehrheit', without: entry.without ? 'mit Mehrheit' : 'ohne Mehrheit' };
  }
}

const FIELDS: Record<Remaining['field'], string> = { control: 'Wem was gehört', organisation: 'Wer organisiert ist', life: 'Was Haushalten bleibt', majority: 'Was mehrheitsfähig ist' };

export function LawRemains({ world, law }: { world: World; law: string }) {
  const [answer, setAnswer] = useState<WhatRemains | null | 'asked' | undefined>(undefined);
  const ask = async () => {
    setAnswer('asked');
    setAnswer(await remainsFor(world, law));
  };
  if (answer === undefined) return <Button size="sm" variant="outline" onClick={() => void ask()}>Und ohne dieses Gesetz?</Button>;
  if (answer === 'asked') return <p role="status" className="text-sm text-muted-foreground">Rechnet das Spiel ohne dieses Gesetz noch einmal …</p>;
  if (!answer) return <p role="status" className="text-sm text-muted-foreground">Für dieses Gesetz lässt sich kein Vergleich rechnen.</p>;
  const fields = (Object.keys(FIELDS) as Remaining['field'][]).map(field => ({ field, entries: answer.remaining.filter(entry => entry.field === field) })).filter(group => group.entries.length);
  return (
    <div role="status" className="space-y-3 text-sm">
      {fields.length === 0 && <p>Ohne dieses Gesetz stünden Eigentum, Organisationen, Haushalte und Mehrheiten heute fast genauso da.</p>}
      {fields.map(({ field, entries }) => (
        <div key={field}>
          <p className="text-xs font-semibold text-muted-foreground">{FIELDS[field]}</p>
          <ul className="mt-1 space-y-1">
            {entries.map(entry => {
              const line = lineOf(entry);
              return <li key={entry.label}><span className="font-medium">{entry.label}</span>: {line.today} <span className="text-muted-foreground">(ohne das Gesetz: {line.without})</span></li>;
            })}
          </ul>
        </div>
      ))}
      {answer.otherwise.length > 0 && (
        <p className="text-muted-foreground">Auch anderes wäre anders ausgegangen: {answer.otherwise.map(entry => `„${entry.title}“ wäre ${entry.enacted ? 'nicht beschlossen worden' : 'beschlossen worden'}`).join(', ')}. Das steckt im Vergleich mit drin.</p>
      )}
      <p className="text-xs text-muted-foreground">Ein zweiter Spielverlauf, kein Beweis: Ohne das Gesetz hätten auch die anderen anders entschieden.</p>
    </div>
  );
}
