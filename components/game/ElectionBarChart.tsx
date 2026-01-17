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
  showPercentagesOnBars?: boolean;
  showOtherBar?: boolean;
  showSeats?: boolean;
}

const ElectionBarChart = ({
  parties,
  totalSeats,
  majorityLine = 316,
  highlightParty,
  className = '',
  showPercentagesOnBars = true,
  showOtherBar = true,
  showSeats = true
}: ElectionBarChartProps) => {
  // Separate parties with seats from those without
  let partiesWithSeats = parties.filter(p => p.seats > 0);
  const partiesWithoutSeats = parties.filter(p => p.seats === 0);

  // Handle "Other" bar
  if (showOtherBar && partiesWithoutSeats.length > 0) {
    const otherPercentage = partiesWithoutSeats.reduce((sum, p) => sum + p.percentage, 0);
    // Determine where to insert "Other" - should be at the end, but sorted?
    // Usually "Other" is last.
    partiesWithSeats = [
      ...partiesWithSeats,
      {
        party: 'Andere',
        seats: 0,
        percentage: otherPercentage,
        color: '#94a3b8' // Grey
      }
    ];
  }

  // Find max percentage for scaling (use percentage for consistent scaling)
  const maxPercentage = Math.max(...parties.map(p => p.percentage));
  // Ensure "Other" doesn't break scale if it's huge (unlikely here but good practice),
  // or maybe it should if it's really consistent.
  // For now, let's keep max calc on original parties so "Other" compares relatively.

  const chartHeight = 200;

  return (
    <div className={`space-y-8 ${className}`}>
      {/* Main chart - parties with seats + Other */}
      <div className="flex items-end justify-center gap-6 px-4" style={{ height: `${chartHeight + 80}px` }}> {/* Increased height for top labels */}
        {partiesWithSeats.map((party) => {
          const isOther = party.party === 'Andere';
          const barHeight = (party.percentage / maxPercentage) * chartHeight;
          const isHighlighted = party.party === highlightParty;
          const displayName = party.party === 'CDU/CSU' ? 'Union' : party.party;

          return (
            <div key={party.party} className="flex flex-col items-center group">
              {/* Top Labels: Percentage & Seats */}
              <div className="flex flex-col items-center mb-2">
                {/* Percentage (Bold) */}
                <span
                  className={`text-sm font-bold ${isHighlighted ? 'text-foreground' : 'text-foreground/90'}`}
                  style={{ color: isHighlighted && !isOther ? party.color : undefined }}
                >
                  {party.percentage.toFixed(1)}%
                </span>

                {/* Seats (Small, Muted) - Only for parties with seats */}
                {!isOther && showSeats && (
                  <span className="text-xs text-muted-foreground font-mono">
                    {party.seats}
                  </span>
                )}
                {isOther && showSeats && (
                  <span className="text-xs text-muted-foreground font-mono opacity-0">0</span> // Spacer
                )}
              </div>

              {/* Bar */}
              <div
                className={`w-14 md:w-16 rounded-t-sm transition-all duration-500 relative ${isOther ? 'opacity-50' : ''}`}
                style={{
                  height: `${barHeight}px`,
                  backgroundColor: party.color,
                  opacity: isHighlighted ? 1 : isOther ? 0.4 : 0.85,
                  boxShadow: isHighlighted
                    ? `0 8px 24px ${party.color}40`
                    : '0 2px 8px rgba(0,0,0,0.05)',
                  minHeight: '4px',
                  // Optional pattern for Other
                  backgroundImage: isOther ? 'repeating-linear-gradient(45deg, transparent, transparent 5px, rgba(255,255,255,0.1) 5px, rgba(255,255,255,0.1) 10px)' : 'none'
                }}
              />

              {/* Party name */}
              <span className={`text-sm mt-3 font-medium ${isHighlighted ? 'text-foreground' : 'text-muted-foreground'}`}>
                {isOther ? 'Andere' : displayName}
              </span>

              {/* Removed percentage from bottom */}
            </div>
          );
        })}
      </div>

      {/* Other parties legend (Always keep FDP/BSW legend as per spec) */}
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
