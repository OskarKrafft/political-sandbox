import { cn } from '@/lib/utils';
import type { DashboardViewModel } from '@/lib/types/ui-view-models';
import { PARTY_COLORS } from '@/lib/types/enums';
import { TrendingUp, TrendingDown, Users, Landmark, PartyPopper, ChevronRight, BarChart3 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { useTranslations } from 'next-intl';

interface MetricsSidebarProps {
  gameState: DashboardViewModel;
  className?: string;
  onNavigateToPolls?: () => void;
}

export const MetricsSidebar = ({ gameState, className, onNavigateToPolls }: MetricsSidebarProps) => {
  const t = useTranslations('Metrics');

  return (
    <aside className={cn("flex flex-col gap-6", className)}>
      {/* Current Date/Round */}
      <div className="glass-card rounded-xl p-5">
        <div className="text-center">
          <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{t('period')}</span>
          <h2 className="font-display text-2xl mt-1">{gameState.formattedDate}</h2>
          <div className="flex items-center justify-center gap-2 mt-2">
            <span className="text-sm text-muted-foreground">{t('round')}</span>
            <span className="font-semibold text-primary">{gameState.currentRound}</span>
            <span className="text-sm text-muted-foreground">{t('of')} {gameState.maxRounds}</span>
          </div>
          <Progress value={(gameState.currentRound / gameState.maxRounds) * 100} className="mt-3 h-1.5" />
        </div>
      </div>

      {/* Status Section */}
      <div className="glass-card rounded-xl p-5">
        <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-4">{t('status')}</h3>
        <div className="space-y-4">
          {/* Public Approval */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <div className="flex items-center gap-2">
                <Landmark className="w-4 h-4 text-primary" />
                <span className="text-sm">Zustimmung</span>
              </div>
              <span className="font-semibold text-sm">{gameState.publicApproval}</span>
            </div>
            <Progress value={gameState.publicApproval} className="h-2" />
          </div>

          {/* Member Approval */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-success" />
                <span className="text-sm">Mitglieder</span>
              </div>
              <span className="font-semibold text-sm">{gameState.memberApproval}</span>
            </div>
            <Progress value={gameState.memberApproval} className="h-2" />
          </div>

          {/* Coalition Stability */}
          {gameState.coalitionStability !== null && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-2">
                  <PartyPopper className="w-4 h-4 text-info" />
                  <span className="text-sm">Stabilität</span>
                </div>
                <span className="font-semibold text-sm">{gameState.coalitionStability}</span>
              </div>
              <Progress value={gameState.coalitionStability} className="h-2" />
            </div>
          )}
        </div>
      </div>

      {/* Government Section */}
      <div className="glass-card rounded-xl p-5">
        <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-4">{t('government')}</h3>
        <div className="space-y-3 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">{t('coalitionStatus')}</span>
            <span className="font-medium capitalize">{gameState.phase}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">{t('nextElection')}</span>
            <span className="font-medium">Sep 2029</span>
          </div>
        </div>
      </div>

      {/* Quick Polls */}
      <div className="glass-card rounded-xl p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-muted-foreground">{t('polls')}</h3>
          <Button variant="ghost" size="sm" className="h-7 text-xs gap-1" onClick={onNavigateToPolls}>
            <BarChart3 className="w-3 h-3" />
            {t('details')}
            <ChevronRight className="w-3 h-3" />
          </Button>
        </div>
        <div className="space-y-3">
          {gameState.latestPolls.slice(0, 4).map((poll) => (
            <div key={poll.party} className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div
                  className="w-3 h-3 rounded-full"
                  style={{ backgroundColor: PARTY_COLORS[poll.party] ?? '#888' }}
                />
                <span className="text-sm uppercase font-medium">{poll.party}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-sm">{poll.percentage}%</span>
                {poll.change !== 0 && (
                  <span className={cn(
                    "text-xs flex items-center gap-0.5",
                    poll.change > 0 ? "text-success" : "text-destructive"
                  )}>
                    {poll.change > 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                    {Math.abs(poll.change)}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
};
