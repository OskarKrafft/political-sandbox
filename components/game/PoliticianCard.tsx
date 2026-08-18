import type { PoliticianProfile } from '@/lib/types/static-data';
import { cn } from '@/lib/utils';
import { Star, Users } from 'lucide-react';
import { PARTY_COLORS, PARTY_DISPLAY_NAMES } from '@/lib/types/enums';

interface PoliticianCardProps {
  politician: PoliticianProfile;
  className?: string;
}

export const PoliticianCard = ({ politician, className }: PoliticianCardProps) => {
  const partyColor = PARTY_COLORS[politician.party] || '#888';
  const partyName = PARTY_DISPLAY_NAMES[politician.party] || politician.party;

  return (
    <div className={cn("politician-card w-64", className)}>
      {/* Party gradient header */}
      <div
        className="h-24 relative"
        style={{ background: `linear-gradient(to bottom, ${partyColor}30, ${partyColor}10)` }}
      >
        {/* Party badge */}
        <div className="absolute top-3 right-3 px-2 py-0.5 rounded text-xs font-bold bg-background/80 backdrop-blur-sm">
          {partyName}
        </div>

        {/* Popularity score */}
        <div className="absolute bottom-3 left-3 flex items-center gap-1.5">
          <div className="w-8 h-8 rounded-full bg-background/90 backdrop-blur-sm flex items-center justify-center">
            <span className="font-mono text-sm font-bold text-accent">{politician.popularity}</span>
          </div>
          <span className="text-xs text-foreground/70">Popularität</span>
        </div>
      </div>

      {/* Content */}
      <div className="p-4 space-y-4">
        {/* Name and role */}
        <div>
          <h3 className="font-display text-xl tracking-wide">{politician.name}</h3>
          <p className="text-sm text-muted-foreground">{politician.role}</p>
        </div>

        {/* Strengths */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-1">
            <Star className="w-3 h-3" />
            <span>Stärken</span>
          </div>
          <div className="flex flex-wrap gap-1">
            {politician.strengths.map((s, i) => (
              <span key={i} className="text-xs bg-muted px-2 py-0.5 rounded-full">{s}</span>
            ))}
          </div>
        </div>

        {/* Weaknesses */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-1">
            <Users className="w-3 h-3" />
            <span>Schwächen</span>
          </div>
          <div className="flex flex-wrap gap-1">
            {politician.weaknesses.map((w, i) => (
              <span key={i} className="text-xs bg-destructive/10 text-destructive px-2 py-0.5 rounded-full">{w}</span>
            ))}
          </div>
        </div>

        {/* Popularity bar */}
        <div className="flex items-center justify-between pt-2 border-t border-border">
          <span className="text-xs text-muted-foreground">Popularität</span>
          <div className="flex items-center gap-2">
            <div className="w-16 h-1.5 rounded-full bg-muted overflow-hidden">
              <div
                className="h-full rounded-full bg-accent"
                style={{ width: `${politician.popularity}%` }}
              />
            </div>
            <span className="font-mono text-xs">{politician.popularity}%</span>
          </div>
        </div>
      </div>
    </div>
  );
};
