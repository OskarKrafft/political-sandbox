"use client";

import { useMemo, useState } from 'react';
import { ArrowRight, Flame, Trophy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { GameState } from '@/lib/types/game-state';
import { edgePercent, OUTCOME_WORDS, type WedgeBoard } from '@/lib/game-engine/wedge';
import { wedgeNumber, wedgeShareText, type WedgeChallenge, type WedgePlay, type WedgeResult } from '@/lib/game-engine/wedge-daily';
import { streakOf } from '@/lib/game-engine/daily';
import { saveWedgeResult, todayParts } from '@/lib/daily-results';
import { SeatBar } from './MajorityBuilder';
import { CountUp, ShareDaily } from './DailyResult';
import { CoalitionRift, OutcomeLine, signed } from './WedgeBuilder';

/**
 * The vote the world held on the day's motion (December 14, 2026): the
 * coalition as it came out of it, the scene the world told, the score from
 * the real record against the forecast and the best motion of the day, the
 * share card and the streak — and the way on into the full game as the
 * opposition party the player just led.
 */
export function WedgeResultCard({ challenge, board, play, best, onContinue }: {
  challenge: WedgeChallenge;
  board: WedgeBoard;
  play: WedgePlay;
  best: { score: number; outcome: WedgeBoard['outcome']; motion: string; talks: number } | null;
  onContinue: (state: GameState) => void;
}) {
  const world = play.state.world!;
  const result: WedgeResult = useMemo(() => ({
    number: challenge.number, party: challenge.party, outcome: play.outcome, passes: play.passes, score: play.score.total,
    talks: board.talks.length, wings: board.wingsAgainst.length,
  }), [challenge, play, board]);
  // The first result of a day is kept (saving again changes nothing); the streak counts it.
  const [streak] = useState(() => streakOf(Object.keys(saveWedgeResult(result)).map(Number), wedgeNumber(...todayParts())));
  // The rift as the vote left it: a split breaks it whatever the forecast said.
  const rift = { ...board, outcome: play.outcome, want: play.outcome === 'split' ? Math.max(board.want, board.breakRanks) : board.want };
  const beatBest = best && play.score.total >= best.score;
  const own = world.actors[world.meta.player]?.displayName ?? challenge.party;
  return (
    <div className="space-y-6">
      <section aria-label="Die Abstimmung" className="animate-fade-in overflow-hidden rounded-[28px] border-2 border-primary/40 bg-gradient-to-br from-primary/10 via-card to-card p-5 sm:p-7">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">Antrag des Tages · Nr. {challenge.number}</p>
        <CoalitionRift board={rift} player={world.meta.player} />
        {!play.scene && <OutcomeLine outcome={play.outcome} />}
        <h1 className="mt-1 font-display text-2xl font-black leading-tight sm:text-3xl">{play.scene?.title ?? OUTCOME_WORDS[play.outcome]}</h1>
        {play.scene && <p className="mt-2 text-sm text-muted-foreground">{play.scene.description}</p>}
        <p className="mt-1 text-xs text-muted-foreground">{board.motion}</p>
        {play.gate && <div className="mt-4"><SeatBar gate={play.gate} /></div>}
        {!play.record && <p className="mt-3 text-sm text-warning">Der Antrag kam nicht zur Abstimmung.</p>}
      </section>

      <section aria-label="Deine Punkte" className="rounded-[28px] border border-border bg-card p-5 sm:p-7">
        <div className="flex items-end gap-4">
          <CountUp value={play.score.total} className={cn('font-numeric text-6xl font-black leading-none', play.score.total < 0 && 'text-destructive')} />
          <p className="pb-1 text-sm text-muted-foreground">Punkte{board.score.total !== play.score.total ? ` · vorhergesagt waren ${board.score.total}` : ''}</p>
        </div>
        <p className="mt-3 text-2xl" aria-hidden="true">{play.outcome === 'split' ? '🟩' : play.outcome === 'bound' ? '🟨' : '🟥'}</p>
        <ul className="mt-2 space-y-1 text-sm">
          {play.score.lines.map((line, index) => (
            <li key={`${index}:${line.label}`} className="flex justify-between gap-3"><span className="text-muted-foreground">{line.label}</span><span className={cn('font-numeric font-bold', line.points < 0 ? 'text-destructive' : line.points > 0 ? 'text-success' : 'text-muted-foreground')}>{signed(line.points)}</span></li>
          ))}
        </ul>
        {best && (
          <p className="mt-3 flex items-start gap-2 rounded-xl bg-muted/60 px-3 py-2 text-sm">
            <Trophy className={cn('mt-0.5 h-4 w-4 shrink-0', beatBest ? 'text-success' : 'text-muted-foreground')} aria-hidden="true" />
            <span>{beatBest ? 'Der beste Antrag, der heute denkbar war.' : `Heute wären ${best.score} Punkte denkbar gewesen: ${OUTCOME_WORDS[best.outcome]} mit „${best.motion}“${best.talks ? ` und ${best.talks === 1 ? 'einem Gespräch' : `${best.talks} Gesprächen`}` : ''}.`}</span>
          </p>
        )}
        {play.outcome !== 'split' && (
          <p className="mt-2 text-xs text-muted-foreground">Bruchkante erreicht: {edgePercent(board)} %. Was fehlte, war mehr Überzeugungsarbeit in der Fraktion – ein weiter gehender Antrag oder ein Gespräch mehr.</p>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <ShareDaily text={wedgeShareText(challenge, result, streak)} />
          {streak > 1 && <span className="inline-flex items-center gap-1.5 rounded-full bg-warning/15 px-3 py-1.5 text-sm font-bold text-warning"><Flame className="h-4 w-4" aria-hidden="true" />{streak} Tage in Folge</span>}
          <span className="text-xs text-muted-foreground">Morgen wartet ein neuer Antrag.</span>
        </div>
      </section>

      <section className="rounded-[28px] border border-border bg-card p-5 sm:p-7">
        <h2 className="font-display text-lg font-bold">Wie geht es weiter?</h2>
        <p className="mt-1 text-sm text-muted-foreground">Die Welt läuft weiter: {withSubject(own)} in der Opposition, die Koalition mit dem, was sie sich nach dieser Abstimmung merkt. Spiel die Legislatur von hier aus.</p>
        <Button size="lg" className="mt-3 gap-2" onClick={() => onContinue(play.state)}>Weiterspielen<ArrowRight className="h-4 w-4" aria-hidden="true" /></Button>
      </section>
    </div>
  );
}

const withSubject = (name: string) => (name === 'Grüne' ? 'die Grünen' : name === 'Die Linke' ? 'die Linke' : name);
