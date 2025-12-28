import { cn } from '@/lib/utils';
import { GameAction } from '@/types/game';
import { ActionCard } from './ActionCard';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { Hand, Sparkles } from 'lucide-react';

interface HandPanelProps {
  actions: GameAction[];
  onPlayCard?: (action: GameAction) => void;
  className?: string;
}

export const HandPanel = ({ actions, onPlayCard, className }: HandPanelProps) => {
  if (actions.length === 0) {
    return (
      <div className={cn("glass-card rounded-xl p-6", className)}>
        <div className="flex items-center gap-2 mb-4">
          <Hand className="w-5 h-5 text-muted-foreground" />
          <h3 className="font-display font-semibold">Your Hand</h3>
        </div>
        <div className="text-center py-8 text-muted-foreground">
          <p>No cards in hand. Draw from a deck above to add cards.</p>
        </div>
      </div>
    );
  }

  return (
    <div className={cn("glass-card rounded-xl p-6", className)}>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Hand className="w-5 h-5 text-primary" />
          <h3 className="font-display font-semibold">Your Hand</h3>
          <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
            {actions.length} cards
          </span>
        </div>
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <Sparkles className="w-3 h-3" />
          <span>Click a card to play</span>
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
              <ActionCard action={action} onClick={() => onPlayCard?.(action)} />
            </div>
          ))}
        </div>
        <ScrollBar orientation="horizontal" />
      </ScrollArea>
    </div>
  );
};
