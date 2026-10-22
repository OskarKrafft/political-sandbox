interface PartySeats {
  party: string;
  seats: number;
  color: string;
}

interface SeatBarChartProps {
  parties: PartySeats[];
  totalSeats: number;
  majorityLine?: number;
  highlightParty?: string;
  className?: string;
}

const SeatBarChart = ({ 
  parties, 
  totalSeats, 
  majorityLine = 316,
  highlightParty,
  className = '' 
}: SeatBarChartProps) => {
  const majorityPercent = (majorityLine / totalSeats) * 100;

  return (
    <div className={`space-y-6 ${className}`}>
      {/* Main bar */}
      <div className="relative">
        {/* Majority marker */}
        <div 
          className="absolute top-0 bottom-0 w-0.5 bg-foreground/60 z-10"
          style={{ left: `${majorityPercent}%` }}
        >
          <div className="absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap">
            <span className="text-xs text-muted-foreground">Mehrheit</span>
          </div>
          <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 whitespace-nowrap">
            <span className="text-xs font-semibold">{majorityLine}</span>
          </div>
        </div>
        
        {/* Stacked bar */}
        <div className="h-12 rounded-lg overflow-hidden flex shadow-md">
          {parties.map((party, index) => {
            const widthPercent = (party.seats / totalSeats) * 100;
            const isHighlighted = party.party === highlightParty;
            
            return (
              <div
                key={party.party}
                className="relative transition-all duration-300 flex items-center justify-center"
                style={{ 
                  width: `${widthPercent}%`,
                  backgroundColor: party.color,
                  opacity: isHighlighted ? 1 : 0.85,
                  marginRight: index < parties.length - 1 ? '2px' : 0
                }}
              >
                {widthPercent > 8 && (
                  <span className="text-white text-sm font-semibold drop-shadow-sm">
                    {party.seats}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap justify-center gap-x-6 gap-y-2">
        {parties.map((party) => {
          const isHighlighted = party.party === highlightParty;
          return (
            <div key={party.party} className="flex items-center gap-2">
              <div 
                className="w-3 h-3 rounded-full"
                style={{ backgroundColor: party.color }}
              />
              <span className={`text-sm ${isHighlighted ? 'font-semibold text-foreground' : 'text-muted-foreground'}`}>
                {party.party === 'CDU/CSU' ? 'Union' : party.party}
              </span>
              <span className={`text-sm font-mono ${isHighlighted ? 'font-bold' : ''}`}
                style={{ color: isHighlighted ? party.color : undefined }}
              >
                {party.seats}
              </span>
            </div>
          );
        })}
      </div>

      {/* Total seats info */}
      <div className="text-center">
        <p className="text-sm text-muted-foreground">
          Gesamt: <span className="font-semibold text-foreground">{totalSeats}</span> Sitze
          <span className="mx-2">•</span>
          Mehrheit ab <span className="font-semibold text-foreground">{majorityLine}</span> Sitzen
        </p>
      </div>
    </div>
  );
};

export default SeatBarChart;
