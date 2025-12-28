interface PartyResult {
  party: string;
  seats: number;
  percentage: number;
  color: string;
}

interface ElectionBarChartProps {
  parties: PartyResult[];
  totalSeats: number;
  majorityLine?: number;
  highlightParty?: string;
  className?: string;
}

const ElectionBarChart = ({ 
  parties, 
  totalSeats, 
  majorityLine = 316,
  highlightParty,
  className = '' 
}: ElectionBarChartProps) => {
  // Separate parties with seats from those without
  const partiesWithSeats = parties.filter(p => p.seats > 0);
  const partiesWithoutSeats = parties.filter(p => p.seats === 0);
  
  // Find max percentage for scaling (use percentage for consistent scaling)
  const maxPercentage = Math.max(...parties.map(p => p.percentage));
  const chartHeight = 200;
  
  return (
    <div className={`space-y-8 ${className}`}>
      {/* Main chart - parties with seats */}
      <div className="flex items-end justify-center gap-6 px-4" style={{ height: `${chartHeight + 60}px` }}>
        {partiesWithSeats.map((party) => {
          const barHeight = (party.percentage / maxPercentage) * chartHeight;
          const isHighlighted = party.party === highlightParty;
          const displayName = party.party === 'CDU/CSU' ? 'Union' : party.party;
          
          return (
            <div key={party.party} className="flex flex-col items-center">
              {/* Seat count above bar */}
              <span 
                className={`text-lg font-display font-bold mb-2 ${isHighlighted ? '' : 'text-foreground'}`}
                style={{ color: isHighlighted ? party.color : undefined }}
              >
                {party.seats}
              </span>
              
              {/* Bar */}
              <div 
                className="w-14 md:w-16 rounded-lg transition-all duration-500 relative"
                style={{ 
                  height: `${barHeight}px`,
                  backgroundColor: party.color,
                  opacity: isHighlighted ? 1 : 0.85,
                  boxShadow: isHighlighted 
                    ? `0 8px 24px ${party.color}40` 
                    : '0 2px 8px rgba(0,0,0,0.1)',
                  minHeight: '8px'
                }}
              />
              
              {/* Party name */}
              <span className={`text-sm mt-3 ${isHighlighted ? 'font-bold text-foreground' : 'text-muted-foreground'}`}>
                {displayName}
              </span>
              
              {/* Percentage */}
              <span 
                className="text-xs font-mono mt-1"
                style={{ color: isHighlighted ? party.color : 'hsl(var(--muted-foreground))' }}
              >
                {party.percentage.toFixed(1)}%
              </span>
            </div>
          );
        })}
      </div>

      {/* Other parties that didn't make it to parliament */}
      {partiesWithoutSeats.length > 0 && (
        <div className="border-t border-border pt-4">
          <p className="text-xs text-muted-foreground text-center mb-3">
            Nicht im Bundestag (unter 5%)
          </p>
          <div className="flex justify-center gap-6">
            {partiesWithoutSeats.map((party) => (
              <div key={party.party} className="flex items-center gap-2">
                <div 
                  className="w-3 h-3 rounded-full opacity-60"
                  style={{ backgroundColor: party.color }}
                />
                <span className="text-sm text-muted-foreground">{party.party}</span>
                <span className="text-xs font-mono text-muted-foreground">
                  {party.percentage.toFixed(1)}%
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Summary */}
      <div className="text-center pt-2">
        <p className="text-sm text-muted-foreground">
          <span className="font-semibold text-foreground">{totalSeats}</span> Sitze im Bundestag
          <span className="mx-3">•</span>
          Mehrheit ab <span className="font-semibold text-foreground">{majorityLine}</span> Sitzen
        </p>
      </div>
    </div>
  );
};

export default ElectionBarChart;
