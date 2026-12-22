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
import { Logo } from '@/components/common/Mark';
import { useLook } from '@/lib/look';
import { LookHero } from '@/components/look/LookHero';
import { ArrowDown, ArrowRight, Hammer } from 'lucide-react';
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

const FACTS = ['parliament', 'process', 'money', 'households', 'actors', 'assumptions'] as const;

/**
 * The start page (concept art board 1, vision Section 10 "Ways in"): one idea field, then the doors side by side: the
 * game in progress (or, before the first game, the full term), the Mehrheit des Tages and the Keil des Tages. The full
 * term is one tap away from the header. Below: the full term with its party choice, and what the world computes.
 * Nothing here explains how to play (owner, December 16): each door says what it opens.
 */
export const LandingPage: React.FC<LandingPageProps> = ({ onStartGame, onStartIdea, onStartDaily, onStartWedge }) => {
  const t = useTranslations('LandingPage');
  const [party, setParty] = useState<Party>('SPD');
  const look = useLook();
  const start = () => onStartGame(party);

  return (
    <div className="relative isolate min-h-screen bg-background text-foreground">
      {/* The plenary hall behind the first screen (concept art board 1): dimmed, fading into the page. */}
      {onStartIdea && look === 'heute' && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[820px] overflow-hidden">
          <ScenePhoto scene="bundestag-plenum" tone="backdrop" priority className="opacity-70" />
          <div className="absolute inset-0 bg-gradient-to-b from-background/20 via-background/45 to-background" />
          <div className="absolute inset-0 bg-gradient-to-r from-background/85 via-background/45 to-background/10" />
        </div>
      )}
      <header data-slot="start-bar" className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-5 sm:px-6">
        <Logo name={t('name')} />
        <nav className="flex items-center gap-1 sm:gap-3" aria-label={t('navLabel')}>
          <span className="hidden sm:inline-flex"><ThemeSwitch /></span>
          <AiSettingsButton />
          <LanguageSwitcher />
          {onStartIdea && (
            <a href="#partei" aria-label={t('fullGameNav')} className="ml-1 inline-flex min-h-10 items-center rounded-lg border border-foreground/25 bg-background/40 px-3 text-sm font-semibold backdrop-blur transition-colors hover:border-foreground/60 focus-visible:outline-2 focus-visible:outline-primary sm:px-4">
              <span className="sm:hidden">{t('fullGameShort')}</span><span className="hidden sm:inline">{t('fullGameNav')}</span>
            </a>
          )}
        </nav>
      </header>

      <main>
        {/* The idea first: what the player would change, in their own words (owner's ballot, December 3, 2026). */}
        {onStartIdea && <IdeaHero onStartIdea={onStartIdea} onStartDaily={onStartDaily} onStartWedge={onStartWedge} />}

        <section id="partei" aria-labelledby="campaign-title" className={cn('scroll-mt-6 mx-auto grid max-w-6xl items-center gap-10 px-4 pb-16 sm:px-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-14 lg:pb-24', onStartIdea ? 'border-t border-border pt-14 lg:pt-20' : 'pt-6 lg:pt-12')}>
          <div className="min-w-0">
            <Eyebrow>{t('fullGameEyebrow')}</Eyebrow>
            {onStartIdea
              ? <h2 id="campaign-title" className="mt-3 font-serif text-3xl tracking-tight sm:text-4xl">{t('campaignTitle')}</h2>
              : <h1 id="campaign-title" className="mt-3 font-serif text-[clamp(3.25rem,13vw,6rem)] leading-[0.92] tracking-[-0.03em] lg:text-[min(7.4vw,5.75rem)]">{t('name')}</h1>}
            <p className="mt-4 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">{t('sub')}</p>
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
            <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2">
              <Button size="lg" className="h-12 gap-2 px-7 text-base" onClick={start}>{t(`parties.${party}.start`)}<ArrowRight className="h-4 w-4" aria-hidden="true" /></Button>
              <span className="text-sm text-muted-foreground">{t('reassure')}</span>
            </div>
            <CollectionCard />
          </div>

          <div className="min-w-0 rounded-[28px] border border-border bg-card-elevated px-4 pb-6 pt-5 shadow-[0_1px_2px_hsl(220_25%_12%/0.04),0_12px_40px_-12px_hsl(220_25%_12%/0.12)] sm:px-8 sm:pt-7">
            <h2 className="mb-2 text-center text-base font-semibold">{t('tryIt')}</h2>
            <MajorityHemicycle parties={PARTIES} majority={ELECTION_2025.majorityThreshold} initialCoalition={['CDU', 'SPD']} />
          </div>
        </section>

        <section aria-labelledby="model-title" className="border-t border-border">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:py-20">
            <div>
              <h2 id="model-title" className="font-serif text-3xl tracking-tight sm:text-4xl">{t('modelTitle')}</h2>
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
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto max-w-6xl px-4 py-8 text-xs leading-relaxed text-muted-foreground sm:px-6">{t('footer')}</div>
      </footer>
    </div>
  );
};

