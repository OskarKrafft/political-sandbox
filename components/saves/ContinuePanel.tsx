"use client";

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Play } from 'lucide-react';
import { savesAvailable, type SaveMeta } from '@/lib/saves/library';
import { listGames, loadSave } from '@/lib/saves/session';
import { PARTY_COLORS } from '@/lib/types/enums';
import { SavesDialog } from './SavesDialog';

/**
 * On the start page, the game in progress as a strip above everything else ("Weiterspielen"): one tap continues the
 * latest game; the library holds all of them. Absent before the first game.
 */
export function ContinuePanel() {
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
  if (!games?.length) return null;
  const latest = games[0];
  const colour = (PARTY_COLORS as Record<string, string>)[latest.party] ?? 'var(--color-muted-foreground)';
  return (
    <div role="region" aria-label={t('continueTitle')} className="start-ink mb-4 bg-background text-foreground">
      <div className="mx-auto flex w-full max-w-7xl items-center gap-4 px-4 sm:px-8">
        <button type="button" onClick={() => void loadSave(latest.id).then(ok => setFailed(!ok))} aria-label={`${t('continue')}: ${latest.name}`}
          className="flex min-h-14 min-w-0 flex-1 items-center gap-3 py-2 text-left focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-foreground">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground"><Play className="ml-0.5 h-4 w-4 fill-current" aria-hidden="true" /></span>
          <span className="min-w-0">
            <span className="block text-base font-extrabold leading-tight">{t('continue')}</span>
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground"><span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: colour }} aria-hidden="true" /><span className="truncate">
              {latest.month} · {latest.term}. {t('term')} · {latest.role}{latest.poll === null ? '' : ` · ${latest.poll.toLocaleString('de-DE', { maximumFractionDigits: 1 })} %`} · {latest.name}
            </span></span>
          </span>
        </button>
        {games.length > 1 && (
          <button type="button" onClick={() => setOpen(true)} className="min-h-11 shrink-0 text-xs font-semibold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-foreground">
            {t('allSaves', { count: games.length })}
          </button>
        )}
      </div>
      {failed && <p role="alert" className="px-4 pb-2 text-sm sm:px-8">{t('continueFailed')}</p>}
      <SavesDialog open={open} onOpenChange={setOpen} inGame={false} />
    </div>
  );
}


/** Also reachable on a fresh phone, before there is a game to continue. */
export function OpenSaves() {
  const t = useTranslations('LandingPage');
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="mt-4 min-h-11 text-sm font-bold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2" onClick={() => setOpen(true)}>
        {t('openSaves')}
      </button>
      {open && <SavesDialog open onOpenChange={setOpen} inGame={false} />}
    </>
  );
}
