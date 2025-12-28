import { useMemo } from 'react';

interface PartySeats {
  party: string;
  seats: number;
  color: string;
}

interface HemicycleChartProps {
  parties: PartySeats[];
  totalSeats: number;
  majorityLine?: number;
  highlightParty?: string;
  className?: string;
}

const HemicycleChart = ({ 
  parties, 
  totalSeats, 
  majorityLine = 316,
  highlightParty,
  className = '' 
}: HemicycleChartProps) => {
  
  const dots = useMemo(() => {
    const result: { x: number; y: number; color: string; party: string; isHighlighted: boolean }[] = [];
    
    // Hemicycle configuration
    const rows = 10;
    const centerX = 250;
    const centerY = 248;
    const minRadius = 75;
    const maxRadius = 230;
    
    // Fewer columns = more spacing between dots
    const totalColumns = 55;
    // Gap columns between each party
    const gapColumns = 2;
    const totalGapColumns = gapColumns * (parties.length - 1);
    const availableColumns = totalColumns - totalGapColumns;
    
    // Build the column layout: assign each column to a party or gap
    type ColumnAssignment = { type: 'party'; party: PartySeats } | { type: 'gap' };
    const columnLayout: ColumnAssignment[] = [];
    
    for (let i = 0; i < parties.length; i++) {
      const party = parties[i];
      const proportion = party.seats / totalSeats;
      const partyColumnCount = Math.max(1, Math.round(proportion * availableColumns));
      
      // Add party columns
      for (let c = 0; c < partyColumnCount; c++) {
        columnLayout.push({ type: 'party', party });
      }
      
      // Add gap columns after each party except the last
      if (i < parties.length - 1) {
        for (let g = 0; g < gapColumns; g++) {
          columnLayout.push({ type: 'gap' });
        }
      }
    }
    
    const actualTotalColumns = columnLayout.length;
    
    // Place dots for each column
    for (let col = 0; col < actualTotalColumns; col++) {
      const assignment = columnLayout[col];
      
      // Skip gap columns
      if (assignment.type === 'gap') continue;
      
      // Calculate angle for this column (PI = left, 0 = right)
      const angle = Math.PI - (col / (actualTotalColumns - 1)) * Math.PI;
      
      // Place a dot at this angle for each row
      for (let row = 0; row < rows; row++) {
        const radius = minRadius + (row / (rows - 1)) * (maxRadius - minRadius);
        const x = centerX + radius * Math.cos(angle);
        const y = centerY - radius * Math.sin(angle);
        
        result.push({
          x,
          y,
          color: assignment.party.color,
          party: assignment.party.party,
          isHighlighted: assignment.party.party === highlightParty
        });
      }
    }
    
    return result;
  }, [parties, totalSeats, highlightParty]);

  return (
    <div className={`relative ${className}`}>
      <svg viewBox="0 0 500 295" className="w-full h-auto">
        {/* Dots */}
        {dots.map((dot, i) => (
          <circle
            key={i}
            cx={dot.x}
            cy={dot.y}
            r={5}
            fill={dot.color}
            className="transition-all duration-300"
            style={{
              opacity: dot.isHighlighted ? 1 : 0.9
            }}
          />
        ))}
        
        {/* Center text */}
        <text
          x="250"
          y="200"
          textAnchor="middle"
          className="fill-muted-foreground text-[12px]"
          style={{ fontFamily: 'DM Sans, sans-serif' }}
        >
          Mehrheit ab
        </text>
        <text
          x="250"
          y="228"
          textAnchor="middle"
          className="fill-foreground font-bold text-[26px]"
          style={{ fontFamily: 'Sora, sans-serif' }}
        >
          {majorityLine}
        </text>
        <text
          x="250"
          y="250"
          textAnchor="middle"
          className="fill-muted-foreground text-[12px]"
          style={{ fontFamily: 'DM Sans, sans-serif' }}
        >
          von {totalSeats} Sitzen
        </text>
      </svg>
    </div>
  );
};

export default HemicycleChart;
