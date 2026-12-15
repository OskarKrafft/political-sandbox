"use client";

import { useState, useEffect, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { BrainCircuit, Users } from 'lucide-react';
import type { ElectionResult } from '@/lib/types/static-data';
import type { CabinetAssignment, CoalitionState, CoalitionAgreement } from '@/lib/types/game-state';
import type { Ministry } from '@/lib/types/enums';
import type { NegotiationPrepData, NegotiationSession } from '@/lib/types/negotiation';
import { negotiationContext, runDelegation, toAgreement } from '@/lib/game-engine/negotiation';
import { roundDate } from '@/lib/game-engine/Campaign';
import { createInitialState } from '@/lib/game-engine/GameState';

import { NegotiationPrepView } from './NegotiationPrepView';
import { NegotiationView } from './NegotiationView';
import { CabinetSelectionView } from './CabinetSelectionView';
import { CoalitionFrame, type FormationStep } from './CoalitionFrame';
import { InvitationScene } from './InvitationScene';
import { AgreementScene, DelegationReplay } from './AgreementScenes';
import { ElectionNight } from '@/components/election/ElectionNight';
import { openingNight } from '@/lib/game-engine/election';

interface CoalitionFormationProps {
  election: ElectionResult;
  /** Wing moods before the talks; the agreement shifts them. */
  moods?: Record<string, number>;
  onCoalitionFormed: (
    coalition: CoalitionState,
    agreement: CoalitionAgreement,
    cabinet: CabinetAssignment[],
    partyOffices?: Record<string, string>,
  ) => void;
}

const INITIAL_MOODS = createInitialState().factionApproval;

/**
 * Where the player stands on the way to the government, kept for the browser
 * tab: a phone that reloads the page (an app switch, a dropped connection)
 * must not send the player back to election night. UI state only; the game
 * itself is saved by the store once the government stands.
 */
const FORMATION_KEY = 'mehrheiten-formation-v1';
const FORMATION_TTL_MS = 6 * 60 * 60 * 1000;

interface SavedFormation {
  step: Exclude<Step, 'results' | 'negotiating'>;
  prepData: NegotiationPrepData | null;
  agreement: CoalitionAgreement | null;
  savedAt: number;
}

function readFormation(): SavedFormation | null {
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(FORMATION_KEY) ?? 'null') as SavedFormation | null;
    if (!saved || Date.now() - saved.savedAt > FORMATION_TTL_MS) return null;
    if ((saved.step === 'agreement' || saved.step === 'cabinet') && !saved.agreement?.ministryAllocation) return null;
    return saved;
  } catch { return null; }
}

function writeFormation(saved: SavedFormation | null) {
  try {
    if (saved) window.sessionStorage.setItem(FORMATION_KEY, JSON.stringify(saved));
    else window.sessionStorage.removeItem(FORMATION_KEY);
  } catch { /* private mode: the way is not kept */ }
}

type Step = 'results' | 'invitation' | 'prep' | 'negotiating' | 'agreement' | 'cabinet';

/** Each step's place on the way to the government, as the frame shows it. */
const FRAME_STEP: Record<Exclude<Step, 'results'>, FormationStep> = {
  invitation: 'Einladung', prep: 'Mandat', negotiating: 'Verhandlung', agreement: 'Vertrag', cabinet: 'Team',
};


