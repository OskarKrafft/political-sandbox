import { Check, X } from 'lucide-react';

interface CoalitionParty {
  name: string;
  seats: number;
  color: string;
}

interface CoalitionOptionProps {
  parties: CoalitionParty[];
  totalSeats: number;
  majorityNeeded: number;
  playerRole?: 'chancellor' | 'vice-chancellor';
  isViable: boolean;
  isSelected?: boolean;
  isDisabled?: boolean;
  onClick?: () => void;
  className?: string;
}

const CoalitionOption = ({
  parties,
  totalSeats,
  majorityNeeded,
  playerRole,
  isViable,
  isSelected,
  isDisabled,
  onClick,
  className = ''
}: CoalitionOptionProps) => {
  const combinedSeats = parties.reduce((sum, p) => sum + p.seats, 0);
  const coalitionName = parties.map(p => p.name).join(' + ');
  
  return (
    <button
      onClick={onClick}
      disabled={isDisabled || !isViable}
      className={`
        w-full text-left p-4 rounded-lg transition-all duration-200
        ${isViable 
          ? 'bg-card hover:shadow-md cursor-pointer' 
          : 'bg-muted/50 cursor-not-allowed opacity-60'
        }
        ${isSelected 
          ? 'border-2 border-primary shadow-md' 
          : 'border border-border'
        }
        ${className}
      `}
    >
      {/* Header row */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <span className="font-display font-semibold text-sm">
            {coalitionName}
          </span>
          {isViable ? (
            <span className="w-5 h-5 rounded-full bg-success/20 text-success flex items-center justify-center">
              <Check className="w-3 h-3" />
            </span>
          ) : (
            <span className="w-5 h-5 rounded-full bg-muted text-muted-foreground flex items-center justify-center">
              <X className="w-3 h-3" />
            </span>
          )}
        </div>
        <span className="font-display font-bold text-sm">
          {combinedSeats} Sitze
        </span>
      </div>
      
      {/* Seat bar visualization */}
      <div className="relative h-4 rounded-full overflow-hidden bg-muted mb-3">
        {/* Party segments */}
        <div className="absolute inset-0 flex">
          {parties.map((party, i) => (
            <div
              key={i}
              className="h-full transition-all duration-500"
              style={{
                width: `${(party.seats / totalSeats) * 100}%`,
                backgroundColor: party.color,
              }}
            />
          ))}
        </div>
        
        {/* Majority line */}
        <div 
          className="absolute top-0 bottom-0 w-0.5 bg-foreground/60"
          style={{ left: `${(majorityNeeded / totalSeats) * 100}%` }}
        />
      </div>
      
      {/* Info row */}
      {isViable && playerRole && (
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>
            SPD-Rolle: <span className="text-foreground font-medium">
              {playerRole === 'chancellor' ? 'Kanzler' : 'Vizekanzler'}
            </span>
          </span>
          <span className="text-success font-medium">
            {combinedSeats >= majorityNeeded ? 'Mehrheit gesichert' : 'Keine Mehrheit'}
          </span>
        </div>
      )}
      
      {!isViable && (
        <p className="text-xs text-muted-foreground">
          Keine Mehrheit möglich
        </p>
      )}
    </button>
  );
};

export default CoalitionOption;
