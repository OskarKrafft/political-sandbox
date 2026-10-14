"use client";

import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { LanguageSwitcher } from '@/components/common/LanguageSwitcher';
import { MajorityHemicycle, type HemicycleParty } from '@/components/landing/MajorityHemicycle';
import { ELECTION_2025 } from '@/lib/game-data/election-2025';
import { ThemeSwitch } from '@/components/ThemeSwitch';

interface LandingPageProps {
  onStartGame: () => void;
}

// The 2025 Bundestag as it sits, seen from the president's chair: left to right.
const SEATING: { id: string; label: string; color: string }[] = [
  { id: 'LINKE', label: 'Die Linke', color: 'var(--color-party-linke)' },
  { id: 'SPD', label: 'SPD', color: 'var(--color-party-spd)' },
  { id: 'GRUNE', label: 'Grüne', color: 'var(--color-party-greens)' },
  { id: 'SSW', label: 'SSW', color: 'var(--color-party-ssw)' },
  { id: 'CDU', label: 'CDU/CSU', color: 'var(--color-party-cdu)' },
  { id: 'AFD', label: 'AfD', color: 'var(--color-party-afd)' },
];
const PARTIES: HemicycleParty[] = SEATING
  .map(party => ({ ...party, seats: ELECTION_2025.results[party.id]?.seats ?? 0 }))
  .filter(party => party.seats > 0);

const STEPS = ['read', 'move', 'majority', 'consequences'] as const;
const FACTS = ['parliament', 'process', 'money', 'households', 'actors', 'assumptions'] as const;

/** The mark: a chamber with the majority line through its middle. */
function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 18" className={className} aria-hidden="true">
      <path d="M2 17a14 14 0 0 1 28 0" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      <path d="M9 17a7 7 0 0 1 14 0" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" opacity="0.45" />
      <line x1="16" y1="1" x2="16" y2="17" stroke="var(--color-majority)" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

/**
 * The first screen: what the game is, in the time it takes to put a coalition
 * together. Its centre is the 2025 Bundestag, in which visitors try to reach a
 * majority; below, how a month plays and what the world computes.
 */
export const LandingPage: React.FC<LandingPageProps> = ({ onStartGame }) => {
  const t = useTranslations('LandingPage');

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
        <span className="flex items-center gap-2.5 font-display text-lg font-semibold tracking-tight">
          <Mark className="h-5 w-8 text-foreground" />
          {t('name')}
        </span>
        <nav className="flex items-center gap-1 sm:gap-3" aria-label={t('navMonth')}>
          <a href="#monat" className="hidden rounded-md px-2 py-1 text-sm text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary sm:inline">{t('navMonth')}</a>
          <ThemeSwitch />
          <LanguageSwitcher />
        </nav>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-16 pt-6 sm:px-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-14 lg:pb-24 lg:pt-12">
          <div className="min-w-0">
            <h1 className="font-display text-[clamp(3.25rem,13vw,6rem)] font-semibold leading-[0.92] tracking-[-0.04em] lg:text-[min(7.4vw,5.75rem)]">{t('name')}</h1>
            <p className="mt-6 max-w-xl text-xl leading-snug sm:text-2xl">{t('lead')}</p>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-muted-foreground">{t('sub')}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button size="lg" className="h-12 px-7 text-base" onClick={onStartGame}>{t('start')}</Button>
              <Button size="lg" variant="outline" className="h-12 px-6 text-base" asChild>
                <a href="#monat">{t('how')}</a>
              </Button>
            </div>
            <p className="mt-4 text-sm text-muted-foreground">{t('reassure')}</p>
          </div>

          <div className="min-w-0 rounded-[28px] border border-border bg-card-elevated px-4 pb-6 pt-5 shadow-[0_1px_2px_hsl(220_25%_12%/0.04),0_12px_40px_-12px_hsl(220_25%_12%/0.12)] sm:px-8 sm:pt-7">
            <h2 className="mb-2 text-center text-base font-semibold">{t('tryIt')}</h2>
            <MajorityHemicycle parties={PARTIES} majority={ELECTION_2025.majorityThreshold} initialCoalition={['CDU', 'SPD']} />
          </div>
        </section>

        <section id="monat" aria-labelledby="month-title" className="scroll-mt-6 border-t border-border">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
            <h2 id="month-title" className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">{t('monthTitle')}</h2>
            <p className="mt-3 max-w-2xl text-muted-foreground">{t('monthIntro')}</p>
            {/* A real sequence, so it is numbered; the rule connects the steps of one month. */}
            <ol className="relative mt-10 grid gap-8 md:grid-cols-4 md:gap-6">
              <span className="absolute left-4 right-4 top-4 hidden h-px bg-border md:block" aria-hidden="true" />
              {STEPS.map((step, index) => (
                <li key={step} className="relative">
                  <span className="relative flex h-8 w-8 items-center justify-center rounded-full border border-foreground/80 bg-background font-display text-sm font-semibold tabular-nums">{index + 1}</span>
                  <h3 className="mt-4 font-display text-lg font-semibold">{t(`steps.${step}.title`)}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{t(`steps.${step}.text`)}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section aria-labelledby="model-title" className="border-t border-border">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:py-20">
            <div>
              <h2 id="model-title" className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">{t('modelTitle')}</h2>
              <p className="mt-3 max-w-md text-muted-foreground">{t('modelIntro')}</p>
              <p className="mt-6 max-w-md text-sm text-muted-foreground">{t('honest')}</p>
            </div>
            <dl className="grid gap-x-10 gap-y-7 sm:grid-cols-2">
              {FACTS.map(fact => (
                <div key={fact} className="border-l-2 border-foreground/15 pl-4">
                  <dt className="font-semibold">{t(`facts.${fact}.term`)}</dt>
                  <dd className="mt-1 text-sm leading-relaxed text-muted-foreground">{t(`facts.${fact}.text`)}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="border-t border-border">
          <div className="mx-auto flex max-w-6xl flex-col items-start gap-6 px-4 py-16 sm:px-6 md:flex-row md:items-center md:justify-between">
            <p className="max-w-2xl font-display text-2xl font-semibold leading-snug tracking-tight sm:text-3xl">{t('closing')}</p>
            <Button size="lg" className="h-12 shrink-0 px-7 text-base" onClick={onStartGame}>{t('closingCta')}</Button>
          </div>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto max-w-6xl px-4 py-8 text-xs leading-relaxed text-muted-foreground sm:px-6">{t('footer')}</div>
      </footer>
    </div>
  );
};