/** The full term as a door, before the first game: what it is, and a way down to the party choice. */
function FullGameDoor() {
  const t = useTranslations('LandingPage');
  return (
    <a data-slot="door" href="#partei" className="group flex h-full flex-col rounded-2xl border border-border bg-card p-4 text-left transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-safe:hover:-translate-y-0.5">
      <span className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-muted-foreground">{t('fullGameEyebrow')}</span>
      <span className="mt-2 block font-serif text-[1.35rem] leading-tight">{t('fullGameTitle')} <span className="italic text-primary">{t('fullGameTitleAccent')}</span></span>
      <span className="mt-1.5 block flex-1 text-[13px] leading-snug text-muted-foreground">{t('fullGameText')}</span>
      <span className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
        {t('fullGameCta')}<ArrowDown className="h-4 w-4 transition-transform group-hover:translate-y-0.5" aria-hidden="true" />
      </span>
    </a>
  );
}

/** Three examples under the field, as in the concept: enough to show the range, few enough to read at a glance. */
const EXAMPLES_SHOWN = 3;

/**
 * The first screen: one question, a field, three examples, and the doors. The idea is played through the same world
 * as the campaign (vision Section 10).
 */
function IdeaHero({ onStartIdea, onStartDaily, onStartWedge }: { onStartIdea: (text?: string, preset?: WorldChange[]) => void; onStartDaily?: (challenge: DailyChallenge) => void; onStartWedge?: (challenge: WedgeChallenge) => void }) {
  const t = useTranslations('LandingPage');
  const [text, setText] = useState('');
  const withModel = gameMasterAvailable();
  const examples = IDEA_EXAMPLES.filter(example => withModel || !example.needsModel).slice(0, EXAMPLES_SHOWN);
  const look = useLook();
  const submit = () => { const words = text.trim(); if (words) onStartIdea(words); };
  const form = (
        <form className={look === 'heute' ? 'mt-8' : ''} onSubmit={event => { event.preventDefault(); submit(); }}>
          <label htmlFor="idea-text" className="sr-only">{t('ideaLabel')}</label>
          <div data-slot="idea-field" className="flex items-center gap-2 rounded-2xl border border-input bg-card p-2 focus-within:border-primary">
            <input id="idea-text" value={text} onChange={event => setText(event.target.value)} autoComplete="off" enterKeyHint="go"
              placeholder={t('ideaPlaceholder')}
              className="h-12 min-w-0 flex-1 bg-transparent px-3 text-base outline-none placeholder:text-muted-foreground sm:text-lg" />
            <Button type="submit" size="lg" className="h-12 shrink-0 gap-2 px-4 text-base sm:px-6" disabled={!text.trim()} aria-label={t('ideaSubmit')}>
              <span className="hidden sm:inline">{t('ideaSubmit')}</span><ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </form>
  );
  const chips = (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <p className="text-sm text-muted-foreground">{t('ideaExamples')}</p>
          <ul className="contents">
            {examples.map(example => (
              <li key={example.label}>
                <button type="button" onClick={() => onStartIdea(example.text, example.changes.length ? example.changes : undefined)}
                  className="flex items-center gap-1.5 rounded-full border border-input bg-background/40 px-3 py-1 text-[13px] backdrop-blur transition-colors hover:border-foreground/50 focus-visible:outline-2 focus-visible:outline-primary">
                  {example.needsModel && <Hammer className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />}{example.label}
                </button>
              </li>
            ))}
          </ul>
        </div>
  );
  return (
    <section aria-labelledby="idea-title" className="mx-auto max-w-6xl px-4 pb-16 pt-6 sm:px-6 lg:pb-20 lg:pt-14">
      {look !== 'heute' ? <LookHero look={look} form={form} examples={chips} lead={t('ideaLead')} /> : (
      <div className="max-w-2xl">
        <Eyebrow>{t('ideaEyebrow')}</Eyebrow>
        <h1 id="idea-title" className="mt-3 font-serif text-[clamp(2.6rem,8vw,4.6rem)] leading-[1.0] tracking-[-0.02em]">{t('ideaTitle')} <Accent>{t('ideaTitleAccent')}</Accent></h1>
        <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">{t('ideaLead')}</p>
        {form}
        {chips}
      </div>
      )}
      {/* The doors (concept art board 1): the game in progress or the full term, and the two dailies. */}
      <div data-slot="doors" className="mt-12 grid gap-3 sm:grid-cols-2 lg:mt-20 lg:grid-cols-3">
        <ContinuePanel fallback={<FullGameDoor />} />
        {onStartDaily && <DailyCard onStart={onStartDaily} />}
        {onStartWedge && <WedgeCard onStart={onStartWedge} />}
      </div>
    </section>
  );
}
