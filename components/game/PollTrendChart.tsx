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
  /** The player's party: drawn strong, the others muted (concept art round 5, Analyse). */
  highlight?: string;
}

/** "21,4" — German decimals, one place. */
const de = (value: number) => value.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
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
  className,
  highlight
}: PollTrendChartProps) => {
  const own = highlight ? toChartKey(highlight) : null;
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
  // Ticks every 10 points up to the next ten above the highest value (screen audit 2: 0, 9, 18, 27 read as noise).
  const highest = Math.max(10, ...chartHistory.flatMap(point => partyOrder.map(party => Number(point[party as keyof PollDataPoint]) || 0)));
  const top = Math.ceil(highest / 10) * 10;
  const ticks = Array.from({ length: top / 10 + 1 }, (_, index) => index * 10);
  return <div className={cn("space-y-4", className)}>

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
            <YAxis domain={[0, top]} ticks={ticks} axisLine={false} tickLine={false} tick={{
            fill: 'var(--color-muted-foreground)',
            fontSize: 11
          }} tickFormatter={value => `${value} %`} width={44} />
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
          }} formatter={(value, name) => [`${de(Number(value))} %`, partyConfig[String(name)]?.label ?? String(name)]} />
            
            {/* Reference lines for grid */}
            {ticks.filter(val => val > 0).map(val => <ReferenceLine key={val} y={val} stroke="var(--color-border)" strokeDasharray="3 3" strokeOpacity={0.5} />)}

            {/* Party trend lines: the own party strong and drawn last (on top), the others recessive. */}
            {[...partyOrder].sort((a, b) => Number(a === own) - Number(b === own)).map(party => <Line key={party} type="monotone" dataKey={party} stroke={partyConfig[party].strokeColor}
              strokeWidth={!own || party === own ? 2.5 : 2} strokeOpacity={!own || party === own ? 1 : 0.35} dot={false} activeDot={{
            r: 4,
            strokeWidth: 0
          }} />)}
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Current values legend */}
      <div className="grid grid-cols-4 gap-2 border-t border-border pt-2 sm:grid-cols-7">
        {sortedPolls.map(poll => {
        const config = partyConfig[toChartKey(poll.party)];
        if (!config) return null;
        return <div key={poll.party} className={cn("rounded-lg py-1 text-center", own && toChartKey(poll.party) === own && "ring-1 ring-primary/60")}>
              <div className="flex items-center justify-center gap-1.5 text-sm font-semibold text-foreground">
                <i className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: config.strokeColor }} aria-hidden="true" />
                {config.label}
              </div>
              <div className="flex items-center justify-center gap-1 mt-1">
                <span className="font-numeric text-lg font-bold tabular-nums text-foreground">
                  {de(poll.percentage)}
                </span>
                <span className="text-xs text-muted-foreground">%</span>
              </div>
              <div className={cn("flex items-center justify-center gap-0.5 text-xs mt-0.5", poll.change > 0 ? "text-success" : poll.change < 0 ? "text-destructive" : "text-muted-foreground")}>
                {poll.change > 0 ? <TrendingUp className="w-3 h-3" /> : poll.change < 0 ? <TrendingDown className="w-3 h-3" /> : <Minus className="w-3 h-3" />}
                <span>{poll.change > 0 ? '+' : poll.change < 0 ? '−' : '±'}{de(Math.abs(poll.change))}</span>
              </div>
            </div>;
      })}
      </div>
    </div>;
};
