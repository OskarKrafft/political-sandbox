"use client";

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { ArrowRight } from 'lucide-react';
import { savesAvailable, type SaveMeta } from '@/lib/saves/library';
import { listGames, loadSave } from '@/lib/saves/session';
import { PARTY_COLORS } from '@/lib/types/enums';
import { SavesDialog } from './SavesDialog';

/**
 * On the start page, the game in progress as the first of the doors (concept art board 1, "Weiterspielen"): one tap
 * continues the latest game; the library holds all of them. Absent: `fallback` (the full game's door) takes its place.
 */
export function ContinuePanel({ fallback = null }: { fallback?: React.ReactNode }) {
  const t = useTranslations('LandingPage');
  const [games, setGames] = useState<SaveMeta[] | null>(null);
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!savesAvailable()) { const timer = setTimeout(() => setGames([]), 0); return () => clearTimeout(timer); }
    let live = true;
    listGames().then(list => { if (live) setGames(list); }).catch(() => { if (live) setGames([]); });
    return () => { live = false; };
  }, [open]);
  // Until the library is read, the slot keeps its place (no jump from one door to the other).
  if (games === null) return <div aria-hidden="true" className="min-h-[9.5rem] rounded-2xl border border-border bg-card/40" />;
  if (!games.length) return <>{fallback}</>;
  const latest = games[0];
  const colour = (PARTY_COLORS as Record<string, string>)[latest.party] ?? 'var(--color-muted-foreground)';
  return (
    <div role="region" aria-label={t('continueTitle')} className="flex h-full flex-col rounded-2xl border border-border bg-card p-4">
      <p className="flex items-center justify-between gap-3 text-[10.5px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
        <span>{t('continueTitle')}</span>
        {games.length > 1 && (
          <button type="button" onClick={() => setOpen(true)} className="normal-case tracking-normal font-medium hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary">
            {t('allSaves', { count: games.length })}
          </button>
        )}
      </p>
      <button type="button" onClick={() => void loadSave(latest.id).then(ok => setFailed(!ok))} aria-label={`${t('continue')}: ${latest.name}`}
        className="group mt-2 flex flex-1 flex-col text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
        <span className="flex items-center gap-2 text-base font-semibold"><span className="h-2 w-2 rounded-full" style={{ backgroundColor: colour }} aria-hidden="true" />{latest.name}</span>
        <span className="mt-1 block flex-1 text-[13px] leading-snug text-muted-foreground">
          {latest.month} · {latest.term}. {t('term')} · {latest.role}{latest.poll === null ? '' : ` · ${latest.poll.toLocaleString('de-DE', { maximumFractionDigits: 1 })} %`}
        </span>
        <span className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
          {t('continue')}<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </span>
      </button>
      {failed && <p role="alert" className="mt-1 text-xs text-destructive">{t('continueFailed')}</p>}
      <SavesDialog open={open} onOpenChange={setOpen} inGame={false} />
    </div>
  );
}
