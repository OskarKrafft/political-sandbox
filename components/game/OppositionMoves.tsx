"use client";

import { useEffect, useMemo, useState } from 'react';

import { ChevronDown, Megaphone, Handshake, Split } from 'lucide-react';
import type { ActionCard, GameState } from '@/lib/types/game-state';
import { debateTopics, moveAnswer, moveBrief, moveConsequences, moveVoices, oppositionCards, pressesPartner, LEVER, OPPOSITION_CARD_IDS as OPPOSITION_IDS, type MoveAnswer, type OPPOSITION_CARD_IDS } from '@/lib/game-data/opposition-cards';
import { getCardBlockReason } from '@/lib/game-engine/action-availability';
import { breakChain, pushTenths, pushWords, type BreakChain } from '@/lib/game-engine/opposition';
import type { ForecastItem } from '@/lib/game-engine/world/forecast';
import { coalitionWords, forecastWords } from '@/lib/game-engine/plain-words';
import { wedgeMenu } from '@/lib/game-engine/wedge';
import { useDetailLevel } from '@/lib/store/uiPreferences';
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
import { Button } from '@/components/ui/button';
import { ForecastView } from './ForecastChips';
import { GlossaryText } from './GlossaryText';

type MoveId = (typeof OPPOSITION_CARD_IDS)[number];
const ICON: Record<MoveId, typeof Split> = { 'opposition-wedge': Split, 'opposition-debate': Megaphone, 'opposition-offer': Handshake };
const LEVERS = new Set<string>(Object.values(LEVER));


/**
 * The opposition's month as a question: „Was möchtest du erreichen?“ (owner's playtest, December 27, 2026: he did not
 * know what „Spaltantrag“ or „Aktuelle Stunde“ would do, and a tap played them at once). First where the government
 * stands, then each move as a political aim. A tap opens it: what happens, what it can win, what it will not do and
 * what the advisers expect; only the button in there plays it. At „Einfach“ all of it is words; the gauges of the way
 * to a break (persona run 12), the levers and the capacity a motion binds come from „Fortgeschritten“ on. Everything
 * here is a projection (opposition-cards.ts, plain-words.ts, `breakChain`); playing a move is the same `onPlay` as
 * anywhere else.
 */
