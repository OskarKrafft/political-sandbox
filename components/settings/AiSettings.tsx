"use client";

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Cpu, KeyRound, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AI_ROLES, EFFORTS, WAIT_CHOICES, reasoningModel, type AiRoleInfo, type Effort, type ModelList } from '@/lib/modules/ai-settings';
import type { ModelCheck } from '@/lib/modules/model-status';
import { useAiSettings } from '@/lib/store/aiSettings';
import { resetGameMasterAvailability, testModelConnection } from '@/lib/game-master-client';
import { cn } from '@/lib/utils';

const EFFORT_WORD: Record<Effort | '', string> = { '': 'Standard', minimal: 'minimal', low: 'gering', medium: 'mittel', high: 'hoch' };
const CUSTOM = '__custom__';

/** One role: which model, how hard it thinks, and a test of the choice. */
function RoleRow({ role, list }: { role: AiRoleInfo; list: ModelList | null }) {
  const choice = useAiSettings(state => state.roles[role.id]) ?? { model: '', effort: '' as const };
  const setRole = useAiSettings(state => state.setRole);
  const [check, setCheck] = useState<ModelCheck | 'running' | null>(null);
  const known = role.kind === 'speech' ? list?.speech ?? [] : list?.chat ?? [];
  const fallback = role.kind === 'speech' ? list?.defaults.transcribe : list?.defaults.model;
  const [custom, setCustom] = useState(false);
  const effective = choice.model || fallback || '';
  const thinks = role.kind === 'chat' && (!effective || reasoningModel(effective));
  const test = async () => {
    setCheck('running');
    setCheck(await testModelConnection(fetch, role.id));
  };
  return (
    <section aria-label={role.label} className="space-y-2.5 rounded-xl border border-border bg-card p-4">
      <div>
        <h3 className="font-semibold">{role.label}</h3>
        <p className="text-xs text-muted-foreground">{role.does}</p>
        {role.id === 'gm' && !choice.model && list?.defaults.ideas && <p className="mt-1 text-xs text-muted-foreground">Beim Standard liest {list.defaults.ideas} deine Ideen und entwirft neue Regeln; alles andere macht {list.defaults.model}.</p>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <select aria-label={`Modell: ${role.label}`} value={custom ? CUSTOM : choice.model}
          onChange={event => {
            if (event.target.value === CUSTOM) { setCustom(true); return; }
            setCustom(false);
            setRole(role.id, { model: event.target.value });
            setCheck(null);
          }}
          className="min-w-0 flex-1 rounded-md border border-input bg-background px-2.5 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <option value="">Standard des Servers{fallback ? ` (${fallback})` : ''}</option>
          {known.map(model => <option key={model} value={model}>{model}</option>)}
          {choice.model && !known.includes(choice.model) && <option value={choice.model}>{choice.model}</option>}
          <option value={CUSTOM}>Anderes Modell …</option>
        </select>
        {custom && (
          <input aria-label={`Modellname: ${role.label}`} value={choice.model} placeholder={role.kind === 'speech' ? 'z. B. gpt-4o-transcribe' : 'z. B. gpt-5'}
            onChange={event => { setRole(role.id, { model: event.target.value }); setCheck(null); }}
            className="min-w-0 flex-1 rounded-md border border-input bg-background px-2.5 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
        )}
        {role.kind === 'chat' && (
          <Button size="sm" variant="outline" onClick={() => void test()} disabled={check === 'running'} className="gap-1.5">
            {check === 'running' && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}Testen
          </Button>
        )}
      </div>
      {role.kind === 'chat' && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-muted-foreground">Denkaufwand</span>
          <div role="radiogroup" aria-label={`Denkaufwand: ${role.label}`} className="inline-flex rounded-lg bg-muted/60 p-0.5">
            {(['', ...EFFORTS] as (Effort | '')[]).map(effort => (
              <button key={effort || 'default'} type="button" role="radio" aria-checked={choice.effort === effort} disabled={!thinks}
                onClick={() => { setRole(role.id, { effort }); setCheck(null); }}
                className={cn('rounded-md px-2 py-1 disabled:opacity-40', choice.effort === effort && 'bg-card font-semibold shadow-sm')}>{EFFORT_WORD[effort]}</button>
            ))}
          </div>
          <span className="text-muted-foreground">{thinks ? (choice.effort === 'high' || choice.effort === 'medium' ? 'gründlicher, aber langsamer und teurer' : 'schnell; „mittel“ und „hoch“ denken gründlicher') : 'Dieses Modell denkt nicht vorab nach.'}</span>
        </div>
      )}
      {check && check !== 'running' && (
        <p role="status" className={cn('text-xs', check.ok ? 'text-success' : 'text-destructive')}>
          {check.ok
            ? `Verbunden: ${check.model}${check.effort ? `, Denkaufwand ${EFFORT_WORD[check.effort as Effort] ?? check.effort}` : ''} – Antwort nach ${((check.ms ?? 0) / 1000).toLocaleString('de-DE', { maximumFractionDigits: 1 })} s.${
              // A model may refuse an effort (a newer one "minimal"); the game then asks without it, and says so here.
              thinks && choice.effort && check.effort !== choice.effort ? ` Den Denkaufwand „${EFFORT_WORD[choice.effort]}“ nimmt dieses Modell nicht an; es denkt nach eigenem Maß.` : ''}`
            : check.message ?? 'Die Verbindung gelang nicht.'}
        </p>
      )}
    </section>
  );
}

