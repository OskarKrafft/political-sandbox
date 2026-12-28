import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';
import type { ReportLine, Tone } from '@/lib/game-engine/briefing';
import { plainFacts } from '@/lib/game-engine/plain-words';
import { useDetailLevel } from '@/lib/store/uiPreferences';
import { cn } from '@/lib/utils';
import { GlossaryText } from './GlossaryText';

const TONES: Record<Tone, { icon: typeof Info; className: string; label: string }> = {
  positive: { icon: CheckCircle2, className: 'text-success', label: 'gut' },
  negative: { icon: XCircle, className: 'text-destructive', label: 'schlecht' },
  warning: { icon: AlertTriangle, className: 'text-warning', label: 'Achtung' },
  neutral: { icon: Info, className: 'text-muted-foreground', label: 'Hinweis' },
};

/** A tone as an icon with a text alternative: status is never conveyed by colour alone. */
export function ToneIcon({ tone, className }: { tone: Tone; className?: string }) {
  const { icon: Icon, className: color, label } = TONES[tone];
  return <Icon className={cn('h-4 w-4 shrink-0', color, className)} role="img" aria-label={label} />;
}

/**
 * Lines of the briefing and the month report: a tone, what happened and,
 * where it helps, why. `numbered` when the order means something (urgency).
 */
export function ReportList({ lines, numbered = false, empty, showDetail = true, label }: {
  lines: ReportLine[];
  numbered?: boolean;
  empty?: string;
  showDetail?: boolean;
  label?: string;
}) {
  const plain = useDetailLevel() === 'simple';
  if (!lines.length) return empty ? <p className="text-sm text-muted-foreground">{empty}</p> : null;
  const List = numbered ? 'ol' : 'ul';
  return (
    <List className="space-y-2.5" aria-label={label}>
      {lines.map((line, index) => (
        <li key={`${line.text}-${index}`} className="flex gap-2.5">
          {numbered
            ? <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-muted text-[11px] font-semibold tabular-nums" aria-hidden="true">{index + 1}</span>
            : null}
          <ToneIcon tone={line.tone} className="mt-0.5" />
          <div className="min-w-0">
            <p className="text-sm font-medium leading-snug"><GlossaryText text={line.text} /></p>
            {showDetail && line.detail && <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed"><GlossaryText text={plain ? plainFacts(line.detail.split(' · ')).join(' · ') : line.detail} /></p>}
          </div>
        </li>
      ))}
    </List>
  );
}
