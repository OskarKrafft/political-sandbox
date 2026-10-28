"use client";

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { savesAvailable, type SaveMeta } from '@/lib/saves/library';
import { listGames, loadSave } from '@/lib/saves/session';
import { SavesDialog } from './SavesDialog';

/**
 * On the landing page, the games of this browser (October 28: save games):
 * the latest to continue at once, all of them in the library.
 */
export function ContinuePanel() {
  const t = useTranslations('LandingPage');
  const [games, setGames] = useState<SaveMeta[]>([]);
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!savesAvailable()) return;
    let live = true;
    listGames().then(list => { if (live) setGames(list); }).catch(() => undefined);
    return () => { live = false; };
  }, [open]);
  if (!games.length) return null;
  const latest = games[0];
  return (
    <div role="region" aria-label={t('continueTitle')} className="mt-8 max-w-xl rounded-2xl border border-border bg-card p-4">
      <p className="text-sm font-semibold">{t('continueTitle')}</p>
      <p className="mt-1 text-sm">{latest.name}</p>
      <p className="text-xs text-muted-foreground">{latest.month} · {latest.term}. {t('term')} · {latest.role}{latest.poll === null ? '' : ` · ${latest.poll.toLocaleString('de-DE', { maximumFractionDigits: 1 })} %`}</p>
      {failed && <p role="alert" className="mt-1 text-xs text-destructive">{t('continueFailed')}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <Button onClick={() => void loadSave(latest.id).then(ok => setFailed(!ok))}>{t('continue')}</Button>
        <Button variant="outline" onClick={() => setOpen(true)}>{t('allSaves', { count: games.length })}</Button>
      </div>
      <SavesDialog open={open} onOpenChange={setOpen} inGame={false} />
    </div>
  );
}
