"use client";

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ChevronRight, ArrowUp, ArrowDown, X, Check, ChevronsUpDown } from 'lucide-react';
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

    // State 3: Negotiators (Now Adjustable)
    // Default mapping based on roles/skills
    const [negotiators, setNegotiators] = useState<Record<PolicyDomain, string>>({
        'Wirtschaft': 'spd-klingbeil',
        'Klima': 'spd-esken',
        'Soziales': 'spd-heil',
        'Sicherheit': 'spd-scholz',
        'Europa': 'spd-kuhnert'
    });

    // UI State for negotiator selection dropdowns is handled by popovers or just native select for MVP robustness
    // Let's build a custom simplified select UI to match design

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

    const handleNegotiatorChange = (domain: PolicyDomain, newPoliticianId: string) => {
        setNegotiators(prev => {
            const currentAssignments = { ...prev };
            const oldPoliticianId = currentAssignments[domain];

            // Check if the new politician is already assigned elsewhere
            const existingDomain = Object.keys(currentAssignments).find(
                key => currentAssignments[key as PolicyDomain] === newPoliticianId && key !== domain
            ) as PolicyDomain | undefined;

            if (existingDomain) {
                // Swap logic: Place the old politician in the slot that was just vacated
                // (Simple swap ensures we don't have empty slots or duplicates)
                return {
                    ...currentAssignments,
                    [domain]: newPoliticianId,
                    [existingDomain]: oldPoliticianId
                };
            }

            // Standard update if no conflict
            return {
                ...currentAssignments,
                [domain]: newPoliticianId
            };
        });
    };

    const isValid = ministryPriority.length >= 3 && isBudgetValid;

    // Mock Data for Promises & Trust
    const SPD_PROMISES = [
        { id: 1, text: "Mindestlohn auf 15€ erhöhen", priority: 'high' },
        { id: 2, text: "Renten niveau stabilisieren", priority: 'high' },
        { id: 3, text: "400.000 neue Wohnungen pro Jahr", priority: 'medium' },
    ];

    const CDU_PROMISES = [
        { id: 1, text: "Schuldenbremse einhalten", priority: 'high' },
        { id: 2, text: "Bundeswehr stärken (2% Ziel)", priority: 'medium' },
        { id: 3, text: "Steuerentlastung für Unternehmen", priority: 'medium' },
    ];

    const TRUST_SCORE = 65; // "Neutral-Positive"

    return (
        <div className="space-y-12 animate-fade-in pb-20">
            <div className="text-center space-y-4">
                <h1 className="font-display text-4xl lg:text-5xl tracking-tight">
                    <span className="text-german-gold">Strategie</span> festlegen
                </h1>
                <p className="text-muted-foreground max-w-2xl mx-auto text-lg">
                    Definieren Sie Ihre roten Linien und stellen Sie Ihr Verhandlungsteam auf.
                </p>
            </div>

            <div className="grid lg:grid-cols-12 gap-8 items-start">

                {/* LEFT COLUMN: Context (Promises & Trust) */}
                <div className="lg:col-span-3 space-y-6 top-8 sticky">
                    {/* Trust Meter */}
                    <div className="glass-card p-6 rounded-xl border border-white/5 shadow-lg backdrop-blur-md">
                        <h3 className="font-display font-bold text-lg mb-4 text-muted-foreground uppercase tracking-wider text-xs">Beziehung zur Union</h3>
                        <div className="space-y-2">
                            <div className="flex justify-between items-end">
                                <span className={cn("text-2xl font-bold", TRUST_SCORE > 50 ? "text-emerald-400" : "text-amber-400")}>{TRUST_SCORE}/100</span>
                                <span className="text-xs text-muted-foreground">Konstruktiv</span>
                            </div>
                            <div className="h-2 bg-secondary rounded-full overflow-hidden">
                                <div className="h-full bg-gradient-to-r from-red-500 via-amber-500 to-emerald-500" style={{ width: `${TRUST_SCORE}%` }} />
                            </div>
                            <p className="text-xs text-muted-foreground pt-2 leading-relaxed">
                                Eine solide Basis für Verhandlungen, aber erwarten Sie harte Bandagen bei Finanzthemen.
                            </p>
                        </div>
                    </div>

                    {/* Promises */}
                    <div className="glass-card p-6 rounded-xl border border-white/5 shadow-lg backdrop-blur-md">
                        <h3 className="font-display font-bold text-lg mb-4 text-muted-foreground uppercase tracking-wider text-xs">Wahlversprechen</h3>

                        <div className="space-y-6">
                            <div>
                                <h4 className="text-sm font-bold text-party-spd mb-2 flex items-center gap-2">
                                    <div className="w-2 h-2 rounded-full bg-party-spd" /> SPD (Wir)
                                </h4>
                                <ul className="space-y-2">
                                    {SPD_PROMISES.map(p => (
                                        <li key={p.id} className="text-xs bg-white/5 p-2 rounded border border-white/5 flex items-start gap-2">
                                            {p.priority === 'high' && <span className="text-red-400 font-bold">!</span>}
                                            <span className="text-white/80">{p.text}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>

                            <div>
                                <h4 className="text-sm font-bold text-foreground mb-2 flex items-center gap-2">
                                    <div className="w-2 h-2 rounded-full bg-black" /> CDU (Partner)
                                </h4>
                                <ul className="space-y-2">
                                    {CDU_PROMISES.map(p => (
                                        <li key={p.id} className="text-xs bg-white/5 p-2 rounded border border-white/5 flex items-start gap-2">
                                            {p.priority === 'high' && <span className="text-amber-400 font-bold">!</span>}
                                            <span className="text-white/80">{p.text}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        </div>
                    </div>
                </div>

                {/* MIDDLE COLUMN: Ministries (Span 4) */}
                <div className="lg:col-span-4 space-y-6">
                    <div className="glass-card p-6 rounded-2xl h-full border border-white/5 shadow-xl backdrop-blur-md relative overflow-hidden group hover:shadow-2xl transition-all duration-500">
                        <div className="absolute top-0 right-0 w-64 h-64 bg-party-spd/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 group-hover:bg-party-spd/10 transition-colors duration-700 pointer-events-none" />

                        <div className="relative">
                            <h3 className="font-display font-bold text-2xl mb-2 flex items-center gap-3">
                                <span className="w-8 h-8 rounded-lg bg-party-spd text-white flex items-center justify-center text-sm font-bold shadow-lg shadow-party-spd/20">1</span>
                                Ministerien
                            </h3>
                            <p className="text-sm text-muted-foreground mb-6 leading-relaxed">
                                Priorisieren Sie bis zu 5 Ressorts. Das oberste Ministerium gilt als unverhandelbar.
                            </p>

                            <div className="space-y-3">
                                {ministryPriority.map((m, idx) => (
                                    <div key={m} className={cn(
                                        "flex items-center justify-between p-4 rounded-xl border transition-all duration-300 group/item",
                                        idx === 0 ? "bg-party-spd/10 border-party-spd/30 shadow-inner" : "bg-secondary/30 border-white/5 hover:bg-secondary/50"
                                    )}>
                                        <div className="flex items-center gap-4">
                                            <span className={cn(
                                                "text-sm font-bold w-6 h-6 flex items-center justify-center rounded-full",
                                                idx === 0 ? "bg-party-spd text-white" : "text-muted-foreground bg-black/20"
                                            )}>{idx + 1}</span>
                                            <span className={cn("font-medium", idx === 0 && "text-foreground font-bold")}>{m}</span>
                                        </div>
                                        <div className="flex gap-1 opacity-0 group-hover/item:opacity-100 transition-opacity">
                                            <Button size="icon" variant="ghost" className="h-8 w-8 hover:bg-white/10 rounded-full" onClick={() => handleMoveMinistry(idx, -1)} disabled={idx === 0}>
                                                <ArrowUp className="w-4 h-4" />
                                            </Button>
                                            <Button size="icon" variant="ghost" className="h-8 w-8 hover:bg-white/10 rounded-full" onClick={() => handleMoveMinistry(idx, 1)} disabled={idx === ministryPriority.length - 1}>
                                                <ArrowDown className="w-4 h-4" />
                                            </Button>
                                            <Button size="icon" variant="ghost" className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-full" onClick={() => handleRemoveMinistry(idx)}>
                                                <X className="w-4 h-4" />
                                            </Button>
                                        </div>
                                    </div>
                                ))}

                                {ministryPriority.length < 5 && (
                                    <div className="mt-6 pt-6 border-t border-white/5 border-dashed">
                                        <p className="text-xs font-medium text-muted-foreground mb-3 tracking-wide uppercase">Hinzufügen</p>
                                        <div className="flex flex-wrap gap-2">
                                            {AVAILABLE_MINISTRIES.filter(m => !ministryPriority.includes(m.name)).map(m => (
                                                <button
                                                    key={m.name}
                                                    onClick={() => handleAddMinistry(m.name)}
                                                    className="px-3 py-1.5 bg-secondary/30 hover:bg-party-spd/20 hover:text-party-spd border border-white/5 hover:border-party-spd/30 rounded-lg text-xs transition-all duration-200"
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
                </div>

                {/* RIGHT COLUMN: Policies & Team (Span 5) */}
                <div className="lg:col-span-5 space-y-6">

                    {/* Section 2: Policy Budget */}
                    <div className="glass-card p-6 rounded-2xl border border-white/5 shadow-xl backdrop-blur-md relative overflow-hidden group hover:shadow-2xl transition-all duration-500">
                        <div className="absolute top-0 right-0 w-64 h-64 bg-german-gold/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 group-hover:bg-german-gold/10 transition-colors duration-700 pointer-events-none" />

                        <div className="relative">
                            <div className="flex justify-between items-start mb-6">
                                <div>
                                    <h3 className="font-display font-bold text-2xl mb-2 flex items-center gap-3">
                                        <span className="w-8 h-8 rounded-lg bg-german-gold text-white flex items-center justify-center text-sm font-bold shadow-lg shadow-german-gold/20">2</span>
                                        Schwerpunkte
                                    </h3>
                                    <p className="text-sm text-muted-foreground">Verteilen Sie Ihr politisches Kapital.</p>
                                </div>
                                <div className={cn(
                                    "text-sm font-mono font-bold px-3 py-1.5 rounded-lg border transition-colors",
                                    isBudgetValid
                                        ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                                        : "bg-red-500/10 text-red-400 border-red-500/20 animate-pulse"
                                )}>
                                    {currentBudgetUsage} / {POLICY_BUDGET}
                                </div>
                            </div>

                            <div className="space-y-4">
                                {POLICY_DOMAINS.map(domain => (
                                    <div key={domain} className="space-y-2">
                                        <div className="flex justify-between text-sm items-end">
                                            <span className="font-medium">{domain}</span>
                                            <span className="text-muted-foreground font-mono text-xs">{policies[domain]}</span>
                                        </div>
                                        <div className="relative h-2 bg-secondary/50 rounded-full overflow-hidden">
                                            <div
                                                className="absolute top-0 left-0 h-full bg-german-gold transition-all duration-300 rounded-full shadow-[0_0_10px_rgba(255,204,0,0.3)]"
                                                style={{ width: `${policies[domain]}%` }}
                                            />
                                            <input
                                                type="range"
                                                min="0" max="100" step="10"
                                                value={policies[domain]}
                                                onChange={(e) => handlePolicyChange(domain, parseInt(e.target.value))}
                                                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                                            />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Section 3: Negotiators */}
                    <div className="glass-card p-6 rounded-2xl border border-white/5 shadow-xl backdrop-blur-md relative overflow-hidden group hover:shadow-2xl transition-all duration-500">
                        <div className="absolute top-0 right-0 w-64 h-64 bg-zinc-900/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 group-hover:bg-zinc-900/10 transition-colors duration-700 pointer-events-none" />

                        <div className="relative">
                            <h3 className="font-display font-bold text-2xl mb-6 flex items-center gap-3">
                                <span className="w-8 h-8 rounded-lg bg-zinc-900 text-white flex items-center justify-center text-sm font-bold shadow-lg shadow-zinc-900/20">3</span>
                                Team
                            </h3>

                            <div className="grid gap-3">
                                {Object.entries(negotiators).map(([domain, currentId]) => {
                                    const politician = MOCK_SPD_POLITICIANS.find(p => p.id === currentId);

                                    return (
                                        <div key={domain} className="flex items-center justify-between p-2 rounded-xl bg-white/5 border border-white/5 hover:border-white/10 transition-all">
                                            <div className="flex items-center gap-3">
                                                <div className="w-8 h-8 rounded-full bg-zinc-800 flex items-center justify-center text-xs font-bold border border-white/10 shadow-sm relative overflow-hidden text-white">
                                                    <span className="z-10">{politician?.name.charAt(0)}</span>
                                                    <div className="absolute inset-0 bg-gradient-to-br from-white/5 to-transparent" />
                                                </div>
                                                <div className="min-w-0">
                                                    <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-0.5">{domain}</div>

                                                    <div className="relative group/select">
                                                        <select
                                                            className="appearance-none bg-transparent font-medium text-sm text-foreground pr-6 cursor-pointer outline-none hover:text-primary transition-colors py-0 w-full truncate"
                                                            value={currentId}
                                                            onChange={(e) => handleNegotiatorChange(domain as PolicyDomain, e.target.value)}
                                                        >
                                                            {MOCK_SPD_POLITICIANS.map(p => (
                                                                <option key={p.id} value={p.id} className="bg-zinc-900 text-foreground">
                                                                    {p.name}
                                                                </option>
                                                            ))}
                                                        </select>
                                                        <ChevronsUpDown className="w-3 h-3 text-muted-foreground absolute right-0 top-1/2 -translate-y-1/2 pointer-events-none" />
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>

                </div>
            </div>

            <div className="fixed bottom-0 left-0 right-0 p-6 bg-background/80 backdrop-blur-xl border-t border-white/10 z-50">
                <div className="max-w-7xl mx-auto flex justify-between items-center">
                    <Button variant="ghost" onClick={onBack} className="text-muted-foreground hover:text-foreground">
                        ← Zurück
                    </Button>
                    <div className="flex items-center gap-4">
                        {!isValid && (
                            <span className="text-xs text-destructive hidden lg:inline-block">
                                {!isBudgetValid ? "Budget überschritten" : "Mindestens 3 Ministerien wählen"}
                            </span>
                        )}
                        <Button
                            variant="default"
                            size="lg"
                            onClick={() => isValid && onStartNegotiation({ ministryPriority, policies, negotiators })}
                            disabled={!isValid}
                            className="group shadow-lg shadow-primary/20"
                        >
                            Verhandlungen starten
                            <ChevronRight className="w-5 h-5 ml-2 group-hover:translate-x-1 transition-transform" />
                        </Button>
                    </div>
                </div>
            </div>
        </div>
    );
};

