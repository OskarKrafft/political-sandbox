"use client";

import { useCallback, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import type { Party } from '@/lib/types/enums';
import type { WorldChange } from '@/lib/types/world';
import type { WedgeChallenge } from '@/lib/game-engine/wedge-daily';
import type { DailyChallenge } from '@/lib/game-engine/daily';
import { ELECTION_2025 } from '@/lib/game-data/election-2025';
import { OPENING_IDEAS, votesNeeded } from '@/lib/game-data/opening-ideas';
import { prepareExample } from '@/lib/idea-prepare';
import { useIdleTask } from '@/hooks/use-idle-steps';
import { useCountUp } from '@/lib/motion';
import { cn } from '@/lib/utils';
import { ContinuePanel, OpenSaves } from '@/components/saves/ContinuePanel';
import { InstallGame } from '@/components/common/OfflineGame';
import { LanguageSwitcher } from '@/components/common/LanguageSwitcher';
import { ThemeSwitch } from '@/components/ThemeSwitch';
import { AiSettingsButton } from '@/components/settings/AiSettings';
import { Logo } from '@/components/common/Mark';
import { DailyCard } from '@/components/idea/DailyCard';
import { WedgeCard } from '@/components/idea/WedgeCard';
import { CollectionCard } from '@/components/landing/CollectionCard';
import { VoteCrowd, type CrowdParty } from '@/components/landing/VoteCrowd';
import { useWalk, WalkSlider } from '@/components/landing/WalkSlider';
import { crowdColumns, type Side } from '@/components/landing/crowd';

interface LandingPageProps {
  /** Starts a game as the chosen party (Level 5). */
  onStartGame: (party: Party) => void;
  /**
   * The main way in (owner, December 3, 2026: the idea as the entrance): one
   * idea in the player's words, played through the full world (vision Section 10).
   */
  onStartIdea?: (text?: string, preset?: WorldChange[]) => void;
  /** Starts the day's challenge in the idea mode. */
  onStartDaily?: (challenge: DailyChallenge) => void;
  onStartWedge?: (challenge: WedgeChallenge) => void;
}

/** The 2025 Bundestag as it sits, seen from the president's chair: left to right. */
const GROUPS: (CrowdParty & { label: string })[] = [
  { id: 'LINKE', label: 'Linke', token: '--color-party-linke' },
  { id: 'SPD', label: 'SPD', token: '--color-party-spd' },
  { id: 'GRUNE', label: 'Grüne', token: '--color-party-greens' },
  { id: 'SSW', label: 'SSW', token: '--color-party-ssw' },
  { id: 'CDU', label: 'CDU/CSU', token: '--color-party-cdu' },
  { id: 'AFD', label: 'AfD', token: '--color-party-afd' },
].map(group => ({ ...group, seats: ELECTION_2025.results[group.id].seats }));
const MEMBERS = ELECTION_2025.totalSeats;

/** The parties a player can lead, in the order of the invitation: the guided way in first. */
const CHOICES: Party[] = ['SPD', 'CDU', 'GRUNE', 'LINKE', 'AFD'];

/**
 * The start page (December 22, 2026, after the owner's "schreit zu sehr: made by claude" and "kreativere und
 * interaktivere Darstellungen"): the first screen plays the game's one question. An idea stands in the field, the visitor
 * calls the vote, the 630 members walk to their side, and back again by hand, and what is missing to the majority is
 * the way into the game. Below: the two
 * dailies as calendar sheets, and the full term as a ballot paper. The page has a ground of its own (the majority's
 * gold, then ink) in both themes; the screens behind it keep theirs.
 */
export const LandingPage: React.FC<LandingPageProps> = ({ onStartGame, onStartIdea, onStartDaily, onStartWedge }) => {
  const t = useTranslations('LandingPage');
  return (
    <div className="start-gold min-h-screen overflow-x-clip bg-background text-foreground">
      <div className="flex min-h-svh flex-col">
        <header className="mx-auto flex w-full max-w-7xl items-center justify-between gap-1 px-4 py-3 max-[360px]:px-2 sm:gap-3 sm:px-8 sm:py-4">
          <Logo name={t('name')} className="max-[414px]:text-base max-[414px]:[&>svg]:hidden" />
          <nav className="flex items-center sm:gap-3" aria-label={t('navLabel')}>
            <span className="hidden sm:inline-flex"><ThemeSwitch /></span>
            <InstallGame />
            <AiSettingsButton />
            <LanguageSwitcher />
            <a href="#partei" aria-label={t('fullGameNav')} className="ml-1 inline-flex min-h-10 items-center border-b-[3px] border-foreground px-1 text-sm font-bold hover:bg-foreground hover:text-background focus-visible:outline-2 focus-visible:outline-foreground">
              <span className="max-[360px]:text-xs sm:hidden">{t('fullGameShort')}</span><span className="hidden sm:inline">{t('fullGameNav')}</span>
            </a>
          </nav>
        </header>
        <ContinuePanel />
        {onStartIdea ? <VoteStage onStartIdea={onStartIdea} /> : <h1 className="start-title px-4 text-6xl">{t('name')}</h1>}
      </div>

      {(onStartDaily || onStartWedge) && (
        <section aria-label={t('today')} className="mx-auto grid max-w-5xl gap-8 px-5 pb-20 pt-12 sm:grid-cols-2 sm:gap-12 sm:px-8 sm:pt-16">
          {onStartDaily && <DailyCard onStart={onStartDaily} />}
          {onStartWedge && <WedgeCard onStart={onStartWedge} />}
        </section>
      )}

      <div className="start-ink bg-background text-foreground">
        <Ballot onStartGame={onStartGame} />
        <footer className="mx-auto max-w-6xl px-5 pb-28 sm:px-8 sm:pb-16">
          <p className="max-w-4xl text-xl font-medium leading-snug sm:text-3xl">{t('model')}</p>
          <p className="mt-5 max-w-3xl text-sm leading-relaxed text-muted-foreground">{t('honest')} {t('footer')}</p>
          <OpenSaves />
        </footer>
      </div>
    </div>
  );
};

/**
 * The first screen: the field with an idea in it, and the Bundestag voting on it. Nothing moves by itself (playtest,
 * December 22: "ändert sich zu schnell und … lässt sich auch nicht mehr umdrehen"): the visitor calls the vote, or
 * pushes the members there and back by hand.
 */
function VoteStage({ onStartIdea }: { onStartIdea: (text?: string, preset?: WorldChange[]) => void }) {
  const t = useTranslations('LandingPage');
  const [at, setAt] = useState(0);
  /** The visitor's own words, once they type; null while a suggestion stands in the field. */
  const [own, setOwn] = useState<string | null>(null);
  const { walk, there, send, push, arrive, onProgress, handle } = useWalk();
  const idea = OPENING_IDEAS[at];
  // While the visitor reads, the engine worker builds the government and starts the idea in the field off this
  // thread: „Hol sie dir“ opens its builder at once, and the vote keeps moving meanwhile (December 23, 2026).
  useIdleTask(useCallback(() => prepareExample(idea.text, idea.changes), [idea]));
  const { tally, needed } = useMemo(() => {
    const sum = (vote: Side) => GROUPS.reduce((acc, group) => acc + (idea.votes[group.id] === vote ? group.seats : 0), 0);
    const sides = { yes: sum('yes'), no: sum('no'), abstain: sum('abstain') };
    return { tally: sides, needed: votesNeeded(idea, sides, MEMBERS) };
  }, [idea]);
  /** Everyone stands on their side: only now the result is told. */
  const counted = own === null && there;
  /** The vote is called and the members are on their way (3 s): the button says so at once, and a second tap brings
   * them there (persona run, December 22, 2026: three of six tapped twice, the first tap seemed to do nothing). */
  const walking = own === null && !there && walk.to === 1 && !walk.byHand;
  const missing = Math.max(0, needed - tally.yes);
  const turn = (step: number) => { setOwn(null); setAt(current => (current + step + OPENING_IDEAS.length) % OPENING_IDEAS.length); };
  const submit = () => {
    if (own === null && !counted) { if (walking) arrive(1); else send(1); }
    else if (own === null) onStartIdea(idea.text, idea.changes);
    else if (own.trim()) onStartIdea(own.trim());
  };
  const columns = crowdColumns(tally);

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col px-4 pb-5 sm:px-8 sm:pb-8 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:grid-rows-[auto_auto_auto_1fr] lg:gap-x-14">
      <h1 className="start-title text-[clamp(2.35rem,10.6vw,3.4rem)] sm:text-7xl lg:pt-4 lg:text-[clamp(3.2rem,5.2vw,4.2rem)]">{t('ideaTitle')} {t('ideaTitleAccent')}</h1>

      <form className="mt-4 sm:mt-6 lg:mt-9" onSubmit={event => { event.preventDefault(); submit(); }}>
        <div className="flex items-stretch border-[3px] border-foreground bg-card has-[input:focus-visible]:outline-3 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-foreground">
          <button type="button" onClick={() => turn(-1)} aria-label={t('vote.previous')} className="grid w-12 max-[360px]:w-10 shrink-0 place-items-center text-card-foreground hover:bg-foreground hover:text-background focus-visible:bg-foreground focus-visible:text-background focus-visible:outline-none"><ArrowLeft className="h-5 w-5" strokeWidth={2.6} aria-hidden="true" /></button>
          <label htmlFor="idea-text" className="sr-only">{t('ideaLabel')}</label>
          {/* One field per suggestion (it slides in), kept while the visitor types: a new field after the first letter lost
              the focus a phone's keyboard holds (persona quick check after PR 112: the typed idea did not go in). */}
          <input id="idea-text" key={idea.id} value={own ?? idea.label} onChange={event => { setOwn(event.target.value); send(0); }}
            onFocus={event => { if (own === null) event.target.select(); }} onBlur={() => { if (own !== null && !own.trim()) setOwn(null); }}
            autoComplete="off" enterKeyHint="go" placeholder={t('ideaPlaceholder')}
            className="start-slide h-13 min-w-0 flex-1 bg-transparent text-center text-base font-bold text-card-foreground max-[380px]:tracking-tight max-[380px]:text-sm max-[340px]:[font-stretch:89%] outline-none placeholder:font-medium placeholder:text-muted-foreground sm:h-15 sm:text-xl" />
          <button type="button" onClick={() => turn(1)} aria-label={t('vote.next')} className="grid w-12 max-[360px]:w-10 shrink-0 place-items-center text-card-foreground hover:bg-foreground hover:text-background focus-visible:bg-foreground focus-visible:text-background focus-visible:outline-none"><ArrowRight className="h-5 w-5" strokeWidth={2.6} aria-hidden="true" /></button>
        </div>
      </form>

      <figure className="mt-3 flex min-h-[17rem] flex-1 flex-col sm:min-h-80 lg:col-start-2 lg:row-span-4 lg:row-start-1 lg:mt-0">
        <div className="relative min-h-0 flex-1">
          <VoteCrowd parties={GROUPS} votes={idea.votes} tally={tally} needed={needed} walk={walk} onProgress={onProgress} className="absolute inset-0 h-full w-full" />
        </div>
        <div className="border-t-[5px] border-foreground">
          <WalkSlider handle={handle} onPush={push} onSend={send} label={t('vote.walk')} seats={t('vote.seats')} vote={t('vote.vote')} className={cn(own !== null && 'invisible')} />
        </div>
        <figcaption>
          <span className="sr-only">{t('vote.picture')}</span>
          {counted ? (
            <div className="grid min-h-[6.8rem] sm:min-h-32" style={{ gridTemplateColumns: columns.map(share => `${share}fr`).join(' ') }}>
              <Camp side="yes" votes={idea.votes} count={tally.yes} narrow={columns.length > 3} />
              <span />
              {columns.length > 3 && <><Camp side="abstain" votes={idea.votes} count={tally.abstain} narrow /><span /></>}
              <Camp side="no" votes={idea.votes} count={tally.no} narrow={columns.length > 3} note={columns.length === 3 && tally.abstain ? t('vote.abstainFew', { count: tally.abstain }) : undefined} />
            </div>
          ) : (
            <p className="flex min-h-[6.8rem] flex-wrap content-start justify-center gap-x-4 gap-y-1 pt-1 text-sm font-semibold sm:min-h-32 sm:text-base">
              {GROUPS.map(group => <Group key={group.id} group={group} />)}
            </p>
          )}
        </figcaption>
      </figure>

      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between lg:mt-9 lg:flex-col lg:items-start lg:gap-5">
        <p className="text-xl font-extrabold leading-tight sm:text-3xl lg:text-4xl" aria-live="polite">{own !== null ? t('vote.own') : !counted ? t('vote.open') : missing ? t('vote.missing', { missing }) : t('vote.carried')}</p>
        <button type="button" // A double tap calls the vote; it does not also walk past the result into the game.
          onClick={event => { if (event.detail < 2) submit(); }} disabled={own !== null && !own.trim()}
          className="start-press inline-flex min-h-14 shrink-0 items-center justify-center gap-3 bg-foreground px-7 text-lg font-extrabold text-background focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-foreground disabled:opacity-40">
          {own !== null ? t('ideaSubmit') : walking ? t('vote.calling') : !counted ? t('vote.call') : missing ? t('vote.win') : t('vote.carry')}<ArrowRight className="h-5 w-5" strokeWidth={2.6} aria-hidden="true" />
        </button>
      </div>
      <p className="mt-3 max-w-md text-xs leading-snug text-muted-foreground lg:self-end">{t('vote.noteShort')}</p>
    </main>
  );
}

