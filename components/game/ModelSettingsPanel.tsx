"use client";

import { useMemo, useState } from 'react';
import { RotateCcw, Search } from 'lucide-react';
import type { World } from '@/lib/types/world';
import { changedSettings, formatSetting, SETTING_GROUPS, settingDefinitions, type SettingDefinition, type SettingKind } from '@/lib/game-engine/world/settings';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const KIND: Record<SettingKind, string> = {
  disposition: 'Grundhaltung',
  situation: 'Faktor der Lage',
  coefficient: 'Modellkoeffizient',
};

const number = (value: number) => value.toLocaleString('de-DE', { maximumFractionDigits: 4 });

/**
 * Every value the model runs on, for experts (owner, October 2026: everything
 * adjustable and clear). Grouped and searchable; each change applies from the
 * next calculation, is logged like an assumption and marks the game as played
 * with own values. Dispositions, situational factors and technical
 * coefficients are labelled apart; contested assumptions keep their own panel.
 */
export function ModelSettingsPanel({ world, onChange }: { world: World; onChange: (id: string, value: number) => void }) {
  const definitions = useMemo(() => settingDefinitions(world), [world]);
  const changed = useMemo(() => changedSettings(world), [world]);
  const [query, setQuery] = useState('');
  const needle = query.trim().toLowerCase();
  const visible = needle ? definitions.filter(definition => `${definition.actor ?? ''} ${definition.label} ${definition.id}`.toLowerCase().includes(needle)) : definitions;
  return (
    <section aria-label="Modellwerte" className="rounded-2xl border border-border bg-card p-5 space-y-4">
      <div>
        <h2 className="font-display text-lg font-semibold">Modellwerte</h2>
        <p className="text-sm text-muted-foreground mt-1 max-w-3xl">Jeder Wert, mit dem das Weltmodell rechnet. Eine Änderung gilt ab der nächsten Berechnung, steht im Protokoll und lässt sich nachspielen; die Bilanz weist aus, dass die Partie mit eigenen Werten lief. Umstrittene Annahmen stellst du im Dossier „Lage &amp; Akteure“ ein.</p>
      </div>
      {changed.length > 0 && (
        <div className="rounded-lg border border-warning/40 bg-warning/5 p-3" role="status" aria-label="Eigene Werte">
          <p className="text-sm font-medium">{changed.length === 1 ? '1 eigener Wert' : `${changed.length} eigene Werte`}</p>
          <ul className="mt-1 text-xs text-muted-foreground space-y-0.5">{changed.map(definition => <li key={definition.id}>{formatSetting(definition)}</li>)}</ul>
        </div>
      )}
      <label className="relative block max-w-md">
        <span className="sr-only">Modellwerte durchsuchen</span>
        <Search className="absolute left-2.5 top-2.5 w-4 h-4 text-muted-foreground" aria-hidden="true" />
        <input
          type="search"
          className="w-full rounded-md border border-border bg-background py-2 pl-8 pr-3 text-sm"
          placeholder="Suchen, z. B. „Krise“ oder „CDU“"
          value={query}
          onChange={event => setQuery(event.target.value)}
        />
      </label>
      <div className="space-y-2">
        {SETTING_GROUPS.map(group => {
          const entries = visible.filter(definition => definition.group === group.id);
          if (!entries.length) return null;
          const touched = entries.filter(definition => definition.changed).length;
          return (
            <details key={group.id} open={!!needle} className="rounded-lg border border-border bg-background">
              <summary className="cursor-pointer px-4 py-2.5 text-sm font-medium">
                {group.label} <span className="text-muted-foreground font-normal">({entries.length}{touched ? `, ${touched} geändert` : ''})</span>
              </summary>
              <ul className="divide-y divide-border border-t border-border">
                {entries.map(definition => <SettingRow key={definition.id} definition={definition} onChange={onChange} />)}
              </ul>
            </details>
          );
        })}
        {!visible.length && <p className="text-sm text-muted-foreground">Kein Wert passt zur Suche.</p>}
      </div>
    </section>
  );
}

function SettingRow({ definition, onChange }: { definition: SettingDefinition; onChange: (id: string, value: number) => void }) {
  const name = `${definition.actor ? `${definition.actor}: ` : ''}${definition.label}`;
  // Edit locally, commit once: every committed value is a logged input.
  const [draft, setDraft] = useState<string>(String(definition.value));
  const [editing, setEditing] = useState(false);
  const shown = editing ? draft : String(definition.value);
  const edit = (value: string) => { setEditing(true); setDraft(value); };
  const commit = () => {
    if (!editing) return;
    setEditing(false);
    const value = Number(draft);
    if (draft !== '' && Number.isFinite(value) && Math.abs(value - definition.value) > 1e-12) onChange(definition.id, value);
  };
  return (
    <li className="grid gap-2 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
      <div className="min-w-0">
        <p className={cn('text-sm', definition.changed && 'font-medium')}>{name}</p>
        <p className="text-xs text-muted-foreground">{KIND[definition.kind]} · Standard {number(definition.standard)}{definition.changed ? ` · jetzt ${number(definition.value)}` : ''}</p>
      </div>
      <div className="flex items-center gap-2">
        <input
          type="range"
          className="w-36 accent-primary"
          aria-label={name}
          min={definition.min}
          max={definition.max}
          step={definition.step}
          value={shown}
          onChange={event => edit(event.target.value)}
          onPointerUp={commit}
          onKeyUp={commit}
          onBlur={commit}
        />
        <input
          type="number"
          className="w-24 rounded-md border border-border bg-background px-1.5 py-0.5 text-xs tabular-nums"
          aria-label={`${name} (genauer Wert)`}
          min={definition.min}
          max={definition.max}
          step={definition.step}
          value={shown}
          onChange={event => edit(event.target.value)}
          onBlur={commit}
          onKeyDown={event => { if (event.key === 'Enter') commit(); }}
        />
        <Button type="button" variant="ghost" size="icon" className="h-7 w-7" disabled={!definition.changed} aria-label={`${name} zurücksetzen`} onClick={() => onChange(definition.id, definition.standard)}>
          <RotateCcw className="w-3.5 h-3.5" />
        </Button>
      </div>
    </li>
  );
}
