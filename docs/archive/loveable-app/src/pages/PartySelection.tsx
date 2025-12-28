import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { ChevronRight, Lock, Users, Target, Lightbulb } from 'lucide-react';

interface Party {
  id: string;
  name: string;
  shortName: string;
  color: string;
  bgClass: string;
  borderClass: string;
  available: boolean;
  ideology: string;
  motto: string;
  strengths: string[];
}

const parties: Party[] = [
  {
    id: 'spd',
    name: 'Sozialdemokratische Partei Deutschlands',
    shortName: 'SPD',
    color: 'hsl(var(--party-spd))',
    bgClass: 'bg-party-spd',
    borderClass: 'border-party-spd',
    available: true,
    ideology: 'Social Democracy',
    motto: '"Mehr Fortschritt wagen"',
    strengths: ['Labor unions', 'Social policy', 'Coalition building']
  },
  {
    id: 'greens',
    name: 'Bündnis 90/Die Grünen',
    shortName: 'Grüne',
    color: 'hsl(var(--party-greens))',
    bgClass: 'bg-party-greens',
    borderClass: 'border-party-greens',
    available: false,
    ideology: 'Green Politics',
    motto: '"Bereit, weil Ihr es seid"',
    strengths: ['Climate policy', 'Youth voters', 'Urban areas']
  },
  {
    id: 'linke',
    name: 'Die Linke',
    shortName: 'Linke',
    color: 'hsl(var(--party-linke))',
    bgClass: 'bg-party-linke',
    borderClass: 'border-party-linke',
    available: false,
    ideology: 'Democratic Socialism',
    motto: '"Für die Vielen, nicht die Wenigen"',
    strengths: ['Eastern Germany', 'Anti-poverty', 'Peace movement']
  }
];

const PartySelection = () => {
  const navigate = useNavigate();
  const [selectedParty, setSelectedParty] = useState<string | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);

  useState(() => {
    setTimeout(() => setIsLoaded(true), 100);
  });

  const handleSelect = (party: Party) => {
    if (party.available) {
      setSelectedParty(party.id);
    }
  };

  const handleStart = () => {
    if (selectedParty) {
      // Store selected party in localStorage for dashboard to use
      localStorage.setItem('selectedParty', selectedParty);
      navigate('/coalition');
    }
  };

  return (
    <div className="min-h-screen bg-background relative overflow-hidden">
      {/* Background */}
      <div className="absolute inset-0 bg-gradient-hero" />
      <div className="absolute inset-0 opacity-[0.02]" 
        style={{
          backgroundImage: `radial-gradient(circle at 2px 2px, hsl(var(--foreground)) 1px, transparent 0)`,
          backgroundSize: '32px 32px',
        }}
      />

      <div className="relative z-10 min-h-screen flex flex-col">
        {/* Header */}
        <header className="container py-6">
          <Button variant="ghost" onClick={() => navigate('/')} className="gap-2">
            ← Back to Menu
          </Button>
        </header>

        {/* Main content */}
        <main className="flex-1 container py-8">
          <div className={`max-w-4xl mx-auto space-y-8 ${isLoaded ? 'animate-fade-in' : 'opacity-0'}`}>
            {/* Title */}
            <div className="text-center space-y-4">
              <h1 className="font-display text-4xl lg:text-5xl tracking-tight">
                Choose Your <span className="text-primary">Party</span>
              </h1>
              <p className="text-lg text-muted-foreground max-w-xl mx-auto">
                Lead a progressive party through the 2025-2029 legislative period. 
                Navigate coalition politics, shape policy, and steer Germany's future.
              </p>
            </div>

            {/* Party cards */}
            <div className="grid gap-4">
              {parties.map((party, index) => (
                <div
                  key={party.id}
                  onClick={() => handleSelect(party)}
                  className={`
                    relative rounded-xl p-6 transition-all duration-300 bg-card
                    ${party.available ? 'cursor-pointer hover:shadow-md' : 'opacity-60 cursor-not-allowed'}
                    ${selectedParty === party.id ? 'shadow-md' : 'border border-border'}
                  `}
                  style={{ 
                    animationDelay: `${index * 100}ms`,
                    border: selectedParty === party.id ? `2px solid ${party.color}` : undefined,
                  }}
                >
                  {!party.available && (
                    <div className="absolute top-4 right-4 flex items-center gap-2 text-sm text-muted-foreground bg-muted px-3 py-1 rounded-full">
                      <Lock className="w-3 h-3" />
                      Coming Soon
                    </div>
                  )}

                  <div className="flex items-start gap-6">
                    {/* Party logo/badge */}
                    <div 
                      className={`w-16 h-16 rounded-xl ${party.bgClass} flex items-center justify-center shrink-0`}
                    >
                      <span className="font-display text-xl font-bold text-white">
                        {party.shortName.charAt(0)}
                      </span>
                    </div>

                    {/* Party info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 mb-1">
                        <h2 className="font-display text-xl font-semibold">{party.shortName}</h2>
                        <span className="text-sm text-muted-foreground">
                          {party.ideology}
                        </span>
                      </div>
                      <p className="text-sm text-muted-foreground mb-3">{party.name}</p>
                      <p className="text-sm italic text-muted-foreground mb-4">{party.motto}</p>
                      
                      {/* Strengths */}
                      <div className="flex flex-wrap gap-2">
                        {party.strengths.map((strength) => (
                          <span 
                            key={strength}
                            className="text-xs px-2 py-1 rounded-md bg-muted text-muted-foreground"
                          >
                            {strength}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Selection indicator */}
                    {party.available && (
                      <div className={`
                        w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all
                        ${selectedParty === party.id 
                          ? `${party.bgClass} border-transparent` 
                          : 'border-border'
                        }
                      `}>
                        {selectedParty === party.id && (
                          <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                          </svg>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Action button */}
            <div className="flex justify-center pt-4">
              <Button
                variant="power"
                size="xl"
                disabled={!selectedParty}
                onClick={handleStart}
                className="group"
              >
                Begin Simulation
                <ChevronRight className="w-5 h-5 ml-2 group-hover:translate-x-1 transition-transform" />
              </Button>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};

export default PartySelection;
