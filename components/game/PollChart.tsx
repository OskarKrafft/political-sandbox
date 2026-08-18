interface PartyPoll {
  party: string;
  percentage: number;
  change: number;
}
import { cn } from '@/lib/utils';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

interface PollChartProps {
  polls: PartyPoll[];
  className?: string;
}

const partyConfig: Record<string, { label: string; color: string; bgColor: string }> = {
  spd: { label: 'SPD', color: 'bg-party-spd', bgColor: 'bg-party-spd/20' },
  cdu: { label: 'CDU/CSU', color: 'bg-party-cdu', bgColor: 'bg-party-cdu/20' },
  greens: { label: 'GRÜNE', color: 'bg-party-greens', bgColor: 'bg-party-greens/20' },
  fdp: { label: 'FDP', color: 'bg-party-fdp', bgColor: 'bg-party-fdp/20' },
  linke: { label: 'LINKE', color: 'bg-party-linke', bgColor: 'bg-party-linke/20' },
  afd: { label: 'AfD', color: 'bg-party-afd', bgColor: 'bg-party-afd/20' },
};

export const PollChart = ({ polls, className }: PollChartProps) => {
  const sortedPolls = [...polls].sort((a, b) => b.percentage - a.percentage);
  const maxPercentage = Math.max(...polls.map(p => p.percentage));

  return (
    <div className={cn("space-y-4", className)}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="font-display text-lg tracking-wide text-foreground">CURRENT POLLING</h3>
        <span className="text-xs text-muted-foreground font-mono">LIVE DATA</span>
      </div>

      {/* Poll bars */}
      <div className="space-y-3">
        {sortedPolls.map((poll, index) => {
          const config = partyConfig[poll.party];
          const width = (poll.percentage / maxPercentage) * 100;
          
          return (
            <div 
              key={poll.party} 
              className="animate-slide-in-left opacity-0"
              style={{ animationDelay: `${index * 100}ms` }}
            >
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-2">
                  <div className={cn("w-3 h-3 rounded-sm", config.color)} />
                  <span className="text-sm font-medium">{config.label}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm font-bold">{poll.percentage.toFixed(1)}%</span>
                  <div className={cn(
                    "flex items-center gap-0.5 text-xs",
                    poll.change > 0 ? "text-success" : poll.change < 0 ? "text-destructive" : "text-muted-foreground"
                  )}>
                    {poll.change > 0 ? (
                      <TrendingUp className="w-3 h-3" />
                    ) : poll.change < 0 ? (
                      <TrendingDown className="w-3 h-3" />
                    ) : (
                      <Minus className="w-3 h-3" />
                    )}
                    <span>{poll.change > 0 ? '+' : ''}{poll.change.toFixed(1)}</span>
                  </div>
                </div>
              </div>
              <div className={cn("h-2 rounded-full", config.bgColor)}>
                <div 
                  className={cn("h-full rounded-full transition-all duration-1000", config.color)}
                  style={{ width: `${width}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Coalition threshold */}
      <div className="pt-3 border-t border-border">
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground">Coalition Majority Required</span>
          <span className="font-mono text-accent">50%+</span>
        </div>
      </div>
    </div>
  );
};
