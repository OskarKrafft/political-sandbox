"use client";

import { cn } from '@/lib/utils';
import type { ActionCard as ActionCardType } from '@/lib/types/game-state';
import { FileText, Radio, Users, Coins } from 'lucide-react';

interface ActionCardProps {
  action: ActionCardType;
  onClick?: () => void;
  disabledReason?: string | null;
  className?: string;
}

const categoryConfig: Record<string, { icon: React.ElementType; color: string; bgColor: string }> = {
  legislative: { icon: FileText, color: 'text-primary', bgColor: 'bg-primary/10' },
  media: { icon: Radio, color: 'text-warning', bgColor: 'bg-warning/10' },
  coalition: { icon: Users, color: 'text-success', bgColor: 'bg-success/10' },
  economic: { icon: Coins, color: 'text-info', bgColor: 'bg-info/10' },
};

export const ActionCard = ({ action, onClick, className, disabledReason }: ActionCardProps) => {
  const config = categoryConfig[action.category] || categoryConfig.legislative;
  const Icon = config.icon;

  return (
    <button
      onClick={onClick}
      disabled={!!disabledReason}
      title={disabledReason ?? undefined}
      className={cn(
        "group relative flex flex-col p-4 rounded-xl w-48 min-h-[220px]",
        "bg-card-elevated border border-border shadow-sm",
        "hover:shadow-lg hover:border-primary/30 hover:-translate-y-1",
        "transition-all duration-300 text-left disabled:opacity-50 disabled:cursor-not-allowed",
        className
      )}
    >
      {/* Category icon */}
      <div className={cn("p-2.5 rounded-lg w-fit mb-3", config.bgColor)}>
        <Icon className={cn("w-5 h-5", config.color)} />
      </div>

      {/* Title */}
      <h4 className="font-display font-semibold text-sm group-hover:text-primary transition-colors line-clamp-2">
        {action.name}
      </h4>

      {/* Description */}
      <p className="text-xs text-muted-foreground mt-2 line-clamp-3 flex-1">
        {action.description}
      </p>
      {disabledReason && <p className="text-xs text-warning mt-2">{disabledReason}</p>}

      {/* Player-facing effect preview */}
      {action.preview.length > 0 && (
        <div className="mt-3 pt-3 border-t border-border">
          <div className="flex items-center flex-wrap gap-2">
            {action.preview.map((effect, i) => (
              <span key={i} className="text-xs bg-muted px-2 py-1 rounded-full text-muted-foreground">
                {effect}
              </span>
            ))}
          </div>
        </div>
      )}
    </button>
  );
};
