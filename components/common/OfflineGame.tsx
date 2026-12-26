'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Download, Smartphone } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

type InstallPrompt = Event & { prompt(): Promise<unknown> };
type InstallState = {
  status: 'preparing' | 'ready' | 'unavailable';
  installed: boolean;
  install?: () => void;
};
const Installation = createContext<InstallState | null>(null);

// The game can launch straight into a saved campaign, bypassing the landing page.
export function OfflineGame({ children }: { children: ReactNode }) {
  const [state, setState] = useState<InstallState | null>(null);
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !window.isSecureContext || !('serviceWorker' in navigator)) return;
    let live = true;
    const standalone = window.matchMedia('(display-mode: standalone)').matches
      || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    const change = (patch: Partial<InstallState>) => {
      if (live) setState(old => ({ installed: standalone, status: 'preparing', ...old, ...patch }));
    };
    const installed = () => change({ installed: true, install: undefined });
    const offer = (event: Event) => {
      event.preventDefault();
      change({ install: () => {
        change({ install: undefined });
        void (event as InstallPrompt).prompt().catch(() => { /* Manual instructions stay visible. */ });
      } });
    };
    window.addEventListener('beforeinstallprompt', offer);
    window.addEventListener('appinstalled', installed);

    async function prepare() {
      change({});
      try {
        const registration = await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' });
        const worker = registration.installing;
        if (!registration.active && worker) {
          const check = () => {
            if (worker.state === 'redundant') change({ status: 'unavailable' });
          };
          worker.addEventListener('statechange', check);
          check();
        }
        await navigator.serviceWorker.ready;
        change({ status: 'ready' });
      } catch {
        change({ status: navigator.serviceWorker.controller ? 'ready' : 'unavailable' });
      }
    }
    void prepare();
    window.addEventListener('online', prepare);
    return () => {
      live = false;
      window.removeEventListener('beforeinstallprompt', offer);
      window.removeEventListener('appinstalled', installed);
      window.removeEventListener('online', prepare);
    };
  }, []);
  return <Installation.Provider value={state}>{children}</Installation.Provider>;
}

export function InstallGame() {
  const state = useContext(Installation);
  const t = useTranslations('MobileApp');
  if (!state) return null;
  const title = state.installed ? t('offline') : t('install');
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button type="button" className="inline-flex min-h-10 min-w-10 flex-col items-center justify-center rounded-md text-sm font-semibold hover:bg-foreground/10 lg:flex-row lg:gap-2" aria-label={title} title={title}>
          <Smartphone size={18} aria-hidden="true" />
          <span className="text-[10px] leading-none lg:hidden">App</span>
          <span className="hidden lg:inline">{title}</span>
        </button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-xl max-[380px]:gap-3 max-[380px]:p-4">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{t('summary')}</DialogDescription>
        </DialogHeader>
        {!state.installed && <>
          {state.install && <Button onClick={state.install}><Download aria-hidden="true" />{t('install')}</Button>}
          <div className="space-y-3 text-sm leading-relaxed">
            <p><strong>iPhone · Safari</strong><br />{t('apple')}</p>
            <p><strong>Android · Chrome</strong><br />{t('android')}</p>
          </div>
        </>}
        <div className="rounded-lg bg-muted p-3 text-sm leading-relaxed">
          <p role="status" className="font-semibold">{t(state.status)}</p>
          <p>{t('network')}</p>
        </div>
        <p className="text-sm leading-relaxed text-muted-foreground">{t('saves')}</p>
      </DialogContent>
    </Dialog>
  );
}
