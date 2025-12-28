import { Politician } from '@/types/game';
import { cn } from '@/lib/utils';
import { Star, Zap, Handshake, Megaphone } from 'lucide-react';

interface PoliticianCardProps {
  politician: Politician;
  className?: string;
}

const partyColors: Record<string, string> = {
  spd: 'from-party-spd/30 to-party-spd/10 border-party-spd/40',
  cdu: 'from-party-cdu/30 to-party-cdu/10 border-party-cdu/40',
  greens: 'from-party-greens/30 to-party-greens/10 border-party-greens/40',
  fdp: 'from-party-fdp/30 to-party-fdp/10 border-party-fdp/40',
  linke: 'from-party-linke/30 to-party-linke/10 border-party-linke/40',
  afd: 'from-party-afd/30 to-party-afd/10 border-party-afd/40',
};

const partyLabels: Record<string, string> = {
  spd: 'SPD',
  cdu: 'CDU/CSU',
  greens: 'GRÜNE',
  fdp: 'FDP',
  linke: 'DIE LINKE',
  afd: 'AfD',
};

const StatBar = ({ value, label, icon: Icon }: { value: number; label: string; icon: React.ElementType }) => (
  <div className="space-y-1">
    <div className="flex items-center justify-between text-xs">
      <div className="flex items-center gap-1.5 text-muted-foreground">
        <Icon className="w-3 h-3" />
        <span>{label}</span>
      </div>
      <span className="font-mono text-foreground">{value}</span>
    </div>
    <div className="stat-bar">
      <div 
        className="stat-bar-fill"
        style={{ width: `${value}%` }}
      />
    </div>
  </div>
);

export const PoliticianCard = ({ politician, className }: PoliticianCardProps) => {
  return (
    <div className={cn("politician-card w-64", className)}>
      {/* Party gradient header */}
      <div className={cn(
        "h-24 bg-gradient-to-b relative",
        partyColors[politician.party]
      )}>
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-from)_0%,_transparent_70%)]" />
        
        {/* Party badge */}
        <div className="absolute top-3 right-3 px-2 py-0.5 rounded text-xs font-bold bg-background/80 backdrop-blur-sm">
          {partyLabels[politician.party]}
        </div>
        
        {/* Chemistry score */}
        <div className="absolute bottom-3 left-3 flex items-center gap-1.5">
          <div className="w-8 h-8 rounded-full bg-background/90 backdrop-blur-sm flex items-center justify-center">
            <span className="font-mono text-sm font-bold text-accent">{politician.chemistry}</span>
          </div>
          <span className="text-xs text-foreground/70">Chemistry</span>
        </div>
      </div>

      {/* Content */}
      <div className="p-4 space-y-4">
        {/* Name and role */}
        <div>
          <h3 className="font-display text-xl tracking-wide">{politician.name}</h3>
          <p className="text-sm text-muted-foreground">{politician.role}</p>
        </div>

        {/* Stats */}
        <div className="space-y-2">
          <StatBar value={politician.stats.technocrat} label="Technocrat" icon={Star} />
          <StatBar value={politician.stats.orator} label="Orator" icon={Megaphone} />
          <StatBar value={politician.stats.dealmaker} label="Dealmaker" icon={Handshake} />
          <StatBar value={politician.stats.attackDog} label="Attack Dog" icon={Zap} />
        </div>

        {/* Trust indicator */}
        <div className="flex items-center justify-between pt-2 border-t border-border">
          <span className="text-xs text-muted-foreground">Public Trust</span>
          <div className="flex items-center gap-2">
            <div className="w-16 h-1.5 rounded-full bg-muted overflow-hidden">
              <div 
                className="h-full rounded-full bg-accent"
                style={{ width: `${politician.trust}%` }}
              />
            </div>
            <span className="font-mono text-xs">{politician.trust}%</span>
          </div>
        </div>
      </div>
    </div>
  );
};
