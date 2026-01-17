"use client";

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ChevronRight, ArrowUp, ArrowDown, X } from 'lucide-react';
import { MOCK_SPD_POLITICIANS, NegotiationPrepData } from '@/lib/game-engine/modules/CoalitionTypes';
import { cn } from '@/lib/utils';
import {
    Ministry,
    PolicyDomain
} from '@/lib/game-engine/modules/CoalitionTypes';

// Constants
const POLICY_BUDGET = 350;
const POLICY_DOMAINS: PolicyDomain[] = ['Wirtschaft', 'Klima', 'Soziales', 'Sicherheit', 'Europa'];

const AVAILABLE_MINISTRIES: { name: Ministry; power: number; desc: string }[] = [
    { name: 'Arbeit & Soziales', power: 50, desc: 'Kernressort der SPD' },
    { name: 'Umwelt', power: 50, desc: 'Klimaschutz & Naturschutz' },
    { name: 'Gesundheit', power: 25, desc: 'Gesundheitsversorgung' },
    { name: 'Verteidigung', power: 50, desc: 'Zeitenwende gestalten' },
    { name: 'Justiz', power: 25, desc: 'Rechtsstaat sichern' },
    { name: 'Entwicklung', power: 25, desc: 'Globale Gerechtigkeit' },
    { name: 'Wohnen', power: 25, desc: 'Bezahlbares Wohnen' },
];

interface NegotiationPrepViewProps {
    onStartNegotiation: (data: NegotiationPrepData) => void;
    onBack: () => void;
}

