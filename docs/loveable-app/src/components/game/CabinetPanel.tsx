import { Politician } from '@/types/game';
import { PoliticianCard } from './PoliticianCard';
import { cn } from '@/lib/utils';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';

interface CabinetPanelProps {
  cabinet: Politician[];
  className?: string;
}

export const CabinetPanel = ({ cabinet, className }: CabinetPanelProps) => {
  // Calculate average chemistry
  const avgChemistry = Math.round(cabinet.reduce((acc, p) => acc + p.chemistry, 0) / cabinet.length);

  return (
    <div className={cn("space-y-4", className)}>
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-display text-lg tracking-wide">YOUR CABINET</h3>
          <p className="text-xs text-muted-foreground">Manage your team for maximum synergy</p>
        </div>
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-accent/10 border border-accent/20">
          <span className="text-xs text-muted-foreground">Team Chemistry</span>
          <span className="font-mono font-bold text-accent">{avgChemistry}</span>
        </div>
      </div>

      <ScrollArea className="w-full">
        <div className="flex gap-4 pb-4">
          {cabinet.map((politician, index) => (
            <div
              key={politician.id}
              className="animate-slide-in-up opacity-0"
              style={{ animationDelay: `${index * 150}ms` }}
            >
              <PoliticianCard politician={politician} />
            </div>
          ))}
        </div>
        <ScrollBar orientation="horizontal" />
      </ScrollArea>
    </div>
  );
};
