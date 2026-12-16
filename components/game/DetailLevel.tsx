"use client";

import { DETAIL_LEVELS, useUiPreferences } from '@/lib/store/uiPreferences';
import { cn } from '@/lib/utils';

/** The player's choice of how much of the model to see; the world is the same in every level. */
export function DetailLevelSwitch({ className }: { className?: string }) {
  const level = useUiPreferences(state => state.detailLevel);
  const setLevel = useUiPreferences(state => state.setDetailLevel);
  return (
    <div role="radiogroup" aria-label="Detailstufe" className={cn('inline-flex rounded-lg border border-border bg-muted p-0.5', className)}>
      {DETAIL_LEVELS.map(option => (
        <button
          key={option.id}
          type="button"
          role="radio"
          aria-checked={level === option.id}
          title={option.description}
          onClick={() => setLevel(option.id)}
          className={cn(
            'rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-primary',
            level === option.id ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
