"use client";

import { Monitor, Moon, Sun } from 'lucide-react';
import { useTheme, type ThemeChoice } from '@/lib/theme';
import { cn } from '@/lib/utils';

const OPTIONS: { id: ThemeChoice; label: string; Icon: typeof Sun }[] = [
  { id: 'light', label: 'Hell', Icon: Sun },
  { id: 'dark', label: 'Dunkel', Icon: Moon },
  { id: 'system', label: 'Wie das System', Icon: Monitor },
];

/** Light ("Plenum"), dark ("Lagezentrum bei Nacht") or as the system: a three-way switch with icons and labels for assistive technology. */
export function ThemeSwitch({ className }: { className?: string }) {
  const { choice, setChoice } = useTheme();
  return (
    <div role="radiogroup" aria-label="Darstellung" className={cn('inline-flex rounded-lg border border-border bg-muted p-0.5', className)}>
      {OPTIONS.map(({ id, label, Icon }) => (
        <button
          key={id}
          type="button"
          role="radio"
          aria-checked={choice === id}
          aria-label={label}
          title={label}
          onClick={() => setChoice(id)}
          className={cn(
            'inline-flex h-7 w-7 items-center justify-center rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-primary',
            choice === id ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}
