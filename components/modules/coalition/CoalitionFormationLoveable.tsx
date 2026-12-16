"use client";

import { useState, useEffect, useMemo } from 'react';
import type { ElectionResult } from '@/lib/types/static-data';
import type { CabinetAssignment, CoalitionState, CoalitionAgreement } from '@/lib/types/game-state';
import type { Ministry } from '@/lib/types/enums';
import type { NegotiationPrepData, NegotiationSession } from '@/lib/types/negotiation';
import { negotiationContext, runDelegation, toAgreement } from '@/lib/game-engine/negotiation';
import { roundDate } from '@/lib/game-engine/Campaign';
import { createInitialState } from '@/lib/game-engine/GameState';

import { NegotiationPrepView, type NegotiationMode } from './NegotiationPrepView';
import { NegotiationView } from './NegotiationView';
import { CabinetSelectionView, suggestedCabinet } from './CabinetSelectionView';
import { CoalitionFrame, type FormationStep } from './CoalitionFrame';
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

/** The SPD's ministries in a signed agreement. */
const ownMinistries = (agreement: CoalitionAgreement) => Object.keys(agreement.ministryAllocation ?? {})
  .filter(ministry => (agreement.ministryAllocation as Record<string, string>)[ministry] === 'SPD') as Ministry[];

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
    // The invitation is part of the mandate's screen since December 16.
    if ((saved.step as string) === 'invitation') return { ...saved, step: 'prep' };
    return saved;
  } catch { return null; }
}

function writeFormation(saved: SavedFormation | null) {
  try {
    if (saved) window.sessionStorage.setItem(FORMATION_KEY, JSON.stringify(saved));
    else window.sessionStorage.removeItem(FORMATION_KEY);
  } catch { /* private mode: the way is not kept */ }
}

/**
 * The way to the government (December 16, owner: the flow must explain itself, without a tutorial): election night,
 * the invitation and the mandate on one screen with both ways into the talks, the talks, and the contract with the
 * proposed team to swear in. Changing the team is a second way from the contract, not a required step.
 */
type Step = 'results' | 'prep' | 'negotiating' | 'agreement' | 'cabinet';

/** Each step's place on the way to the government, as the frame shows it. */
const FRAME_STEP: Record<Exclude<Step, 'results'>, FormationStep> = {
  prep: 'Mandat', negotiating: 'Verhandlung', agreement: 'Vertrag', cabinet: 'Vertrag',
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

  const [mode, setMode] = useState<NegotiationMode>('simulated');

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
  };

  /** The mandate and who talks, chosen together in the mandate's bar. */
  const handleStartNegotiation = (data: NegotiationPrepData, selectedMode: NegotiationMode) => {
    setPrepData(data);
    setMode(selectedMode);
    setNegotiationProgress(0);
    setNegotiationResult(null);
    setStep('negotiating');

    if (selectedMode === 'simulated') {
      // The delegation negotiates on its own, guided by the mandate. The
      // progress animation only replays the computed protocol.
      const ctx = negotiationContext(data);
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
    if (step === 'prep') setStep('results');
    if (step === 'negotiating') setStep('prep');
  };

  /** The government stands: the coalition with the team the player swore in. */
  const formCabinet = (agreement: CoalitionAgreement, ministers: Record<Ministry, string>, partyOffices: Record<string, string>) => {
    const coalition: CoalitionState = {
      isActive: true,
      partners: ['CDU', 'SPD'],
      leadingParty: 'CDU',
      playerRole: 'vice-chancellor',
      ministryAllocation: agreement.ministryAllocation || {},
      stability: agreement.stabilityAtSigning,
    };
    const cabinet: CabinetAssignment[] = Object.entries(ministers).map(([ministry, politicianId]) => ({ ministry: ministry as Ministry, politicianId, party: 'SPD' }));
    writeFormation(null);
    onCoalitionFormed(coalition, agreement, cabinet, partyOffices);
  };
  const proposed = useMemo(() => (negotiationResult?.ministryAllocation ? suggestedCabinet(ownMinistries(negotiationResult)) : null), [negotiationResult]);

  if (!isLoaded) return null;

  // Step 1: election night in scenes, from the official result to the call that opens the talks (its own full screen).
  if (step === 'results') {
    return (
      <ElectionNight
        night={night}
        kicker="Wahlabend"
        continueLabel="Weiter zur Einladung"
        onContinue={() => setStep('prep')}
        note="Vorläufiges amtliches Endergebnis (Bundeswahlleiterin), Zweitstimmen; Veränderung gegenüber 2021 in Prozentpunkten. 630 Sitze nach dem Wahlrecht von 2023."
        opening
      />
    );
  }

  return (
    <CoalitionFrame step={FRAME_STEP[step]} onReset={handleReset}>
      {step === 'prep' && <NegotiationPrepView onStartNegotiation={handleStartNegotiation} onBack={handleBack} head={{
        kicker: 'Berlin, am Morgen nach der Wahl',
        title: 'Die Union lädt ein',
        lead: `Union (${election.results.CDU?.seats ?? 0}) und SPD (${election.results.SPD?.seats ?? 0}) haben zusammen ${(election.results.CDU?.seats ?? 0) + (election.results.SPD?.seats ?? 0)} von ${election.totalSeats} Sitzen: die einzige Mehrheit ohne die AfD. Was soll deine Delegation herausholen?`,
      }} />}

      {step === 'negotiating' && (mode === 'interactive' && prepData ? (
        <NegotiationView prepData={prepData} moods={moods} onNegotiationComplete={handleInteractiveCompletion} onBack={() => setStep('prep')} />
      ) : (
        <DelegationReplay ctx={displayCtx} session={delegationSession} progress={negotiationProgress} />
      ))}

      {step === 'agreement' && negotiationResult && negotiationResult.ministryAllocation && (
        <AgreementScene ctx={displayCtx} agreement={negotiationResult} onContinue={() => setStep('cabinet')}
          team={proposed?.seats.map(seat => ({ office: seat.office, person: seat.person }))}
          onSwearIn={proposed ? () => formCabinet(negotiationResult, proposed.ministers, proposed.party) : undefined} />
      )}

      {step === 'cabinet' && negotiationResult && negotiationResult.ministryAllocation && (
        <CabinetSelectionView
          obtainedMinistries={ownMinistries(negotiationResult)}
          onFormCabinet={(ministers, partyOffices) => formCabinet(negotiationResult, ministers, partyOffices)}
          onBack={() => setStep('agreement')}
        />
      )}
    </CoalitionFrame>
  );
};
