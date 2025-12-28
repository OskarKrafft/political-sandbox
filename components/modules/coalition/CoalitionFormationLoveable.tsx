"use client";

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { ChevronRight, Users, Briefcase, Shield, Heart, Scale, Leaf, Building } from 'lucide-react';
import ElectionBarChart from '@/components/game/ElectionBarChart';
import CoalitionOption from '@/components/game/CoalitionOption';
import { ElectionResult, Coalition } from '@/lib/game-engine/GameState';
import { CoalitionNegotiator } from '@/lib/modules/CoalitionNegotiator';
import { useLocale } from 'next-intl';

interface CoalitionFormationProps {
  election: ElectionResult;
  onCoalitionFormed: (coalition: Coalition) => void;
}

// Ministry assignments
const spdMinistries = [
  { name: 'Finanzen', icon: Building, description: 'Bundeshaushalt & Steuerpolitik' },
  { name: 'Arbeit & Soziales', icon: Users, description: 'Arbeitsmarkt & Sozialsysteme' },
  { name: 'Gesundheit', icon: Heart, description: 'Gesundheitswesen & Pflege' },
  { name: 'Verteidigung', icon: Shield, description: 'Bundeswehr & Sicherheit' },
  { name: 'Justiz', icon: Scale, description: 'Rechtspolitik & Justizwesen' },
  { name: 'Umwelt', icon: Leaf, description: 'Umweltschutz & Klimapolitik' },
];

const negotiationTopics = ['Haushalt', 'Klima', 'Soziales', 'Sicherheit', 'Europa'];

type Step = 'results' | 'options' | 'confirm' | 'negotiating' | 'agreement';

