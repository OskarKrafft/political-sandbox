// Close to the 5 % threshold one decimal hides what matters (BSW 2025: 4.97 %, not 5.0 %).
const formatShare = (percentage: number) => (Math.abs(percentage - 5) < 0.1 ? percentage.toFixed(2) : percentage.toFixed(1));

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
  showSeats = false
}: ElectionBarChartProps) => {
  // Separate parties with seats from those without
  let partiesWithSeats = parties.filter(p => p.seats > 0);

  // Parties that didn't make it (excluding the generic container for now)
  // These will be shown in the legend below
  const partiesWithoutSeats = parties.filter(p => p.seats === 0 && p.party !== 'Sonstige' && p.party !== 'Andere');

  // The generic "Other" bucket if it exists in the data
  const explicitOther = parties.find(p => p.party === 'Sonstige' || p.party === 'Andere');

  // Handle "Other" bar - Aggregating ALL non-seat parties
  if (showOtherBar) {
    // Calculate total percentage for "Andere" bar
    // Sum of: Explicit "Sonstige" + Specific parties without seats (FDP, BSW)
    let aggregatedOtherPercentage = explicitOther ? explicitOther.percentage : 0;
    aggregatedOtherPercentage += partiesWithoutSeats.reduce((sum, p) => sum + p.percentage, 0);

    // Add aggregated "Andere" bar if there is anything to show
    if (aggregatedOtherPercentage > 0) {
      // Ensure we don't duplicate if 'Andere' is somehow already in partiesWithSeats
      if (!partiesWithSeats.find(p => p.party === 'Andere' || p.party === 'Sonstige')) {
        partiesWithSeats = [
          ...partiesWithSeats,
          {
            party: 'Andere',
            seats: 0,
            percentage: aggregatedOtherPercentage,
            color: 'var(--color-muted-foreground)'
          }
        ];
      }
    }
  }

  // Find max percentage for scaling
  const maxPercentage = Math.max(...parties.map(p => p.percentage));
  const chartHeight = 200;

  return (
    <div className={`space-y-8 ${className}`}>
      {/* Main chart - parties with seats + Other */}
      <div className="flex items-end justify-center gap-4 md:gap-6 px-4" style={{ height: `${chartHeight + 80}px` }}>
        {partiesWithSeats.map((party) => {
          const isOther = party.party === 'Andere' || party.party === 'Sonstige';
          const barHeight = (party.percentage / maxPercentage) * chartHeight;
          const isHighlighted = party.party === highlightParty;
          const displayName = party.party === 'CDU/CSU' ? 'Union' : party.party;

          return (
            <div key={party.party} className="flex flex-col items-center group">
              {/* Top Labels: Percentage */}
              <div className="flex flex-col items-center mb-2">
                {showPercentagesOnBars && (
                  <span
                    className={`text-sm font-bold ${isHighlighted ? 'text-foreground' : 'text-foreground/90'}`}
                    style={{ color: isHighlighted && !isOther ? party.color : undefined }}
                  >
                    {formatShare(party.percentage)}%
                  </span>
                )}

                {/* Seats (Small, Muted) - below percentage */}
                {!isOther && showSeats && (
                  <span className="text-xs text-muted-foreground font-mono mt-1">
                    {party.seats}
                  </span>
                )}
              </div>

              {/* Bar */}
              <div
                className={`w-10 md:w-16 rounded-t-sm transition-all duration-500 relative ${isOther ? 'opacity-50' : ''}`}
                style={{
                  height: `${barHeight}px`,
                  backgroundColor: party.color,
                  opacity: isHighlighted ? 1 : isOther ? 0.4 : 0.85,
                  boxShadow: isHighlighted
                    ? `0 8px 24px color-mix(in srgb, ${party.color} 25%, transparent)`
                    : '0 2px 8px rgba(0,0,0,0.05)',
                  minHeight: '4px',
                  backgroundImage: isOther ? 'repeating-linear-gradient(45deg, transparent, transparent 5px, rgba(255,255,255,0.1) 5px, rgba(255,255,255,0.1) 10px)' : 'none'
                }}
              />

              {/* Party name */}
              <span className={`text-xs md:text-sm mt-3 font-medium ${isHighlighted ? 'text-foreground' : 'text-muted-foreground'}`}>
                {isOther ? 'Andere' : displayName}
              </span>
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
          <div className="flex flex-wrap justify-center gap-4 md:gap-6 px-4">
            {partiesWithoutSeats.map((party) => (
              <div key={party.party} className="flex items-center gap-2">
                <div
                  className="w-2 h-2 rounded-full opacity-60"
                  style={{ backgroundColor: party.color }}
                />
                <span className="text-sm text-muted-foreground">{party.party}</span>
                <span className="text-xs font-mono text-muted-foreground">
                  {formatShare(party.percentage)}%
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
