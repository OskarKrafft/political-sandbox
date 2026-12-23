"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AlertTriangle, Check, ChevronDown, Dices, Landmark, Loader2, Megaphone, MessagesSquare, Plus, Scale, Sparkles, Users, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { GlossaryText } from '@/components/game/GlossaryText';
import { cn } from '@/lib/utils';
import { withoutNumbers } from '@/lib/text/model-numbers';
import { useIdeaStore } from '@/lib/store/ideaStore';
import { failureSentence, knownReadings, optionBlock, type IdeaRun } from '@/lib/game-engine/idea';
import { percent } from '@/lib/game-engine/daily';
import { withArticle } from '@/lib/game-engine/world/party-names';
import { MAX_TALKS, SHARES, bestBoardSteps, boardMemo, builderAhead, carriedBefore, carrierSteps, defeatWords, gateFix, leverEffect, maxOffers, offersFor, officePackages, packageLines, readingNotes, rememberCarrier, scalable, shareLabel, talksFor, toggleOffer, type Board, type CampaignView, type Gate, type GateFix, type LeverEffect, type Levers, type Offer, type Share, type TalkCard } from '@/lib/game-engine/majority';
import { lawEffectLines, projectedEffects, projectedTiming, weightiestLines, type ProjectedEffects, type ProjectedTiming } from '@/lib/game-engine/law-effects';
import { nextElectionRound } from '@/lib/game-engine/Campaign';
import { EffectLines } from '@/components/game/LawEffects';
import { useIdleSteps } from '@/hooks/use-idle-steps';
import { searchDailyBest } from '@/lib/idea-prepare';

/**
 * How long a package stands on screen before the Game Master is asked about its red lines: long enough that a quick
 * pass through the levers asks nothing, short enough that the reading is usually in before the player taps.
 */
const READ_AHEAD_MS = 800;

/**
 * The majority builder (December 13, 2026): the routes phase as a puzzle the
 * player plays with their hands. How much of the idea, which concessions to
 * whom — and every gate of the procedure answers at once, as decided today.
 * The engine judges (`buildBoard`); this view only arranges and animates.
 *
 * Phone first: the board, the two controls, and a sticky bar with the
 * verdict, the score and the one button.
 */
