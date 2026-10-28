"use client";

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import type { Party } from '@/lib/types/enums';
import { PARTY_COLORS } from '@/lib/types/enums';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { ContinuePanel } from '@/components/saves/ContinuePanel';
import { LanguageSwitcher } from '@/components/common/LanguageSwitcher';
import { MajorityHemicycle, type HemicycleParty } from '@/components/landing/MajorityHemicycle';
import { ELECTION_2025 } from '@/lib/game-data/election-2025';
import { ThemeSwitch } from '@/components/ThemeSwitch';
import { AiSettingsButton } from '@/components/settings/AiSettings';
import { Mark } from '@/components/common/Mark';

interface LandingPageProps {
  /** Starts a game as the chosen party (Level 5). */
  onStartGame: (party: Party) => void;
  /** The second way in: one idea, played through the full world (vision Section 10). */
  onStartIdea?: () => void;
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

/** The parties a player can lead, in the order of the invitation: the guided way in first. */
const CHOICES: Party[] = ['SPD', 'CDU', 'GRUNE', 'LINKE', 'AFD'];
/** Who forms a government on election day 2025: the Union leads, the SPD is invited. */
const FORMS_GOVERNMENT = new Set<Party>(['SPD', 'CDU']);

const STEPS = ['read', 'move', 'majority', 'consequences'] as const;
const FACTS = ['parliament', 'process', 'money', 'households', 'actors', 'assumptions'] as const;

/**
 * The first screen: what the game is, in the time it takes to put a coalition
 * together. Its centre is the 2025 Bundestag, in which visitors try to reach a
 * majority; below, how a month plays and what the world computes.
 */
export const LandingPage: React.FC<LandingPageProps> = ({ onStartGame, onStartIdea }) => {
  const t = useTranslations('LandingPage');
  const [party, setParty] = useState<Party>('SPD');
  const start = () => onStartGame(party);
  const startLabel = FORMS_GOVERNMENT.has(party) ? t('start') : t('startOpposition');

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
          <AiSettingsButton />
          <LanguageSwitcher />
        </nav>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-16 pt-6 sm:px-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-14 lg:pb-24 lg:pt-12">
          <div className="min-w-0">
            <h1 className="font-display text-[clamp(3.25rem,13vw,6rem)] font-semibold leading-[0.92] tracking-[-0.04em] lg:text-[min(7.4vw,5.75rem)]">{t('name')}</h1>
            <p className="mt-6 max-w-xl text-xl leading-snug sm:text-2xl">{t('lead')}</p>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-muted-foreground">{t('sub')}</p>
            <fieldset className="mt-8 max-w-xl">
              <legend className="mb-2 text-sm font-semibold">{t('partyLabel')}</legend>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t('partyLabel')}>
                {CHOICES.map(choice => (
                  <button key={choice} type="button" role="radio" aria-checked={party === choice} onClick={() => setParty(choice)}
                    className={cn('flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-primary',
                      party === choice ? 'border-foreground bg-foreground text-background' : 'border-border bg-card hover:border-foreground/40')}>
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: PARTY_COLORS[choice] }} aria-hidden="true" />
                    {t(`parties.${choice}.name`)}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-sm text-muted-foreground" aria-live="polite">{t(`parties.${party}.situation`)}</p>
            </fieldset>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button size="lg" className="h-12 px-7 text-base" onClick={start}>{startLabel}</Button>
              {onStartIdea && <Button size="lg" variant="outline" className="h-12 px-6 text-base" onClick={onStartIdea}>{t('idea')}</Button>}
            </div>
            <p className="mt-4 text-sm text-muted-foreground">{onStartIdea ? `${t('ideaHint')} ` : ''}{t('reassure')}</p>
            <ContinuePanel />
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
            <Button size="lg" className="h-12 shrink-0 px-7 text-base" onClick={start}>{t('closingCta')}</Button>
          </div>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto max-w-6xl px-4 py-8 text-xs leading-relaxed text-muted-foreground sm:px-6">{t('footer')}</div>
      </footer>
    </div>
  );
};
