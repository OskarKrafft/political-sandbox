"use client";

import { useEffect, useMemo, useState } from 'react';
import { Dices, Flame, Trophy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { IdeaRun } from '@/lib/game-engine/idea';
import type { IdeaPlan } from '@/lib/store/ideaStore';
import { enactedShare, scorePackage } from '@/lib/game-engine/majority';
import { dailyChallenge, dailyNumber, percent, shareText, streakOf, type DailyResult } from '@/lib/game-engine/daily';
import { saveDailyResult, todayParts } from '@/lib/daily-results';

/**
 * The builder's score after the play (December 13, 2026): what the world
 * enacted, against what the package planned and against the best package the
 * board knew today. For the day's challenge also the share card and the
 * streak. The score is a lens: it never touches the world.
 */
export function DailyResultCard({ run, plan }: { run: IdeaRun; plan: IdeaPlan }) {
  const world = run.state.world!;
  // The package's own bill: the day's challenge counts its first package, even when a later one went in after a defeat.
  const bill = world.proposals?.find(proposal => proposal.id === (plan.bill ?? run.proposals.at(-1)));
  const later = !!plan.bill && plan.bill !== run.proposals.at(-1);
  // A law Karlsruhe voided counts as nothing enacted (December 14).
  const enacted = run.outcome === 'enacted' && bill?.status === 'enacted' && !run.court?.voided;
  const share = enacted && bill ? enactedShare(plan.from, run.changes, bill.changes) : null;
  const score = scorePackage(plan.share, plan.offers, plan.lines, plan.conference, enacted ? share ?? 0 : null, plan.talks ?? []);
  const gates: DailyResult['gates'] = useMemo(() => {
    const procedure = bill ? world.procedures?.[bill.procedure] : undefined;
    const marks: DailyResult['gates'] = (procedure?.stages ?? []).map((_, index) => {
      const record = bill?.record.find(entry => entry.stage === index);
      return record ? (record.passed ? 'passed' : 'failed') : 'open';
    });
    // Karlsruhe as one more mark when a case was filed: green when the law stood, red when it was voided.
    if (run.court?.case) marks.push(run.court.voided === undefined ? 'open' : run.court.voided ? 'failed' : 'passed');
    return marks;
  }, [bill, world, run.court]);
  const months = bill ? Math.max(1, (bill.record.at(-1)?.round ?? bill.createdRound) - bill.createdRound + 1) : 0;
  const chance = plan.chance ?? 1;
  const gamble = chance > 0 && chance < 1 ? { chance, won: enacted } : undefined;
  // The coalition partners' verdict on the day, in their own words (says when the form tipped it).
  const coalition = bill?.record.find(record => record.kind === 'coalition');
  const onTheDay = coalition ? Object.values(coalition.votes?.byActor ?? {}).find(vote => vote.reason.includes('am Tag der Entscheidung')) : undefined;
  const result: DailyResult | null = plan.daily ? {
    number: plan.daily.number, ideaId: plan.daily.ideaId, enacted, score: score.total, gates, share: share ?? 0, offers: plan.offers.length, months,
    ...(gamble ? { gamble } : {}),
  } : null;
  const [streak, setStreak] = useState(0);
  useEffect(() => {
    if (!result) return;
    const results = saveDailyResult(result);
    setStreak(streakOf(Object.keys(results).map(Number), dailyNumber(...todayParts())));
    // One save per finished run.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result?.number, result?.score]);
  const best = plan.best;
  const beatBest = best && score.total >= best.score;
  return (
    <section aria-label="Deine Punkte" className="animate-fade-in overflow-hidden rounded-[28px] border-2 border-primary/40 bg-gradient-to-br from-primary/10 via-card to-card p-5 sm:p-7">
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">{plan.daily ? `Mehrheit des Tages · Nr. ${plan.daily.number}` : 'Deine Mehrheit'}</p>
      <div className="mt-2 flex items-end gap-4">
        <CountUp value={score.total} className={cn('font-numeric text-6xl font-black leading-none', score.total < 0 && 'text-destructive')} />
        <p className="pb-1 text-sm text-muted-foreground">Punkte{enacted && score.total < 0 ? ' · ein Pyrrhussieg: Das Gesetz hat mehr gekostet, als es von deiner Idee trägt' : ''}{plan.planned !== score.total ? ` · geplant waren ${plan.planned}` : ''}</p>
      </div>
      {later && <p className="mt-2 text-sm text-muted-foreground">Für den Tag zählt dein erstes Paket.</p>}
      {result && (
        <p className="mt-3 text-2xl tracking-[0.2em]" aria-label={`Stationen: ${gates.map(gate => (gate === 'passed' ? 'geschafft' : gate === 'failed' ? 'gescheitert' : 'nicht erreicht')).join(', ')}`}>
          {gates.map((gate, index) => <span key={index}>{gate === 'passed' ? '🟩' : gate === 'failed' ? '🟥' : '⬜'}</span>)}
        </p>
      )}
      {gamble && (
        <p className={cn('mt-3 flex items-start gap-2 rounded-xl px-3 py-2 text-sm font-semibold', gamble.won ? 'bg-success/15 text-success' : 'bg-destructive/10 text-destructive')}>
          <Dices className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{gamble.won ? `Zitterpartie gewonnen: ${percent(gamble.chance)} % Chance – und es hat gereicht.` : `Zitterpartie verloren: ${percent(gamble.chance)} % Chance haben nicht gereicht.`}{onTheDay ? ' Am Tag der Entscheidung hat die Tagesform den Ausschlag gegeben.' : ''}</span>
        </p>
      )}
      <ul className="mt-3 space-y-1 text-sm">
        {score.lines.map((line, index) => (
          <li key={`${index}:${line.label}`} className="flex justify-between gap-3"><span className="text-muted-foreground">{line.label}</span><span className={cn('font-numeric font-bold', line.points < 0 ? 'text-destructive' : 'text-success')}>{line.points > 0 ? '+' : line.points < 0 ? '−' : ''}{Math.abs(line.points)}</span></li>
        ))}
      </ul>
      {best && (
        <p className="mt-3 flex items-start gap-2 rounded-xl bg-card/80 px-3 py-2 text-sm">
          <Trophy className={cn('mt-0.5 h-4 w-4 shrink-0', beatBest ? 'text-success' : 'text-muted-foreground')} aria-hidden="true" />
          <span>{beatBest ? 'Bestes Paket, das heute denkbar war.' : `Heute wären ${best.score} Punkte denkbar gewesen${(best.chance ?? 1) < 1 ? ` (bei ${percent(best.chance!)} % Chance)` : ', sicher'}: ${Math.round(best.share * 100)} % der Idee mit ${best.offers.length} ${best.offers.length === 1 ? 'Zugeständnis' : 'Zugeständnissen'}${best.offers.length ? ` (${best.offers.map(id => plan.offers.find(offer => offer.id === id)?.partyName ?? world.actors[id.split('|')[0]]?.displayName ?? id.split('|')[0]).filter((name, index, all) => all.indexOf(name) === index).join(', ')})` : ''}${best.talks?.length ? ` und ${best.talks.length === 1 ? 'einem Gespräch' : `${best.talks.length} Gesprächen`}` : ''}.`}</span>
        </p>
      )}
      {result && plan.daily && (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <ShareDaily text={shareText(dailyChallenge(plan.daily.number), result, streak)} />
          {streak > 1 && <span className="inline-flex items-center gap-1.5 rounded-full bg-warning/15 px-3 py-1.5 text-sm font-bold text-warning"><Flame className="h-4 w-4" aria-hidden="true" />{streak} Tage in Folge</span>}
          <span className="text-xs text-muted-foreground">Morgen wartet eine neue Mehrheit.</span>
        </div>
      )}
    </section>
  );
}

export function ShareDaily({ text }: { text: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const share = async () => {
    const url = typeof window !== 'undefined' ? window.location.origin : '';
    try {
      if (typeof navigator !== 'undefined' && navigator.share) { await navigator.share({ title: 'Mehrheiten', text, url }); return; }
      await navigator.clipboard.writeText(`${text}\n${url}`.trim());
      setState('copied');
    } catch (error) {
      if ((error as Error)?.name !== 'AbortError') setState('failed');
    }
  };
  return (
    <Button size="lg" onClick={() => void share()} aria-live="polite">
      {state === 'copied' ? 'Kopiert – jetzt einfügen' : state === 'failed' ? 'Teilen ging nicht' : 'Ergebnis teilen'}
    </Button>
  );
}

/** The score counts up to its value (vision 9.2: numbers count to their new value), at once with reduced motion. */
export function CountUp({ value, className }: { value: number; className?: string }) {
  const still = typeof window === 'undefined' || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const [shown, setShown] = useState(still ? value : 0);
  useEffect(() => {
    if (still) return;
    const started = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - started) / 900);
      setShown(Math.round(value * (1 - Math.pow(1 - t, 3))));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, still]);
  return <p className={className} aria-label={`${value} Punkte`}>{shown < 0 ? `−${Math.abs(shown)}` : shown}</p>;
}
