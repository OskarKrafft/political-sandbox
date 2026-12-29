import { Check, Target, X } from 'lucide-react';
import type { World } from '@/lib/types/world';
import type { LawMoment, MonthMoment } from '@/lib/game-engine/month-moments';
import { ScenePhoto, proposalScene } from '@/components/common/ScenePhoto';
import { cn } from '@/lib/utils';
import { GlossaryText } from './GlossaryText';

/**
 * What the player got (or lost) this month, first in the month report: the law with its stamp, the stations it took and
 * what it changes, or the goal reached. A way of months ends in a picture instead of a line under „Gesetzgebung“.
 */
export function MonthMoments({ moments, world }: { moments: MonthMoment[]; world: World }) {
  if (!moments.length) return null;
  return (
    <div className="space-y-3" role="group" aria-label="Das hast du erreicht oder verloren">
      {moments.map(moment => moment.kind === 'goal' ? (
        <div key={moment.text} className="rise-in flex items-center gap-3 rounded-2xl border border-success/40 bg-success/5 p-4">
          <Target className="h-6 w-6 shrink-0 text-success" aria-hidden="true" />
          <p><span className="block text-xs font-semibold text-success">Ziel erreicht</span><span className="block font-semibold leading-snug">{moment.text}</span></p>
        </div>
      ) : <LawCard key={moment.proposal.id} moment={moment} world={world} />)}
    </div>
  );
}

function LawCard({ moment, world }: { moment: LawMoment; world: World }) {
  const law = moment.kind === 'law';
  return (
    <article className={cn('rise-in relative overflow-hidden rounded-2xl border bg-card', law ? 'border-success/40' : 'border-destructive/40')}>
      {law && <div className="h-28 overflow-hidden sm:h-36"><ScenePhoto scene={proposalScene(world, moment.proposal)} priority /></div>}
      <span aria-hidden="true" className={cn('decision-stamp absolute right-3 top-3 rounded-md border-[3px] bg-card px-2.5 py-1 text-sm font-extrabold uppercase tracking-wide', law ? 'border-success text-success' : 'border-destructive text-destructive')}>{law ? 'Beschlossen' : 'Gescheitert'}</span>
      <div className={cn('p-4', !law && 'pt-14 sm:pt-4')}>
        <h3 className="font-serif text-xl leading-tight sm:pr-32">{moment.title}</h3>
        <p className="mt-1 text-sm text-muted-foreground">{moment.way}</p>
        <ol className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5" aria-label="Der Weg des Gesetzes">
          {moment.stations.map((station, index) => (
            <li key={`${station.label}-${index}`} className="flex items-center gap-1.5 text-xs">
              <span className={cn('grid h-4 w-4 place-items-center rounded-full', station.passed ? 'bg-success/20 text-success' : 'bg-destructive/20 text-destructive')}>
                {station.passed ? <Check className="h-3 w-3" aria-hidden="true" /> : <X className="h-3 w-3" aria-hidden="true" />}
              </span>
              <span>{station.label}<span className="sr-only">{station.passed ? ': angenommen' : ': abgelehnt'}</span></span>
            </li>
          ))}
        </ol>
        {moment.vote && <p className="mt-2 text-sm">Im Bundestag: <strong>{moment.vote.yes} Ja</strong>, {moment.vote.no} Nein</p>}
        {moment.content.length > 0 && (
          <div className="mt-3 border-t border-border pt-3 text-sm">
            <p className="text-xs font-semibold text-muted-foreground">Das gilt jetzt</p>
            <ul className="mt-1 space-y-1">{moment.content.map(line => <li key={line}><GlossaryText text={line} /></li>)}</ul>
            {moment.timing && <p className="mt-1.5 text-muted-foreground">{moment.timing}.</p>}
          </div>
        )}
      </div>
    </article>
  );
}
