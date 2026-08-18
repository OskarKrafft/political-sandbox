"use client";

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { ChevronRight, RotateCcw, BrainCircuit } from 'lucide-react';
import ElectionBarChart from '@/components/game/ElectionBarChart';
import CoalitionOption from '@/components/game/CoalitionOption';
import type { ElectionResult } from '@/lib/types/static-data';
import type { CoalitionState, CoalitionAgreement } from '@/lib/types/game-state';
import type { Ministry, Party } from '@/lib/types/enums';
import type { NegotiationPrepData } from '@/lib/types/negotiation';

import { NegotiationPrepView } from './NegotiationPrepView';
import { NegotiationView } from './NegotiationView';
import { CabinetSelectionView } from './CabinetSelectionView';
import { calculateNegotiationPower } from '@/lib/game-engine/modules/CoalitionLogic';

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

/** Local UI-only shape for the negotiation result before it becomes a full CoalitionAgreement. */
interface NegotiationResultUI {
  policyPriorities?: Record<string, string>; // cluster display name → 'high'|'medium'|'low'
  ministryAllocation?: Partial<Record<Ministry, Party>>;
  stabilityAtSigning?: number;
}

interface CoalitionFormationProps {
  election: ElectionResult;
  onCoalitionFormed: (coalition: CoalitionState) => void;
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
  const [negotiationResult, setNegotiationResult] = useState<NegotiationResultUI | null>(null);
  const [prepData, setPrepData] = useState<NegotiationPrepData | null>(null);

  // New AI Module state
  const [mode, setMode] = useState<'simulated' | 'interactive'>('simulated');
  const [showModeSelection, setShowModeSelection] = useState(false);

  const coalitionOptions = calculateViableCoalitions(election, 'SPD');

  useEffect(() => {
    setTimeout(() => setIsLoaded(true), 100);
  }, []);

  const handleReset = () => {
    setStep('results');
    setNegotiationProgress(0);
    setNegotiationResult(null);
    setPrepData(null);
    setShowModeSelection(false);
  };

  // Convert election data for chart
  // Convert election data for chart - HARDCODED TO MATCH CEO SPEC EXACTLY
  // Spec: CDU 28.6%, AFD 20.8%, SPD 16.4%, GRÜNE 11.6%, LINKE 8.8% (Seats), BSW 4.9%, FDP 3.5%, SSW 0.2% (No Seats), Other 5.2%
  const chartParties = [
    {
      party: 'CDU/CSU',
      seats: election.results['CDU/CSU']?.seats || 208,
      percentage: 28.6,
      color: '#333333'
    },
    {
      party: 'AFD',
      seats: election.results['AFD']?.seats || 152,
      percentage: 20.8,
      color: '#009EE0'
    },
    {
      party: 'SPD',
      seats: election.results['SPD']?.seats || 120,
      percentage: 16.4,
      color: '#E3000F'
    },
    {
      party: 'GRÜNE',
      seats: election.results['GRUNE']?.seats || 85,
      percentage: 11.6,
      color: '#46962b'
    },
    {
      party: 'LINKE',
      seats: election.results['LINKE']?.seats || 65,
      percentage: 8.8,
      color: '#BE3075'
    },
    {
      party: 'BSW',
      seats: 0,
      percentage: 4.9,
      color: '#FF8000'
    },
    {
      party: 'FDP',
      seats: 0,
      percentage: 3.5,
      color: '#FFED00'
    },
    {
      party: 'SSW',
      seats: 1,
      percentage: 0.2,
      color: '#003F87'
    },
    {
      party: 'Sonstige',
      seats: 0,
      percentage: 5.2,
      color: '#94a3b8'
    }
  ];

  const handleStartNegotiation = (data: NegotiationPrepData) => {
    setPrepData(data);
    setShowModeSelection(true);
  };

  const proceedToNegotiation = (selectedMode: 'simulated' | 'interactive') => {
    setMode(selectedMode);
    setShowModeSelection(false);
    setStep('negotiating');

    if (selectedMode === 'simulated') {
      // Trigger the simulation effect
      // We can't call explicit function easily if relying on existing useEffect structure,
      // OR we can move the simulation logic to a function and call it here, 
      // OR we just rely on the existing useEffect that watches `step === 'negotiating'`
      // For now, let's allow the useEffect to handle the simulation if mode is 'simulated'
    }
  };


