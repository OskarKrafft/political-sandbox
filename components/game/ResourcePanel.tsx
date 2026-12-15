import { cn } from '@/lib/utils';
import { Briefcase, Heart, Radio, Users } from 'lucide-react';

interface ResourcePanelProps {
  resources: {
    politicalCapital: number;
    publicTrust: number;
    mediaAttention: number;
    partyUnity: number;
  };
  className?: string;
}

const resourceConfig = [
  { key: 'politicalCapital', label: 'Political Capital', icon: Briefcase, color: 'text-primary' },
  { key: 'publicTrust', label: 'Public Trust', icon: Heart, color: 'text-success' },
  { key: 'mediaAttention', label: 'Media Attention', icon: Radio, color: 'text-info' },
  { key: 'partyUnity', label: 'Party Unity', icon: Users, color: 'text-warning' },
] as const;

export const ResourcePanel = ({ resources, className }: ResourcePanelProps) => {
  return (
    <div className={cn("grid grid-cols-2 lg:grid-cols-4 gap-3", className)}>
      {resourceConfig.map((config, index) => {
        const value = resources[config.key];
        const Icon = config.icon;
        
        return (
          <div 
            key={config.key}
            className="rounded-xl border border-border bg-card p-4 animate-scale-in opacity-0"
            style={{ animationDelay: `${index * 100}ms` }}
          >
            <div className="flex items-start justify-between mb-3">
              <Icon className={cn("w-5 h-5", config.color)} />
              <span className={cn("font-mono text-2xl font-bold", config.color)}>
                {value}
              </span>
            </div>
            <div className="space-y-2">
              <div className="h-1 rounded-full bg-muted overflow-hidden">
                <div 
                  className={cn(
                    "h-full rounded-full transition-all duration-500",
                    value >= 70 ? "bg-success" : value >= 40 ? "bg-warning" : "bg-destructive"
                  )}
                  style={{ width: `${value}%` }}
                />
              </div>
              <p className="text-xs text-muted-foreground">{config.label}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
};