export function OppositionMoves({ state, onPlay, onWedge, onDebate, embedded = false }: {
  state: GameState; onPlay: (card: ActionCard) => void; onWedge?: () => void;
  /** Holds the Aktuelle Stunde on the topic the player picked (`GameLoop.holdDebate`); without it the card plays its own topic. */
  onDebate?: (issue: string) => void;
  /** On the desk (`Desk`) the row above asks the question already, and the other aims follow in the same list. */
  embedded?: boolean;
}) {
  const world = state.world;
  const plain = useDetailLevel() === 'simple';
  // The move whose preview is open, one at a time.
  const [opened, setOpened] = useState<string | null>(null);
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
  // move, and the expectation after it (December 7: what a move sets off). `advised`: the moves they would make.
  const [forecast, setForecast] = useState<{ round: number; effects: Record<string, ForecastItem[]>; advised: string[] }>({ round: -1, effects: {}, advised: [] });
  const opposition = cards.length > 0;
  useEffect(() => {
    if (!opposition || state.actionPlayed || state.campaign.pendingDilemma) return;
    let alive = true;
    void adviceFor(state).then(advice => {
      const moves = advice.filter(entry => entry.kind === 'card' && entry.forecast.length && (OPPOSITION_IDS as readonly string[]).includes(entry.id));
      const effects = Object.fromEntries(moves.filter(entry => entry.effects).map(entry => [entry.id, entry.effects!]));
      if (alive) setForecast(current => ({ round: state.round.number, effects: current.round === state.round.number ? { ...current.effects, ...effects } : effects, advised: moves.map(entry => entry.id) }));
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
  const expected = (id: string) => (forecast.round === state.round.number ? forecast.effects[id] : undefined);
  // The debate held this month, if it took another topic than the advisers' card: its own forecast, never the card's.
  const heldEvent = played === 'opposition-debate' ? [...state.events].reverse().find(event => event.round === state.round.number && event.sourceActionId === played) : undefined;
  const held = heldEvent ? topics.find(entry => heldEvent.title.endsWith(`: ${entry.label}`))?.issue : undefined;
  const otherTopic = !!held && held !== topics[0]?.issue;
  // After the move, where it pushes the coalition's gauges by the same forecast (Jonas's quick check, December 23: „ob
  // die SPD daran wirklich zerschellt oder nur kurz murrt“); the chips keep only what the gauges do not show.
  const effects = otherTopic ? topicForecast(held) : played ? expected(played) : undefined;
  const onGauges = chain ? new Set(['opposition.pressure', `opposition.unrest.${chain.junior}`]) : new Set<string>();
  const shift = (metric: string) => { const item = effects?.find(entry => entry.metric === metric); return item ? -item.delta : undefined; };
  const push = chain && effects ? { satisfaction: shift(`opposition.unrest.${chain.junior}`), stability: shift('opposition.pressure') } : undefined;
  // In words there are no gauges: the sentences carry all of it.
  const playedForecast = effects?.filter(item => plain || !onGauges.has(item.metric));
  if (!world || (!cards.length && !chain)) return null;
  return (
    <section aria-labelledby="opposition-moves-title" className={embedded ? 'space-y-3' : 'space-y-4 rounded-xl border border-primary/30 bg-primary/5 p-4'}>
      <div>
        <h3 id="opposition-moves-title" className={embedded && !state.actionPlayed && cards.length ? 'sr-only' : 'font-display text-base font-semibold'}>{state.actionPlayed || !cards.length ? 'Du und die Regierung' : 'Was möchtest du erreichen?'}</h3>
        {/* Before the move the government leads; after it, what the move sets off comes first (quick check 14: it lay below the fold). */}
        {chain && !state.actionPlayed && (plain ? <CoalitionInWords world={world} chain={chain} /> : <ChainView world={world} chain={chain} />)}
      </div>
      {state.actionPlayed && (cards.length > 0 || consequences.length > 0) && (
        <div className="space-y-2">
          {consequences.length > 0 && (
            <div className="rounded-lg border border-primary/30 bg-card p-3">
              <p className="text-sm font-semibold">Was dein Zug auslöst</p>
              <ul className="mt-1.5 space-y-1.5 text-sm" aria-label="Was dein Zug auslöst">
                {consequences.map(line => <li key={line}><GlossaryText text={line} /></li>)}
              </ul>
              {playedForecast && (plain ? forecastWords(world, playedForecast).length > 0 : playedForecast.length > 0) && <ForecastView items={playedForecast} world={world} className="mt-3" />}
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
          <p className="text-sm text-muted-foreground">Dein Zug für diesen Monat ist gespielt. Was er bewirkt hat, zeigt die Monatsbilanz unter „Streit in der Koalition“. Im nächsten Monat bist du wieder am Zug.</p>
        </div>
      )}
      {/* After an offer its forecast already names the majority behind it: said once. */}
      {chain && state.actionPlayed && (plain ? <CoalitionInWords world={world} chain={chain} /> : <ChainView world={world} chain={chain} majority={played !== 'opposition-offer'} push={push} />)}
      {cards.length > 0 && !state.actionPlayed && pending && <p className="text-sm text-muted-foreground">Erst die Entscheidung oben, dann dein Zug.</p>}
      {cards.length > 0 && !state.actionPlayed && (
        <ul className={embedded ? 'grid gap-2' : 'grid gap-2.5'} aria-label="Deine Oppositionszüge">
          {cards.map(own => {
            // The debate shows the topic picked (its name, facts and forecast); it is the same card (one cooldown).
            const topical = own.id === 'opposition-debate' && topics.length > 1;
            const card = topical ? topics.find(entry => entry.issue === topic)?.card ?? own : own;
            // The motion that presses the partner is chosen in the builder; the one that takes the chancellor's party at its word is fixed.
            const build = builder && !!chain && card.id === 'opposition-wedge' && pressesPartner(world, card);
            const effects = topical && topicForecast(topic) ? topicForecast(topic) : topical && topic !== topics[0]?.issue ? undefined : expected(card.id);
            // A decision that waits closes every card for the same reason: said once above, not on each.
            const reason = pending ? null : getCardBlockReason(state, card);
            return <MoveOption key={card.id} world={world} card={card} build={build} plain={plain} reason={reason} closed={pending || !!reason}
              open={opened === card.id} onToggle={() => setOpened(opened === card.id ? null : card.id)}
              topics={topical ? topics : []} topic={topic} onTopic={issue => setPicked({ round: state.round.number, issue })}
              effects={effects} counting={topical && !effects} advised={forecast.round === state.round.number && forecast.advised.includes(card.id)}
              onAct={() => (build ? onWedge!() : topical && topic ? onDebate!(topic) : onPlay(card))} />;
          })}
        </ul>
      )}
    </section>
  );
}

/** One aim: closed a line with why it is on offer now, open the whole move before the player commits to it. */
function MoveOption({ world, card, build, plain, reason, closed, open, onToggle, topics, topic, onTopic, effects, counting, advised, onAct }: {
  world: World; card: ActionCard;
  /** The act opens the wedge builder, where the player picks the motion. */
  build: boolean;
  plain: boolean;
  /** Why the move is closed this month. */
  reason: string | null;
  closed: boolean;
  open: boolean; onToggle: () => void;
  topics: { issue: string; label: string }[]; topic?: string; onTopic: (issue: string) => void;
  effects?: ForecastItem[];
  /** The advisers still work on the picked topic. */
  counting: boolean;
  advised: boolean;
  onAct: () => void;
}) {
  const brief = moveBrief(world, card);
  const Icon = ICON[card.id as MoveId] ?? Split;
  // The builder picks the rule and the debate its topic: the aim stands without them.
  const aim = build || topics.length ? card.name.replace(/: .*$/, '') : card.name;
  const lever = card.preview.find(line => LEVERS.has(line));
  // A debate whose topic is picked below names it there, not again among its facts.
  const facts = build ? [] : card.preview.filter(line => !LEVERS.has(line) && !(topics.length && line.startsWith('Thema: ')));
  const why = build ? 'Ihr Koalitionspartner will es nicht. Im Bundestag müssen alle abstimmen.' : brief?.reason;
  const shown = open && !closed;
  const id = `move-${card.id}`;
  return (
    <li className={cn('rounded-xl border-2 transition-colors', closed ? 'border-border bg-muted/30' : shown ? 'border-primary bg-card' : 'border-primary/40 bg-card hover:border-primary')}>
      {/* A closed move says why right under its name, at full strength, as in „Alle Aktionen“ (persona quick check,
          December 23, 2026: a dimmed reason at a card's foot was missed). */}
      <button type="button" onClick={onToggle} disabled={closed} aria-expanded={shown} aria-controls={id}
        className="flex w-full items-center gap-3 rounded-xl p-3.5 text-left focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed">
        <Icon className={cn('h-6 w-6 shrink-0', closed ? 'text-muted-foreground' : 'text-primary')} aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className={cn('block font-semibold leading-snug', closed && 'text-muted-foreground')}>{aim}</span>
          {reason ? <span className="mt-0.5 block text-xs font-medium text-warning">{reason}</span>
            : why && <span className="mt-0.5 block text-sm leading-snug text-muted-foreground">{why}</span>}
          {advised && !closed && <span className="mt-1 block text-xs font-medium text-primary">Deine Berater raten dazu</span>}
        </span>
        {!closed && <ChevronDown className={cn('h-5 w-5 shrink-0 text-primary transition-transform', shown && 'rotate-180')} aria-hidden="true" />}
      </button>
      {shown && brief && (
        <div id={id} className="space-y-3.5 px-3.5 pb-3.5">
          {topics.length > 0 && (
            <div role="radiogroup" aria-label="Thema der Debatte" className="flex flex-wrap items-center gap-1.5">
              {topics.map(entry => (
                <button key={entry.issue} type="button" role="radio" aria-checked={entry.issue === topic} onClick={() => onTopic(entry.issue)}
                  className={cn('min-h-9 rounded-full border px-3 py-1 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-primary',
                    entry.issue === topic ? 'border-primary bg-primary/15 font-medium text-foreground' : 'border-border text-muted-foreground hover:border-primary/60')}>
                  {entry.label}
                </button>
              ))}
            </div>
          )}
          <dl className="space-y-2 text-sm leading-snug">
            {([
              ['Was passiert', build ? 'Du wählst aus, was deine Fraktion beantragt und wie weit sie geht. Dann müssen im Bundestag alle abstimmen.' : brief.what],
              ['Was du gewinnen kannst', brief.hope],
              ['Was du nicht erwarten solltest', brief.limit],
            ] as const).map(([term, text]) => (
              <div key={term}><dt className="text-xs font-semibold text-muted-foreground">{term}</dt><dd className="mt-0.5"><GlossaryText text={text} /></dd></div>
            ))}
          </dl>
          {/* The builder reads its own motion; a forecast for another one would only confuse. */}
          {!build && effects && <ForecastView items={effects} world={world} tradeoff />}
          {counting && <p className="text-xs text-muted-foreground" role="status">Deine Berater schätzen das Thema ein …</p>}
          {!plain && (facts.length > 0 || lever) && (
            <p className="text-xs text-muted-foreground">{facts.join(' · ')}{lever && <span className="mt-1 block font-medium text-primary">{lever}</span>}</p>
          )}
          <Button className="h-auto min-h-11 w-full whitespace-normal" onClick={onAct}>{build ? 'Antrag auswählen' : brief.act}</Button>
        </div>
      )}
    </li>
  );
}

/** Where the government stands, in three sentences: the simple level's reading of `ChainView`. */
function CoalitionInWords({ world, chain }: { world: World; chain: BreakChain }) {
  const words = coalitionWords(world, chain);
  if (!words) return null;
  return (
    <div className="mt-1.5 space-y-1 text-sm" role="group" aria-label="Wie die Regierung dasteht">
      <p className="font-medium">{words.standing}</p>
      <p className="text-muted-foreground">{words.partner} {words.outlook}</p>
    </div>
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
          <span className="mt-0.5 block"><GlossaryText text={answer.text} /></span>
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
          : chain.nearest ? `noch kaum etwas; am ehesten ${chain.nearest.label}. Dort könntest du ansetzen`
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
        <div className={cn('h-2 rounded-full', danger && value < mark + 10 ? 'bg-foreground/60' : 'bg-primary/60')} style={{ width: `${visible ? from : clamp(value)}%` }} />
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
