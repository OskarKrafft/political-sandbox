"use client";

import { cn } from '@/lib/utils';
import { GameAction, LocalizedString } from '@/types/game';
import { FileText, Radio, Users, Coins, Zap } from 'lucide-react';
import { useLocale } from 'next-intl';

interface ActionCardProps {
  action: GameAction;
  onClick?: () => void;
  className?: string;
}

const categoryConfig: Record<string, { icon: React.ElementType; color: string; bgColor: string }> = {
  legislative: { icon: FileText, color: 'text-primary', bgColor: 'bg-primary/10' },
  media: { icon: Radio, color: 'text-warning', bgColor: 'bg-warning/10' },
  coalition: { icon: Users, color: 'text-success', bgColor: 'bg-success/10' },
  resource: { icon: Coins, color: 'text-info', bgColor: 'bg-info/10' },
};

export const ActionCard = ({ action, onClick, className }: ActionCardProps) => {
  const config = categoryConfig[action.category] || categoryConfig.legislative;
  const Icon = config.icon;
  const locale = useLocale();

  const getLocalizedText = (text: LocalizedString) => {
    if (typeof text === 'string') return text;
    return text[locale as 'en' | 'de'] || text.en;
  };

  return (
    <button
      onClick={onClick}
      className={cn(
        "group relative flex flex-col p-4 rounded-xl w-48 min-h-[220px]",
        "bg-card-elevated border border-border shadow-sm",
        "hover:shadow-lg hover:border-primary/30 hover:-translate-y-1",
        "transition-all duration-300 text-left",
        className
      )}
    >
      {/* Category icon */}
      <div className={cn("p-2.5 rounded-lg w-fit mb-3", config.bgColor)}>
        <Icon className={cn("w-5 h-5", config.color)} />
      </div>

      {/* Title */}
      <h4 className="font-display font-semibold text-sm group-hover:text-primary transition-colors line-clamp-2">
        {getLocalizedText(action.name)}
      </h4>

      {/* Description */}
      <p className="text-xs text-muted-foreground mt-2 line-clamp-3 flex-1">
        {getLocalizedText(action.description)}
      </p>

      {/* Costs */}
      <div className="mt-3 pt-3 border-t border-border">
        <div className="flex items-center flex-wrap gap-2">
          {action.cost.politicalCapital && (
            <div className="flex items-center gap-1 text-xs bg-muted px-2 py-1 rounded-full">
              <Zap className="w-3 h-3 text-primary" />
              <span className="font-medium">{action.cost.politicalCapital}</span>
            </div>
          )}
          {action.cost.mediaAttention && (
            <div className="flex items-center gap-1 text-xs bg-muted px-2 py-1 rounded-full">
              <Radio className="w-3 h-3 text-warning" />
              <span className="font-medium">{action.cost.mediaAttention}</span>
            </div>
          )}
        </div>
      </div>
    </button>
  );
};