export const CoalitionFormationLoveable: React.FC<CoalitionFormationProps> = ({
  election,
  onCoalitionFormed
}) => {
  const [step, setStep] = useState<Step>('results');
  const [selectedCoalition, setSelectedCoalition] = useState<string | null>(null);
  const [negotiationProgress, setNegotiationProgress] = useState(0);
  const [currentTopic, setCurrentTopic] = useState(0);
  const [isLoaded, setIsLoaded] = useState(false);
  const [negotiationResult, setNegotiationResult] = useState<any | null>(null);
  const locale = useLocale();

  useEffect(() => {
    setTimeout(() => setIsLoaded(true), 100);
  }, []);

  // Build coalition options from election data
  const coalitionOptions = [
    {
      id: 'groko',
      parties: [
        { name: 'Union', seats: election.results['CDU/CSU']?.seats || 208, color: '#333333' },
        { name: 'SPD', seats: election.results['SPD']?.seats || 120, color: '#E3000F' },
      ],
      isViable: true,
      playerRole: 'vice-chancellor' as const,
      label: 'Große Koalition',
      description: 'Stabile Mehrheit mit CDU/CSU als Seniorpartner'
    },
    {
      id: 'r2g',
      parties: [
        { name: 'SPD', seats: election.results['SPD']?.seats || 120, color: '#E3000F' },
        { name: 'Grüne', seats: election.results['GRUNE']?.seats || 85, color: '#46962b' },
        { name: 'Linke', seats: election.results['LINKE']?.seats || 64, color: '#BE3075' },
      ],
      isViable: false,
      label: 'Rot-Rot-Grün',
      description: 'Keine Mehrheit (269 Sitze)'
    },
    {
      id: 'spd-greens',
      parties: [
        { name: 'SPD', seats: election.results['SPD']?.seats || 120, color: '#E3000F' },
        { name: 'Grüne', seats: election.results['GRUNE']?.seats || 85, color: '#46962b' },
      ],
      isViable: false,
      label: 'Rot-Grün',
      description: 'Keine Mehrheit (205 Sitze)'
    }
  ];

  // Convert election data for chart
  const chartParties = Object.entries(election.results).map(([party, data]) => ({
    party,
    seats: data.seats,
    percentage: data.percentage,
    color:
      party === 'SPD' ? '#E3000F' :
        party === 'CDU/CSU' ? '#333333' :
          party === 'CDU' ? '#333333' :
            party === 'CSU' ? '#333333' :
              party === 'GRUNE' ? '#46962b' :
                party === 'LINKE' ? '#BE3075' :
                  party === 'AFD' ? '#009EE0' :
                    party === 'BSW' ? '#FF8000' :
                      party === 'SSW' ? '#003F87' :
                        party === 'FDP' ? '#FFED00' :
                          '#94a3b8'
  }));

  // Negotiation animation
  useEffect(() => {
    if (step !== 'negotiating') return;

    // Start AI negotiation
    const runNegotiation = async () => {
      try {
        const result = await CoalitionNegotiator.generateAgreement(
          election,
          ['CDU', 'SPD'],
          locale
        );
        setNegotiationResult(result);
      } catch (error) {
        console.error('Negotiation failed:', error);
        // Fallback to mock data
        setNegotiationResult({
          priorities: {
            'Economy': 'high',
            'Security': 'high',
            'Social Policy': 'medium',
            'Climate': 'medium'
          },
          ministryDistribution: {
            'Finance': 'SPD',
            'Labor': 'SPD',
            'Health': 'SPD',
            'Defense': 'SPD',
            'Justice': 'SPD',
            'Environment': 'SPD'
          },
          stabilityScore: 78,
          summary: 'Grand Coalition formed between CDU/CSU and SPD'
        });
      }
    };

    runNegotiation();

    const progressInterval = setInterval(() => {
      setNegotiationProgress(prev => {
        if (prev >= 100) {
          clearInterval(progressInterval);
          setTimeout(() => setStep('agreement'), 500);
          return 100;
        }
        return prev + 2;
      });
    }, 60);

    const topicInterval = setInterval(() => {
      setCurrentTopic(prev => (prev + 1) % negotiationTopics.length);
    }, 700);

    return () => {
      clearInterval(progressInterval);
      clearInterval(topicInterval);
    };
  }, [step, election]);

  const handleContinue = () => {
    if (step === 'results') setStep('options');
    else if (step === 'options' && selectedCoalition) setStep('confirm');
    else if (step === 'confirm') {
      setNegotiationProgress(0);
      setStep('negotiating');
    }
    else if (step === 'agreement' && negotiationResult) {
      // Build coalition object and pass to parent
      const coalition: Coalition = {
        isActive: true,
        partners: ['CDU', 'SPD'],
        leadingParty: 'CDU',
        playerRole: 'vice-chancellor',
        ministries: negotiationResult.ministryDistribution,
        agreement: {
          priorities: negotiationResult.priorities,
          stability: negotiationResult.stabilityScore,
        },
      };
      onCoalitionFormed(coalition);
    }
  };

  const handleBack = () => {
    if (step === 'options') setStep('results');
    else if (step === 'confirm') setStep('options');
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
        <header className="container px-6 py-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-party-spd flex items-center justify-center">
              <span className="font-display text-lg font-bold text-white">S</span>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Februar 2025</p>
              <p className="font-display font-semibold">Regierungsbildung</p>
            </div>
          </div>

          {/* Progress indicator */}
          <div className="flex items-center gap-2">
            {['results', 'options', 'confirm', 'negotiating', 'agreement'].map((s, i) => (
              <div
                key={s}
                className={`w-2 h-2 rounded-full transition-all duration-300 ${step === s ? 'w-6 bg-primary' :
                  ['results', 'options', 'confirm', 'negotiating', 'agreement'].indexOf(step) > i
                    ? 'bg-primary' : 'bg-muted'
                  }`}
              />
            ))}
          </div>
        </header>

        {/* Main content */}
        <main className="flex-1 container py-8">
          <div className={`max-w-4xl mx-auto ${isLoaded ? 'animate-fade-in' : 'opacity-0'}`}>

            {/* Step 1: Election Results */}
            {step === 'results' && (
              <div className="space-y-8">
                <div className="text-center space-y-4">
                  <h1 className="font-display text-3xl lg:text-4xl tracking-tight">
                    Bundestagswahl 2025 <span className="text-german-gold">Ergebnisse</span>
                  </h1>
                  <p className="text-muted-foreground max-w-xl mx-auto">
                    Die Ampel-Koalition ist gescheitert. Als SPD müssen Sie eine neue Regierung bilden.
                  </p>
                </div>

                {/* Election results bar chart */}
                <div className="glass-card rounded-xl p-8">
                  <ElectionBarChart
                    parties={chartParties}
                    totalSeats={election.totalSeats}
                    majorityLine={election.majorityThreshold}
                    highlightParty="SPD"
                  />
                </div>

                <div className="flex justify-center">
                  <Button variant="default" size="lg" onClick={handleContinue} className="group">
                    Weiter zur Regierungsbildung
                    <ChevronRight className="w-5 h-5 ml-2 group-hover:translate-x-1 transition-transform" />
                  </Button>
                </div>
              </div>
            )}

            {/* Step 2: Coalition Options */}
            {step === 'options' && (
              <div className="space-y-8">
                <div className="text-center space-y-4">
                  <h1 className="font-display text-3xl lg:text-4xl tracking-tight">
                    Regierungsbildung: <span className="text-german-gold">Die Qual der Wahl?</span>
                  </h1>
                  <p className="text-muted-foreground max-w-2xl mx-auto">
                    Aufgrund der Brandmauer zur AfD und dem Scheitern von FDP/BSW ist nur <strong className="text-foreground">eine stabile Regierung</strong> mathematisch möglich.
                  </p>
                </div>

                <div className="grid gap-4">
                  {coalitionOptions.map((option) => (
                    <CoalitionOption
                      key={option.id}
                      parties={option.parties}
                      totalSeats={election.totalSeats}
                      majorityNeeded={election.majorityThreshold}
                      playerRole={option.playerRole}
                      isViable={option.isViable}
                      isSelected={selectedCoalition === option.id}
                      onClick={() => option.isViable && setSelectedCoalition(option.id)}
                    />
                  ))}
                </div>

                <div className="flex justify-between">
                  <Button variant="ghost" onClick={handleBack}>
                    ← Zurück
                  </Button>
                  <Button
                    variant="default"
                    size="lg"
                    onClick={handleContinue}
                    disabled={!selectedCoalition}
                    className="group"
                  >
                    Koalition wählen
                    <ChevronRight className="w-5 h-5 ml-2 group-hover:translate-x-1 transition-transform" />
                  </Button>
                </div>
              </div>
            )}

            {/* Step 3: Confirm */}
            {step === 'confirm' && (
              <div className="space-y-8">
                <div className="text-center space-y-4">
                  <h1 className="font-display text-3xl lg:text-4xl tracking-tight">
                    Koalitionsverhandlungen mit <span className="text-german-gold">CDU/CSU?</span>
                  </h1>
                </div>

                <div className="glass-card rounded-xl p-6 space-y-6">
                  <div className="space-y-4">
                    <h3 className="font-display font-semibold">Als SPD werden Sie:</h3>
                    <ul className="space-y-2 text-muted-foreground">
                      <li className="flex items-center gap-2">
                        <div className="w-1.5 h-1.5 rounded-full bg-party-spd" />
                        <span>Den <strong className="text-foreground">Vizekanzler</strong> stellen</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <div className="w-1.5 h-1.5 rounded-full bg-party-spd" />
                        <span>Ca. <strong className="text-foreground">45% der Ministerien</strong> erhalten</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <div className="w-1.5 h-1.5 rounded-full bg-party-spd" />
                        <span>Kompromisse mit CDU/CSU aushandeln</span>
                      </li>
                    </ul>
                  </div>

                  <div className="border-t border-border pt-6">
                    <h3 className="font-display font-semibold mb-4">Erwartete SPD-Ministerien:</h3>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                      {spdMinistries.map((ministry) => (
                        <div key={ministry.name} className="flex items-center gap-2 text-sm">
                          <ministry.icon className="w-4 h-4 text-party-spd" />
                          <span>{ministry.name}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex justify-between">
                  <Button variant="ghost" onClick={handleBack}>
                    ← Zurück
                  </Button>
                  <Button variant="default" size="lg" onClick={handleContinue} className="group">
                    Verhandlungen beginnen
                    <ChevronRight className="w-5 h-5 ml-2 group-hover:translate-x-1 transition-transform" />
                  </Button>
                </div>
              </div>
            )}

            {/* Step 4: Negotiating */}
            {step === 'negotiating' && (
              <div className="space-y-8 text-center">
                <div className="space-y-4">
                  <h1 className="font-display text-3xl lg:text-4xl tracking-tight">
                    Koalitionsverhandlungen <span className="text-german-gold">laufen...</span>
                  </h1>
                </div>

                <div className="glass-card rounded-xl p-8 max-w-md mx-auto space-y-6">
                  <div className="space-y-2">
                    <Progress value={negotiationProgress} className="h-3" />
                    <p className="text-sm text-muted-foreground">{negotiationProgress}%</p>
                  </div>

                  <div className="py-4">
                    <p className="text-sm text-muted-foreground mb-2">Verhandlungsthema:</p>
                    <p className="font-display text-xl font-semibold animate-pulse">
                      {negotiationTopics[currentTopic]}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Step 5: Agreement */}
            {step === 'agreement' && negotiationResult && (
              <div className="space-y-8">
                <div className="text-center space-y-4">
                  <h1 className="font-display text-3xl lg:text-4xl tracking-tight">
                    Koalitionsvertrag <span className="text-german-gold">unterzeichnet</span>
                  </h1>
                  <p className="text-muted-foreground">
                    Die Große Koalition steht. Deutschland hat eine neue Regierung.
                  </p>
                </div>

                <div className="glass-card rounded-xl p-6 space-y-6">
                  {/* Coalition header */}
                  <div className="flex items-center justify-between pb-4 border-b border-border">
                    <div className="flex items-center gap-3">
                      <div className="flex -space-x-2">
                        <div className="w-10 h-10 rounded-full bg-[hsl(0,0%,20%)] border-2 border-background flex items-center justify-center">
                          <span className="text-white font-bold text-sm">C</span>
                        </div>
                        <div className="w-10 h-10 rounded-full bg-party-spd border-2 border-background flex items-center justify-center">
                          <span className="text-white font-bold text-sm">S</span>
                        </div>
                      </div>
                      <div>
                        <p className="font-display font-semibold">Große Koalition</p>
                        <p className="text-sm text-muted-foreground">CDU/CSU + SPD</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-sm text-muted-foreground">Koalitionsstabilität</p>
                      <p className="font-display font-bold text-success">{negotiationResult.stabilityScore}%</p>
                    </div>
                  </div>

                  {/* Government structure */}
                  <div className="grid md:grid-cols-2 gap-6">
                    <div>
                      <h3 className="font-display font-semibold mb-3">Regierungsstruktur</h3>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Kanzler:</span>
                          <span className="font-medium">Friedrich Merz (CDU)</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Vizekanzler:</span>
                          <span className="font-medium text-party-spd">Sie (SPD)</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Sitze:</span>
                          <span className="font-medium">328 / 630 (52%)</span>
                        </div>
                      </div>
                    </div>

                    <div>
                      <h3 className="font-display font-semibold mb-3">Politische Schwerpunkte</h3>
                      <div className="space-y-2 text-sm">
                        {Object.entries(negotiationResult.priorities).map(([area, priority]) => (
                          <div key={area} className="flex justify-between">
                            <span>{area}</span>
                            <span className={`font-medium ${priority === 'high' ? 'text-success' :
                              priority === 'medium' ? 'text-warning' :
                                'text-muted-foreground'
                              }`}>
                              {priority === 'high' ? 'Hoch' : priority === 'medium' ? 'Mittel' : 'Niedrig'}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* SPD Ministries */}
                  <div className="border-t border-border pt-6">
                    <h3 className="font-display font-semibold mb-4">
                      Ihre Ministerien <span className="text-muted-foreground font-normal">(6 von 17)</span>
                    </h3>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                      {spdMinistries.map((ministry) => (
                        <div
                          key={ministry.name}
                          className="flex items-center gap-3 p-3 rounded-lg bg-party-spd/10 border border-party-spd/20"
                        >
                          <ministry.icon className="w-5 h-5 text-party-spd shrink-0" />
                          <div className="min-w-0">
                            <p className="text-sm font-medium truncate">{ministry.name}</p>
                            <p className="text-xs text-muted-foreground truncate">{ministry.description}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex justify-center">
                  <Button variant="default" size="lg" onClick={handleContinue} className="group">
                    Regierung bilden
                    <ChevronRight className="w-5 h-5 ml-2 group-hover:translate-x-1 transition-transform" />
                  </Button>
                </div>
              </div>
            )}

          </div>
        </main>
      </div>
    </div>
  );
};
