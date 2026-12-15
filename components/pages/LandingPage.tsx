"use client";

import { useState } from 'react';
import { ScenePhoto } from '@/components/common/ScenePhoto';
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
import { ArrowRight, Hammer } from 'lucide-react';
import type { WorldChange } from '@/lib/types/world';
import { IDEA_EXAMPLES } from '@/lib/game-data/idea-examples';
import { gameMasterAvailable } from '@/lib/game-master-client';
import { DailyCard } from '@/components/idea/DailyCard';
import { Accent, Eyebrow } from '@/components/shell/primitives';
import { CollectionCard } from '@/components/landing/CollectionCard';
import { WedgeCard } from '@/components/idea/WedgeCard';
import type { WedgeChallenge } from '@/lib/game-engine/wedge-daily';
import type { DailyChallenge } from '@/lib/game-engine/daily';

interface LandingPageProps {
  /** Starts a game as the chosen party (Level 5). */
  onStartGame: (party: Party) => void;
  /**
   * The main way in (owner, December 3, 2026: the idea as the entrance): one
   * idea in the player's words, played through the full world (vision Section 10).
   * Without text it opens the idea mode's own field.
   */
  onStartIdea?: (text?: string, preset?: WorldChange[]) => void;
  /** Starts the day's challenge in the idea mode. */
  onStartDaily?: (challenge: DailyChallenge) => void;
  onStartWedge?: (challenge: WedgeChallenge) => void;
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
export const LandingPage: React.FC<LandingPageProps> = ({ onStartGame, onStartIdea, onStartDaily, onStartWedge }) => {
  const t = useTranslations('LandingPage');
  const [party, setParty] = useState<Party>('SPD');
  const start = () => onStartGame(party);
  const startLabel = FORMS_GOVERNMENT.has(party) ? t('start') : t('startOpposition');

  return (
    <div className="relative isolate min-h-screen bg-background text-foreground">
      {/* The plenary hall behind the first screen (concept art board 1): dimmed, fading into the page. */}
      {onStartIdea && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[820px] overflow-hidden">
          <ScenePhoto scene="bundestag-plenum" tone="backdrop" priority className="opacity-70" />
          <div className="absolute inset-0 bg-gradient-to-b from-background/20 via-background/45 to-background" />
          <div className="absolute inset-0 bg-gradient-to-r from-background/85 via-background/45 to-background/10" />
        </div>
      )}
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
        <span className="flex items-center gap-2.5 font-sans text-[17px] font-bold tracking-tight">
          <Mark className="h-[26px] w-10" />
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
        {/* The idea first: what the player would change, in their own words (owner's ballot, December 3, 2026). */}
        {onStartIdea && <IdeaHero onStartIdea={onStartIdea} onStartDaily={onStartDaily} onStartWedge={onStartWedge} />}

        <section id="partei" aria-labelledby="campaign-title" className={cn('scroll-mt-6 mx-auto grid max-w-6xl items-center gap-10 px-4 pb-16 sm:px-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-14 lg:pb-24', onStartIdea ? 'border-t border-border pt-14 lg:pt-20' : 'pt-6 lg:pt-12')}>
          <div className="min-w-0">
            {onStartIdea
              ? <h2 id="campaign-title" className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">{t('campaignTitle')}</h2>
              : <h1 id="campaign-title" className="font-display text-[clamp(3.25rem,13vw,6rem)] font-semibold leading-[0.92] tracking-[-0.04em] lg:text-[min(7.4vw,5.75rem)]">{t('name')}</h1>}
            <p className="mt-4 max-w-xl text-lg leading-snug sm:text-xl">{t('lead')}</p>
            <p className="mt-3 max-w-xl text-base leading-relaxed text-muted-foreground">{t('sub')}</p>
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
              <Button size="lg" className="h-12 px-7 text-base" variant={onStartIdea ? 'outline' : 'default'} onClick={start}>{startLabel}</Button>
            </div>
            <p className="mt-4 text-sm text-muted-foreground">{t('reassure')}</p>
            <ContinuePanel />
            <CollectionCard />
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

const PATH = ['coalition', 'parliament', 'states', 'public', 'outcome'] as const;

/**
 * The first screen: one question, a field and examples. The idea is played
 * through the same world as the campaign (vision Section 10); the path on the
 * right shows what it will meet on the way.
 */
function IdeaHero({ onStartIdea, onStartDaily, onStartWedge }: { onStartIdea: (text?: string, preset?: WorldChange[]) => void; onStartDaily?: (challenge: DailyChallenge) => void; onStartWedge?: (challenge: WedgeChallenge) => void }) {
  const t = useTranslations('LandingPage');
  const [text, setText] = useState('');
  const withModel = gameMasterAvailable();
  const examples = IDEA_EXAMPLES.filter(example => withModel || !example.needsModel);
  const submit = () => { const words = text.trim(); if (words) onStartIdea(words); };
  return (
    <section aria-labelledby="idea-title" className="mx-auto grid max-w-6xl gap-10 px-4 pb-16 pt-6 sm:px-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)] lg:gap-14 lg:pb-20 lg:pt-12">
      <div className="min-w-0">
        <Eyebrow>{t('ideaEyebrow')}</Eyebrow>
        <h1 id="idea-title" className="mt-3 font-serif text-[clamp(2.6rem,8vw,4.6rem)] leading-[1.0] tracking-[-0.02em]">{t('ideaTitle')} <Accent>{t('ideaTitleAccent')}</Accent></h1>
        <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">{t('ideaLead')}</p>
        <form className="mt-8 max-w-2xl" onSubmit={event => { event.preventDefault(); submit(); }}>
          <label htmlFor="idea-text" className="sr-only">{t('ideaLabel')}</label>
          <div className="flex flex-col gap-3 rounded-2xl border border-input bg-card p-2 focus-within:border-primary sm:flex-row sm:items-center">
            <textarea id="idea-text" value={text} onChange={event => setText(event.target.value)} rows={1}
              onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); submit(); } }}
              placeholder={t('ideaPlaceholder')}
              className="min-h-[3rem] flex-1 resize-none bg-transparent px-3 py-3 text-base leading-snug outline-none placeholder:text-muted-foreground sm:text-lg" />
            <Button type="submit" size="lg" className="h-12 gap-2 px-6 text-base" disabled={!text.trim()}>
              {t('ideaSubmit')}<ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </form>
        <div className="mt-3 flex max-w-2xl flex-wrap items-center gap-2">
          <p className="text-sm text-muted-foreground">{t('ideaExamples')}</p>
          <ul className="contents">
            {examples.map(example => (
              <li key={example.label}>
                <button type="button" onClick={() => onStartIdea(example.text, example.changes.length ? example.changes : undefined)}
                  className="flex items-center gap-1.5 rounded-full border border-input px-3 py-1 text-[13px] transition-colors hover:border-foreground/50 focus-visible:outline-2 focus-visible:outline-primary">
                  {example.needsModel && <Hammer className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />}{example.label}
                </button>
              </li>
            ))}
          </ul>
        </div>
        {(onStartDaily || onStartWedge) && (
          <div className="mt-8 grid max-w-2xl gap-3 sm:grid-cols-2">
            {onStartDaily && <DailyCard onStart={onStartDaily} />}
            {onStartWedge && <WedgeCard onStart={onStartWedge} />}
          </div>
        )}
        <a href="#partei" className="mt-8 inline-flex min-h-11 items-center gap-2 rounded-xl border border-input px-4 py-2 text-sm font-semibold transition-colors hover:border-foreground/60 focus-visible:outline-2 focus-visible:outline-primary">
          {t('campaignJump')}<span aria-hidden="true">↓</span>
        </a>
      </div>
      <div role="region" aria-labelledby="path-title" className="min-w-0 self-center rounded-[28px] border border-border bg-card-elevated p-6 sm:p-8">
        <h2 id="path-title" className="font-serif text-xl">{t('pathTitle')}</h2>
        <ol className="relative mt-5 space-y-5">
          <span className="absolute bottom-3 left-[7px] top-3 w-px bg-border" aria-hidden="true" />
          {PATH.map((step, index) => (
            <li key={step} className="relative flex gap-4">
              <span className={cn('relative mt-1 h-[15px] w-[15px] shrink-0 rounded-full border-2', index === PATH.length - 1 ? 'border-primary bg-primary' : 'border-foreground/70 bg-background')} aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-semibold leading-tight">{t(`path.${step}.title`)}</p>
                <p className="mt-0.5 text-sm leading-snug text-muted-foreground">{t(`path.${step}.text`)}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
