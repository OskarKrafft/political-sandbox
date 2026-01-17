"use client";

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { ChevronRight, RotateCcw } from 'lucide-react';
import ElectionBarChart from '@/components/game/ElectionBarChart';
import CoalitionOption from '@/components/game/CoalitionOption';
import { ElectionResult, Coalition } from '@/types/game';
import { useLocale } from 'next-intl';

import { NegotiationPrepView } from './NegotiationPrepView';
import { CabinetSelectionView } from './CabinetSelectionView';
import { calculateNegotiationPower } from '@/lib/game-engine/modules/CoalitionLogic';
import { NegotiationPrepData, CoalitionAgreement, Ministry, Party } from '@/lib/game-engine/modules/CoalitionTypes';

// Helper Logic for Coalitions
const calculateViableCoalitions = (election: ElectionResult, playerParty: string) => {
  const options = [];
  const playerSeats = election.results[playerParty]?.seats || 0;
  const majorityNeeded = 316; // Fixed for now based on spec

  for (const partner of Object.keys(election.results)) {
    if (partner === playerParty || partner === 'AFD') continue; // No AFD coalitions

    // Skip if partner has 0 seats (e.g. FDP in this scenario)
    if (election.results[partner].seats === 0) continue;

    const coalitionSeats = playerSeats + election.results[partner].seats;
    const viable = coalitionSeats >= majorityNeeded;

    // Determine leading party
    const leadingParty = election.results[partner].seats > playerSeats ? partner : playerParty;

    options.push({
      id: `${playerParty}-${partner}`,
      parties: [
        {
          name: playerParty,
          seats: playerSeats,
          color: playerParty === 'SPD' ? '#E3000F' : '#333333'
        },
        {
          name: partner === 'CDU/CSU' ? 'Union' : partner,
          seats: election.results[partner].seats,
          color: partner === 'CDU/CSU' ? '#333333' :
            partner === 'GRUNE' ? '#46962b' :
              partner === 'LINKE' ? '#BE3075' :
                partner === 'FDP' ? '#FFED00' : '#888888'
        }
      ].sort((a, b) => b.seats - a.seats),
      totalSeats: 630,
      majorityNeeded,
      viable,
      playerRole: leadingParty === playerParty ? 'chancellor' : 'vice-chancellor' as 'chancellor' | 'vice-chancellor'
    });
  }

  return options.sort((a, b) => b.parties.reduce((s, p) => s + p.seats, 0) - a.parties.reduce((s, p) => s + p.seats, 0));
};

interface CoalitionFormationProps {
  election: ElectionResult;
  onCoalitionFormed: (coalition: Coalition) => void;
}

const negotiationTopics = ['Haushalt', 'Klima', 'Soziales', 'Sicherheit', 'Europa'];

type Step = 'results' | 'options' | 'confirm' | 'prep' | 'negotiating' | 'agreement' | 'cabinet';


