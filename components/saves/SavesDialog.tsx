"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { Download, FolderOpen, Trash2, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useGameStore } from '@/lib/store/gameStore';
import {
  deleteGame, deleteSave, describeState, libraryKept, listSaves, newSaveId, putSave, readSave, readSaveFile, saveFileName, saveFileText, savesAvailable,
  type SaveMeta,
} from '@/lib/saves/library';
import { flushAutosave, gameName, loadSave, setSavePoint } from '@/lib/saves/session';
import { SCHEMA_VERSION } from '@/lib/store/gameStore';
import { cn } from '@/lib/utils';

const when = (ms: number) => new Date(ms).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' });
const pct = (value: number | null) => (value === null ? '' : ` · ${value.toLocaleString('de-DE', { maximumFractionDigits: 1 })} %`);

/** One line of the library: what the save is, where the game stands, and what can be done with it. */
function SaveRow({ save, onLoad, onDelete, loadLabel }: { save: SaveMeta; onLoad: () => void; onDelete?: () => void; loadLabel: string }) {
  const [confirm, setConfirm] = useState(false);
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-border bg-background px-3 py-2" aria-label={`Spielstand: ${save.name}`}>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{save.name}</p>
        <p className="text-xs text-muted-foreground">
          {save.month} · {save.term}. Legislatur · {save.role}{pct(save.poll)}{save.goals.total ? ` · Ziele ${save.goals.reached}/${save.goals.total}` : ''} · gespeichert {when(save.updatedAt)}
        </p>
      </div>
      {confirm ? (
        <span className="flex items-center gap-1.5 text-xs">
          Wirklich löschen?
          <Button size="sm" variant="destructive" onClick={onDelete}>Löschen</Button>
          <Button size="sm" variant="ghost" onClick={() => setConfirm(false)}>Nein</Button>
        </span>
      ) : (
        <span className="flex items-center gap-1">
          <Button size="sm" variant="outline" onClick={onLoad}>{loadLabel}</Button>
          {onDelete && <Button size="icon" variant="ghost" className="h-8 w-8" aria-label={`${save.name} löschen`} onClick={() => setConfirm(true)}><Trash2 className="h-4 w-4" /></Button>}
        </span>
      )}
    </li>
  );
}

/**
 * "Spielstände" (October 28: save games): the game in play with its save
 * points, the other games in this browser, and files to take a game along.
 * Nothing is lost by loading: the game in play is saved first.
 */
