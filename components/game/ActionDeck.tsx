"use client";

import { cn } from '@/lib/utils';
import { FileText, Radio, Users, Coins, ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';

interface ActionDeckProps {
  label: string;
  description: string;
  cardsCount: number;
  icon: React.ElementType;
  color: string;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
}

export const ActionDeck = ({
  label,
  description,
  cardsCount,
  icon: Icon,
  color,
  onClick,
  disabled,
  className
}: ActionDeckProps) => {
  const t = useTranslations('ActionDecks');

  return (
    <button
      onClick={onClick}
      disabled={disabled || cardsCount === 0}
      className={cn(
        "group relative flex flex-col items-center p-6 rounded-xl",
        "bg-card border-2 border-border hover:border-primary/40",
        "transition-all duration-300 hover:shadow-lg hover:-translate-y-1",
        "text-center w-full disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0",
        className
      )}
    >
      {/* Deck visual - stacked cards effect */}
      <div className="relative mb-4">
        <div className="absolute -top-1 -left-1 w-16 h-20 rounded-lg bg-muted/60 transform rotate-[-6deg]" />
        <div className="absolute -top-0.5 -left-0.5 w-16 h-20 rounded-lg bg-muted/80 transform rotate-[-3deg]" />
        <div className={cn(
          "relative w-16 h-20 rounded-lg flex items-center justify-center shadow-md",
          "bg-gradient-to-br from-card-elevated to-card border border-border",
          "group-hover:shadow-lg transition-shadow"
        )}>
          <Icon className={cn("w-8 h-8", color)} />
        </div>

        {/* Card count badge */}
        <div className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-primary text-primary-foreground text-xs font-bold flex items-center justify-center shadow-md">
          {cardsCount}
        </div>
      </div>

      <h3 className="font-display font-semibold text-base group-hover:text-primary transition-colors">
        {label}
      </h3>
      <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
        {description}
      </p>

      <div className="mt-3 flex items-center gap-1 text-xs text-primary opacity-0 group-hover:opacity-100 transition-opacity">
        <span>{t('draw')}</span>
        <ChevronRight className="w-3 h-3" />
      </div>
    </button>
  );
};

// Deck configuration
export const deckConfig = {
  government: {
    label: 'Government Affairs',
    description: 'Legislative actions, policy proposals, and Bundestag votes',
    icon: FileText,
    color: 'text-primary',
  },
  party: {
    label: 'Party Affairs',
    description: 'Internal politics, coalition building, and party management',
    icon: Users,
    color: 'text-success',
  },
  media: {
    label: 'Media & Public',
    description: 'Press conferences, interviews, and public relations',
    icon: Radio,
    color: 'text-warning',
  },
  economy: {
    label: 'Economic Policy',
    description: 'Budget decisions, trade negotiations, and reforms',
    icon: Coins,
    color: 'text-info',
  },
} as const;