export const CoalitionFormationLoveable: React.FC<CoalitionFormationProps> = ({
  election,
  onCoalitionFormed
}) => {
  const [step, setStep] = useState<Step>('results');
  const [negotiationProgress, setNegotiationProgress] = useState(0);
  const [currentTopic, setCurrentTopic] = useState(0);
  const [isLoaded, setIsLoaded] = useState(false);
  const [negotiationResult, setNegotiationResult] = useState<Partial<CoalitionAgreement> | null>(null);
  const [prepData, setPrepData] = useState<NegotiationPrepData | null>(null);

  const coalitionOptions = calculateViableCoalitions(election, 'SPD');
  // locale is available if needed for future i18n
  // const _locale = useLocale();

  useEffect(() => {
    setTimeout(() => setIsLoaded(true), 100);
  }, []);

  const handleReset = () => {
    setStep('results');
    setNegotiationProgress(0);
    setNegotiationResult(null);
    setPrepData(null);
  };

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

  // Negotiation Progress Simulation
  useEffect(() => {
    if (step !== 'negotiating') return;

    const runNegotiation = async () => {
      // Use Prep Data if available, otherwise defaults
      const priorities = prepData?.policies || {
        'Wirtschaft': 70, 'Klima': 70, 'Soziales': 70, 'Sicherheit': 70, 'Europa': 70
      };

      const ministryPriorities = prepData?.ministryPriority || [];

      // 1. Calculate Negotiation Power
      const avgNegotiatorStrength = 80;
      const trust = 65;
      const coalitionShare = 0.365; // 120/328

      const power = calculateNegotiationPower(coalitionShare, avgNegotiatorStrength, trust);

      // 2. Determine Agreement Outcome
      const agreementMinistries: Partial<Record<Ministry, Party>> = {
        'Kanzleramt': 'CDU',
        'Finanzen': 'CDU',
        'Inneres': 'CDU',
        'Auswärtiges': 'CDU',
        'Wirtschaft': 'CDU',
        'Verkehr': 'CDU',
        'Bildung': 'CDU',
        'Landwirtschaft': 'CDU',
        'Wohnen': 'CDU',
        'Forschung': 'CDU',
        'Digitales': 'CDU',
        'Arbeit & Soziales': 'SPD',
        'Gesundheit': 'SPD',
        'Umwelt': 'SPD',
        'Verteidigung': 'SPD',
        'Justiz': 'SPD',
        'Entwicklung': 'SPD'
      };

      // Apply Priorities
      if (ministryPriorities.length > 0) agreementMinistries[ministryPriorities[0]] = 'SPD';
      if (ministryPriorities.length > 1 && power > 55) agreementMinistries[ministryPriorities[1]] = 'SPD';
      if (ministryPriorities[0] === 'Finanzen') {
        agreementMinistries['Finanzen'] = 'SPD';
        agreementMinistries['Wirtschaft'] = 'CDU';
        agreementMinistries['Verkehr'] = 'CDU';
      }

      setNegotiationResult({
        priorities: {
          'Wirtschaft': priorities['Wirtschaft'] > 60 ? 'medium' : 'high',
          'Klima': priorities['Klima'] > 70 ? 'medium' : 'low',
          'Soziales': 'high',
          'Sicherheit': 'high',
          'Europa': 'medium'
        },
        ministries: agreementMinistries,
        stability: Math.round(power + 15),
      });
    };

    runNegotiation();

    const progressInterval = setInterval(() => {
      setNegotiationProgress(prev => {
        if (prev >= 100) {
          clearInterval(progressInterval);
          setStep('agreement');
          return 100;
        }
        return prev + 2;
      });
    }, 100);

    const topicInterval = setInterval(() => {
      setCurrentTopic(prev => (prev + 1) % negotiationTopics.length);
    }, 1500);

    return () => {
      clearInterval(progressInterval);
      clearInterval(topicInterval);
    };
  }, [step, prepData]);

  const handleBack = () => {
    if (step === 'options') setStep('results');
    if (step === 'confirm') setStep('options');
    if (step === 'prep') setStep('confirm');
    if (step === 'agreement') setStep('options');
  };

  if (!isLoaded) return null;

  return (
    <div className="min-h-screen bg-background text-foreground font-sans selection:bg-party-spd/20">
      <div className="container mx-auto px-4 py-8 lg:py-12 max-w-7xl">
        {/* Header */}
        <header className="flex items-center justify-between mb-12 animate-fade-in">
          <div className="flex items-center gap-4">
            <div className={`w-12 h-12 rounded-xl bg-gradient-to-br from-party-spd to-red-700 shadow-lg shadow-party-spd/20 flex items-center justify-center text-white font-bold text-xl transition-transform hover:scale-105 duration-300`}>
              {step === 'results' ? '1' : '2'}
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground uppercase tracking-widest">Koalitionsphase</p>
              <h2 className="font-display font-bold text-xl tracking-tight">Bundestagswahl 2025</h2>
            </div>
          </div>

          <div className="flex items-center gap-6">
            {step !== 'results' && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleReset}
                className="text-muted-foreground hover:text-foreground"
              >
                <RotateCcw className="w-4 h-4 mr-2" />
                Neustart
              </Button>
            )}

            {/* Progress indicator */}
            <div className="flex items-center gap-2">
              {['results', 'options', 'confirm', 'prep', 'negotiating', 'agreement', 'cabinet'].map((s, i) => (
                <div
                  key={s}
                  className={`w-2 h-2 rounded-full transition-all duration-300 ${step === s ? 'w-6 bg-primary' :
                    ['results', 'options', 'confirm', 'prep', 'negotiating', 'agreement', 'cabinet'].indexOf(step) > i
                      ? 'bg-primary' : 'bg-muted'
                    }`}
                />
              ))}
            </div>
          </div>

        </header>

        {/* Main content */}
        <main className="animate-fade-in-up">
          <div className="max-w-5xl mx-auto">



            {/* Step 1: Election Results */}
            {step === 'results' && (
              <div className="space-y-8">
                <div className="text-center space-y-4">
                  <h1 className="font-display text-3xl lg:text-4xl tracking-tight">
                    Das <span className="text-german-gold">Wahlergebnis</span> liegt vor.
                  </h1>
                  <p className="text-muted-foreground max-w-2xl mx-auto">
                    Deutschland hat gewählt. Die Karten sind neu gemischt. Analysieren Sie die Sitzverteilung im 21. Deutschen Bundestag.
                  </p>
                </div>

                <div className="glass-card p-6 rounded-xl border border-white/5 shadow-2xl backdrop-blur-xl">
                  <ElectionBarChart
                    parties={chartParties}
                    totalSeats={630} // MVP default
                    majorityLine={316}
                    highlightParty="SPD"
                    showSeats={false}
                  />
                </div>

                <div className="flex justify-center">
                  <Button variant="default" size="lg" onClick={() => setStep('options')} className="group">
                    Koalitionsoptionen prüfen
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
                    Mögliche <span className="text-german-gold">Bündnisse</span>
                  </h1>
                  <p className="text-muted-foreground">
                    Keine Partei hat die absolute Mehrheit. Welche Koalition streben Sie an?
                  </p>
                </div>

                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 justify-center">
                  {coalitionOptions.map((option) => (
                    <div
                      key={option.id}
                      onClick={() => option.viable ? setStep('confirm') : null}
                      className={`transition-all ${option.viable ? 'cursor-pointer hover:scale-[1.02]' : 'opacity-50 grayscale cursor-not-allowed'}`}
                    >
                      <CoalitionOption
                        parties={option.parties}
                        totalSeats={option.totalSeats}
                        majorityNeeded={option.majorityNeeded}
                        isViable={option.viable}
                        playerRole={option.playerRole}
                        isSelected={false}
                      />
                    </div>
                  ))}

                  {/* Fallback Empty State if no viable options found (unlikely in this scenario) */}
                  {coalitionOptions.length === 0 && (
                    <div className="col-span-full text-center p-8">
                      <p className="text-muted-foreground">Keine realistischen Koalitionsoptionen gefunden.</p>
                    </div>
                  )}
                </div>

                <div className="flex justify-start">
                  <Button variant="ghost" onClick={() => setStep('results')}>
                    ← Zurück
                  </Button>
                </div>
              </div>
            )}

            {/* Step 3: Negotiation Prep */}
            {step === 'prep' && (
              <NegotiationPrepView
                onStartNegotiation={(data) => {
                  setPrepData(data);
                  setStep('negotiating');
                }}
                onBack={handleBack}
              />
            )}

            {/* Step 4: Confirm (Invitation) */}
            {step === 'confirm' && (
              <div className="space-y-8">
                <div className="text-center space-y-4">
                  <h1 className="font-display text-3xl lg:text-4xl tracking-tight">
                    Einladung zur <span className="text-german-gold">Regierungsbildung</span>
                  </h1>
                </div>

                <div className="glass-card rounded-xl p-8 space-y-6 max-w-2xl mx-auto">
                  <p className="text-lg leading-relaxed">
                    &quot;Als stärkste Fraktion im Bundestag lädt die <strong>CDU/CSU</strong> unter Friedrich Merz die <strong>SPD</strong> zu Koalitionsgesprächen ein.
                  </p>
                  <p className="text-muted-foreground">
                    Die Union verfügt über 208 Sitze, die SPD über 120 Sitze. Gemeinsam würden beide Parteien mit 328 Sitzen eine komfortable Mehrheit von 52% erreichen.
                  </p>
                  <p className="text-sm text-yellow-500 bg-yellow-500/10 p-3 rounded-lg border border-yellow-500/20">
                    ⚠ Trotz politischer Differenzen ist die Große Koalition die einzige mathematisch stabile Regierung.
                  </p>
                </div>

                <div className="flex justify-between">
                  <Button variant="ghost" onClick={handleBack}>
                    ← Zurück
                  </Button>
                  <Button variant="default" size="lg" onClick={() => setStep('prep')} className="group">
                    Einladung annehmen
                    <ChevronRight className="w-5 h-5 ml-2 group-hover:translate-x-1 transition-transform" />
                  </Button>
                </div>
              </div>
            )}


            {/* Step 5: Negotiating */}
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

            {/* Step 6: Agreement Review */}
            {step === 'agreement' && negotiationResult && negotiationResult.ministries && (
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
                      <p className="font-display font-bold text-success">{negotiationResult.stability}%</p>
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
                        {negotiationResult.priorities && Object.entries(negotiationResult.priorities).map(([area, priority]) => (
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
                      Ihre Ministerien <span className="text-muted-foreground font-normal">
                        ({Object.keys(negotiationResult.ministries || {}).filter(m => (negotiationResult.ministries as Record<string, string>)[m] === 'SPD').length} von 17)
                      </span>
                    </h3>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                      {Object.entries(negotiationResult.ministries)
                        .filter(([_, party]) => party === 'SPD')
                        .map(([ministry]) => (
                          <div
                            key={ministry}
                            className="flex items-center gap-3 p-3 rounded-lg bg-party-spd/10 border border-party-spd/20"
                          >
                            <div className="w-5 h-5 text-party-spd shrink-0 font-bold flex items-center justify-center">🏛</div>
                            <div className="min-w-0">
                              <p className="text-sm font-medium truncate">{ministry}</p>
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>
                </div>

                <div className="flex justify-center">
                  <Button variant="default" size="lg" onClick={() => setStep('cabinet')} className="group">
                    Kabinett bilden
                    <ChevronRight className="w-5 h-5 ml-2 group-hover:translate-x-1 transition-transform" />
                  </Button>
                </div>
              </div>
            )}

            {/* Step 7: Cabinet Selection */}
            {step === 'cabinet' && negotiationResult && negotiationResult.ministries && (
              <CabinetSelectionView
                obtainedMinistries={
                  Object.keys(negotiationResult.ministries).filter(m => (negotiationResult.ministries as Record<string, string>)[m] === 'SPD') as Ministry[]
                }
                onFormCabinet={(_newAssignments) => { // Prefixed with newAssignments to avoid shadowing if any
                  // Map priorities object to array for legacy support
                  const priorityList = negotiationResult.priorities
                    ? Object.entries(negotiationResult.priorities).map(([k, v]) => `${k}: ${v}`)
                    : [];

                  // Final Logic: Form Coalition
                  const coalition: Coalition = {
                    isActive: true,
                    partners: ['CDU', 'SPD'],
                    leadingParty: 'CDU',
                    playerRole: 'vice-chancellor',
                    ministries: negotiationResult.ministries as unknown as Partial<Record<Ministry, string>>,
                    agreement: {
                      priorities: priorityList,
                      stability: negotiationResult.stability || 50,
                    },
                  };
                  onCoalitionFormed(coalition);
                }}
                onBack={() => setStep('agreement')}
              />
            )}


          </div>
        </main>
      </div>
    </div >
  );
};
