import type { Party } from '@/lib/types/enums';
import type { PollSnapshot } from '@/lib/types/game-state';
import { cn } from '@/lib/utils';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, ResponsiveContainer, Tooltip, ReferenceLine } from 'recharts';

interface PartyPoll {
  party: Party;
  percentage: number;
  change: number;
}

interface PollDataPoint {
  date: string;
  month: string;
  cdu: number;
  afd: number;
  spd: number;
  greens: number;
  linke: number;
  bsw: number;
  fdp: number;
}

interface PollTrendChartProps {
  pollHistory: PollSnapshot[];
  currentPolls: PartyPoll[];
  className?: string;
}
const partyConfig: Record<string, {
  label: string;
  color: string;
  strokeColor: string;
}> = {
  cdu: {
    label: 'Union',
    color: 'var(--color-party-cdu)',
    strokeColor: 'color-mix(in oklab, var(--color-foreground) 78%, transparent)'
  },
  afd: {
    label: 'AfD',
    color: 'var(--color-party-afd)',
    strokeColor: 'hsl(210 80% 50%)'
  },
  spd: {
    label: 'SPD',
    color: 'var(--color-party-spd)',
    strokeColor: 'hsl(0 72% 51%)'
  },
  greens: {
    label: 'Grüne',
    color: 'var(--color-party-greens)',
    strokeColor: 'hsl(142 55% 40%)'
  },
  linke: {
    label: 'Linke',
    color: 'var(--color-party-linke)',
    strokeColor: 'hsl(330 70% 45%)'
  },
  bsw: {
    label: 'BSW',
    color: 'var(--color-party-bsw)',
    strokeColor: 'hsl(280 50% 40%)'
  },
  fdp: {
    label: 'FDP',
    color: 'var(--color-party-fdp)',
    strokeColor: 'hsl(48 95% 45%)'
  }
};
const partyOrder = ['cdu', 'afd', 'spd', 'greens', 'linke', 'bsw', 'fdp'];

// Map canonical uppercase Party IDs to chart config keys
const partyKeyMap: Record<string, string> = {
  CDU: 'cdu', AFD: 'afd', SPD: 'spd', GRUNE: 'greens',
  LINKE: 'linke', BSW: 'bsw', FDP: 'fdp',
};
const toChartKey = (party: string): string => partyKeyMap[party] || party;

export const PollTrendChart = ({
  pollHistory,
  currentPolls,
  className
}: PollTrendChartProps) => {
  const chartHistory: PollDataPoint[] = pollHistory.map((snapshot) => {
    const [year, month] = snapshot.date.split('-');
    return {
      date: snapshot.date,
      month: `${month}/${year.slice(2)}`,
      cdu: snapshot.results.CDU,
      afd: snapshot.results.AFD,
      spd: snapshot.results.SPD,
      greens: snapshot.results.GRUNE,
      linke: snapshot.results.LINKE,
      bsw: snapshot.results.BSW,
      fdp: snapshot.results.FDP,
    };
  });

  // Sort current polls by percentage for the legend
  const sortedPolls = [...currentPolls].sort((a, b) => b.percentage - a.percentage);
  return <div className={cn("space-y-4", className)}>
      {/* Header */}
      <div className="flex items-center justify-end gap-4 text-xs text-muted-foreground">
        <span>Aktuell</span>
        <span>seit 2024</span>
      </div>

      {/* Chart */}
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartHistory} margin={{
          top: 10,
          right: 80,
          left: 0,
          bottom: 0
        }}>
            <XAxis dataKey="month" axisLine={{
            stroke: 'var(--color-border)'
          }} tickLine={false} tick={{
            fill: 'var(--color-muted-foreground)',
            fontSize: 11
          }} dy={10} />
            <YAxis domain={[0, 35]} axisLine={false} tickLine={false} tick={{
            fill: 'var(--color-muted-foreground)',
            fontSize: 11
          }} tickFormatter={value => `${value}%`} width={40} />
            <Tooltip contentStyle={{
            backgroundColor: 'var(--color-popover)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius)',
            fontSize: '12px'
          }} labelStyle={{
            color: 'var(--color-foreground)',
            fontWeight: 600
          }} itemStyle={{
            color: 'var(--color-foreground)'
          }} />
            
            {/* Reference lines for grid */}
            {[5, 10, 15, 20, 25, 30].map(val => <ReferenceLine key={val} y={val} stroke="var(--color-border)" strokeDasharray="3 3" strokeOpacity={0.5} />)}

            {/* Party trend lines */}
            {partyOrder.map(party => <Line key={party} type="monotone" dataKey={party} stroke={partyConfig[party].strokeColor} strokeWidth={2.5} dot={false} activeDot={{
            r: 4,
            strokeWidth: 0
          }} />)}
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Current values legend */}
      <div className="grid grid-cols-7 gap-2 pt-2 border-t border-border">
        {sortedPolls.map(poll => {
        const config = partyConfig[toChartKey(poll.party)];
        if (!config) return null;
        return <div key={poll.party} className="text-center">
              <div className="flex items-center justify-center gap-1.5 text-sm font-semibold text-foreground">
                <i className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: config.strokeColor }} aria-hidden="true" />
                {config.label}
              </div>
              <div className="flex items-center justify-center gap-1 mt-1">
                <span className="font-mono text-lg font-bold text-foreground">
                  {poll.percentage.toFixed(1)}
                </span>
                <span className="text-xs text-muted-foreground">%</span>
              </div>
              <div className={cn("flex items-center justify-center gap-0.5 text-xs mt-0.5", poll.change > 0 ? "text-success" : poll.change < 0 ? "text-destructive" : "text-muted-foreground")}>
                {poll.change > 0 ? <TrendingUp className="w-3 h-3" /> : poll.change < 0 ? <TrendingDown className="w-3 h-3" /> : <Minus className="w-3 h-3" />}
                <span>{poll.change > 0 ? '+' : ''}{poll.change.toFixed(1)}</span>
              </div>
            </div>;
      })}
      </div>
    </div>;
};