/** A deployed game's AI answers only on devices its owner unlocked: the code is typed once per browser. */
function Unlock({ onUnlocked }: { onUnlocked: () => void }) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!code.trim() || busy) return;
    setBusy(true);
    setProblem(null);
    try {
      const response = await fetch('/api/ai-access', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }) });
      const data = await response.json() as { ok?: boolean; message?: string };
      if (data.ok) { resetGameMasterAvailability(); onUnlocked(); } else setProblem(data.message ?? 'Das hat nicht geklappt.');
    } catch {
      setProblem('Der Spielserver ist nicht erreichbar.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} aria-label="KI freischalten" className="space-y-2.5 rounded-xl border border-border bg-card p-4">
      <h3 className="flex items-center gap-2 font-semibold"><KeyRound className="h-4 w-4" aria-hidden="true" />KI auf diesem Gerät freischalten</h3>
      <p className="text-xs text-muted-foreground">Die KI ist hier nur mit Zugangscode an. Ohne ihn spielt das Spiel nach seinen eigenen Regeln. Der Code gilt für diesen Browser, bis er sich ändert.</p>
      <div className="flex flex-wrap items-center gap-2">
        <input type="password" autoComplete="current-password" aria-label="Zugangscode" value={code} onChange={event => setCode(event.target.value)}
          className="min-w-0 flex-1 rounded-md border border-input bg-background px-2.5 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm" />
        <Button type="submit" size="sm" disabled={!code.trim() || busy} className="gap-1.5">{busy && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}Freischalten</Button>
      </div>
      {problem && <p role="alert" className="text-xs text-destructive">{problem}</p>}
    </form>
  );
}

/**
 * "KI-Einstellungen" (owner, October 28): which model does which job in the
 * background — the Game Master, the narrator and the headlines, the press
 * office, the goals, the voice notes —, how hard it thinks and how long it may
 * take. Kept in this browser; a test makes one tiny call with the choice.
 */
export function AiSettingsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [list, setList] = useState<ModelList | null>(null);
  const waitMinutes = useAiSettings(state => state.waitMinutes);
  const setWaitMinutes = useAiSettings(state => state.setWaitMinutes);
  const reset = useAiSettings(state => state.reset);
  const load = useCallback(() => { fetch('/api/models').then(response => response.json()).then((data: ModelList) => setList(data)).catch(() => undefined); }, []);
  useEffect(() => {
    if (open) load();
  }, [open, load]);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] grid-cols-[minmax(0,1fr)] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Cpu className="h-5 w-5" aria-hidden="true" />KI-Einstellungen</DialogTitle>
          <DialogDescription>
            Welche Modelle im Hintergrund arbeiten. Alle nutzen den OpenAI-Schlüssel des Servers; die Wahl gilt in diesem Browser für jedes Spiel. Was ein Modell schon geantwortet hat, steht im Spiel und wird beim Nachspielen nicht neu erfragt.
          </DialogDescription>
        </DialogHeader>

        {list?.reason === 'locked' && <Unlock onUnlocked={load} />}
        {list?.reason === 'no_code' && <p className="rounded-lg bg-warning/10 px-3 py-2 text-sm text-warning">{list.message}</p>}
        {list && !list.available && !list.reason && <p className="rounded-lg bg-warning/10 px-3 py-2 text-sm text-warning">Kein Schlüssel eingerichtet (<code>OPENAI_API_KEY</code>): Ohne KI spielt das Spiel nach seinen eigenen Regeln. Deine Wahl wird trotzdem gemerkt.</p>}
        {list?.error && <p className="rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">Die Liste der Modelle ließ sich nicht laden ({list.error}). Jedes Modell lässt sich unter „Anderes Modell …“ eintragen.</p>}

        <div className="space-y-3">
          {AI_ROLES.map(role => <RoleRow key={role.id} role={role} list={list} />)}
        </div>

        <section aria-label="Wartezeit" className="space-y-2 rounded-xl border border-border bg-card p-4">
          <h3 className="font-semibold">Wie lange die KI antworten darf</h3>
          <div role="radiogroup" aria-label="Wartezeit" className="inline-flex rounded-lg bg-muted/60 p-0.5 text-sm">
            {WAIT_CHOICES.map(minutes => (
              <button key={minutes} type="button" role="radio" aria-checked={waitMinutes === minutes} onClick={() => setWaitMinutes(minutes)}
                className={cn('rounded-md px-3 py-1', waitMinutes === minutes && 'bg-card font-semibold shadow-sm')}>{minutes} Min.</button>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">Gründlich denkende Modelle brauchen länger. Das Spiel wartet nur am Monatsende auf Antworten, die schon unterwegs sind – und dort kannst du jederzeit „Nicht länger warten“ wählen; dann entscheiden für diesen Monat die Regeln.</p>
        </section>

        <div className="flex items-center justify-between gap-3">
          <Button variant="ghost" size="sm" onClick={reset}>Alles auf Standard</Button>
          <Button onClick={() => onOpenChange(false)}>Fertig</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** A button that opens the AI settings (cockpit header, landing page, Game Master). */
export function AiSettingsButton({ variant = 'icon', className }: { variant?: 'icon' | 'link'; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {variant === 'icon'
        ? <Button variant="ghost" size="icon" className={cn('rounded-lg', className)} onClick={() => setOpen(true)} title="KI-Einstellungen: Modelle, Denkaufwand, Wartezeit" aria-label="KI-Einstellungen"><Cpu className="h-4 w-4" /></Button>
        : <button type="button" onClick={() => setOpen(true)} className={cn('inline-flex items-center gap-1 text-xs font-medium text-primary underline-offset-2 hover:underline', className)}><Cpu className="h-3.5 w-3.5" aria-hidden="true" />Modelle wählen</button>}
      <AiSettingsDialog open={open} onOpenChange={setOpen} />
    </>
  );
}
