"use client";

import { useEffect, useMemo, useState } from 'react';

import { ChevronRight, Megaphone, Handshake, Split } from 'lucide-react';
import type { ActionCard, GameState } from '@/lib/types/game-state';
import { moveConsequences, oppositionCards, LEVER, OPPOSITION_CARD_IDS as OPPOSITION_IDS, type OPPOSITION_CARD_IDS } from '@/lib/game-data/opposition-cards';
import { getCardBlockReason } from '@/lib/game-engine/action-availability';
import { breakChain, type BreakChain } from '@/lib/game-engine/opposition';
import { wedgeMenu } from '@/lib/game-engine/wedge';
import { verbFor, withArticle } from '@/lib/game-engine/world/party-names';
import { alternativeNames, exitFearWords } from '@/lib/game-engine/world/coalition-mood';
import { cn } from '@/lib/utils';
import { adviceFor } from '@/lib/advisers-client';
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
export function OppositionMoves({ state, onPlay, onWedge }: { state: GameState; onPlay: (card: ActionCard) => void; onWedge?: () => void }) {
  const world = state.world;
  const cards = oppositionCards(world);
  // The wedge card opens the wedge builder (December 14): the player picks the motion, how far and the talks.
  const builder = useMemo(() => !!onWedge && !!world && wedgeMenu(world).length > 0, [onWedge, world]);
  const chain = world ? breakChain(world) : null;
  const pending = !!state.campaign.pendingDilemma;
  // The move played this month, if it was one of these: what it sets off in the coalition (quick checks 9–13).
  const played = state.actionPlayed ? [...state.events].reverse().find(event => event.round === state.round.number && event.sourceActionId)?.sourceActionId : undefined;
  const consequences = world && played ? moveConsequences(world, played) : [];
  // The advisers' forecast for these moves (the same computation, cached per state, as their panel): stakes before the
  // move, and the expectation after it (December 7: numbers on what a move sets off).
  const [forecast, setForecast] = useState<{ round: number; byId: Record<string, string[]> }>({ round: -1, byId: {} });
  const opposition = cards.length > 0;
  useEffect(() => {
    if (!opposition || state.actionPlayed || state.campaign.pendingDilemma) return;
    let alive = true;
    void adviceFor(state).then(advice => {
      const byId = Object.fromEntries(advice.filter(entry => entry.kind === 'card' && entry.forecast.length && (OPPOSITION_IDS as readonly string[]).includes(entry.id)).map(entry => [entry.id, entry.forecast]));
      if (alive) setForecast(current => ({ round: state.round.number, byId: current.round === state.round.number ? { ...current.byId, ...byId } : byId }));
    });
    return () => { alive = false; };
  }, [state, opposition]);
  const expected = (id: string) => (forecast.round === state.round.number ? forecast.byId[id] : undefined);
  const playedForecast = played ? expected(played) : undefined;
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
              {playedForecast && <ForecastChips items={playedForecast} className="mt-2" />}
            </div>
          )}
          <p className="text-sm text-muted-foreground">Dein Zug für diesen Monat ist gespielt. Was er bewirkt, zeigt die Monatsbilanz unter „Streit in der Koalition“; im nächsten Monat stehen dir diese Züge wieder offen.</p>
        </div>
      )}
      {/* After an offer its forecast already names the majority behind it: said once. */}
      {chain && state.actionPlayed && <ChainView world={world} chain={chain} majority={played !== 'opposition-offer'} />}
      {cards.length > 0 && !state.actionPlayed && pending && <p className="text-sm text-muted-foreground">Erst die Entscheidung oben, dann dein Zug.</p>}
      {cards.length > 0 && !state.actionPlayed && (
        <ul className="grid gap-2.5" aria-label="Deine Oppositionszüge">
          {cards.map(card => {
            // A decision that waits closes every card for the same reason: said once above, not on each.
            const reason = pending ? null : getCardBlockReason(state, card);
            const closed = pending || !!reason;
            const Icon = ICON[card.id as MoveId] ?? Split;
            const lever = card.preview.find(line => LEVERS.has(line));
            const build = builder && card.id === 'opposition-wedge' && card.name.startsWith('Spaltantrag');
            const facts = build ? ['Im Baukasten: welcher Antrag, wie weit, wen du zur Fraktion schickst'] : card.preview.filter(line => !LEVERS.has(line));
            return (
              <li key={card.id}>
                <button type="button" onClick={() => (build ? onWedge!() : onPlay(card))} disabled={closed} aria-label={build ? 'Spaltantrag bauen' : `Spielen: ${card.name}`}
                  className={cn('flex w-full items-center gap-3 rounded-xl border-2 bg-card p-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-primary',
                    closed ? 'cursor-not-allowed border-border opacity-60' : 'border-primary/40 hover:border-primary')}>
                  <Icon className="h-6 w-6 shrink-0 text-primary" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold leading-snug">{build ? 'Spaltantrag bauen' : card.name}</span>
                    {facts.length > 0 && <span className="mt-0.5 block text-xs text-muted-foreground">{facts.join(' · ')}</span>}
                    {lever && <span className="mt-1 block text-xs font-medium text-primary">{lever}</span>}
                    {reason && <span className="mt-1 block text-xs text-muted-foreground">{reason}</span>}
                  </span>
                  {!closed && <ChevronRight className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />}
                </button>
                {!closed && expected(card.id) && <ForecastChips items={expected(card.id)!} tradeoff className="mt-1.5 px-1" />}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function ChainView({ world, chain, majority = true }: { world: NonNullable<GameState['world']>; chain: BreakChain; majority?: boolean }) {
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
        <Gauge label={`${junior} zufrieden`} value={chain.satisfaction} mark={chain.conciliateBelow}
          note={`Unter ${Math.round(chain.conciliateBelow)} kommt ${withArticle(chancellor, 'nominative')} ${withArticle(junior, 'dative')} im Koalitionsausschuss entgegen.`} />
      </li>
      <li>
        <Gauge label="Die Koalition hält" value={chain.stability} mark={chain.exit} danger
          note={chain.closed
            ? `So kurz vor der Wahl steigt niemand mehr aus (letzte ${chain.exitHorizon} Monate).`
            : `Unter ${Math.round(chain.exit)} steigt ${withArticle(junior, 'nominative')} aus: Die Regierung verliert ihre Mehrheit, es gibt Neuwahlen.${fear ? ` ${fear}` : ''}`} />
      </li>
    </ol>
  );
}

/** A 0–100 bar with the threshold where something happens. */
function Gauge({ label, value, mark, note, danger = false }: { label: string; value: number; mark: number; note: string; danger?: boolean }) {
  const clamp = (x: number) => Math.max(0, Math.min(100, x));
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-medium">{label}</span>
        <span className="tabular-nums text-muted-foreground">{Math.round(value)} von 100</span>
      </div>
      <div className="relative mt-1 h-2 rounded-full bg-muted" role="img" aria-label={`${label}: ${Math.round(value)} von 100, Schwelle ${Math.round(mark)}`}>
        <div className={cn('h-2 rounded-full', danger && value < mark + 10 ? 'bg-success' : 'bg-primary/60')} style={{ width: `${clamp(value)}%` }} />
        <div className="absolute -top-1 h-4 w-0.5 bg-foreground/70" style={{ left: `${clamp(mark)}%` }} aria-hidden="true" />
      </div>
      <p className="mt-1 text-xs text-muted-foreground">{note}</p>
    </div>
  );
}
