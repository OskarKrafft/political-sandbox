"use client";

import { useEffect, useMemo, useState } from 'react';

import { ChevronRight, Megaphone, Handshake, Split } from 'lucide-react';
import type { ActionCard, GameState } from '@/lib/types/game-state';
import { debateTopics, moveAnswer, moveConsequences, moveVoices, oppositionCards, LEVER, OPPOSITION_CARD_IDS as OPPOSITION_IDS, type MoveAnswer, type OPPOSITION_CARD_IDS } from '@/lib/game-data/opposition-cards';
import { getCardBlockReason } from '@/lib/game-engine/action-availability';
import { breakChain, pushTenths, pushWords, type BreakChain } from '@/lib/game-engine/opposition';
import { formatForecast, type ForecastItem } from '@/lib/game-engine/world/forecast';
import { wedgeMenu } from '@/lib/game-engine/wedge';
import { verbFor, withArticle } from '@/lib/game-engine/world/party-names';
import { alternativeNames, exitFearWords } from '@/lib/game-engine/world/coalition-mood';
import { cn } from '@/lib/utils';
import { adviceFor, debateFor } from '@/lib/advisers-client';
import { officeOf, officeTitle } from '@/lib/game-engine/world/people-core';
import type { VoiceAhead } from '@/lib/game-engine/world/persons';
import type { World } from '@/lib/types/world';
import { moveCoverage, type PressReading } from '@/lib/game-engine/press-screen';
import { Portrait } from '@/components/people/Portrait';
import { MASTHEAD } from '@/components/screens/press/FrontPages';
import { ForecastChips } from './ForecastChips';

type MoveId = (typeof OPPOSITION_CARD_IDS)[number];
const ICON: Record<MoveId, typeof Split> = { 'opposition-wedge': Split, 'opposition-debate': Megaphone, 'opposition-offer': Handshake };
const LEVERS = new Set<string>(Object.values(LEVER));


/**
 * The opposition's own moves as big buttons at the top of the month's move
 * (persona run 12: "konkrete Oppositionszüge als große Buttons", "Koalitionsbruch
 * als mögliche Kette deutlicher vorbereiten"), with the chain they press on:
 * what weighs on the junior partner → its satisfaction → the coalition's
 * stability → below the partner's threshold the coalition breaks. Everything
 * here is a projection (opposition-cards.ts, `breakChain`); playing a move is
 * the same `onPlay` as anywhere else.
 */
