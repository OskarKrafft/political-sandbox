"use client";

import React, { useState, useEffect } from "react";
import { ElectionResult, Coalition } from "@/lib/game-engine/GameState";
import {
    CoalitionModule,
    CoalitionOption,
} from "@/lib/game-engine/modules/CoalitionModule";
import {
    CoalitionNegotiator,
    NegotiationResult,
} from "@/lib/modules/CoalitionNegotiator";

import { ElectionResultsView } from "./ElectionResultsView";
import { CoalitionOptionsView } from "./CoalitionOptionsView";
import { NegotiationView } from "./NegotiationView";
import { AgreementView } from "./AgreementView";
import { Badge } from "@/components/ui/badge";

interface CoalitionScreenProps {
    election: ElectionResult;
    onCoalitionFormed: (coalition: Coalition) => void;
}

type Step = "results" | "options" | "negotiation" | "agreement";

const STEP_LABELS: Record<Step, string> = {
    results: "Election Results",
    options: "Coalition Options",
    negotiation: "Negotiations",
    agreement: "Agreement",
};

export const CoalitionScreen: React.FC<CoalitionScreenProps> = ({
    election,
    onCoalitionFormed,
}) => {
    const [step, setStep] = useState<Step>("results");
    const [options, setOptions] = useState<CoalitionOption[]>([]);
    const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
    const [negotiationResult, setNegotiationResult] =
        useState<NegotiationResult | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const calculatedOptions = CoalitionModule.calculateOptions(election);
        setOptions(calculatedOptions);
    }, [election]);

    const handleStartNegotiation = async (optionId: string) => {
        const option = options.find((o) => o.id === optionId);
        if (!option) return;

        setSelectedOptionId(optionId);
        setStep("negotiation");

        try {
            const result = await CoalitionNegotiator.generateAgreement(
                election,
                option.partners
            );
            setNegotiationResult(result);
            setStep("agreement");
        } catch (err) {
            console.error("Negotiation failed", err);
            setError("Negotiations failed. Please try again.");
            setStep("options");
        }
    };

    const handleSignAgreement = () => {
        if (!negotiationResult || !selectedOptionId) return;

        const option = options.find((o) => o.id === selectedOptionId);
        if (!option) return;

        const coalition: Coalition = {
            isActive: true,
            partners: option.partners,
            leadingParty: "CDU",
            playerRole: "vice-chancellor",
            ministries: negotiationResult.ministryDistribution,
            agreement: {
                priorities: negotiationResult.priorities,
                stability: negotiationResult.stabilityScore,
            },
        };

        onCoalitionFormed(coalition);
    };

    const stepProgress = {
        results: 25,
        options: 50,
        negotiation: 75,
        agreement: 100,
    };

    if (error) {
        return (
            <div className="flex flex-col items-center justify-center h-full p-8">
                <div className="text-center space-y-4">
                    <div className="inline-flex items-center justify-center w-12 h-12 bg-red-100 rounded-full">
                        <svg
                            className="w-6 h-6 text-red-600"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                        >
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M6 18L18 6M6 6l12 12"
                            />
                        </svg>
                    </div>
                    <h3 className="text-xl font-semibold text-slate-900">Error</h3>
                    <p className="text-slate-600">{error}</p>
                    <button
                        onClick={() => setError(null)}
                        className="px-4 py-2 bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors"
                    >
                        Go Back
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-slate-50 flex flex-col">
            {/* Header */}
            <header className="sticky top-0 z-50 bg-white border-b border-slate-200">
                <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
                    <div className="flex items-center gap-3">
                        <h1 className="text-xl font-bold tracking-tight text-slate-900">
                            Political Sandbox
                        </h1>
                        <Badge variant="secondary">Alpha</Badge>
                    </div>
                    <div className="flex items-center gap-3">
                        <span className="text-sm text-slate-500">
                            {STEP_LABELS[step]}
                        </span>
                        <Badge variant="outline">Round 1</Badge>
                    </div>
                </div>

                {/* Progress bar */}
                <div className="h-1 bg-slate-100">
                    <div
                        className="h-full bg-slate-900 transition-all duration-500"
                        style={{ width: `${stepProgress[step]}%` }}
                    />
                </div>
            </header>

            {/* Main */}
            <main className="flex-grow py-8">
                {step === "results" && (
                    <ElectionResultsView
                        election={election}
                        onContinue={() => setStep("options")}
                    />
                )}

                {step === "options" && (
                    <CoalitionOptionsView
                        options={options}
                        onSelect={handleStartNegotiation}
                    />
                )}

                {step === "negotiation" && <NegotiationView />}

                {step === "agreement" && negotiationResult && (
                    <AgreementView
                        agreement={negotiationResult}
                        onSign={handleSignAgreement}
                    />
                )}
            </main>
        </div>
    );
};