export function MajorityBuilder({ run, side }: { run: IdeaRun; /** What stands beside the package: who gains and pays, how the idea was read. */ side?: ReactNode }) {
  const introduceBoard = useIdeaStore(store => store.introduceBoard);
  const reset = useIdeaStore(store => store.reset);
  const daily = useIdeaStore(store => store.daily);
  const busy = useIdeaStore(store => store.busy);
  const readAhead = useIdeaStore(store => store.readAhead);
  const readingAhead = useIdeaStore(store => store.readingAhead);
  const turned = useIdeaStore(store => store.turned);
  const world = run.state.world!;
  const idea = run.changes;
  // How the parties read their red lines, once the Game Master judged them (before "Einbringen" or on a bill so far):
  // every board weighs them, as the bill's decision will (persona run, December 22, 2026).
  const readings = useMemo(() => knownReadings(run), [run]);
  // Back after a defeat (December 22, 2026): the builder says why the last draft failed, on the world as it stands now.
  const lastBill = run.proposals.length ? world.proposals?.find(proposal => proposal.id === run.proposals.at(-1)) : undefined;
  const lastFailure = lastBill?.status === 'failed' ? failureSentence(world, lastBill) : '';
  const offers = useMemo(() => offersFor(world, idea), [world, idea]);
  const canScale = useMemo(() => scalable(world, idea), [world, idea]);
  const limit = maxOffers(world);
  const [share, setShare] = useState<Share>(1);
  const [chosen, setChosen] = useState<string[]>([]);
  const talks = useMemo(() => talksFor(world, idea), [world, idea]);
  const [chosenTalks, setChosenTalks] = useState<string[]>([]);
  // Every board is built once: each card's effect, the lever at the failing gate and the player's next tap judge the same packages.
  const boardOf = useMemo(() => boardMemo(world, idea, offers, talks, readings), [world, idea, offers, talks, readings]);
  const board = useMemo(() => boardOf(share, chosen, chosenTalks), [boardOf, share, chosen, chosenTalks]);
  const notes = useMemo(() => (board ? readingNotes(world, board.changes, board.title, readings) : []), [world, board, readings]);
  // What the package on screen would do once it works, the same words as after „Beschlossen“ (persona quick check,
  // December 23, 2026: the office's package for the wealth tax cost the Bund about 93 bn € a year, said nowhere).
  const effects = useMemo(() => (board ? projectedEffects(world, board.changes) : null), [world, board]);
  const electionRound = useMemo(() => nextElectionRound(run.state), [run.state]);
  // A reading that came with "Einbringen" and turned the verdict: the player sees it where it is said, not only the bar.
  // One read ahead while the player builds stays where it is said: the page does not move under the player's finger.
  const readingRef = useRef<HTMLDivElement | null>(null);
  const seenTurn = useRef(turned);
  useEffect(() => {
    if (turned === seenTurn.current) return;
    seenTurn.current = turned;
    readingRef.current?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
  }, [turned]);
  // What each talk would change, against the package without it.
  const talkEffects = useMemo(() => Object.fromEntries(talks.map(talk => {
    const without = chosenTalks.filter(id => id !== talk.id);
    const before = boardOf(share, chosen, without);
    const after = chosenTalks.includes(talk.id) ? board : boardOf(share, chosen, [...without, talk.id].slice(-MAX_TALKS));
    return [talk.id, before && after ? leverEffect(before, after, { party: talk.actor, name: talk.actorName }) : null];
  })), [boardOf, board, share, chosen, talks, chosenTalks]);
  // What each concession would do before it is chosen, and what a chosen one carries (persona run, December 22, 2026:
  // players could not tell which concession was enough, which opened the way and which only cost points).
  const offerEffects = useMemo(() => Object.fromEntries(offers.map(offer => {
    const selected = chosen.includes(offer.id);
    const other = selected ? chosen.filter(id => id !== offer.id) : toggleOffer(offers, chosen, offer.id, limit);
    // No room for another offer: its card waits, greyed, until the player drops one.
    if (!board || (!selected && !other.includes(offer.id))) return [offer.id, null];
    const next = boardOf(share, other, chosenTalks);
    const decider = { party: offer.party, name: offer.partyName, group: offer.group };
    return [offer.id, next ? (selected ? leverEffect(next, board, decider) : leverEffect(board, next, decider)) : null];
  })), [boardOf, board, offers, chosen, share, chosenTalks, limit]);
  // A talk that moves no gate stays out of the way (unless chosen); it comes back as soon as the package makes it count.
  const idleTalk = (id: string) => !chosenTalks.includes(id) && talkEffects[id]?.kind === 'none';
  const usefulTalks = talks.filter(talk => !idleTalk(talk.id));
  const idleTalks = talks.filter(talk => idleTalk(talk.id));
  const talkItem = (talk: TalkCard) => (
    <li key={talk.id}>
      <TalkCardButton talk={talk} effect={talkEffects[talk.id]} selected={chosenTalks.includes(talk.id)} full={chosenTalks.length >= MAX_TALKS}
        onToggle={() => setChosenTalks(current => (current.includes(talk.id) ? current.filter(id => id !== talk.id) : current.length >= MAX_TALKS ? current : [...current, talk.id]))} />
    </li>
  );
  const presets = useMemo(() => officePackages(run, offers), [run, offers]);
  // A package that carries the whole way, searched in idle moments from the moment the builder opens: where no single
  // lever carries a gate, it is the gate's answer (persona quick check, December 23, 2026: over the Union's red line the
  // gate said only "combine offers", and the player left the idea for dead). The day's puzzle keeps its answer to itself.
  // For the start page's idea the engine worker found it while the visitor read (December 23, 2026): nothing to search.
  // A reading of a red line that arrives while the builder is open starts a new search, from the package that carried
  // before: a softer line never makes the office's package worth less.
  const ahead = useMemo(() => builderAhead(world, idea, readings), [world, idea, readings]);
  const startCarrier = useMemo(() => (daily || ahead?.carrier !== undefined ? null : () => carrierSteps(world, idea, offers, talks, boardOf, carriedBefore(world, idea))), [daily, ahead, world, idea, offers, talks, boardOf]);
  const carrier = useIdleSteps(startCarrier);
  const carried = ahead?.carrier !== undefined ? ahead.carrier : carrier.value;
  useEffect(() => {
    if (carried) rememberCarrier(world, idea, carried);
  }, [world, idea, carried]);
  const searching = !!startCarrier && !carrier.done;
  // Where the package fails, what carries it through: the lever stands at the gate, one tap sets it (persona run,
  // December 22, 2026: the remedy named a lever several screens further down, and players tapped the gate itself).
  // While the search runs, the office's packages wait, so that the gate's answer does not change under the player's eyes.
  const fix = useMemo(() => {
    if (!board?.failsAt) return null;
    const found = gateFix(world, idea, board, { share, offers: chosen, talks: chosenTalks }, offers, talks, { presets: searching ? [] : presets, boardOf, carrier: carried });
    // A lever that would not carry the whole way for certain waits for the search as well: the package may be worth more.
    const after = found && searching ? boardOf(found.levers.share, found.levers.offers, found.levers.talks) : null;
    return found && searching && (!after || after.chance < 1) ? null : found;
  }, [world, idea, board, share, chosen, chosenTalks, offers, talks, presets, boardOf, searching, carried]);
  // The Game Master reads the red lines of the package on screen and of the gate's remedy while the player builds, so that
  // the verdict, the office's suggestions and "Einbringen" know the reading before the tap (persona quick check, December
  // 23, 2026: the office's package for the wealth tax carried, and turned at "Einbringen"). The day's puzzle asks no model.
  const remedyBoard = useMemo(() => (fix ? boardOf(fix.levers.share, fix.levers.offers, fix.levers.talks) : null), [fix, boardOf]);
  useEffect(() => {
    if (daily || !board) return;
    const timer = setTimeout(() => readAhead([board, ...(remedyBoard ? [remedyBoard] : [])]), READ_AHEAD_MS);
    return () => clearTimeout(timer);
  }, [daily, board, remedyBoard, readAhead]);
  // Nothing carries: what bringing it in anyway costs, and the other way out (no promise the office cannot keep).
  const noFix = daily ? 'Kein einzelner Hebel trägt es heute. Kombiniere Angebote und Gespräche.'
    : searching ? 'Deine Büroleiterin sucht ein Paket, das trägt …'
    : board?.failsAt ? `Deine Büroleiterin findet heute kein Paket, das trägt. ${defeatWords(board.failsAt)} Oder versuch eine andere Idee.` : '';
  const applyFix = (levers: Levers) => { setShare(levers.share); setChosen(levers.offers); setChosenTalks(levers.talks); };
  // Only the day's first package compares with the best package, on the result card. The engine worker searches it
  // while the player builds, and nothing waits for it (December 23, 2026: on five of eighteen days the search takes
  // seconds on a phone, and "Einbringen" finished it here). Without a worker it runs here in small slices (persona run,
  // December 22), and "Einbringen" finishes the rest.
  const firstOfDay = useIdeaStore(store => !!store.daily && !store.plan);
  const search = useRef<{ steps: Generator<void, Board | null, void>; done: boolean; value: Board | null } | null>(null);
  useEffect(() => {
    if (!daily || !firstOfDay || searchDailyBest(daily.number)) { search.current = null; return; }
    const entry = { steps: bestBoardSteps(world, idea, offers, talks), done: false, value: null as Board | null };
    search.current = entry;
    let timer: ReturnType<typeof setTimeout>;
    const slice = () => {
      const until = performance.now() + 12;
      while (performance.now() < until) {
        const next = entry.steps.next();
        if (next.done) { entry.done = true; entry.value = next.value; return; }
      }
      timer = setTimeout(slice, 0);
    };
    timer = setTimeout(slice, 0);
    return () => clearTimeout(timer);
  }, [daily, firstOfDay, world, idea, offers, talks]);
  const finishBest = (): Board | null => {
    const entry = search.current;
    if (!entry) return null;
    while (!entry.done) {
      const next = entry.steps.next();
      if (next.done) { entry.done = true; entry.value = next.value; }
    }
    return entry.value;
  };
  const partyOffers = offers.filter(offer => !offer.group);
  const groupOffers = offers.filter(offer => offer.group);
  const fork = run.fork;
  const block = board && fork?.kind === 'route' ? optionBlock(run, { id: 'package', label: '', preview: '', action: { kind: 'introduce', draft: { changes: board.changes.flatMap(change => (change.kind === 'set_parameter' ? [{ institution: change.institution, parameter: change.parameter, value: change.value }] : [])) }, title: board.title } }) : null;

  if (!board) return <p className="text-sm text-muted-foreground">Für diese Idee findet die Welt kein Verfahren.</p>;

  const introduce = () => { void introduceBoard(board, offers, daily ? finishBest() : null, talks); };
  // The bar's button follows the verdict (persona quick check, December 23, 2026: a package that failed for certain
  // offered "Einbringen" in the bar while the gate's remedy stood out of view; both players brought it in, lost, and
  // looped through defeats). Where the package fails for certain and the office has a remedy, or still searches for
  // one, the remedy is the button. Bringing it in anyway stays one quiet tap: a defeat can be a move of its own.
  const doomed = board.chance <= 0;
  const remedy = doomed && (!!fix || searching);

  return (
    // On a desktop the track stands beside the levers and stays in view, so every lever's effect on the gates shows at
    // once (screen audit 2: the right column stood empty and the levers began below the fold). On a phone: one column.
    <div className="pb-32 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start lg:gap-8">
      {/* While the partner reads its red lines, the package holds still: the reading is about this package. */}
      <div inert={!!busy} className={cn('space-y-6 transition-opacity lg:sticky lg:top-6 lg:max-h-[calc(100vh-9rem)] lg:overflow-y-auto', busy && 'opacity-60')}>
        <header className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">{daily ? `Mehrheit des Tages · Nr. ${daily.number}` : lastFailure ? 'Neuer Anlauf' : 'Finde deine Mehrheit'}</p>
          <h1 className="font-display text-3xl font-black leading-[1.05] sm:text-4xl">{daily ? <><span aria-hidden="true">{daily.icon} </span>{daily.title}</> : run.text}</h1>
          {/* Another idea without leaving: the start page's idea is read at once, the player's own may be another. */}
          {!daily && <button type="button" onClick={reset} className="text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-primary">Andere Idee</button>}
          {lastFailure && <p className="rounded-xl border border-warning/40 bg-signal-surface px-3 py-2 text-sm"><GlossaryText text={daily ? `${lastFailure} Für den Tag zählt dein erstes Paket.` : lastFailure} /></p>}
          {(notes.length > 0 || readingAhead) && <div ref={readingRef} className="space-y-2">{notes.map(note => (
            <p key={note.actor + note.text} className={cn('rounded-xl border px-3 py-2 text-sm', note.harder ? 'border-warning/40 bg-signal-surface' : 'border-border bg-card')}>
              <span className="mr-1.5 inline-flex items-center gap-1 rounded-full bg-primary/10 px-1.5 py-0.5 align-[1px] text-[11px] font-bold text-primary" title={`Von der KI eingeschätzt (${note.model})`}>
                <Sparkles className="h-3 w-3" aria-hidden="true" /><span aria-hidden="true">KI</span><span className="sr-only">von der KI eingeschätzt:</span>
              </span>
              <GlossaryText text={`${note.text}.`} />
              {note.reason && <span className="mt-1 block text-muted-foreground">„{note.reason}“</span>}
            </p>
          ))}
          {/* Where the reading will stand, in its words, while the Game Master reads: nothing waits for it. */}
          {readingAhead && (
            <p className="flex items-center gap-1.5 rounded-xl border border-dashed border-border px-3 py-2 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-1.5 py-0.5 text-[11px] font-bold text-primary">
                <Sparkles className="h-3 w-3" aria-hidden="true" /><span aria-hidden="true">KI</span><span className="sr-only">Die KI schätzt ein:</span>
              </span>
              <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" />
              <span className="min-w-0">{readingAhead.text}</span>
            </p>
          )}</div>}
          <p className="text-sm text-muted-foreground">Schnür ein Paket, das durch alle Stationen kommt – mit so viel von deiner Idee und so wenig Zugeständnissen wie möglich. Jede Station rechnet sofort neu, nach heutigem Stand.</p>
        </header>

        <Track board={board} fix={fix} onFix={applyFix} noFix={noFix} offers={offers} talks={talks}
          effects={effects} timing={effects ? projectedTiming(world, effects, board.months, electionRound) : null} />
      </div>

      <div inert={!!busy} className={cn('mt-6 space-y-6 transition-opacity lg:mt-0', busy && 'opacity-60')}>
        {canScale && (
          <section aria-labelledby="share-title" className="space-y-2">
            <h2 id="share-title" className="flex items-center gap-2 font-display text-lg font-bold"><Scale className="h-5 w-5 text-primary" aria-hidden="true" />Wie viel deiner Idee?</h2>
            <div role="radiogroup" aria-labelledby="share-title" className="grid grid-cols-4 gap-1.5 rounded-2xl bg-muted p-1.5">
              {SHARES.map(value => (
                <button key={value} type="button" role="radio" aria-checked={share === value} onClick={() => setShare(value)}
                  className={cn('rounded-xl py-2.5 font-numeric text-base font-bold transition-all focus-visible:outline-2 focus-visible:outline-primary',
                    share === value ? 'bg-card text-foreground shadow-md' : 'text-muted-foreground hover:text-foreground')}>
                  {Math.round(value * 100)} %
                </button>
              ))}
            </div>
            <p className="text-sm text-muted-foreground"><GlossaryText text={shareLabel(world, idea, share)} /></p>
          </section>
        )}

        <section aria-labelledby="offers-title" className="space-y-3">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="offers-title" className="flex items-center gap-2 font-display text-lg font-bold"><Users className="h-5 w-5 text-primary" aria-hidden="true" />Was bietest du an?</h2>
            <span className="shrink-0 whitespace-nowrap font-numeric text-sm text-muted-foreground">{chosen.length} von {limit}</span>
          </div>
          {partyOffers.length ? (
            <>
              <p className="text-sm text-muted-foreground">Was die Parteien wollen, die noch Nein sagen – aus ihren eigenen Zielen. Jedes Zugeständnis kostet Punkte.</p>
              <ul className="space-y-2.5">
                {partyOffers.map(offer => (
                  <li key={offer.id}>
                    <OfferCard offer={offer} effect={offerEffects[offer.id]} selected={chosen.includes(offer.id)} full={chosen.length >= limit} onToggle={() => setChosen(current => toggleOffer(offers, current, offer.id, limit))} />
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="rounded-2xl border border-dashed border-border p-4 text-sm text-muted-foreground">Niemand verlangt heute etwas: Wer Nein sagt, will nichts, was du geben könntest – oder alle sind schon dafür.</p>
          )}
        </section>

        {(board.campaigns.length > 0 || groupOffers.length > 0) && (
          <section aria-labelledby="groups-title" className="space-y-3">
            <h2 id="groups-title" className="flex items-center gap-2 font-display text-lg font-bold"><Megaphone className="h-5 w-5 text-primary" aria-hidden="true" />Wer macht mobil?</h2>
            <p className="text-sm text-muted-foreground">Verbände kämpfen für oder gegen dein Paket und ziehen die Parteien mit, die ihnen nahestehen. Ein Angebot kann eine Kampagne verhindern – es steht dann im Gesetz.</p>
            {board.campaigns.length > 0 && <CampaignList campaigns={board.campaigns} />}
            {groupOffers.length > 0 && (
              <ul className="space-y-2.5">
                {groupOffers.map(offer => (
                  <li key={offer.id}>
                    <OfferCard offer={offer} effect={offerEffects[offer.id]} selected={chosen.includes(offer.id)} full={chosen.length >= limit} onToggle={() => setChosen(current => toggleOffer(offers, current, offer.id, limit))} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {talks.length > 0 && (
          <section aria-labelledby="talks-title" className="space-y-3">
            <div className="flex items-baseline justify-between gap-3">
              <h2 id="talks-title" className="flex items-center gap-2 font-display text-lg font-bold"><MessagesSquare className="h-5 w-5 text-primary" aria-hidden="true" />Wen schickst du ins Gespräch?</h2>
              <span className="shrink-0 whitespace-nowrap font-numeric text-sm text-muted-foreground">{chosenTalks.length} von {MAX_TALKS}</span>
            </div>
            <p className="text-sm text-muted-foreground">Vor der Abstimmung redet dein Team mit denen, die entscheiden. Ein gutes Gespräch kann eine Zitterpartie sicher machen – aber es kostet Zeit und Vertrauen.</p>
            {usefulTalks.length > 0 ? (
              <ul className="space-y-2.5">{usefulTalks.map(talkItem)}</ul>
            ) : (
              <p className="rounded-2xl border border-dashed border-border p-4 text-sm text-muted-foreground">Mit diesem Paket würde heute kein Gespräch an einer Station etwas ändern.</p>
            )}
            {idleTalks.length > 0 && (
              <details className="group rounded-2xl border border-border px-3 py-2">
                <summary className="flex cursor-pointer list-none items-center gap-2 text-sm text-muted-foreground [&::-webkit-details-marker]:hidden">
                  <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden="true" />
                  {idleTalks.length === 1 ? 'Ein weiteres Gespräch ändert' : `${idleTalks.length} weitere Gespräche ändern`} heute nichts
                </summary>
                <ul className="mt-2 space-y-2.5">{idleTalks.map(talkItem)}</ul>
              </details>
            )}
          </section>
        )}

        {presets.length > 0 && (
          <section aria-labelledby="presets-title" className="space-y-2">
            <h2 id="presets-title" className="text-sm font-semibold text-muted-foreground">Vorschläge deiner Büroleiterin</h2>
            <div className="flex flex-wrap gap-2">
              {presets.map(preset => (
                <button key={preset.id} type="button" onClick={() => { setShare(preset.share); setChosen(preset.offers); }}
                  className="rounded-full border border-border bg-card px-3.5 py-1.5 text-sm transition-colors hover:border-foreground/40 focus-visible:outline-2 focus-visible:outline-primary">
                  {preset.label}
                </button>
              ))}
            </div>
          </section>
        )}

        <ScoreDetails board={board} />
        {side}
      </div>

      <section aria-label="Dein Paket" className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_-12px_30px_-18px_rgb(8_15_28/0.45)] backdrop-blur-lg">
        <div className="mx-auto flex w-full max-w-[860px] lg:max-w-[1152px] items-center gap-3">
          <div className="min-w-0 flex-1" aria-live="polite">
            {busy ? (
              // The partner reads its red lines before the package goes in: the verdict waits for that reading.
              <p role="status" className="flex items-center gap-2 text-sm font-semibold"><Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />{busy}</p>
            ) : (
              <>
                <Verdict board={board} />
                {remedy ? <RemedyLine fix={fix} />
                  : <p className="font-numeric text-sm text-muted-foreground"><span className="text-lg font-black text-foreground">{signed(board.chance > 0 ? board.score.total : 0)}</span> {board.chance > 0 ? 'Punkte, wenn es so Gesetz wird' : 'Punkte, solange es scheitert'}{board.chance > 0 && board.chance < 1 ? ` · im Schnitt ${signed(board.expected)}` : ''}</p>}
              </>
            )}
          </div>
          {remedy ? (
            <div className="flex shrink-0 flex-col items-center">
              <Button size="lg" className="h-12 px-6 text-base" disabled={!fix || !!busy} onClick={() => fix && applyFix(fix.levers)}>
                {!fix && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}Übernehmen
              </Button>
              <button type="button" disabled={!!block || !!busy} onClick={introduce}
                className="h-8 px-2 text-xs font-semibold text-muted-foreground underline underline-offset-4 transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary disabled:pointer-events-none disabled:opacity-50">
                Trotzdem einbringen
              </button>
            </div>
          ) : (
            <Button size="lg" variant={doomed ? 'outline' : 'default'} className={cn('h-12 shrink-0 text-base', doomed ? 'px-4' : 'px-6')} disabled={!!block || !!busy} onClick={introduce}>{doomed ? 'Trotzdem einbringen' : 'Einbringen'}</Button>
          )}
        </div>
        {block && <p className="mx-auto mt-1 max-w-[860px] lg:max-w-[1152px] text-xs text-warning">{block}</p>}
      </section>
    </div>
  );
}

function Verdict({ board }: { board: Board }) {
  const gamble = board.chance > 0 && board.chance < 1;
  const tight = board.today && !board.secure;
  const [tone, Icon, words] = board.chance <= 0 ? ['text-destructive', X, `Scheitert ${board.failsAt?.phrase ?? ''}`] as const
    : gamble ? ['text-warning', Dices, `Zitterpartie: ${percent(board.chance)} % Chance`] as const
    : tight ? ['text-warning', AlertTriangle, 'Trägt heute – aber knapp'] as const
    : ['text-success', Check, 'Trägt heute, mit Puffer'] as const;
  return (
    <p className={cn('flex items-start gap-1.5 text-sm font-bold leading-tight', tone)}>
      <Icon className="mt-px h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="line-clamp-2">{words}</span>
    </p>
  );
}

/** The procedure as a track of gates, top to bottom; each gate decides today. Where it leads, what the law would do. */
function Track({ board, fix, onFix, noFix, offers, talks, effects, timing }: { board: Board; fix: GateFix | null; onFix: (levers: Levers) => void; /** What the gate says when nothing carries it (or while the office searches). */ noFix: string; offers: Offer[]; talks: TalkCard[]; effects: ProjectedEffects | null; timing: ProjectedTiming | null }) {
  return (
    <section aria-label={`Der Weg: ${board.procedure}, rund ${board.months} Monate`} className="relative rounded-[28px] border border-border bg-card p-4 sm:p-6">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="font-display text-lg font-bold">Der Weg</h2>
        <p className="text-xs text-muted-foreground"><GlossaryText text={board.procedure} /> · rund {board.months} Monate</p>
      </div>
      <ol className="relative space-y-3">
        <span aria-hidden="true" className="absolute bottom-6 left-[19px] top-6 w-0.5 rounded-full bg-border" />
        {board.gates.map(gate => <GateRow key={gate.stage} gate={gate} fix={gate.stage === board.failsAt?.stage ? fix : undefined} onFix={onFix} noFix={noFix} offers={offers} talks={talks} />)}
        <li className="relative flex items-center gap-3 pl-0">
          <span className={cn('relative z-10 flex h-10 w-10 items-center justify-center rounded-full border-2 transition-colors duration-500', board.chance >= 1 ? 'border-success bg-success text-success-foreground' : board.chance > 0 ? 'border-warning bg-card text-warning' : 'border-border bg-muted text-muted-foreground')} aria-hidden="true">
            <Landmark className="h-5 w-5" />
          </span>
          <span className={cn('font-display text-base font-bold transition-colors', board.chance >= 1 ? 'text-success' : board.chance > 0 ? 'text-warning' : 'text-muted-foreground')}>{board.chance >= 1 ? 'Gesetz – nach heutigem Stand' : board.chance > 0 ? `Gesetz – mit ${percent(board.chance)} % Chance` : 'Gesetz'}</span>
        </li>
      </ol>
      {effects && timing && <PackageEffects effects={effects} timing={timing} />}
    </section>
  );
}

/**
 * Where the track leads: what the package would do once it works, at today's figures, in the words the debrief and
 * Lage use after „Beschlossen“ (vision 3, meaningful agency: the stakes before commitment). Three lines in view, one
 * of each kind; the rest and every household group one tap deeper. Each lever's cost shows where it lands.
 */
function PackageEffects({ effects, timing }: { effects: ProjectedEffects; timing: ProjectedTiming }) {
  const lines = lawEffectLines(effects);
  const shown = weightiestLines(lines);
  const more = lines.filter(line => !shown.includes(line));
  const households = [...effects.households].filter(entry => Math.abs(entry.euros) >= 0.5).sort((a, b) => a.euros - b.euros).slice(0, 8);
  const widest = Math.max(1, ...households.map(entry => Math.abs(entry.euros)));
  if (!shown.length && !households.length) return null;
  return (
    <div aria-label="Was dein Paket bewirkt" role="group" className="mt-4 border-t border-border/70 pt-3">
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">Wenn es voll wirkt</p>
      {shown.length > 0 && <EffectLines lines={shown} className="mt-0.5" />}
      <p className={cn('mt-1 text-xs', timing.afterElection ? 'text-warning' : 'text-muted-foreground')}>
        {timing.text}{timing.afterElection ? ' – erst nach der Wahl.' : '.'} Gerechnet mit den Zahlen von heute.
      </p>
      {(more.length > 0 || households.length > 0) && (
        <details className="group mt-2">
          <summary className="flex cursor-pointer list-none items-center gap-1.5 text-sm font-semibold text-primary [&::-webkit-details-marker]:hidden">
            <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden="true" />Alle Wirkungen, wer gewinnt, wer zahlt
          </summary>
          {more.length > 0 && <EffectLines lines={more} className="mt-1" />}
          {households.length > 0 && (
            <>
              <p className="mt-3 text-xs text-muted-foreground">Euro pro Haushalt und Monat, Durchschnitt der Gruppe</p>
              <ul className="mt-2 space-y-2">
                {households.map(entry => (
                  <li key={entry.segment} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-center gap-3 text-sm">
                    <span className="truncate">{entry.label}</span>
                    <span className="h-2.5 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full transition-[width] duration-500" style={{ width: `${(Math.abs(entry.euros) / widest) * 100}%`, background: entry.euros < 0 ? 'var(--color-nein)' : 'var(--color-ja)' }} /></span>
                    <span className="font-numeric text-right">{entry.euros > 0 ? '+' : '−'}{Math.abs(Math.round(entry.euros)).toLocaleString('de-DE')} €</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </details>
      )}
    </div>
  );
}

const VERDICT_STYLE: Record<Gate['verdict'], string> = {
  pass: 'border-success bg-success text-success-foreground',
  tight: 'border-warning bg-warning text-warning-foreground',
  long: 'border-warning bg-card text-warning',
  fail: 'border-destructive bg-destructive text-destructive-foreground',
};

function GateRow({ gate, fix, onFix, noFix, offers, talks }: { gate: Gate; /** What carries the package through, when this is the gate where it fails (null: nothing within reach). */ fix?: GateFix | null; onFix: (levers: Levers) => void; noFix: string; offers: Offer[]; talks: TalkCard[] }) {
  const [open, setOpen] = useState(false);
  // An opened gate shows its reasons in view, not behind the bar at the foot of the screen (persona quick check after
  // PR 112: the Bundesrat's row opened beneath the bar, and the tap seemed to do nothing).
  const reasons = useRef<HTMLUListElement | null>(null);
  useEffect(() => {
    if (open) reasons.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }, [open]);
  const odds = gate.chance > 0 && gate.chance < 1;
  const Icon = gate.verdict === 'fail' ? X : odds ? Dices : gate.verdict === 'tight' ? AlertTriangle : Check;
  const deciders = gate.seats.filter(seat => seat.reason && seat.reason !== 'eigener Vorschlag' && seat.reason !== 'hat bereits zugestimmt').map(seat => seat.name);
  const who = deciders.length ? deciders.map(name => withArticle(name, 'genitive')).join(' und ') : 'des Partners';
  const dim = !gate.reached;
  return (
    <li className={cn('relative flex gap-3 transition-opacity duration-300', dim && 'opacity-45')}>
      <span key={`${gate.verdict}:${gate.reached}`} className={cn('relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 animate-scale-in', dim ? 'border-border bg-card text-muted-foreground' : VERDICT_STYLE[gate.verdict])} aria-hidden="true">
        {dim ? <span className="font-numeric text-sm font-bold">{gate.stage + 1}</span> : <Icon className="h-5 w-5" strokeWidth={3} />}
      </span>
      <div className="min-w-0 flex-1 pb-1">
        <button type="button" onClick={() => setOpen(value => !value)} aria-expanded={open} className="flex w-full items-start justify-between gap-2 text-left focus-visible:outline-2 focus-visible:outline-primary">
          <span className="min-w-0">
            <span className="block font-display text-base font-bold leading-tight">{gate.label}</span>
            <span className="block text-xs text-muted-foreground">{gate.rule}{gate.total > 0 && gate.kind !== 'coalition' ? ` · ${countsOf(gate)}` : ''}</span>
          </span>
          <ChevronDown className={cn('mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform', open && 'rotate-180')} aria-hidden="true" />
        </button>
        <div className="mt-2">
          {gate.kind === 'coalition' ? <CoalitionSeats gate={gate} /> : gate.kind === 'bundesrat' ? <LandTiles gate={gate} /> : gate.total > 0 ? <SeatBar gate={gate} /> : null}
        </div>
        {dim ? <p className="mt-1.5 text-xs text-muted-foreground">Käme nach heutigem Stand nicht bis hierher.</p>
          : gate.verdict === 'fail' && gate.blocker ? (
            <div className="mt-1.5 space-y-1">
              <p className="text-sm font-medium text-destructive"><GlossaryText text={gate.blocker} /></p>
              {fix ? <FixLine fix={fix} gate={gate} onFix={onFix} offers={offers} talks={talks} />
                : fix === null ? <p className="text-xs text-muted-foreground" aria-live="polite"><span className="font-semibold text-foreground/85">Was hilft: </span>{noFix}</p>
                : gate.remedy && <p className="text-xs text-muted-foreground"><span className="font-semibold text-foreground/85">Was hilft: </span>{gate.remedy}</p>}
            </div>
          )
          : gate.kind === 'court' ? <p className={cn('mt-1.5 text-xs font-medium', gate.verdict === 'tight' ? 'text-warning' : 'text-muted-foreground')}><GlossaryText text={gate.note} /></p>
          : odds ? <OddsLine chance={gate.chance} yes={gate.verdict === 'tight'} who={who} />
          : gate.verdict === 'tight' ? <p className="mt-1.5 text-xs font-medium text-warning">Nur knapp: Bis zur Abstimmung kann es kippen.</p> : null}
        {open && (
          <ul ref={reasons} className="mt-2 scroll-mb-40 space-y-1 rounded-xl bg-muted/60 p-3 text-xs text-muted-foreground">
            {gate.seats.filter(seat => seat.reason).slice(0, 6).map(seat => <li key={seat.id}><strong className="text-foreground">{seat.name}</strong>: <GlossaryText text={seat.reason} /></li>)}
            {(gate.kind === 'court' || !gate.seats.some(seat => seat.reason)) && <li><GlossaryText text={gate.note} /></li>}
          </ul>
        )}
      </div>
    </li>
  );
}

/** What carries the package through the gate where it fails, and one tap that sets it. */
function FixLine({ fix, gate, onFix, offers, talks }: { fix: GateFix; gate: Gate; onFix: (levers: Levers) => void; offers: Offer[]; talks: TalkCard[] }) {
  const share = `${Math.round(fix.levers.share * 100)} %`;
  const [text, action] = fix.kind === 'share' ? [`Mit ${share} deiner Idee geht es ${gate.phrase} durch.`, `${share} nehmen`]
    : fix.kind === 'offer' ? [`${fix.offer.head} – ${withoutNumbers(fix.offer.label)} (−${fix.offer.cost} Punkte).`, 'Anbieten']
    : fix.kind === 'talk' ? [`${fix.talk.personName} spricht vorher mit ${withArticle(fix.talk.actorName, 'dative')}.`, 'Gespräch einplanen']
    // A package that carries only at a loss says so (live check, December 23, 2026: after the Union's reading the office's
    // package stood at −19 points, under the same words as one that pays).
    : fix.kind === 'package' ? [fix.chance >= 1 ? `Deine Büroleiterin findet ein Paket, das trägt${fix.score < 0 ? ', aber mehr kostet, als deine Idee bringt' : ''} (${signed(fix.score)} Punkte):` : `Deine Büroleiterin findet ein Paket mit Chance (${percent(fix.chance)} % Chance, ${signed(fix.score)} Punkte):`, 'Übernehmen']
    : [`Der Vorschlag deiner Büroleiterin: ${fix.label}.`, 'Übernehmen'];
  // A package of several levers reads as the cards it takes, one line each (on a phone a sentence of four concessions
  // and two talks ran over five lines).
  const lines = fix.kind === 'package' ? packageLines(fix.levers, offers, talks) : null;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
      <div className="min-w-0 flex-1 basis-52 text-xs text-muted-foreground">
        <p><span className="font-semibold text-foreground/85">Was hilft: </span>{text}</p>
        {lines && <ul className="mt-1 list-disc space-y-0.5 pl-4">{lines.map(line => <li key={line}>{line}</li>)}</ul>}
      </div>
      <Button type="button" size="sm" variant="outline" className="h-9 shrink-0 border-primary/60 text-sm font-semibold" onClick={() => onFix(fix.levers)}>{action}</Button>
    </div>
  );
}

/**
 * The gate's remedy in the bar, in a few words: what „Übernehmen“ sets and what
 * the package is worth then. The gate itself names the cards one by one.
 */
function RemedyLine({ fix }: { fix: GateFix | null }) {
  if (!fix) return <p className="text-sm text-muted-foreground">Deine Büroleiterin sucht ein Paket …</p>;
  const what = fix.kind === 'share' ? `nur ${Math.round(fix.levers.share * 100)} % deiner Idee`
    : fix.kind === 'offer' ? `${fix.offer.head} – ${withoutNumbers(fix.offer.label).split(':')[0].trim()}`
    : fix.kind === 'talk' ? `${fix.talk.personName} spricht mit ${withArticle(fix.talk.actorName, 'dative')}`
    : fix.kind === 'package' ? `das Paket deiner Büroleiterin${fix.chance < 1 ? ` (${percent(fix.chance)} % Chance)` : ''}`
    : `der Vorschlag „${fix.label}“`;
  return (
    <p className="text-sm text-muted-foreground">
      <span className="font-semibold text-foreground/85">Was hilft: </span>{what} · <span className="font-numeric font-bold text-foreground">{signed(fix.score)}</span> Punkte
    </p>
  );
}

/**
 * The odds of a gate the partners' form on the day decides: a meter and one
 * sentence. Today's verdict is the forecast; the day itself can tip it.
 */
function OddsLine({ chance, yes, who }: { chance: number; yes: boolean; who: string }) {
  const value = percent(chance);
  return (
    <div className="mt-2 space-y-1">
      <div className="flex h-2 w-full overflow-hidden rounded-full bg-destructive/20" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={value} aria-label={`Chance auf ein Ja: ${value} %`}>
        <span className="h-full rounded-full bg-warning transition-[width] duration-500 ease-out" style={{ width: `${value}%` }} />
      </div>
      <p className="text-xs font-medium text-warning">
        {yes ? `Heute knapp dafür – ${value} % Chance, dass es am Tag der Entscheidung hält. Die Tagesform ${who} entscheidet.`
          : `Heute knapp dagegen – doch mit ${value} % Chance kippt es am Tag der Entscheidung. Ein Wagnis.`}
      </p>
    </div>
  );
}

const VOTE_WORD = { yes: 'Ja', no: 'Nein', abstain: 'Enthaltung' } as const;

/** A score with a typographic minus. */
const signed = (value: number) => (value < 0 ? `−${Math.abs(value)}` : `${value}`);

/** The count that decides a gate, in the gate's own terms. */
function countsOf(gate: Gate): string {
  if (gate.rule === 'Kein Einspruch der Länder') return `${gate.no} Nein, Einspruch ab ${gate.required}`;
  if (gate.rule === 'Mehr Ja als Nein') return `${gate.yes} Ja, ${gate.no} Nein`;
  return `${gate.yes} Ja, nötig ${gate.required}`;
}

function CoalitionSeats({ gate }: { gate: Gate }) {
  return (
    <div className="flex flex-wrap gap-2">
      {gate.seats.map(seat => (
        <span key={seat.id} className={cn('inline-flex items-center gap-2 rounded-full border-2 py-1 pl-1 pr-3 text-sm font-semibold transition-colors duration-300', seat.vote === 'yes' ? 'border-ja bg-ja-surface' : 'border-nein bg-nein-surface')}>
          <span className="h-6 w-6 rounded-full" style={{ background: seat.color }} aria-hidden="true" />
          {seat.name}: {VOTE_WORD[seat.vote]}
        </span>
      ))}
    </div>
  );
}

/** The chamber as one bar: yes from the left in the parties' colours, no from the right, the line that must be crossed. */
export function SeatBar({ gate }: { gate: Gate }) {
  const total = gate.seats.reduce((sum, seat) => sum + seat.weight, 0) || gate.total || 1;
  // "More yes than no": the line is half of the votes cast; otherwise the votes the rule requires.
  const needed = gate.rule === 'Mehr Ja als Nein' ? (gate.yes + gate.no) / 2 : gate.required;
  const line = Math.min(100, (needed / total) * 100);
  const against = gate.seats.filter(seat => seat.vote !== 'yes');
  const words = gate.seats.map(seat => `${seat.name} ${VOTE_WORD[seat.vote]} (${seat.weight})`).join(', ');
  return (
    <div className="relative pt-1" role="img" aria-label={`${gate.label}: ${gate.yes} Ja, nötig ${gate.required}. ${words}`}>
      <div className="flex h-5 w-full overflow-hidden rounded-full bg-muted">
        {gate.seats.map(seat => (
          <span key={seat.id} title={`${seat.name}: ${VOTE_WORD[seat.vote]} (${seat.weight})`}
            className="h-full border-r border-card/70 transition-[width] duration-500 ease-out last:border-r-0"
            style={{ width: `${(seat.weight / total) * 100}%`, background: seat.vote === 'yes' ? seat.color : 'transparent', boxShadow: seat.vote === 'yes' ? undefined : `inset 0 0 0 1.5px ${seat.color}`, opacity: seat.vote === 'abstain' ? 0.5 : 1 }} />
        ))}
      </div>
      <span aria-hidden="true" className="absolute -bottom-1 top-0 h-7 w-0.5 rounded-full bg-foreground transition-[left] duration-500" style={{ left: `calc(${line}% - 1px)` }} />
      {against.length > 0 && <p className="mt-2 text-xs text-muted-foreground">Nicht dafür: {against.map(seat => `${seat.name} (${seat.weight}${seat.vote === 'abstain' ? ', Enthaltung' : ''})`).join(', ')}</p>}
    </div>
  );
}

function LandTiles({ gate }: { gate: Gate }) {
  return (
    <ul className="grid grid-cols-8 gap-1" aria-label={`${gate.label}: ${gate.yes} von ${gate.total} Stimmen dafür, nötig ${gate.required}`}>
      {gate.seats.map(seat => {
        const code = seat.id.split(':')[0].replace('land.', '').toUpperCase();
        return (
          <li key={seat.id} title={`${seat.name}: ${VOTE_WORD[seat.vote]} (${seat.weight} Stimmen)`}
            className={cn('flex aspect-square flex-col items-center justify-center rounded-md text-[10px] font-bold leading-none transition-colors duration-500',
              seat.vote === 'yes' ? 'bg-ja text-white' : seat.vote === 'no' ? 'bg-nein text-white' : 'bg-muted text-muted-foreground')}>
            {code}<span className="mt-0.5 font-numeric text-[9px] font-medium opacity-80">{seat.weight}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** The tone of a lever's effect: what carries or opens in the success colour, a step closer bright, nothing or a loss muted, a turn against the package as a warning. */
const EFFECT_TONE: Record<LeverEffect['kind'], string> = {
  carries: 'text-success', opens: 'text-success', closer: 'text-foreground', weaker: 'text-muted-foreground', none: 'text-muted-foreground', hurts: 'text-warning',
};

function OfferCard({ offer, effect, selected, full, onToggle }: { offer: Offer; /** What it does to the package, as the gates answer today. */ effect?: LeverEffect | null; selected: boolean; full: boolean; onToggle: () => void }) {
  return (
    <button type="button" aria-pressed={selected} onClick={onToggle} disabled={!selected && full}
      className={cn('lift group relative flex w-full items-stretch gap-3 overflow-hidden rounded-2xl border-2 bg-card p-3.5 text-left transition-all focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50',
        selected ? 'shadow-lg' : 'border-border')}
      style={selected ? { borderColor: offer.color } : undefined}>
      <span aria-hidden="true" className="w-1.5 shrink-0 rounded-full" style={{ background: offer.color }} />
      <span className="min-w-0 flex-1">
        <span className="block text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{offer.head}</span>
        <span className="mt-0.5 block text-sm font-semibold leading-snug" title={offer.label.replace(/[\u2060]/g, '')}>{withoutNumbers(offer.label)}</span>
        {effect && <span data-effect={effect.kind} className={cn('mt-1 block text-xs font-semibold', EFFECT_TONE[effect.kind])}>{effect.text}</span>}
        <span className="mt-0.5 block text-xs text-muted-foreground"><span className="font-numeric font-bold text-destructive">−{offer.cost} Punkte</span> · {offer.costWord}</span>
      </span>
      <span aria-hidden="true" className={cn('flex h-8 w-8 shrink-0 items-center justify-center self-center rounded-full border-2 transition-all', selected ? 'border-transparent text-white' : 'border-border text-muted-foreground group-hover:border-foreground/40')}
        style={selected ? { background: offer.color } : undefined}>
        {selected ? <Check className="h-4 w-4" strokeWidth={3} /> : <Plus className="h-4 w-4" />}
      </span>
    </button>
  );
}

/** The campaigns the package draws: against first, each with the parties it pulls. */
function CampaignList({ campaigns }: { campaigns: CampaignView[] }) {
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Kampagnen der Verbände">
      {campaigns.map(campaign => (
        <li key={campaign.id} className={cn('rounded-2xl border-2 px-3 py-1.5 text-sm transition-colors duration-300', campaign.stance === 'against' ? 'border-nein bg-nein-surface' : 'border-ja bg-ja-surface')}>
          <span className="font-semibold">{campaign.name}</span> {campaign.stance === 'against' ? 'dagegen' : 'dafür'}
          {campaign.pulls.length > 0 && <span className="block text-xs text-muted-foreground">zieht {campaign.pulls.join(', ')}</span>}
        </li>
      ))}
    </ul>
  );
}

function TalkCardButton({ talk, effect, selected, full, onToggle }: { talk: TalkCard; effect: LeverEffect | null | undefined; selected: boolean; full: boolean; onToggle: () => void }) {
  return (
    <button type="button" aria-pressed={selected} onClick={onToggle} disabled={!selected && full}
      className={cn('lift group relative flex w-full items-stretch gap-3 overflow-hidden rounded-2xl border-2 bg-card p-3.5 text-left transition-all focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50',
        selected ? 'shadow-lg' : 'border-border')}
      style={selected ? { borderColor: talk.color } : undefined}>
      <span aria-hidden="true" className="w-1.5 shrink-0 rounded-full" style={{ background: talk.color }} />
      <span className="min-w-0 flex-1">
        <span className="block text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Gespräch mit {withArticle(talk.actorName, 'dative')}</span>
        <span className="mt-0.5 block text-sm font-semibold leading-snug">{talk.personName} <span className="font-normal text-muted-foreground">· {talk.office}</span></span>
        {effect && <span data-effect={effect.kind} className={cn('mt-1 block text-xs font-semibold', EFFECT_TONE[effect.kind])}>{effect.text}</span>}
        <span className="mt-0.5 block text-xs text-muted-foreground"><span className="font-numeric font-bold text-destructive">−{talk.cost} Punkte</span> · {talk.why}</span>
      </span>
      <span aria-hidden="true" className={cn('flex h-8 w-8 shrink-0 items-center justify-center self-center rounded-full border-2 transition-all', selected ? 'border-transparent text-white' : 'border-border text-muted-foreground group-hover:border-foreground/40')}
        style={selected ? { background: talk.color } : undefined}>
        {selected ? <Check className="h-4 w-4" strokeWidth={3} /> : <Plus className="h-4 w-4" />}
      </span>
    </button>
  );
}

function ScoreDetails({ board }: { board: Board }) {
  return (
    <details className="rounded-2xl border border-border bg-card px-4 py-3 text-sm">
      <summary className="cursor-pointer font-semibold">So zählen die Punkte</summary>
      <ul className="mt-2 space-y-1">
        {board.score.lines.map((line, index) => (
          <li key={`${index}:${line.label}`} className="flex justify-between gap-3"><span className="text-muted-foreground"><GlossaryText text={line.label} /></span><span className={cn('font-numeric font-bold', line.points < 0 ? 'text-destructive' : 'text-success')}>{line.points > 0 ? '+' : line.points < 0 ? '−' : ''}{Math.abs(line.points)}</span></li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-muted-foreground">Gezählt wird, was am Ende Gesetz wird: Scheitert der Entwurf unterwegs, gibt es keine Punkte. Ein Zugeständnis kostet 5 Punkte, mehr, wenn es deiner Partei wehtut oder neue Schulden macht; ein Gespräch 3. Die Punkte ändern nichts an der Welt.</p>
    </details>
  );
}