  // Negotiation Progress Simulation (Legacy logic, now conditional on mode)
  useEffect(() => {
    if (step !== 'negotiating') return;
    if (mode === 'interactive') return; // Skip simulation in interactive mode

    const runNegotiation = async () => {
      // Use Prep Data if available, otherwise defaults
      const clusterPositions = prepData?.clusterPositions || {
        'wirtschaft_arbeit_finanzen': { ambition: 70, guideline: '' },
        'klima_umwelt_infrastruktur': { ambition: 70, guideline: '' },
        'staat_gesellschaft_recht': { ambition: 70, guideline: '' },
        'bildung_zukunft_innovation': { ambition: 70, guideline: '' },
        'aussen_europa_verteidigung': { ambition: 70, guideline: '' }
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
        policyPriorities: {
          'Wirtschaft, Arbeit & Finanzen': clusterPositions['wirtschaft_arbeit_finanzen'].ambition > 60 ? 'medium' : 'high',
          'Klima, Umwelt & Infrastruktur': clusterPositions['klima_umwelt_infrastruktur'].ambition > 70 ? 'medium' : 'low',
          'Staat, Gesellschaft & Recht': 'high',
          'Bildung, Zukunft & Innovation': 'high',
          'Außen, Europa & Verteidigung': 'medium'
        },
        ministryAllocation: agreementMinistries,
        stabilityAtSigning: Math.round(power + 15),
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
  }, [step, prepData, mode]);

  // Helper to finish interactive negotiation (called by NegotiationView)
  const handleInteractiveCompletion = (_agreement: CoalitionAgreement) => {
    // For MVP, we might still use the calculated result or mix it with interactive choices.
    // If negotiationResult is null (interactive mode didn't run the effect), calculate it now.
    if (!negotiationResult) {
      const clusterPositions = prepData?.clusterPositions || {
        'wirtschaft_arbeit_finanzen': { ambition: 70, guideline: '' },
        'klima_umwelt_infrastruktur': { ambition: 70, guideline: '' },
        'staat_gesellschaft_recht': { ambition: 70, guideline: '' },
        'bildung_zukunft_innovation': { ambition: 70, guideline: '' },
        'aussen_europa_verteidigung': { ambition: 70, guideline: '' }
      };
      const power = 80;
      const agreementMinistries: Partial<Record<Ministry, Party>> = {
        'Kanzleramt': 'CDU', 'Finanzen': 'CDU', 'Inneres': 'CDU', 'Auswärtiges': 'CDU',
        'Wirtschaft': 'CDU', 'Verkehr': 'CDU', 'Bildung': 'CDU', 'Landwirtschaft': 'CDU',
        'Wohnen': 'CDU', 'Forschung': 'CDU', 'Digitales': 'CDU',
        'Arbeit & Soziales': 'SPD', 'Gesundheit': 'SPD', 'Umwelt': 'SPD',
        'Verteidigung': 'SPD', 'Justiz': 'SPD', 'Entwicklung': 'SPD'
      };
      // Apply simplified priorities
      const ministryPriorities = prepData?.ministryPriority || [];
      if (ministryPriorities.length > 0) agreementMinistries[ministryPriorities[0]] = 'SPD';
      if (ministryPriorities.length > 1) agreementMinistries[ministryPriorities[1]] = 'SPD';

      setNegotiationResult({
        policyPriorities: {
          'Wirtschaft, Arbeit & Finanzen': clusterPositions['wirtschaft_arbeit_finanzen'].ambition > 60 ? 'medium' : 'high',
          'Klima, Umwelt & Infrastruktur': clusterPositions['klima_umwelt_infrastruktur'].ambition > 70 ? 'medium' : 'low',
          'Staat, Gesellschaft & Recht': 'high',
          'Bildung, Zukunft & Innovation': 'high',
          'Außen, Europa & Verteidigung': 'medium'
        },
        ministryAllocation: agreementMinistries,
        stabilityAtSigning: Math.round(power + 15),
      });
    }
    setStep('agreement');
  };


  const handleBack = () => {
    if (step === 'options') setStep('results');
    if (step === 'confirm') setStep('options');
    if (step === 'prep') setStep('confirm');
    if (step === 'agreement') setStep('options');
    if (step === 'negotiating') setStep('prep');
  };

  if (!isLoaded) return null;

  return (
    <div className="min-h-screen bg-background text-foreground font-sans selection:bg-party-spd/20 relative">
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

          {/* Mode Selection Overlay */}
          {showModeSelection && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm animate-fade-in">
              <div className="bg-background border border-white/10 p-8 rounded-2xl max-w-lg w-full shadow-2xl space-y-6">
                <div className="text-center">
                  <h2 className="text-2xl font-display font-bold mb-2">Verhandlungsmodus wählen</h2>
                  <p className="text-muted-foreground">Wie möchten Sie die Koalitionsverhandlungen führen?</p>
                </div>

                <div className="grid gap-4">
                  <button
                    onClick={() => proceedToNegotiation('interactive')}
                    className="flex flex-col items-start p-4 rounded-xl border border-primary/20 bg-primary/5 hover:bg-primary/10 transition-colors text-left group"
                  >
                    <div className="flex items-center gap-2 font-bold mb-1 text-primary group-hover:text-primary-glow">
                      <BrainCircuit className="w-5 h-5" />
                      KI-Verhandlung (Ausführlich)
                    </div>
                    <p className="text-sm text-muted-foreground">Führen Sie die Gespräche selbst. Diskutieren Sie Positionen und ringen Sie um jeden Punkt in einem interaktiven Dialog.</p>
                  </button>

                  <button
                    onClick={() => proceedToNegotiation('simulated')}
                    className="flex flex-col items-start p-4 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 transition-colors text-left"
                  >
                    <div className="flex items-center gap-2 font-bold mb-1 text-foreground">
                      <RotateCcw className="w-5 h-5" />
                      Simulation (Schnell)
                    </div>
                    <p className="text-sm text-muted-foreground">Lassen Sie die Verhandlungen basierend auf Ihren Voreinstellungen automatisch berechnen.</p>
                  </button>
                </div>

                <Button variant="ghost" className="w-full" onClick={() => setShowModeSelection(false)}>Abbrechen</Button>
              </div>
            </div>
          )}


          <div className="max-w-5xl mx-auto">

            {/* Step 1: Election Results */}
            {step === 'results' && !showModeSelection && (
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
                onStartNegotiation={handleStartNegotiation}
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
                    Als stärkste Fraktion im Bundestag lädt die <strong>CDU/CSU</strong> unter Friedrich Merz die <strong>SPD</strong> zu Koalitionsgesprächen ein.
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


            {/* Step 5: Negotiating (Interactive or Simulated) */}
            {step === 'negotiating' && !showModeSelection && (
              <>
                {mode === 'interactive' && prepData ? (
                  <NegotiationView
                    prepData={prepData}
                    onNegotiationComplete={handleInteractiveCompletion}
                    onBack={() => setStep('prep')}
                  />
                ) : (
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
              </>
            )}

            {/* Step 6: Agreement Review */}
            {step === 'agreement' && negotiationResult && negotiationResult.ministryAllocation && (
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
                      <p className="font-display font-bold text-success">{negotiationResult.stabilityAtSigning}%</p>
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
                        {negotiationResult.policyPriorities && Object.entries(negotiationResult.policyPriorities).map(([area, priority]) => (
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
                        ({Object.keys(negotiationResult.ministryAllocation || {}).filter(m => (negotiationResult.ministryAllocation as Record<string, string>)[m] === 'SPD').length} von 17)
                      </span>
                    </h3>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                      {Object.entries(negotiationResult.ministryAllocation!)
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
            {step === 'cabinet' && negotiationResult && negotiationResult.ministryAllocation && (
              <CabinetSelectionView
                obtainedMinistries={
                  Object.keys(negotiationResult.ministryAllocation).filter(m => (negotiationResult.ministryAllocation as Record<string, string>)[m] === 'SPD') as Ministry[]
                }
                onFormCabinet={(_newAssignments) => {
                  // Final Logic: Form Coalition
                  const coalition: CoalitionState = {
                    isActive: true,
                    partners: ['CDU', 'SPD'],
                    leadingParty: 'CDU',
                    playerRole: 'vice-chancellor',
                    ministryAllocation: negotiationResult.ministryAllocation || {},
                    stability: negotiationResult.stabilityAtSigning || 50,
                  };
                  onCoalitionFormed(coalition);
                }}
                onBack={() => setStep('agreement')}
              />
            )}


          </div>
        </main>
      </div>
    </div>
  );
};
