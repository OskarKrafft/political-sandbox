import React, { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import type { Ministry, PolicyCluster } from '@/lib/types/enums';
import { POLICY_CLUSTER_DISPLAY_NAMES, POLICY_FIELD_TO_CLUSTER } from '@/lib/types/enums';
import type { CoalitionAgreement } from '@/lib/types/game-state';
import type { NegotiationPrepData } from '@/lib/types/negotiation';
import type { Party } from '@/lib/types/enums';
import { INITIAL_SPD_PROMISES } from '@/lib/game-data/campaign-promises';
import { ChevronRight, BrainCircuit, CheckCircle2, AlertTriangle, FileText, Vote, X, MessageSquareQuote, Check, Ban } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

interface NegotiationViewProps {
    prepData: NegotiationPrepData;
    onNegotiationComplete: (agreement: CoalitionAgreement) => void;
    onBack: () => void;
}

// Enhanced Proposal Interface
interface Proposal {
    ministries: {
        spd: Ministry[];
        cdu: Ministry[];
    };
    policies: Record<PolicyCluster, { level: 'high' | 'medium' | 'low'; party: Party }>;
    cduResponse: string; // Contextual response from CDU
    stats: {
        satisfaction: number;
        promisesKept: number;
    };
}

export const NegotiationView = ({ prepData, onNegotiationComplete, onBack }: NegotiationViewProps) => {
    const [round, setRound] = useState(1);
    const [isThinking, setIsThinking] = useState(false);
    const [currentProposal, setCurrentProposal] = useState<Proposal | null>(null);
    const [showLeitlinieModal, setShowLeitlinieModal] = useState(false);
    const [leitlinie, setLeitlinie] = useState<{ redLines: string[]; concession: string; note: string }>({
        redLines: [],
        concession: '',
        note: ''
    });

    // Dynamic Proposal Generation (Async Service Wrapper)
    const fetchProposal = useCallback(async (): Promise<Proposal> => {
        // Use the new Agentic Service
        const response = await import('@/lib/game-engine/modules/AgenticNegotiator').then(m =>
            m.AgenticNegotiator.generateOpeningResponse(prepData, 'CDU')
        );

        // Map Service Response to UI Proposal
        const spdMinistries: Ministry[] = [];
        const cduMinistries: Ministry[] = [];

        Object.entries(response.counterOffer.ministries).forEach(([min, party]) => {
            if (party === 'SPD') spdMinistries.push(min as Ministry);
            else cduMinistries.push(min as Ministry);
        });

        // Calculate Stats (simplified promise check)
        let fulfilledPromises = 0;
        let totalTrackedPromises = 0;
        INITIAL_SPD_PROMISES.forEach(promise => {
            totalTrackedPromises++;
            if (promise.category === 'ministry') {
                // Ministry promises: check if SPD controls a relevant ministry (simplified heuristic)
                // Since CampaignPromise doesn't directly reference a ministry, we mark as fulfilled
                // if SPD got at least some ministries (MVP placeholder)
                if (spdMinistries.length > 0) fulfilledPromises++;
            } else if (promise.category === 'policy' && promise.policyField) {
                // Policy promises: check if the promise's policyField maps to a cluster where SPD has ownership
                const cluster = POLICY_FIELD_TO_CLUSTER[promise.policyField];
                if (cluster && response.counterOffer.policies[cluster]?.party === 'SPD') {
                    fulfilledPromises++;
                }
            }
        });
        const promisesScore = Math.round((fulfilledPromises / Math.max(1, totalTrackedPromises)) * 100);

        return {
            ministries: { spd: spdMinistries, cdu: cduMinistries },
            policies: response.counterOffer.policies,
            cduResponse: response.text,
            stats: {
                satisfaction: response.mood.satisfaction,
                promisesKept: promisesScore
            }
        };
    }, [prepData]);

    // Initial Load
    useEffect(() => {
        setIsThinking(true);
        // Minimum delay for "AI Thinking" effect
        const timer = setTimeout(() => {
            fetchProposal().then(proposal => {
                setCurrentProposal(proposal);
                setIsThinking(false);
            });
        }, 1500);
        return () => clearTimeout(timer);
    }, [fetchProposal]);

    const handleLeitlinieSubmit = () => {
        setShowLeitlinieModal(false);
        setIsThinking(true);

        // Simulate AI processing time with longer delay for effect
        setTimeout(() => {
            setRound(prev => prev + 1);
            fetchProposal().then(proposal => {
                setCurrentProposal(proposal);
                setLeitlinie({ redLines: [], concession: '', note: '' });
                setIsThinking(false);
            });
        }, 3000);
    };

    const toggleRedLine = (line: string) => {
        if (leitlinie.redLines.includes(line)) {
            setLeitlinie(prev => ({ ...prev, redLines: prev.redLines.filter(l => l !== line) }));
        } else {
            if (leitlinie.redLines.length < 3) {
                setLeitlinie(prev => ({ ...prev, redLines: [...prev.redLines, line] }));
            }
        }
    };

    // LOADING SCREEN (INTERSTITIAL)
    if (isThinking) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[600px] animate-fade-in space-y-8">
                <div className="relative">
                    <div className="absolute inset-0 bg-primary/20 blur-xl rounded-full animate-pulse" />
                    <BrainCircuit className="w-16 h-16 text-primary relative z-10 animate-bounce" />
                </div>
                <div className="text-center space-y-2">
                    <h2 className="text-2xl font-display font-bold">Union bewertet Ihren Vorschlag...</h2>
                    <p className="text-muted-foreground">Kalkuliere Kompromisslinien und Ministeriumsverteilung</p>
                </div>
                <div className="flex gap-2">
                    <div className="w-2 h-2 bg-primary rounded-full animate-bounce [animation-delay:-0.3s]" />
                    <div className="w-2 h-2 bg-primary rounded-full animate-bounce [animation-delay:-0.15s]" />
                    <div className="w-2 h-2 bg-primary rounded-full animate-bounce" />
                </div>
            </div>
        );
    }

    if (!currentProposal) return null;

    const handleAcceptProposal = () => {
        if (!currentProposal) return;

        // Construct ministry allocation map
        const ministriesMap: Partial<Record<Ministry, Party>> = {};
        currentProposal.ministries.spd.forEach(m => ministriesMap[m] = 'SPD');
        currentProposal.ministries.cdu.forEach(m => ministriesMap[m] = 'CDU');

        const agreement: CoalitionAgreement = {
            id: `agreement-${Date.now()}`,
            parties: ['SPD', 'CDU'],
            signedAt: { number: 1, month: 10, year: 2025 },
            policyPriorities: Object.fromEntries(
                Object.entries(currentProposal.policies).map(([k, v]) => [k, { level: v.level, owningParty: v.party }])
            ) as Record<PolicyCluster, { level: 'high' | 'medium' | 'low'; owningParty: Party }>,
            ministryAllocation: ministriesMap,
            negotiationRounds: round,
            stabilityAtSigning: currentProposal.stats.satisfaction,
        };

        onNegotiationComplete(agreement);
    };

    return (
        <div className="space-y-6 animate-fade-in max-w-5xl mx-auto pb-20">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="font-display text-3xl font-bold flex items-center gap-3">
                        Runde {round} <span className="text-muted-foreground text-xl font-normal">von 5</span>
                    </h1>
                </div>
            </div>

            {/* Proposal Card - THEME: Light Mode Refresh */}
            <div className="bg-white rounded-2xl border border-zinc-200 overflow-hidden shadow-xl">
                {/* Header */}
                <div className="bg-zinc-50 p-4 border-b border-zinc-100 flex justify-between items-center">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-black text-white rounded-lg flex items-center justify-center font-bold font-display text-lg shadow-sm">C</div>
                        <div>
                            <span className="font-bold block leading-none text-zinc-900">CDU/CSU</span>
                            <span className="text-xs text-muted-foreground">Verhandlungsvorschlag</span>
                        </div>
                    </div>
                    <div className="flex gap-4 text-sm">
                        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-zinc-100 border border-zinc-200">
                            <Vote className="w-4 h-4 text-zinc-600" />
                            <span className="text-zinc-600">Zufriedenheit:</span>
                            <strong className={currentProposal.stats.satisfaction > 70 ? "text-emerald-600" : "text-amber-600"}>{currentProposal.stats.satisfaction}%</strong>
                        </div>
                        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-zinc-100 border border-zinc-200">
                            <FileText className="w-4 h-4 text-zinc-600" />
                            <span className="text-zinc-600">Wahlversprechen:</span>
                            <strong className={currentProposal.stats.promisesKept > 70 ? "text-emerald-600" : "text-amber-600"}>{currentProposal.stats.promisesKept}%</strong>
                        </div>
                    </div>
                </div>

                {/* CDU Contextual Response */}
                <div className="p-6 bg-gradient-to-b from-zinc-50 to-white border-b border-zinc-100">
                    <div className="flex gap-4">
                        <MessageSquareQuote className="w-6 h-6 text-zinc-400 shrink-0 mt-1" />
                        <div className="space-y-1">
                            <p className="text-sm font-bold text-zinc-500 uppercase tracking-wide">Antwort der Union</p>
                            <p className="text-lg font-serif italic text-zinc-800 leading-relaxed">
                                <span aria-hidden="true">„</span>{currentProposal.cduResponse}<span aria-hidden="true">“</span>
                            </p>
                        </div>
                    </div>
                </div>

                <div className="h-[1px] bg-zinc-100 w-full" />

                <Tabs defaultValue="proposal" className="w-full">
                    <div className="px-6 pt-4">
                        <TabsList className="grid w-full grid-cols-2 bg-zinc-100">
                            <TabsTrigger value="proposal" className="data-[state=active]:bg-white data-[state=active]:text-zinc-900">Angebot & Analyse</TabsTrigger>
                            <TabsTrigger value="promises" className="data-[state=active]:bg-white data-[state=active]:text-zinc-900">Wahlversprechen ({currentProposal.stats.promisesKept}%)</TabsTrigger>
                        </TabsList>
                    </div>

                    <TabsContent value="proposal">
                        <div className="grid md:grid-cols-2">
                            {/* Ministries */}
                            <div className="p-6 border-r border-zinc-100 space-y-6">
                                <h3 className="font-display text-sm font-bold text-zinc-500 uppercase tracking-wider">Ministerienverteilung</h3>

                                <div className="space-y-6">
                                    <div className="p-4 rounded-xl bg-red-50 border border-red-100">
                                        <div className="text-sm font-bold text-red-600 mb-3 flex justify-between items-center">
                                            <div className="flex items-center gap-2">
                                                <div className="w-2 h-2 rounded-full bg-red-600" />
                                                SPD ({currentProposal.ministries.spd.length})
                                            </div>
                                        </div>
                                        <div className="flex flex-wrap gap-2">
                                            {currentProposal.ministries.spd.map(m => (
                                                <span key={m} className={cn(
                                                    "text-xs px-2.5 py-1.5 rounded-md border font-medium transition-all hover:scale-105 cursor-default",
                                                    prepData.ministryPriority.includes(m)
                                                        ? "bg-red-600 text-white border-red-600 shadow-sm"
                                                        : "bg-white text-zinc-700 border-zinc-200"
                                                )}>
                                                    {m} {prepData.ministryPriority[0] === m && "⭐"}
                                                </span>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-200">
                                        <div className="text-sm font-bold text-zinc-900 mb-3 flex justify-between items-center">
                                            <div className="flex items-center gap-2">
                                                <div className="w-2 h-2 rounded-full bg-black" />
                                                Union ({currentProposal.ministries.cdu.length})
                                            </div>
                                        </div>
                                        <div className="flex flex-wrap gap-2">
                                            {currentProposal.ministries.cdu.map(m => (
                                                <span key={m} className="text-xs px-2.5 py-1.5 rounded-md bg-white text-zinc-600 border border-zinc-200">
                                                    {m}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Policies & Analysis */}
                            <div className="p-6 space-y-6 bg-white">
                                <h3 className="font-display text-sm font-bold text-zinc-500 uppercase tracking-wider">Politische Ausrichtung</h3>
                                <div className="space-y-2">
                                    {(Object.entries(currentProposal.policies) as [PolicyCluster, { level: 'high' | 'medium' | 'low'; party: Party }][]).map(([domain, details]) => (
                                        <div key={domain} className="flex items-center justify-between text-sm p-3 rounded-lg bg-zinc-50 border border-zinc-100">
                                            <span className="font-medium text-zinc-800">{POLICY_CLUSTER_DISPLAY_NAMES[domain]}</span>
                                            <div className="flex items-center gap-3">
                                                <span className={cn("text-xs font-bold uppercase px-2 py-0.5 rounded-sm",
                                                    details.level === 'high' ? "bg-emerald-100 text-emerald-700" :
                                                        details.level === 'medium' ? "bg-amber-100 text-amber-700" : "bg-red-100 text-red-700"
                                                )}>{details.level}</span>
                                                <div className={cn("w-2 h-2 rounded-full ring-2 ring-white", details.party === 'SPD' ? "bg-red-600" : "bg-black")} />
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                {/* Analysis Box */}
                                <div className="bg-amber-50 border border-amber-200 p-4 rounded-xl text-sm space-y-2 shadow-sm">
                                    <div className="font-bold text-amber-700 flex items-center gap-2">
                                        <AlertTriangle className="w-4 h-4" /> Strategische Analyse
                                    </div>
                                    <p className="text-amber-900/80 leading-relaxed">
                                        Die Union hält an der Schuldenbremse fest (Wirtschaft: High/CDU).
                                        <br />
                                        <span className={currentProposal.ministries.spd.includes(prepData.ministryPriority[0]) ? "text-emerald-600 font-bold" : "text-red-600 font-bold"}>
                                            {prepData.ministryPriority[0]}
                                        </span> konnte {currentProposal.ministries.spd.includes(prepData.ministryPriority[0]) ? "erfolgreich gesichert" : "bisher nicht durchgesetzt"} werden.
                                    </p>
                                </div>
                            </div>
                        </div>
                    </TabsContent>

                    <TabsContent value="promises">
                        <div className="p-6 space-y-4">
                            <h3 className="font-display text-sm font-bold text-zinc-500 uppercase tracking-wider">Status der Wahlversprechen</h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {INITIAL_SPD_PROMISES.map((promise) => {
                                    let isFulfilled = false;
                                    if (promise.category === 'policy' && promise.policyField) {
                                        // Check if SPD owns the cluster this policy field belongs to
                                        const cluster = POLICY_FIELD_TO_CLUSTER[promise.policyField];
                                        if (cluster && currentProposal.policies[cluster]?.party === 'SPD') {
                                            isFulfilled = true;
                                        }
                                    }
                                    // For ministry promises, we can't directly check without a ministry reference on the promise
                                    // so we leave isFulfilled = false (MVP simplification)

                                    const sublabel = promise.policyField
                                        ? POLICY_CLUSTER_DISPLAY_NAMES[POLICY_FIELD_TO_CLUSTER[promise.policyField]]
                                        : promise.category === 'ministry' ? 'Ministerium' : 'Politik';

                                    return (
                                        <div key={promise.id} className={cn(
                                            "flex items-center justify-between p-4 rounded-xl border transition-all",
                                            isFulfilled ? "bg-emerald-50 border-emerald-100" : "bg-red-50 border-red-100"
                                        )}>
                                            <div className="space-y-1">
                                                <p className={cn("font-medium", isFulfilled ? "text-emerald-900" : "text-red-900")}>{promise.text}</p>
                                                <p className="text-xs text-zinc-500">{sublabel}</p>
                                            </div>
                                            {isFulfilled ? <Check className="w-5 h-5 text-emerald-600" /> : <Ban className="w-5 h-5 text-red-600" />}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </TabsContent>
                </Tabs>


                {/* Actions */}
                <div className="p-6 bg-zinc-50 border-t border-zinc-200 flex justify-end gap-3">
                    <Button variant="outline" className="border-red-200 hover:bg-red-50 text-red-600 hover:text-red-700" onClick={onBack}>
                        Abbrechen
                    </Button>
                    <Button variant="secondary" className="bg-white hover:bg-zinc-100 text-zinc-900 border border-zinc-200" onClick={() => setShowLeitlinieModal(true)}>
                        <FileText className="w-4 h-4 mr-2" />
                        Gegenvorschlag (Leitlinie)
                    </Button>
                    <Button className="bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-900/10"
                        onClick={handleAcceptProposal}>
                        <CheckCircle2 className="w-4 h-4 mr-2" />
                        Vorschlag annehmen
                    </Button>
                </div>
            </div>

            {/* LEITLINIE EDITOR MODAL - THEME: Dark Mode (kept for contrast/focus, but refined) */}
            {showLeitlinieModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in zoom-in-95">
                    <div className="bg-zinc-900 border border-zinc-800 w-full max-w-2xl rounded-2xl shadow-2xl flex flex-col max-h-[90vh]">
                        <div className="p-6 border-b border-zinc-800 flex justify-between items-center bg-zinc-900">
                            <h2 className="text-xl font-bold font-display text-white">Verhandlungsleitlinie erstellen</h2>
                            <Button variant="ghost" size="icon" className="text-zinc-400 hover:text-white" onClick={() => setShowLeitlinieModal(false)}><X className="w-5 h-5" /></Button>
                        </div>

                        <div className="p-6 overflow-y-auto space-y-8 bg-zinc-900">
                            {/* Section 1: Red Lines */}
                            <div className="space-y-3">
                                <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-2">
                                    <div className="w-2 h-2 rounded-full bg-red-500 shadow-[0_0_10px_rgba(239,68,68,0.5)]" />
                                    Rote Linien (Max 3)
                                </h3>
                                <div className="grid grid-cols-1 gap-2">
                                    {[
                                        `Wir müssen das ${prepData.ministryPriority[0]} behalten`,
                                        "Keine Abstriche beim Klimaschutz",
                                        "Mindestlohn 15€ ist unverhandelbar",
                                        "Keine Steuererleichterungen für Reiche"
                                    ].map(line => (
                                        <button
                                            key={line}
                                            onClick={() => toggleRedLine(line)}
                                            className={cn(
                                                "text-left p-4 rounded-xl border text-base font-medium transition-all duration-200",
                                                leitlinie.redLines.includes(line)
                                                    ? "bg-red-500/20 border-red-500 text-red-100 shadow-[0_0_15px_rgba(239,68,68,0.2)] transform scale-[1.02]"
                                                    : "bg-zinc-800 border-zinc-700 text-zinc-300 hover:bg-zinc-700 hover:border-zinc-600"
                                            )}
                                        >
                                            {leitlinie.redLines.includes(line) && "✓ "} {line}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Section 2: Concessions */}
                            <div className="space-y-3">
                                <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-2">
                                    <div className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.5)]" />
                                    Unsere Zugeständnisse
                                </h3>
                                <div className="relative">
                                    <select
                                        className="w-full bg-zinc-800 border border-zinc-700 rounded-xl p-4 text-base text-white focus:ring-2 focus:ring-emerald-500/50 outline-none appearance-none cursor-pointer hover:bg-zinc-700 transition-colors"
                                        onChange={(e) => setLeitlinie(prev => ({ ...prev, concession: e.target.value }))}
                                        value={leitlinie.concession}
                                    >
                                        <option value="" className="bg-zinc-900 text-muted-foreground">Was bieten wir an? (Bitte wählen)</option>
                                        <option value="finanzen" className="bg-zinc-900">Wir verzichten auf das Finanzministerium</option>
                                        <option value="security" className="bg-zinc-900">Wir akzeptieren den CDU-Kurs bei Innerer Sicherheit</option>
                                        <option value="budget" className="bg-zinc-900">Kleinere Abstriche beim Sozialbudget</option>
                                    </select>
                                    <ChevronRight className="w-5 h-5 absolute right-4 top-1/2 -translate-y-1/2 text-zinc-500 pointer-events-none rotate-90" />
                                </div>
                            </div>

                            {/* Section 3: Notes */}
                            <div className="space-y-3">
                                <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-400">Strategische Anmerkung</h3>
                                <textarea
                                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl p-4 text-base text-white min-h-[120px] focus:ring-2 focus:ring-primary/50 outline-none resize-none placeholder:text-zinc-600"
                                    placeholder="Geben Sie hier zusätzliche Instruktionen an das Verhandlungsteam..."
                                    value={leitlinie.note}
                                    onChange={(e) => setLeitlinie(prev => ({ ...prev, note: e.target.value }))}
                                />
                            </div>
                        </div>

                        <div className="p-6 border-t border-zinc-800 flex justify-between items-center bg-zinc-900 rounded-b-2xl">
                            <div className="text-sm font-medium text-zinc-400">
                                {leitlinie.redLines.length} / 3 Rote Linien gewählt
                            </div>
                            <Button size="lg" className="bg-white text-black hover:bg-zinc-200 font-bold" onClick={handleLeitlinieSubmit}>
                                Leitlinie absenden
                                <ChevronRight className="w-5 h-5 ml-2" />
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
