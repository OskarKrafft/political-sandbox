"use client";

import { useMemo, useState, type ReactNode } from 'react';
import { Target, Users } from 'lucide-react';
import type { GameState } from '@/lib/types/game-state';
import type { PartyLine } from '@/lib/types/world';
import { deskItems, leadGoal, leadItem, settledMotions, type DeskItem } from '@/lib/game-engine/desk';
import { briefing } from '@/lib/game-engine/briefing';
import { Desk, LookUp } from '@/components/game/Desk';
import { MilestoneCard, useMilestones } from '@/components/game/Milestones';
import { MonthBriefing } from '@/components/game/MonthBriefing';
import { FocusBill } from '@/components/screens/FocusBill';
import { MotionsCard } from '@/components/game/MotionsCard';
import { withoutNumbers } from '@/lib/text/model-numbers';
import { Button } from '@/components/ui/button';

/** What the month is played for, above everything the month brings (it stood at the foot of the briefing, seven screens down). */
export function GoalLine({ state, onOpen }: { state: GameState; onOpen: () => void }) {
  const goal = useMemo(() => leadGoal(state), [state]);
  if (!goal) return null;
  return (
    <button type="button" onClick={onOpen} aria-label={`Dein Ziel: ${goal.text}`}
      className="flex w-full items-start gap-3 rounded-2xl border border-border bg-card px-4 py-3 text-left transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-primary sm:px-6">
      <Target className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-medium text-muted-foreground">{goal.met ? 'Dein Ziel, heute erreicht' : 'Dafür spielst du'}{goal.others > 0 ? ` · ${goal.others} ${goal.others === 1 ? 'weiteres Ziel' : 'weitere Ziele'}` : ''}</span>
        <span className="mt-0.5 block font-semibold leading-snug">{goal.text}</span>
        {goal.share !== null && (
          <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true"><span className="block h-full rounded-full bg-primary transition-[width] duration-700" style={{ width: `${Math.round(goal.share * 100)}%` }} /></span>
        )}
        <span className="mt-1 block text-sm text-muted-foreground">{withoutNumbers(goal.standing)}</span>
      </span>
    </button>
  );
}

/**
 * Lage at „Einfach“: the month's matters as one desk (`deskItems`), each opened in its place. From „Fortgeschritten“ on
 * every card stands open below the other, as before. What a matter offers is passed in, so the dashboard keeps the one
 * way every act takes to the store.
 */
export function LageDesk({ state, open, onOpen, dilemma, move, contest, conference, team, onLine, onBill, onGm, blocked, onDelegate, delegateReason, end }: {
  state: GameState;
  /** The matter the player opened; `undefined`: the one that leads the month; `null`: none. */
  open: string | null | undefined;
  onOpen: (id: string | null) => void;
  dilemma: ReactNode; move: ReactNode; contest: ReactNode; conference: ReactNode; team: ReactNode;
  onLine: (proposal: string, vote: PartyLine) => void;
  onBill: (proposal: string) => void;
  onGm: (text: string) => void;
  /** Why a line cannot be set now. */
  blocked: string | null;
  onDelegate: () => void; delegateReason: string | null;
  /** The button that ends the month, or leads to what holds it. */
  end: ReactNode;
}) {
  const world = state.world!;
  const items = useMemo(() => deskItems(state), [state]);
  const settled = useMemo(() => settledMotions(world), [world]);
  const [allSettled, setAllSettled] = useState(false);
  const proposal = (item: DeskItem) => world.proposals?.find(entry => entry.id === item.proposal);
  const render = (item: DeskItem): ReactNode => {
    switch (item.kind) {
      case 'dilemma': return dilemma;
      case 'move': return move;
      case 'contest': return contest;
      case 'conference': return conference;
      case 'team': return team;
      case 'motion': return <MotionsCard world={world} only={item.proposal} onLine={onLine} blocked={blocked} />;
      case 'bill': { const bill = proposal(item); return bill ? <FocusBill world={world} bill={bill} onOpen={() => onBill(bill.id)} onGm={onGm} /> : null; }
    }
  };
  const may = items.filter(item => item.status === 'may').length;
  const lead = items.some(item => item.status === 'now') ? 'Eine Entscheidung hält den Monat an.'
    : items.some(item => item.status === 'open') ? 'Dein Zug ist noch frei.' : 'Dein Zug ist gemacht. Du kannst den Monat beenden.';
  const summary = `${lead}${may ? ` ${may === 1 ? 'Eine Sache kommt' : `${may} Dinge kommen`} auch ohne dich aus.` : ''}`;
  return (
    <Desk items={items} open={open === undefined ? leadItem(items) : open} onOpen={onOpen} render={render} summary={summary}
      footer={
        <div className="space-y-3">
          {settled.length > 0 && (
            <p className="text-xs text-muted-foreground">
              {allSettled || settled.length === 1 ? settled.join(' ') : <>{settled[0]} <button type="button" className="font-medium text-primary underline-offset-2 hover:underline" onClick={() => setAllSettled(true)}>{settled.length - 1} weitere</button></>}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button variant="ghost" className="-ml-3 gap-2" onClick={onDelegate} disabled={!!delegateReason} title={delegateReason ?? 'Die Berater spielen die nächsten Monate nach deinen Zielen und geben zurück, sobald du gebraucht wirst.'}>
              <Users className="h-4 w-4" aria-hidden="true" />Den Beratern übergeben
            </Button>
            {end}
          </div>
        </div>
      } />
  );
}

/** The briefing as one line that names its most pressing point; the whole of it on a tap. */
export function BriefingLookUp({ state, onShowReport }: { state: GameState; onShowReport: () => void }) {
  const brief = useMemo(() => briefing(state), [state]);
  if (!brief) return null;
  const rest = [...brief.agenda.filter(line => !line.lead), ...brief.watch];
  const gist = rest.length ? `${withoutNumbers(rest[0].text)}${rest.length > 1 ? ` und ${rest.length - 1} weitere${rest.length === 2 ? 'r Punkt' : ' Punkte'}` : ''}` : 'Nichts Dringendes';
  return <LookUp always title="Lagevortrag" gist={gist}><MonthBriefing state={state} onShowReport={onShowReport} /></LookUp>;
}

/** The legacy as one line: the rank so far and its points. */
export function LegacyLookUp({ state, onResign }: { state: GameState; onResign: () => void }) {
  const { points, rank, statuses } = useMilestones(state);
  if (!statuses.length) return null;
  return <LookUp title="Dein Vermächtnis" gist={`${rank.title}, ${points} Punkte`}><MilestoneCard state={state} onResign={onResign} /></LookUp>;
}