export function OppositionMoves({ state, onPlay, onWedge, onDebate }: {
  state: GameState; onPlay: (card: ActionCard) => void; onWedge?: () => void;
  /** Holds the Aktuelle Stunde on the topic the player picked (`GameLoop.holdDebate`); without it the card plays its own topic. */
  onDebate?: (issue: string) => void;
}) {
  const world = state.world;
  const cards = oppositionCards(world);
  // The wedge card opens the wedge builder (December 14): the player picks the motion, how far and the talks.
  const builder = useMemo(() => !!onWedge && !!world && wedgeMenu(world).length > 0, [onWedge, world]);
  const chain = world ? breakChain(world) : null;
  const pending = !!state.campaign.pendingDilemma;
  // The Aktuelle Stunde's topic (December 23, 2026): the sorest point first, another of today's few at a tap. Which one
  // decides whom the debate serves (the own profile, the government's standing or the coalition's unity), so each
  // topic shows its own gain and price.
  const debating = !!onDebate;
  const topics = useMemo(() => (world && debating ? debateTopics(world) : []), [world, debating]);
  const [picked, setPicked] = useState<{ round: number; issue: string } | null>(null);
  const topic = picked?.round === state.round.number && topics.some(entry => entry.issue === picked.issue) ? picked.issue : topics[0]?.issue;
  const [debate, setDebate] = useState<{ round: number; byIssue: Record<string, ForecastItem[]> }>({ round: -1, byIssue: {} });
  const topicForecast = (issue: string | undefined) => (issue && debate.round === state.round.number ? debate.byIssue[issue] : undefined);
  // The move played this month, if it was one of these: what it sets off in the coalition (quick checks 9–13).
  const played = state.actionPlayed ? [...state.events].reverse().find(event => event.round === state.round.number && event.sourceActionId)?.sourceActionId : undefined;
  const consequences = world && played ? moveConsequences(world, played, false) : [];
  // How the papers print the move (the stories exist at once) and who answers it next month, with a face (Selin's quick
  // check, December 23: „direkt sehen, wie SPD, Union oder Medien reagieren“).
  const coverage = world && played ? moveCoverage(world, played) : null;
  const answer = world && played ? moveAnswer(world, played) : null;
  // Who speaks up on the motion this month, with their faces (Selin's quick check, December 23: „direkt sehen, wie SPD,
  // Union oder Medien reagieren“); a few milliseconds, like the consequences.
  const voices = world && played ? moveVoices(world, played) : [];
  // The advisers' forecast for these moves (the same computation, cached per state, as their panel): stakes before the
  // move, and the expectation after it (December 7: numbers on what a move sets off).
  const [forecast, setForecast] = useState<{ round: number; byId: Record<string, string[]>; effects: Record<string, ForecastItem[]> }>({ round: -1, byId: {}, effects: {} });
  const opposition = cards.length > 0;
  useEffect(() => {
    if (!opposition || state.actionPlayed || state.campaign.pendingDilemma) return;
    let alive = true;
    void adviceFor(state).then(advice => {
      const moves = advice.filter(entry => entry.kind === 'card' && entry.forecast.length && (OPPOSITION_IDS as readonly string[]).includes(entry.id));
      const byId = Object.fromEntries(moves.map(entry => [entry.id, entry.forecast]));
      const effects = Object.fromEntries(moves.filter(entry => entry.effects).map(entry => [entry.id, entry.effects!]));
      if (alive) {
        setForecast(current => (current.round === state.round.number
          ? { round: current.round, byId: { ...current.byId, ...byId }, effects: { ...current.effects, ...effects } }
          : { round: state.round.number, byId, effects }));
      }
    });
    return () => { alive = false; };
  }, [state, opposition]);
  const choice = topics.length > 1 && !state.actionPlayed && !state.campaign.pendingDilemma;
  useEffect(() => {
    if (!choice) return;
    let alive = true;
    void debateFor(state).then(list => {
      if (alive) setDebate({ round: state.round.number, byIssue: Object.fromEntries(list.map(entry => [entry.issue, entry.items])) });
    });
    return () => { alive = false; };
  }, [state, choice]);
  const expected = (id: string) => (forecast.round === state.round.number ? forecast.byId[id] : undefined);
  // The debate held this month, if it took another topic than the advisers' card: its own forecast, never the card's.
  const heldEvent = played === 'opposition-debate' ? [...state.events].reverse().find(event => event.round === state.round.number && event.sourceActionId === played) : undefined;
  const held = heldEvent ? topics.find(entry => entry.card.execution.kind === 'immediate' && entry.card.execution.outcome.event.title === heldEvent.title)?.issue : undefined;
  const otherTopic = !!held && held !== topics[0]?.issue;
  // After the move, where it pushes the coalition's gauges by the same forecast (Jonas's quick check, December 23: „ob
  // die SPD daran wirklich zerschellt oder nur kurz murrt“); the chips keep only what the gauges do not show.
  const effects = otherTopic ? topicForecast(held) : played && forecast.round === state.round.number ? forecast.effects[played] : undefined;
  const onGauges = chain ? new Set(['opposition.pressure', `opposition.unrest.${chain.junior}`]) : new Set<string>();
  const shift = (metric: string) => { const item = effects?.find(entry => entry.metric === metric); return item ? -item.delta : undefined; };
  const push = chain && effects ? { satisfaction: shift(`opposition.unrest.${chain.junior}`), stability: shift('opposition.pressure') } : undefined;
  const playedForecast = effects ? formatForecast(effects.filter(item => !onGauges.has(item.metric))) : played && !otherTopic ? expected(played) : undefined;
  if (!world || (!cards.length && !chain)) return null;
  return (
    <section aria-labelledby="opposition-moves-title" className="space-y-4 rounded-xl border border-primary/30 bg-primary/5 p-4">
      <div>
        <h3 id="opposition-moves-title" className="font-display text-base font-semibold">Druck auf die Koalition</h3>
        {/* Before the move the chain leads; after it, what the move sets off comes first (quick check 14: it lay below the fold). */}
        {chain && !state.actionPlayed && <ChainView world={world} chain={chain} />}
      </div>
      {state.actionPlayed && (cards.length > 0 || consequences.length > 0) && (
        <div className="space-y-2">
          {consequences.length > 0 && (
            <div className="rounded-lg border border-primary/30 bg-card p-3">
              <p className="text-sm font-semibold">Was dein Zug auslöst</p>
              <ul className="mt-1.5 space-y-1.5 text-sm" aria-label="Was dein Zug auslöst">
                {consequences.map(line => <li key={line}>{line}</li>)}
              </ul>
              {playedForecast && playedForecast.length > 0 && <ForecastChips items={playedForecast} className="mt-2" />}
              {coverage && <Papers readings={coverage.readings} />}
              {voices.length > 0 && (
                <div className="mt-3 border-t border-border pt-2.5">
                  <p className="text-xs font-semibold text-muted-foreground">Wer sich nach heutigem Stand meldet</p>
                  <ul className="mt-2 space-y-2" aria-label="Wer sich meldet">
                    {voices.slice(0, 4).map(voice => <VoiceRow key={voice.person.id} world={world} voice={voice} />)}
                  </ul>
                </div>
              )}
              {answer && <AnswerRow world={world} answer={answer} />}
            </div>
          )}
          <p className="text-sm text-muted-foreground">Dein Zug für diesen Monat ist gespielt. Was er bewirkt, zeigt die Monatsbilanz unter „Streit in der Koalition“; im nächsten Monat stehen dir diese Züge wieder offen.</p>
        </div>
      )}
      {/* After an offer its forecast already names the majority behind it: said once. */}
      {chain && state.actionPlayed && <ChainView world={world} chain={chain} majority={played !== 'opposition-offer'} push={push} />}
      {cards.length > 0 && !state.actionPlayed && pending && <p className="text-sm text-muted-foreground">Erst die Entscheidung oben, dann dein Zug.</p>}
      {cards.length > 0 && !state.actionPlayed && (
        <ul className="grid gap-2.5" aria-label="Deine Oppositionszüge">
          {cards.map(own => {
            // The debate shows the topic picked (its name, facts and forecast); it is the same card (one cooldown).
            const topical = own.id === 'opposition-debate' && topics.length > 1;
            const card = topical ? topics.find(entry => entry.issue === topic)?.card ?? own : own;
            const chips = topical ? (topicForecast(topic) ? formatForecast(topicForecast(topic)!) : topic === topics[0]?.issue ? expected(card.id) : undefined) : expected(card.id);
            // A decision that waits closes every card for the same reason: said once above, not on each.
            const reason = pending ? null : getCardBlockReason(state, card);
            const closed = pending || !!reason;
            const Icon = ICON[card.id as MoveId] ?? Split;
            const lever = card.preview.find(line => LEVERS.has(line));
            const build = builder && card.id === 'opposition-wedge' && card.name.startsWith('Spaltantrag');
            // A debate whose topic is picked below names it in its title once, not again among its facts.
            const facts = build ? ['Im Baukasten: welcher Antrag, wie weit, wen du zur Fraktion schickst'] : card.preview.filter(line => !LEVERS.has(line) && !(topical && line.startsWith('Thema: ')));
            return (
              <li key={card.id}>
                {/* A closed move says why right under its name, at full strength, as in „Alle Aktionen“ (persona quick check,
                    December 23, 2026: a dimmed reason at a card's foot was missed); the rest of it recedes. */}
                <button type="button" onClick={() => (build ? onWedge!() : topical && topic ? onDebate!(topic) : onPlay(card))} disabled={closed} aria-label={build ? 'Spaltantrag bauen' : `Spielen: ${card.name}`}
                  className={cn('flex w-full items-center gap-3 rounded-xl border-2 p-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-primary',
                    closed ? 'cursor-not-allowed border-border bg-muted/30' : 'border-primary/40 bg-card hover:border-primary')}>
                  <Icon className={cn('h-6 w-6 shrink-0', closed ? 'text-muted-foreground' : 'text-primary')} aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className={cn('block font-semibold leading-snug', closed && 'text-muted-foreground')}>{build ? 'Spaltantrag bauen' : card.name}</span>
                    {reason && <span className="mt-0.5 block text-xs font-medium text-warning">{reason}</span>}
                    {facts.length > 0 && <span className={cn('mt-0.5 block text-xs text-muted-foreground', closed && 'opacity-70')}>{facts.join(' · ')}</span>}
                    {lever && <span className={cn('mt-1 block text-xs font-medium', closed ? 'text-muted-foreground opacity-70' : 'text-primary')}>{lever}</span>}
                  </span>
                  {!closed && <ChevronRight className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />}
                </button>
                {topical && !closed && (
                  <div role="radiogroup" aria-label="Thema der Aktuellen Stunde" className="mt-2 flex flex-wrap items-center gap-1.5 px-1">
                    <span className="text-[11px] text-muted-foreground">Thema</span>
                    {topics.map(entry => (
                      <button key={entry.issue} type="button" role="radio" aria-checked={entry.issue === topic} onClick={() => setPicked({ round: state.round.number, issue: entry.issue })}
                        className={cn('min-h-8 rounded-full border px-3 py-1 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-primary',
                          entry.issue === topic ? 'border-primary bg-primary/15 font-medium text-foreground' : 'border-border text-muted-foreground hover:border-primary/60')}>
                        {entry.label}
                      </button>
                    ))}
                  </div>
                )}
                {!closed && chips && <ForecastChips items={chips} tradeoff className="mt-1.5 px-1" />}
                {!closed && topical && !chips && <p className="mt-1.5 px-1 text-[11px] text-muted-foreground" role="status">Die Berater rechnen das Thema durch …</p>}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/**
 * The papers' headlines on the move, as slips of their front pages (the press screen's look, `FrontPages`): each
 * outlet's name in the game's own type and the headline in its voice. The verdict is in the headline; a tone word would
 * be ambiguous here (a debate's story is about the government, not the player).
 */
function Papers({ readings }: { readings: PressReading[] }) {
  return (
    <div className="mt-3 border-t border-border pt-2.5">
      <p className="text-xs font-semibold text-muted-foreground">So berichten die Zeitungen</p>
      <ul className="mt-2 space-y-1.5" aria-label="So berichten die Zeitungen">
        {readings.map(reading => (
          <li key={reading.id} className="rounded-[3px] bg-paper px-3 py-1.5 text-paper-foreground">
            <span className={cn('block border-b border-paper-foreground/40 pb-1 text-xs leading-none', MASTHEAD[reading.id])}>{reading.name}</span>
            <span className={cn('mt-1 block font-serif text-[15px] font-semibold leading-snug [overflow-wrap:anywhere] hyphens-auto', reading.id === 'bild' && 'font-sans text-sm font-extrabold')}>{reading.headline}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Who answers the move next month: the party's leading figure, and what the party will say by today's rules. */
function AnswerRow({ world, answer }: { world: World; answer: MoveAnswer }) {
  const party = world.actors[answer.party]?.displayName ?? answer.party;
  const { person } = answer;
  const role = person ? (person.role ?? person.background).split(';')[0] : null;
  return (
    <div className="mt-3 border-t border-border pt-2.5">
      <p className="text-xs font-semibold text-muted-foreground">Wer antwortet</p>
      <div className="mt-2 flex items-start gap-2.5" aria-label="Wer antwortet" role="group">
        {person && <Portrait person={person} size="sm" className="mt-0.5" />}
        <span className="min-w-0 flex-1 text-sm leading-snug">
          {person && <span className="block"><span className="font-medium">{person.name}</span><span className="text-muted-foreground"> · {party}</span></span>}
          {role && <span className="block text-xs text-muted-foreground">{role}</span>}
          <span className="mt-0.5 block">{answer.text}</span>
        </span>
      </div>
    </div>
  );
}

/** A person who speaks up on the player's motion: face, party and role, what they do, and the line they cross. */
function VoiceRow({ world, voice }: { world: World; voice: VoiceAhead }) {
  const { person } = voice;
  const party = world.actors[person.party]?.displayName ?? person.party;
  const office = world.people?.persons[person.id] ? officeOf(world.people, person.id) : null;
  const role = office ? officeTitle(office) : (person.role ?? person.background).split(';')[0];
  return (
    <li className="flex items-start gap-2.5">
      <Portrait person={person} size="sm" className="mt-0.5" />
      <span className="min-w-0 flex-1 text-sm leading-snug">
        <span className="block"><span className="font-medium">{person.name}</span><span className="text-muted-foreground"> · {party}</span></span>
        {role && <span className="block truncate text-xs text-muted-foreground">{role}</span>}
        <span className="mt-0.5 block">
          {voice.stance === 'for' ? 'wirbt für deinen Antrag' : 'stellt sich gegen deinen Antrag'}
          {voice.againstLine && <span className="font-medium text-warning"> – gegen die Linie {withArticle(party, 'genitive')}</span>}
        </span>
      </span>
    </li>
  );
}

function ChainView({ world, chain, majority = true, push }: { world: NonNullable<GameState['world']>; chain: BreakChain; majority?: boolean; push?: { satisfaction?: number; stability?: number } }) {
  const name = (party: string) => world.actors[party]?.displayName ?? party;
  const junior = name(chain.junior);
  const chancellor = name(chain.chancellor);
  // Why the partner holds on longer than its own line, if an early election would cost it seats (G13).
  const fear = exitFearWords(world, chain.junior, chain.line);
  return (
    <ol className="mt-2 space-y-2.5 text-sm" aria-label="Der Weg zum Koalitionsbruch">
      <li>
        <span className="text-muted-foreground">Was {withArticle(junior, 'accusative')} gerade stört: </span>
        {chain.pressing.length ? chain.pressing.map(entry => entry.label).join(', ')
          : chain.nearest ? `noch kaum etwas; am ehesten ${chain.nearest.label}. Dort setzt dein Druck an`
          : `noch nichts – ${verbFor(junior, 'sie ist', 'sie sind')} mit der Koalition im Reinen`}.
      </li>
      {majority && chain.alternative && (
        <li>
          <span className="text-muted-foreground">Andere Mehrheit: </span>
          {chain.alternative.when === 'now'
            ? `${alternativeNames(world, chain.alternative)} hätten schon jetzt eine (${chain.alternative.seats} Sitze, nötig ${chain.alternative.majority}). Deine Angebote sind ein echter Ausweg.`
            : chain.alternative.when === 'polls'
              ? `erst nach einer Neuwahl (${alternativeNames(world, chain.alternative)}: ${chain.alternative.seats} Sitze nach heutigen Umfragen, nötig ${chain.alternative.majority}). Deine Angebote wirken zum Teil.`
              : `keine (${alternativeNames(world, chain.alternative)}: ${chain.alternative.seats} von ${chain.alternative.majority} nötigen Sitzen). Angebote verunsichern ${withArticle(junior, 'accusative')} deshalb nur wenig; stärker wirken Anträge, gegen die ${verbFor(junior, 'sie stimmen muss', 'sie stimmen müssen')}.`}
        </li>
      )}
      <li>
        <Gauge label={`${junior} zufrieden`} value={chain.satisfaction} mark={chain.conciliateBelow} push={push?.satisfaction} line={chain.conciliateBelow}
          note={`Unter ${Math.round(chain.conciliateBelow)} kommt ${withArticle(chancellor, 'nominative')} ${withArticle(junior, 'dative')} im Koalitionsausschuss entgegen.`} />
      </li>
      <li>
        <Gauge label="Die Koalition hält" value={chain.stability} mark={chain.exit} danger push={push?.stability} line={chain.closed ? null : chain.exit}
          note={chain.closed
            ? `So kurz vor der Wahl steigt niemand mehr aus (letzte ${chain.exitHorizon} Monate).`
            : `Unter ${Math.round(chain.exit)} steigt ${withArticle(junior, 'nominative')} aus: Die Regierung verliert ihre Mehrheit, es gibt Neuwahlen.${fear ? ` ${fear}` : ''}`} />
      </li>
    </ol>
  );
}

const HATCH = 'repeating-linear-gradient(135deg, var(--color-warning) 0 3px, transparent 3px 6px)';

/**
 * A 0–100 bar with the threshold where something happens. After a move, `push` is what the move does to the value by
 * the forecast: the part it takes off is hatched at the bar's end (what is left stays solid), a gain hatched beyond it;
 * ten pips before its words are the way from today's value down to `line`, lit as far as the move gets (Jonas's quick
 * check, December 23, 2026: a push of 1.7 on a 0–100 bar is a sliver, a fifth of the way is not).
 */
function Gauge({ label, value, mark, note, danger = false, push, line = null }: { label: string; value: number; mark: number; note: string; danger?: boolean; push?: number; line?: number | null }) {
  const clamp = (x: number) => Math.max(0, Math.min(100, x));
  const pushNote = push !== undefined ? pushWords(value, push, line) : undefined;
  // Only where the words speak of the way: a push too small to measure lights nothing.
  const tenths = push !== undefined && Math.abs(push) >= 0.3 ? pushTenths(value, push, line) : null;
  const after = push !== undefined ? clamp(value + push) : clamp(value);
  const from = Math.min(after, clamp(value));
  const to = Math.max(after, clamp(value));
  const visible = push !== undefined && to - from >= 0.3;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-medium">{label}</span>
        <span className="tabular-nums text-muted-foreground">{Math.round(value)} von 100</span>
      </div>
      <div className="relative mt-1 h-2 rounded-full bg-muted" role="img"
        aria-label={`${label}: ${Math.round(value)} von 100, Schwelle ${Math.round(mark)}${pushNote ? `. ${pushNote}` : ''}`}>
        <div className={cn('h-2 rounded-full', danger && value < mark + 10 ? 'bg-success' : 'bg-primary/60')} style={{ width: `${visible ? from : clamp(value)}%` }} />
        {visible && (
          <div className="absolute top-0 h-2 rounded-r-full" data-testid="gauge-push" aria-hidden="true"
            style={{ left: `${from}%`, width: `${to - from}%`, background: HATCH }} />
        )}
        <div className="absolute -top-1 h-4 w-0.5 bg-foreground/70" style={{ left: `${clamp(mark)}%` }} aria-hidden="true" />
      </div>
      {pushNote && (
        <p className="mt-1.5 text-xs font-medium">
          {tenths !== null && (
            <span className="mr-1.5 inline-flex gap-0.5 align-[-1px]" data-testid="gauge-way" data-lit={tenths} aria-hidden="true">
              {Array.from({ length: 10 }, (_, index) => (
                <span key={index} className={cn('h-2 w-2 rounded-[2px]', index < tenths ? 'bg-warning' : 'bg-muted')} />
              ))}
            </span>
          )}
          {pushNote}
        </p>
      )}
      <p className="mt-1 text-xs text-muted-foreground">{note}</p>
    </div>
  );
}
