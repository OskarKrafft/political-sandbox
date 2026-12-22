"use client";

/**
 * The app frame (concept art round 5, December 15, 2026): six tabs and a gear. Desktop: a top bar with the logo, the
 * tabs, the own party and the month. Phone: the same tabs as a bottom bar at the thumb, the gear in the top bar. One
 * tab list serves both (so every tab has one accessible name); on a phone it is fixed to the bottom by CSS.
 *
 * Screens mount as <TabsContent value="…"> children. The settings view has no tab: the gear opens it.
 */

import { useEffect, type ComponentType, type ReactNode } from 'react';
import { Activity, BarChart3, CalendarDays, ListChecks, Lock, Newspaper, Settings, Users } from 'lucide-react';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Logo } from '@/components/common/Mark';
import { cn } from '@/lib/utils';

export type ShellTab = 'lage' | 'kalender' | 'vorhaben' | 'analyse' | 'team' | 'presse';
export type ShellView = ShellTab | 'settings';

export const SHELL_TABS: { value: ShellTab; label: string; Icon: ComponentType<{ className?: string }> }[] = [
  { value: 'lage', label: 'Lage', Icon: Activity },
  { value: 'kalender', label: 'Kalender', Icon: CalendarDays },
  { value: 'vorhaben', label: 'Vorhaben', Icon: ListChecks },
  { value: 'analyse', label: 'Analyse', Icon: BarChart3 },
  { value: 'team', label: 'Team', Icon: Users },
  { value: 'presse', label: 'Presse', Icon: Newspaper },
];

export interface TabState {
  /** A count beside the label (open decisions, free assignments). */
  badge?: number | null;
  /** Not yet open in the guided start: shown dimmed with a lock, still reachable. */
  locked?: boolean;
  /** The next step of the guided start points here. */
  next?: boolean;
}

export function AppShell({ view, onView, tabs = {}, party, month, monthShort, actions, home, children, className }: {
  view: ShellView;
  onView: (view: ShellView) => void;
  tabs?: Partial<Record<ShellTab, TabState>>;
  /** The player's party: a small dot in its colour, the only party colour in the frame. */
  party: { name: string; color: string };
  month: string;
  monthShort?: string;
  /** Extra controls left of the gear (e.g. "Nicht länger warten"). */
  actions?: ReactNode;
  /** The logo leads back to the start page; the game stays in the library. */
  home?: { onClick: () => void; label: string; title?: string };
  children: ReactNode;
  className?: string;
}) {
  const settings = view === 'settings';
  // The poster look takes the own party's colour (prototype, lib/look.ts).
  useEffect(() => { document.documentElement.style.setProperty('--own', party.color); document.documentElement.dataset.own = party.name; }, [party.color, party.name]);
  return (
    <Tabs value={view} onValueChange={value => onView(value as ShellView)} className={cn('min-h-screen bg-background text-foreground', className)}>
      <header data-slot="shell-bar" className="sticky top-0 z-50 border-b border-border bg-background">
        <div className="mx-auto flex h-[52px] w-full max-w-[1440px] items-center gap-4 px-4 md:h-[60px] md:px-8">
          {home ? (
            <button type="button" onClick={home.onClick} aria-label={home.label} title={home.title ?? home.label}
              className="shrink-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <Logo className="hidden md:inline-flex" />
              <Logo compact className="md:hidden" />
            </button>
          ) : (
            <>
              <Logo className="hidden md:inline-flex" />
              <Logo compact className="md:hidden" />
            </>
          )}
          <TabsList data-slot="tabbar" aria-label="Bereiche" data-tour="areas"
            className={cn(
              'h-auto rounded-none bg-transparent p-0',
              // Phone: a bottom bar at the thumb.
              'fixed inset-x-0 bottom-0 z-50 grid grid-cols-6 border-t border-border bg-[#0C1014] pb-[env(safe-area-inset-bottom)] [[data-theme=light]_&]:bg-card',
              // Desktop: tabs in the top bar.
              'md:static md:ml-8 md:flex md:h-full md:items-stretch md:gap-0.5 md:border-0 md:bg-transparent md:pb-0 md:[[data-theme=light]_&]:bg-transparent',
            )}>
            {SHELL_TABS.map(({ value, label, Icon }) => {
              const state = tabs[value] ?? {};
              return (
                <TabsTrigger key={value} value={value} data-tour={state.next ? 'next-tab' : undefined}
                  className={cn(
                    'group relative flex flex-col items-center justify-center gap-1 rounded-none border-0 bg-transparent px-1 py-2 text-[10px] font-medium text-muted-foreground shadow-none',
                    'data-[state=active]:bg-transparent data-[state=active]:text-primary data-[state=active]:shadow-none',
                    'before:absolute before:inset-x-[22%] before:-top-px before:h-0.5 before:rounded before:bg-primary before:opacity-0 data-[state=active]:before:opacity-100',
                    'md:flex-row md:gap-[7px] md:px-3 md:py-0 md:text-[13px] md:text-muted-foreground md:hover:text-foreground md:data-[state=active]:text-foreground',
                    'md:before:hidden md:after:absolute md:after:inset-x-3 md:after:-bottom-px md:after:h-0.5 md:after:rounded md:after:bg-primary md:after:opacity-0 md:data-[state=active]:after:opacity-100',
                    state.locked && 'text-muted-foreground',
                    state.next && 'md:rounded-lg md:ring-2 md:ring-primary/60 md:ring-inset',
                  )}>
                  <Icon className="h-[19px] w-[19px] md:h-[15px] md:w-[15px]" aria-hidden="true" />
                  <span>{label}</span>
                  {state.locked && <Lock className="hidden h-[11px] w-[11px] md:inline" aria-hidden="true" />}
                  {state.badge ? <span aria-hidden="true" title={`${state.badge} offen`} className="absolute right-[18%] top-1 min-w-4 rounded-full bg-primary/20 px-1 text-[10px] font-semibold tabular-nums text-primary md:static md:ml-0.5">{state.badge}</span> : null}
                  {state.next && <span aria-hidden="true" className="absolute right-[30%] top-1.5 h-1.5 w-1.5 rounded-full bg-primary md:right-1 md:top-4" />}
                </TabsTrigger>
              );
            })}
          </TabsList>
          <div className="ml-auto flex items-center gap-3 text-[12.5px] text-muted-foreground">
            {actions}
            <span className="flex items-center gap-1.5"><i aria-hidden="true" className="inline-block h-[7px] w-[7px] rounded-full" style={{ background: party.color }} /><b className="font-semibold text-foreground">{party.name}</b></span>
            <span aria-hidden="true" className="hidden h-4 w-px bg-input md:block" />
            <span className="hidden md:inline">{month}</span>
            <span className="md:hidden">{monthShort ?? month}</span>
            <button type="button" onClick={() => onView(settings ? 'lage' : 'settings')} aria-pressed={settings} aria-label="Einstellungen" title="Einstellungen"
              className={cn('inline-flex items-center gap-1.5 rounded-lg p-1.5 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                settings && 'bg-primary/15 px-2.5 text-primary hover:text-primary')}>
              <Settings className="h-4 w-4" aria-hidden="true" />
              {settings && <span className="hidden text-[12.5px] font-semibold md:inline">Einstellungen</span>}
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1440px] px-4 pb-24 pt-5 md:px-8 md:pb-10 md:pt-7">
        {children}
      </main>
    </Tabs>
  );
}
