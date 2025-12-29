import { GameAction } from '@/types/game';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { FileText, Radio, Users, Coins, ChevronRight } from 'lucide-react';
import { useLocale } from 'next-intl';
import { resolveLocalized } from '@/lib/utils';

interface ActionPanelProps {
  actions: GameAction[];
  className?: string;
}

const categoryConfig: Record<string, { icon: React.ElementType; color: string }> = {
  legislative: { icon: FileText, color: 'text-info' },
  media: { icon: Radio, color: 'text-warning' },
  coalition: { icon: Users, color: 'text-success' },
  resource: { icon: Coins, color: 'text-primary' },
};

export const ActionPanel = ({ actions, className }: ActionPanelProps) => {
  const locale = useLocale();
  return (
    <div className={cn("flex flex-col h-full", className)}>
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-display text-lg tracking-wide">AVAILABLE ACTIONS</h3>
        <span className="text-xs text-muted-foreground font-mono">SELECT ONE</span>
      </div>

      <ScrollArea className="flex-1">
        <div className="space-y-2 pr-4">
          {actions.map((action, index) => {
            const config = categoryConfig[action.category];
            const Icon = config.icon;

            return (
              <button
                key={action.id}
                className={cn(
                  "w-full text-left p-4 rounded-lg border border-border bg-card",
                  "hover:bg-card-elevated hover:border-primary/30 transition-all duration-200",
                  "group animate-fade-in opacity-0"
                )}
                style={{ animationDelay: `${index * 100}ms` }}
              >
                <div className="flex items-start gap-3">
                  <div className={cn("p-2 rounded-lg bg-muted shrink-0 group-hover:bg-primary/10 transition-colors")}>
                    <Icon className={cn("w-4 h-4", config.color)} />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <h4 className="font-semibold text-sm group-hover:text-primary transition-colors">
                        {resolveLocalized(action.name, locale)}
                      </h4>
                      <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-1 transition-all" />
                    </div>
                    <p className="text-xs text-muted-foreground mb-2 line-clamp-2">
                      {resolveLocalized(action.description, locale)}
                    </p>

                    {/* Costs */}
                    <div className="flex items-center gap-3">
                      {action.cost.politicalCapital && (
                        <div className="flex items-center gap-1 text-xs">
                          <span className="text-primary">-{action.cost.politicalCapital}</span>
                          <span className="text-muted-foreground">Capital</span>
                        </div>
                      )}
                      {action.cost.mediaAttention && (
                        <div className="flex items-center gap-1 text-xs">
                          <span className="text-warning">-{action.cost.mediaAttention}</span>
                          <span className="text-muted-foreground">Media</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </ScrollArea>

      <div className="pt-4 mt-4 border-t border-border">
        <Button variant="power" className="w-full" size="lg">
          EXECUTE ACTION
        </Button>
      </div>
    </div >
  );
};