/** A parliamentary group in words: its colour, its name, its seats. */
function Group({ group, narrow }: { group: (typeof GROUPS)[number]; /** On a phone the seats are only read aloud. */ narrow?: boolean }) {
  return <span className="inline-flex items-center gap-1 whitespace-nowrap"><span className="h-2.5 w-2.5 rounded-full" style={{ background: `var(${group.token})` }} aria-hidden="true" />{group.label} <span className={cn(narrow && 'max-sm:sr-only')}>{group.seats}</span></span>;
}

/** One side of the vote below the floor it stands on: the count, the word, and who stands there. */
function Camp({ side, votes, count, narrow, note }: { side: Side; votes: Record<string, Side>; count: number; /** One of three camps: on a phone the seats per group step back. */ narrow?: boolean; note?: string }) {
  const t = useTranslations('LandingPage.vote');
  const shown = useCountUp(count, 900, 0, 0);
  return (
    <div className="min-w-0">
      <p className="flex flex-wrap items-baseline gap-x-2 leading-none">
        <span className="start-title text-[2.6rem] tabular-nums sm:text-6xl">{shown}</span>
        <span className="text-base font-extrabold sm:text-2xl">{t(side)}</span>
      </p>
      <p className="mt-1.5 flex flex-wrap gap-x-2.5 gap-y-0.5 text-xs font-semibold sm:text-sm">
        {GROUPS.filter(group => votes[group.id] === side).map(group => (
          <Group key={group.id} group={group} narrow={narrow} />
        ))}
        {note && <span className="whitespace-nowrap font-medium">{note}</span>}
      </p>
    </div>
  );
}

