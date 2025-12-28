import { cn } from '@/lib/utils';
import { Calendar, Target, Clock } from 'lucide-react';

interface TimelineHeaderProps {
  currentRound: number;
  maxRounds: number;
  date: string;
  phase: string;
  className?: string;
}

const phaseConfig: Record<string, { label: string; color: string }> = {
  coalition: { label: 'COALITION FORMATION', color: 'text-info' },
  governance: { label: 'GOVERNANCE', color: 'text-success' },
  campaign: { label: 'CAMPAIGN SEASON', color: 'text-warning' },
  election: { label: 'ELECTION', color: 'text-primary' },
};

export const TimelineHeader = ({ currentRound, maxRounds, date, phase, className }: TimelineHeaderProps) => {
  const progress = (currentRound / maxRounds) * 100;
  const config = phaseConfig[phase] || phaseConfig.governance;

  return (
    <div className={cn("space-y-4", className)}>
      {/* Top row */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-6">
          {/* Round indicator */}
          <div className="flex items-center gap-2">
            <div className="w-12 h-12 rounded-lg bg-primary/20 border border-primary/30 flex items-center justify-center animate-pulse-glow">
              <span className="font-display text-2xl text-primary">{currentRound}</span>
            </div>
            <div>
              <p className="text-xs text-muted-foreground uppercase tracking-wider">Round</p>
              <p className="text-sm text-foreground font-mono">of {maxRounds}</p>
            </div>
          </div>

          {/* Date */}
          <div className="flex items-center gap-2 text-foreground">
            <Calendar className="w-4 h-4 text-muted-foreground" />
            <span className="font-display text-lg tracking-wide">{date}</span>
          </div>

          {/* Phase */}
          <div className="flex items-center gap-2">
            <Target className={cn("w-4 h-4", config.color)} />
            <span className={cn("font-display tracking-widest text-sm", config.color)}>
              {config.label}
            </span>
          </div>
        </div>

        {/* Time remaining */}
        <div className="flex items-center gap-2 text-muted-foreground">
          <Clock className="w-4 h-4" />
          <span className="text-sm">{maxRounds - currentRound} rounds until Bundestagswahl 2029</span>
        </div>
      </div>

      {/* Progress bar */}
      <div className="relative h-2 rounded-full bg-muted overflow-hidden">
        <div 
          className="absolute inset-y-0 left-0 bg-gradient-power transition-all duration-500 rounded-full"
          style={{ width: `${progress}%` }}
        />
        
        {/* Milestone markers */}
        <div className="absolute inset-0 flex justify-between px-1">
          {[12, 24, 36, 48].map((milestone) => (
            <div
              key={milestone}
              className={cn(
                "w-0.5 h-full",
                currentRound >= milestone ? "bg-primary/50" : "bg-border"
              )}
              style={{ marginLeft: `${(milestone / maxRounds) * 100}%` }}
            />
          ))}
        </div>
      </div>

      {/* Milestone labels */}
      <div className="flex justify-between text-xs text-muted-foreground px-1">
        <span>Feb 2025</span>
        <span>Jan 2026</span>
        <span>Jan 2027</span>
        <span>Jan 2028</span>
        <span>Campaign</span>
        <span>Sep 2029</span>
      </div>
    </div>
  );
};