export const NegotiationPrepView = ({ onStartNegotiation, onBack }: NegotiationPrepViewProps) => {
    // State 1: Ministry Priorities (Simple Array for Ordering)
    const [ministryPriority, setMinistryPriority] = useState<Ministry[]>([
        'Arbeit & Soziales',
        'Umwelt',
        'Gesundheit',
    ]);

    // State 2: Policy Sliders
    const [policies, setPolicies] = useState<Record<PolicyDomain, number>>({
        'Wirtschaft': 70,
        'Klima': 70,
        'Soziales': 70,
        'Sicherheit': 70,
        'Europa': 70
    });

    // State 3: Negotiators
    const [negotiators] = useState<Record<PolicyDomain, string>>({
        'Wirtschaft': 'spd-klingbeil',
        'Klima': 'spd-esken',
        'Soziales': 'spd-heil',
        'Sicherheit': 'spd-scholz',
        'Europa': 'spd-kuhnert'
    });

    // Derived State: Policy Budget
    const currentBudgetUsage = Object.values(policies).reduce((a, b) => a + b, 0);
    const isBudgetValid = currentBudgetUsage <= POLICY_BUDGET;

    // Handlers
    const handleMoveMinistry = (index: number, direction: -1 | 1) => {
        const newItems = [...ministryPriority];
        if (index + direction < 0 || index + direction >= newItems.length) return;
        [newItems[index], newItems[index + direction]] = [newItems[index + direction], newItems[index]];
        setMinistryPriority(newItems);
    };

    const handleRemoveMinistry = (index: number) => {
        setMinistryPriority(ministryPriority.filter((_, i) => i !== index));
    };

    const handleAddMinistry = (name: Ministry) => {
        if (ministryPriority.length >= 5) return;
        setMinistryPriority([...ministryPriority, name]);
    };

    const handlePolicyChange = (domain: PolicyDomain, value: number) => {
        // Prevent exceeding budget (unless reducing)
        const diff = value - policies[domain];
        if (currentBudgetUsage + diff > POLICY_BUDGET && diff > 0) return;
        setPolicies(prev => ({ ...prev, [domain]: value }));
    };

    const isValid = ministryPriority.length >= 3 && isBudgetValid;

    return (
        <div className="space-y-8 animate-fade-in">
            <div className="text-center space-y-4">
                <h1 className="font-display text-3xl lg:text-4xl tracking-tight">
                    Vorbereitung der <span className="text-german-gold">Verhandlungen</span>
                </h1>
                <p className="text-muted-foreground max-w-2xl mx-auto">
                    Legen Sie Ihre Strategie fest: Welche Ministerien sind unverhandelbar? Wo liegen Ihre politischen Schwerpunkte?
                </p>
            </div>

            <div className="grid lg:grid-cols-2 gap-8">

                {/* LEFT COLUMN: Ministries */}
                <div className="space-y-6">
                    <div className="glass-card p-6 rounded-xl h-full border-t-4 border-party-spd">
                        <h3 className="font-display font-semibold text-xl mb-4 flex items-center gap-2">
                            <span className="w-8 h-8 rounded-full bg-party-spd text-white flex items-center justify-center text-sm">1</span>
                            Ministeriumsprioritäten
                        </h3>
                        <p className="text-sm text-muted-foreground mb-4">
                            Ordnen Sie bis zu 5 Ministerien nach Wichtigkeit. Das oberste Ministerium wird mit höchster Priorität verhandelt.
                        </p>

                        <div className="space-y-3">
                            {ministryPriority.map((m, idx) => (
                                <div key={m} className="flex items-center justify-between p-3 bg-white/5 rounded-lg border border-white/10 group">
                                    <div className="flex items-center gap-3">
                                        <span className="text-xs font-bold text-muted-foreground w-4">{idx + 1}.</span>
                                        <span className="font-medium">{m}</span>
                                    </div>
                                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                        <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => handleMoveMinistry(idx, -1)} disabled={idx === 0}>
                                            <ArrowUp className="w-3 h-3" />
                                        </Button>
                                        <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => handleMoveMinistry(idx, 1)} disabled={idx === ministryPriority.length - 1}>
                                            <ArrowDown className="w-3 h-3" />
                                        </Button>
                                        <Button size="icon" variant="ghost" className="h-6 w-6 text-destructive hover:bg-destructive/10" onClick={() => handleRemoveMinistry(idx)}>
                                            <X className="w-3 h-3" />
                                        </Button>
                                    </div>
                                </div>
                            ))}

                            {ministryPriority.length < 5 && (
                                <div className="mt-4 pt-4 border-t border-white/10">
                                    <p className="text-xs text-muted-foreground mb-2">Verfügbare Ministerien:</p>
                                    <div className="flex flex-wrap gap-2">
                                        {AVAILABLE_MINISTRIES.filter(m => !ministryPriority.includes(m.name)).map(m => (
                                            <button
                                                key={m.name}
                                                onClick={() => handleAddMinistry(m.name)}
                                                className="px-3 py-1 bg-secondary/50 hover:bg-secondary rounded-full text-xs transition-colors"
                                            >
                                                + {m.name}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* RIGHT COLUMN: Policies & Team */}
                <div className="space-y-6">

                    {/* Section 2: Policy Budget */}
                    <div className="glass-card p-6 rounded-xl border-t-4 border-party-spd/80">
                        <div className="flex justify-between items-center mb-4">
                            <h3 className="font-display font-semibold text-xl flex items-center gap-2">
                                <span className="w-8 h-8 rounded-full bg-party-spd/80 text-white flex items-center justify-center text-sm">2</span>
                                Politische Schwerpunkte
                            </h3>
                            <div className={cn("text-xs font-mono font-bold px-2 py-1 rounded", isBudgetValid ? "bg-green-500/20 text-green-400" : "bg-red-500/20 text-red-400")}>
                                {currentBudgetUsage} / {POLICY_BUDGET} Pkt
                            </div>
                        </div>

                        <div className="space-y-5">
                            {POLICY_DOMAINS.map(domain => (
                                <div key={domain} className="space-y-1">
                                    <div className="flex justify-between text-sm">
                                        <span>{domain}</span>
                                        <span className="text-muted-foreground">{policies[domain]}%</span>
                                    </div>
                                    <input
                                        type="range"
                                        min="0" max="100" step="10"
                                        value={policies[domain]}
                                        onChange={(e) => handlePolicyChange(domain, parseInt(e.target.value))}
                                        className="w-full accent-party-spd h-2 bg-secondary rounded-lg appearance-none cursor-pointer"
                                    />
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Section 3: Negotiators */}
                    <div className="glass-card p-6 rounded-xl border-t-4 border-party-spd/60">
                        <h3 className="font-display font-semibold text-xl mb-4 flex items-center gap-2">
                            <span className="w-8 h-8 rounded-full bg-party-spd/60 text-white flex items-center justify-center text-sm">3</span>
                            Verhandlungsführer
                        </h3>

                        <div className="space-y-3">
                            {Object.entries(negotiators).map(([domain, currentId]) => {
                                const politician = MOCK_SPD_POLITICIANS.find(p => p.id === currentId);
                                return (
                                    <div key={domain} className="flex items-center justify-between p-2 rounded-lg bg-secondary/20">
                                        <span className="text-sm font-medium w-24">{domain}</span>
                                        <div className="flex-1 flex items-center gap-2 justify-end">
                                            <div className="text-right">
                                                <div className="text-sm font-bold">{politician?.name}</div>
                                                <div className="text-[10px] text-muted-foreground flex gap-2 justify-end">
                                                    <span>Verhandlung: {politician?.stats.negotiation}</span>
                                                    <span>Flügel: {politician?.wing.genericWing}</span>
                                                </div>
                                            </div>
                                            <div className="w-8 h-8 rounded-full bg-zinc-800 flex items-center justify-center text-xs">
                                                {politician?.name.charAt(0)}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                </div>
            </div>

            <div className="flex justify-between pt-6 border-t border-border">
                <Button variant="ghost" onClick={onBack}>
                    ← Zurück
                </Button>
                <Button
                    variant="default"
                    size="lg"
                    onClick={() => isValid && onStartNegotiation({ ministryPriority, policies, negotiators })}
                    disabled={!isValid}
                    className="group"
                >
                    Verhandlungen starten
                    <ChevronRight className="w-5 h-5 ml-2 group-hover:translate-x-1 transition-transform" />
                </Button>
            </div>
        </div>
    );
};