export function SavesDialog({ open, onOpenChange, inGame }: { open: boolean; onOpenChange: (open: boolean) => void; inGame: boolean }) {
  const state = useGameStore(store => store.state);
  const [saves, setSaves] = useState<SaveMeta[] | null>(null);
  const [message, setMessage] = useState<{ tone: 'error' | 'info'; text: string } | null>(null);
  const [name, setName] = useState('');
  const [kept, setKept] = useState<boolean | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const available = savesAvailable();

  const refresh = useCallback((): Promise<void> => {
    if (!available) return Promise.resolve();
    return (inGame ? flushAutosave() : Promise.resolve()).then(listSaves).then(setSaves)
      .catch(error => setMessage({ tone: 'error', text: `Die Spielstände ließen sich nicht lesen: ${(error as Error).message}` }));
  }, [available, inGame]);
  useEffect(() => { if (open) { void refresh(); void libraryKept().then(setKept); } }, [open, refresh]);
  const change = (next: boolean) => { if (!next) setMessage(null); onOpenChange(next); };

  const current = inGame && state.gameStarted ? state.gameId : undefined;
  const points = (saves ?? []).filter(save => save.kind === 'manual' && save.gameId === current);
  const games = (saves ?? []).filter(save => save.kind === 'auto' && save.gameId !== current);

  const load = async (id: string) => {
    const ok = await loadSave(id).catch(() => false);
    if (ok) change(false);
    else setMessage({ tone: 'error', text: 'Dieser Spielstand ließ sich nicht laden.' });
  };
  const remove = async (save: SaveMeta) => {
    await (save.kind === 'auto' ? deleteGame(save.gameId) : deleteSave(save.id));
    await refresh();
  };
  const savePoint = async () => {
    const saved = await setSavePoint(name || `${describeState(state).month}`);
    if (saved) { setName(''); setMessage({ tone: 'info', text: `Speicherpunkt „${saved.name}“ gesetzt.` }); await refresh(); }
    // A save point is worth keeping: ask the browser not to clear the library when the disk runs full.
    if (saved && !kept) setKept(await libraryKept(true));
  };
  const exportGame = async () => {
    await flushAutosave();
    const save = current ? await readSave(current) : null;
    if (!save) { setMessage({ tone: 'error', text: 'Das Spiel ist noch nicht gespeichert.' }); return; }
    const blob = new Blob([saveFileText(save.meta, save.payload)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = saveFileName(save.meta);
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const importGame = async (chosen: File) => {
    const parsed = readSaveFile(await chosen.text());
    if ('error' in parsed) { setMessage({ tone: 'error', text: parsed.error }); return; }
    // An imported game becomes a game of its own in this browser, beside any copy already here.
    const gameId = newSaveId();
    const imported = { ...parsed.file.state, gameId };
    const now = Date.now();
    const meta: SaveMeta = { id: gameId, gameId, kind: 'auto', name: `Importiert: ${parsed.file.meta.name}`, ...describeState(imported), schemaVersion: SCHEMA_VERSION, createdAt: now, updatedAt: now };
    await putSave(meta, { state: imported, ...(parsed.file.narration ? { narration: parsed.file.narration } : {}) });
    await load(gameId);
  };

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><FolderOpen className="h-5 w-5" aria-hidden="true" />Spielstände</DialogTitle>
          <DialogDescription>
            Jedes Spiel speichert sich nach jeder Änderung von selbst. Speicherpunkte halten einen Stand fest, zu dem Sie zurückkehren können; beim Laden bleibt das laufende Spiel erhalten.
          </DialogDescription>
        </DialogHeader>

        {!available && <p className="text-sm text-warning">Dieser Browser speichert keine Spielstände (etwa im privaten Modus). Das laufende Spiel bleibt bis zum Schließen erhalten.</p>}
        {message && <p role={message.tone === 'error' ? 'alert' : 'status'} className={cn('text-sm', message.tone === 'error' ? 'text-destructive' : 'text-muted-foreground')}>{message.text}</p>}

        {current && (
          <section aria-label="Dieses Spiel" className="space-y-2">
            <h3 className="text-sm font-semibold">Dieses Spiel</h3>
            <p className="text-xs text-muted-foreground">{gameName(state)} · {describeState(state).month} · automatisch gespeichert</p>
            <form className="flex gap-2" onSubmit={event => { event.preventDefault(); void savePoint(); }}>
              <input value={name} onChange={event => setName(event.target.value)} placeholder={`Name, z. B. „${describeState(state).month} – vor der Abstimmung“`} aria-label="Name des Speicherpunkts"
                className="min-w-0 flex-1 rounded-md border border-input bg-background px-2.5 py-1.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
              <Button type="submit" size="sm">Speicherpunkt setzen</Button>
            </form>
            {points.length > 0 && <ul className="space-y-1.5">{points.map(save => (
              <SaveRow key={save.id} save={save} loadLabel="Zurückkehren" onLoad={() => void load(save.id)} onDelete={() => void remove(save)} />
            ))}</ul>}
          </section>
        )}

        <section aria-label="Spiele in diesem Browser" className="space-y-2">
          <h3 className="text-sm font-semibold">{current ? 'Andere Spiele in diesem Browser' : 'Spiele in diesem Browser'}</h3>
          {saves === null && available ? <p className="text-xs text-muted-foreground">Lädt …</p>
            : games.length === 0 ? <p className="text-xs text-muted-foreground">Noch keine {current ? 'anderen ' : ''}Spiele gespeichert.</p>
              : <ul className="space-y-1.5">{games.map(save => (
                <SaveRow key={save.id} save={save} loadLabel="Weiterspielen" onLoad={() => void load(save.id)} onDelete={() => void remove(save)} />
              ))}</ul>}
        </section>

        <section aria-label="Als Datei" className="space-y-2 border-t border-border pt-3">
          <h3 className="text-sm font-semibold">Als Datei</h3>
          <p className="text-xs text-muted-foreground">
            Spielstände liegen nur in diesem Browser{kept === true ? ', und der Browser hält sie dauerhaft' : kept === false ? '; der Browser darf sie bei vollem Speicher löschen – wichtige Spiele also als Datei sichern' : ''}. Auf ein anderes Gerät – oder zu jemandem, der sich ein Spiel ansehen soll – nehmen Sie es als Datei mit.
          </p>
          <div className="flex flex-wrap gap-2">
            {current && <Button size="sm" variant="outline" className="gap-1.5" onClick={() => void exportGame()}><Download className="h-4 w-4" aria-hidden="true" />Dieses Spiel exportieren</Button>}
            <Button size="sm" variant="outline" className="gap-1.5" onClick={() => file.current?.click()} disabled={!available}><Upload className="h-4 w-4" aria-hidden="true" />Spielstand aus Datei laden</Button>
            <input ref={file} type="file" accept=".json,application/json" className="hidden" aria-label="Spielstand-Datei"
              onChange={event => { const chosen = event.target.files?.[0]; event.target.value = ''; if (chosen) void importGame(chosen); }} />
          </div>
        </section>
      </DialogContent>
    </Dialog>
  );
}