/** The full term, chosen as every voter knows it: a ballot paper, one circle per party, one cross. */
function Ballot({ onStartGame }: { onStartGame: (party: Party) => void }) {
  const t = useTranslations('LandingPage');
  const [party, setParty] = useState<Party>('SPD');
  return (
    <section id="partei" aria-labelledby="campaign-title" className="scroll-mt-2 mx-auto grid max-w-6xl items-center gap-10 px-5 py-16 sm:px-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-16 lg:py-24">
      <div className="min-w-0">
        <h2 id="campaign-title" className="start-title text-[2.1rem] sm:text-5xl">{t('campaignTitle')}</h2>
        <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">{t('sub')}</p>
        <CollectionCard />
      </div>
      <div className="start-paper min-w-0 bg-card px-4 pb-5 pt-5 text-card-foreground shadow-[0_24px_60px_-20px_rgb(0_0_0/0.7)] sm:-rotate-1 sm:px-8 sm:pb-8 sm:pt-7">
        <p className="flex items-baseline justify-between gap-4 border-b-2 border-foreground pb-3">
          <span className="text-2xl font-extrabold tracking-tight sm:text-3xl">{t('ballot.title')}</span>
          <span className="text-sm font-semibold">{t('ballot.sub')}</span>
        </p>
        <div role="radiogroup" aria-label={t('partyLabel')}>
          {CHOICES.map((choice, index) => {
            const chosen = party === choice;
            return (
              <button key={choice} type="button" role="radio" aria-checked={chosen} onClick={() => setParty(choice)}
                className="group flex w-full items-center gap-4 border-b border-foreground/35 py-3 text-left focus-visible:outline-3 focus-visible:outline-foreground">
                <span className="w-4 shrink-0 text-sm font-semibold tabular-nums" aria-hidden="true">{index + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-lg font-extrabold leading-tight sm:text-xl">{t(`parties.${choice}.name`)}</span>
                  {chosen && <span className="mt-1 block text-sm leading-snug text-muted-foreground">{t(`parties.${choice}.situation`)}</span>}
                </span>
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border-2 border-foreground group-hover:bg-foreground/5" aria-hidden="true">
                  {chosen && (
                    <svg key={choice} viewBox="0 0 44 44" className="h-14 w-14 overflow-visible" fill="none" stroke="#1B3FA8" strokeWidth="3.6" strokeLinecap="round">
                      <path className="start-pen" pathLength={1} d="M9 8c8 9 17 19 27 29" />
                      <path className="start-pen start-pen-2" pathLength={1} d="M36 7C27 16 17 26 7 36" />
                    </svg>
                  )}
                </span>
              </button>
            );
          })}
        </div>
        {/* On a phone the button stays in reach while the ballot is in view (persona quick check, December 23, 2026: a
            tap on the third party left „Als Grüne beginnen“ below the screen, and the player had to scroll for it). */}
        <button type="button" onClick={() => onStartGame(party)}
          className="start-press mt-6 inline-flex min-h-14 w-full items-center justify-center gap-3 bg-foreground px-7 text-lg font-extrabold text-card shadow-[0_-10px_24px_-12px_rgb(0_0_0/0.45)] focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-foreground max-sm:sticky max-sm:bottom-[max(0.75rem,env(safe-area-inset-bottom))] max-sm:z-10 sm:shadow-none">
          {t(`parties.${party}.start`)}<ArrowRight className="h-5 w-5" strokeWidth={2.6} aria-hidden="true" />
        </button>
        <p className="mt-3 text-center text-xs text-muted-foreground">{t('reassure')}</p>
      </div>
    </section>
  );
}
