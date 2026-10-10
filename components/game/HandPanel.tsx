import { cn } from '@/lib/utils';
import type { ActionCard as ActionCardType } from '@/lib/types/game-state';
import { ActionCard, type ActionCardProps } from './ActionCard';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { Hand, Sparkles } from 'lucide-react';
import { useTranslations } from 'next-intl';

interface HandPanelProps {
  actions: ActionCardType[];
  onPlayCard?: (action: ActionCardType) => void;
  cardBlockReason?: (action: ActionCardType) => string | null;
  cardEstimate?: (action: ActionCardType) => string[] | undefined;
  cardProcedure?: (action: ActionCardType) => ActionCardProps['procedure'];
  className?: string;
}

export const HandPanel = ({ actions, onPlayCard, cardBlockReason, cardEstimate, cardProcedure, className }: HandPanelProps) => {
  const t = useTranslations('HandPanel');

  if (actions.length === 0) {
    return (
      <div role="region" aria-label="Kartenhand" className={cn("glass-card rounded-xl p-6", className)}>
        <div className="flex items-center gap-2 mb-4">
          <Hand className="w-5 h-5 text-muted-foreground" />
          <h3 className="font-display font-semibold">{t('title')}</h3>
        </div>
        <div className="text-center py-8 text-muted-foreground">
          <p>{t('cards', { count: 0 })}</p>
        </div>
      </div>
    );
  }

  return (
    <div role="region" aria-label="Kartenhand" className={cn("glass-card rounded-xl p-6", className)}>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Hand className="w-5 h-5 text-primary" />
          <h3 className="font-display font-semibold">{t('title')}</h3>
          <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
            {t('cards', { count: actions.length })}
          </span>
        </div>
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <Sparkles className="w-3 h-3" />
          <span>{t('hint')}</span>
        </div>
      </div>

      <ScrollArea className="w-full">
        <div className="flex gap-4 pb-4">
          {actions.map((action, index) => (
            <div
              key={action.id}
              className="animate-scale-in opacity-0"
              style={{ animationDelay: `${index * 100}ms` }}
            >
              <ActionCard action={action} onClick={() => onPlayCard?.(action)} disabledReason={cardBlockReason?.(action)} estimate={cardEstimate?.(action)} procedure={cardProcedure?.(action)} />
            </div>
          ))}
        </div>
        <ScrollBar orientation="horizontal" />
      </ScrollArea>
    </div>
  );
};