export const CoalitionFormationLoveable: React.FC<CoalitionFormationProps> = ({
  election,
  moods = INITIAL_MOODS,
  onCoalitionFormed
}) => {
  const [step, setStep] = useState<Step>('results');
  const [negotiationProgress, setNegotiationProgress] = useState(0);
  const [isLoaded, setIsLoaded] = useState(false);
  const [negotiationResult, setNegotiationResult] = useState<CoalitionAgreement | null>(null);
  const [prepData, setPrepData] = useState<NegotiationPrepData | null>(null);
  const [delegationSession, setDelegationSession] = useState<NegotiationSession | null>(null);
  const displayCtx = useMemo(() => negotiationContext(prepData), [prepData]);

  // New AI Module state
  const [mode, setMode] = useState<'simulated' | 'interactive'>('simulated');
  const [showModeSelection, setShowModeSelection] = useState(false);

  const night = useMemo(() => openingNight(election), [election]);

  useEffect(() => {
    const timer = setTimeout(() => {
      const saved = readFormation();
      if (saved) {
        setPrepData(saved.prepData);
        setNegotiationResult(saved.agreement);
        setStep(saved.step);
      }
      setIsLoaded(true);
    }, 100);
    return () => clearTimeout(timer);
  }, []);

  // Keep the way to the government across a reload (talks in progress resume at their outcome or the mandate).
  useEffect(() => {
    if (!isLoaded) return;
    if (step === 'results') { writeFormation(null); return; }
    const kept = step === 'negotiating' ? (negotiationResult ? 'agreement' : 'prep') : step;
    writeFormation({ step: kept, prepData, agreement: negotiationResult, savedAt: Date.now() });
  }, [isLoaded, step, prepData, negotiationResult]);

  const handleReset = () => {
    setStep('results');
    setNegotiationProgress(0);
    setNegotiationResult(null);
    setPrepData(null);
    setDelegationSession(null);
    setShowModeSelection(false);
  };

  const handleStartNegotiation = (data: NegotiationPrepData) => {
    setPrepData(data);
    setShowModeSelection(true);
  };

  const proceedToNegotiation = (selectedMode: 'simulated' | 'interactive') => {
    setMode(selectedMode);
    setShowModeSelection(false);
    setNegotiationProgress(0);
    setNegotiationResult(null);
    setStep('negotiating');

    if (selectedMode === 'simulated' && prepData) {
      // The delegation negotiates on its own, guided by the mandate. The
      // progress animation only replays the computed protocol.
      const ctx = negotiationContext(prepData);
      const session = runDelegation(ctx);
      setDelegationSession(session);
      if (session.status === 'agreed') setNegotiationResult(toAgreement(ctx, session, { wings: moods }, roundDate(1)));
    }
  };

  // Replay of the delegation's talks.
  useEffect(() => {
    if (step !== 'negotiating' || mode === 'interactive') return;
    const progressInterval = setInterval(() => {
      setNegotiationProgress(prev => {
        if (prev >= 100) {
          clearInterval(progressInterval);
          setStep(negotiationResult ? 'agreement' : 'prep');
          return 100;
        }
        return prev + 2;
      });
    }, 100);
    return () => clearInterval(progressInterval);
  }, [step, mode, negotiationResult]);

  // Helper to finish interactive negotiation (called by NegotiationView)
  const handleInteractiveCompletion = (agreement: CoalitionAgreement) => {
    setNegotiationResult(agreement);
    setStep('agreement');
  };


  const handleBack = () => {
    if (step === 'invitation') setStep('results');
    if (step === 'prep') setStep('invitation');
    if (step === 'negotiating') setStep('prep');
  };

  if (!isLoaded) return null;

  // Step 1: election night in scenes, from the official result to the call that opens the talks (its own full screen).
  if (step === 'results') {
    return (
      <ElectionNight
        night={night}
        kicker="Wahlabend"
        continueLabel="Weiter zur Einladung"
        onContinue={() => setStep('invitation')}
        note="Vorläufiges amtliches Endergebnis (Bundeswahlleiterin), Zweitstimmen; Veränderung gegenüber 2021 in Prozentpunkten. 630 Sitze nach dem Wahlrecht von 2023."
        opening
      />
    );
  }

  return (
    <CoalitionFrame step={FRAME_STEP[step]} onReset={handleReset}>
      {/* Who negotiates: the player in person, or the delegation by the mandate. */}
      <Dialog open={showModeSelection} onOpenChange={setShowModeSelection}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl">Wer verhandelt?</DialogTitle>
            <DialogDescription>Dein Mandat steht. Die Union antwortet in beiden Fällen nach ihren Präferenzen und roten Linien; am Ende stimmen die SPD-Mitglieder ab.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <button type="button" onClick={() => proceedToNegotiation('interactive')}
              className="flex flex-col items-start gap-1 rounded-xl border-2 border-border bg-card p-4 text-left transition-colors hover:border-primary/60 focus-visible:outline-2 focus-visible:outline-primary">
              <span className="flex items-center gap-2 font-semibold"><BrainCircuit className="h-5 w-5 text-primary" aria-hidden="true" />Selbst verhandeln <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] font-normal text-muted-foreground">Ausführlich</span></span>
              <span className="text-sm text-muted-foreground">Du führst die Gespräche: Angebote prüfen, Gegenangebote machen, annehmen – Runde für Runde.</span>
            </button>
            <button type="button" onClick={() => proceedToNegotiation('simulated')}
              className="flex flex-col items-start gap-1 rounded-xl border-2 border-primary/50 bg-primary/5 p-4 text-left transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-primary">
              <span className="flex items-center gap-2 font-semibold"><Users className="h-5 w-5 text-primary" aria-hidden="true" />Die Delegation verhandeln lassen <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] font-normal text-muted-foreground">Simulation (Schnell)</span></span>
              <span className="text-sm text-muted-foreground">Deine Delegation verhandelt nach deinem Mandat. Du siehst den Verlauf, das Mitgliedervotum und die Startbedingungen.</span>
            </button>
          </div>
          <Button variant="ghost" className="w-full" onClick={() => setShowModeSelection(false)}>Abbrechen</Button>
        </DialogContent>
      </Dialog>

      {step === 'invitation' && <InvitationScene election={election} moods={moods} onAccept={() => setStep('prep')} onBack={handleBack} />}

      {step === 'prep' && <NegotiationPrepView onStartNegotiation={handleStartNegotiation} onBack={handleBack} />}

      {step === 'negotiating' && (mode === 'interactive' && prepData ? (
        <NegotiationView prepData={prepData} moods={moods} onNegotiationComplete={handleInteractiveCompletion} onBack={() => setStep('prep')} />
      ) : (
        <DelegationReplay ctx={displayCtx} session={delegationSession} progress={negotiationProgress} />
      ))}

      {step === 'agreement' && negotiationResult && negotiationResult.ministryAllocation && (
        <AgreementScene ctx={displayCtx} agreement={negotiationResult} onContinue={() => setStep('cabinet')} />
      )}

      {step === 'cabinet' && negotiationResult && negotiationResult.ministryAllocation && (
        <CabinetSelectionView
          obtainedMinistries={
            Object.keys(negotiationResult.ministryAllocation).filter(m => (negotiationResult.ministryAllocation as Record<string, string>)[m] === 'SPD') as Ministry[]
          }
          onFormCabinet={(newAssignments, partyOffices) => {
            // Final Logic: Form Coalition
            const coalition: CoalitionState = {
              isActive: true,
              partners: ['CDU', 'SPD'],
              leadingParty: 'CDU',
              playerRole: 'vice-chancellor',
              ministryAllocation: negotiationResult.ministryAllocation || {},
              stability: negotiationResult.stabilityAtSigning,
            };
            const cabinet: CabinetAssignment[] = Object.entries(newAssignments).map(
              ([ministry, politicianId]) => ({
                ministry: ministry as Ministry,
                politicianId,
                party: 'SPD',
              }),
            );
            writeFormation(null);
            onCoalitionFormed(coalition, negotiationResult, cabinet, partyOffices);
          }}
          onBack={() => setStep('agreement')}
        />
      )}
    </CoalitionFrame>
  );
};
