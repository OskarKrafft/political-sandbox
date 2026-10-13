"use client";

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ChevronRight, ArrowUp, ArrowDown, X, ChevronsUpDown } from 'lucide-react';
import type { NegotiationPrepData } from '@/lib/types/negotiation';
import type { PoliticianProfile } from '@/lib/types/static-data';
import type { Ministry, PolicyCluster } from '@/lib/types/enums';
import { POLICY_CLUSTER_DISPLAY_NAMES } from '@/lib/types/enums';
import { INITIAL_SPD_PROMISES, INITIAL_CDU_PROMISES } from '@/lib/game-data/campaign-promises';
import { SPD_POLITICIANS } from '@/lib/game-data/politicians';
import { cn } from '@/lib/utils';
import { DEFAULT_MANDATE, OFFICES } from '@/lib/game-data/scenario-2025/negotiation';
import { negotiationContext, partyName } from '@/lib/game-engine/negotiation';

// Constants
const POLICY_BUDGET = 350;
const POLICY_CLUSTERS: PolicyCluster[] = [
    'wirtschaft_arbeit_finanzen',
    'klima_umwelt_infrastruktur',
    'staat_gesellschaft_recht',
    'bildung_zukunft_innovation',
    'aussen_europa_verteidigung',
];

const AVAILABLE_MINISTRIES = OFFICES;

interface NegotiationPrepViewProps {
    onStartNegotiation: (data: NegotiationPrepData) => void;
    onBack: () => void;
}

export const NegotiationPrepView = ({ onStartNegotiation, onBack }: NegotiationPrepViewProps) => {
    // State 1: Ministry Priorities (Simple Array for Ordering)
    const [ministryPriority, setMinistryPriority] = useState<Ministry[]>(DEFAULT_MANDATE.ministryPriority);

    // State 2: Policy Sliders & Guidelines [UPDATED]
    const [policies, setPolicies] = useState<Record<PolicyCluster, { value: number; guideline: string }>>(() => Object.fromEntries(
        POLICY_CLUSTERS.map(cluster => [cluster, { value: DEFAULT_MANDATE.clusterPositions[cluster].ambition, guideline: '' }]),
    ) as Record<PolicyCluster, { value: number; guideline: string }>);

    // State 4: General Strategy [NEW]
    const [generalStrategy, setGeneralStrategy] = useState('');

    // Negotiating line: mandate against the members' judgement
    const [stance, setStance] = useState(DEFAULT_MANDATE.stance);

    // State 3: Negotiators 
    const [negotiators, setNegotiators] = useState<Record<PolicyCluster, string>>(DEFAULT_MANDATE.leadNegotiators);

    // Derived State: Policy Budget
    const currentBudgetUsage = Object.values(policies).reduce((a, b) => a + b.value, 0);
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

    const handlePolicyChange = (domain: PolicyCluster, value: number) => {
        const diff = value - policies[domain].value;
        if (currentBudgetUsage + diff > POLICY_BUDGET && diff > 0) return;
        setPolicies(prev => ({ ...prev, [domain]: { ...prev[domain], value } }));
    };

    const handleGuidelineChange = (domain: PolicyCluster, text: string) => {
        setPolicies(prev => ({ ...prev, [domain]: { ...prev[domain], guideline: text } }));
    };

    const handleNegotiatorChange = (domain: PolicyCluster, newPoliticianId: string) => {
        setNegotiators(prev => {
            const currentAssignments = { ...prev };
            const oldPoliticianId = currentAssignments[domain];
            const existingDomain = Object.keys(currentAssignments).find(
                key => currentAssignments[key as PolicyCluster] === newPoliticianId && key !== domain
            ) as PolicyCluster | undefined;

            if (existingDomain) {
                return {
                    ...currentAssignments,
                    [domain]: newPoliticianId,
                    [existingDomain]: oldPoliticianId
                };
            }
            return {
                ...currentAssignments,
                [domain]: newPoliticianId
            };
        });
    };

    const isValid = ministryPriority.length >= 3 && isBudgetValid;

    // Use Centralized Data
    const SPD_PROMISES = INITIAL_SPD_PROMISES;
    const CDU_PROMISES = INITIAL_CDU_PROMISES;

    const situation = negotiationContext(null);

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
                    {/* Bargaining situation, from the scenario's actors */}
                    <BargainingSituation ctx={situation} />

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
                                        <li key={p.id} className="text-xs bg-secondary/10 p-2 rounded border border-border/50 flex items-start gap-2">
                                            {p.priority === 'high' && <span className="text-red-500 font-bold">!</span>}
                                            <span className="text-foreground">{p.text}</span>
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
                                        <li key={p.id} className="text-xs bg-secondary/10 p-2 rounded border border-border/50 flex items-start gap-2">
                                            {p.priority === 'high' && <span className="text-amber-500 font-bold">!</span>}
                                            <span className="text-foreground">{p.text}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        </div>
                    </div>
                </div>

                {/* MIDDLE COLUMN: Ministries & Strategy (Span 4) */}
                <div className="lg:col-span-4 space-y-6">
                    {/* General Strategy [NEW] */}
                    <div className="glass-card p-6 rounded-2xl border border-white/5 shadow-xl backdrop-blur-md">
                        <h3 className="font-display font-bold text-2xl mb-2 flex items-center gap-3">
                            <span className="w-8 h-8 rounded-lg bg-white/10 text-white flex items-center justify-center text-sm font-bold shadow-lg">1</span>
                            Gesamtstrategie
                        </h3>
                        <p className="text-sm text-muted-foreground mb-4">Ihre übergeordnete Vision für diese Koalition.</p>
                        <textarea
                            aria-label="Übergeordnete Strategie"
                            className="w-full bg-secondary/20 border border-white/5 rounded-xl p-3 text-sm min-h-[100px] outline-none focus:ring-1 focus:ring-german-gold/50"
                            placeholder="z.B. Sozialen Fortschritt sichern, aber keine neuen Schulden..."
                            value={generalStrategy}
                            onChange={(e) => setGeneralStrategy(e.target.value)}
                        />
                    </div>

                    <NegotiatingLine value={stance} onChange={setStance} />


                    <div className="glass-card p-6 rounded-2xl border border-white/5 shadow-xl backdrop-blur-md relative overflow-hidden group hover:shadow-2xl transition-all duration-500">
                        <div className="absolute top-0 right-0 w-64 h-64 bg-party-spd/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 group-hover:bg-party-spd/10 transition-colors duration-700 pointer-events-none" />

                        <div className="relative">
                            <h3 className="font-display font-bold text-2xl mb-2 flex items-center gap-3">
                                <span className="w-8 h-8 rounded-lg bg-party-spd text-white flex items-center justify-center text-sm font-bold shadow-lg shadow-party-spd/20">2</span>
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
                                        <div className="flex gap-1 opacity-0 group-hover/item:opacity-100 group-focus-within/item:opacity-100 transition-opacity">
                                            <Button size="icon" variant="ghost" aria-label={`${m} höher priorisieren`} className="h-8 w-8 hover:bg-white/10 rounded-full" onClick={() => handleMoveMinistry(idx, -1)} disabled={idx === 0}>
                                                <ArrowUp className="w-4 h-4" />
                                            </Button>
                                            <Button size="icon" variant="ghost" aria-label={`${m} niedriger priorisieren`} className="h-8 w-8 hover:bg-white/10 rounded-full" onClick={() => handleMoveMinistry(idx, 1)} disabled={idx === ministryPriority.length - 1}>
                                                <ArrowDown className="w-4 h-4" />
                                            </Button>
                                            <Button size="icon" variant="ghost" aria-label={`${m} entfernen`} className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-full" onClick={() => handleRemoveMinistry(idx)}>
                                                <X className="w-4 h-4" />
                                            </Button>
                                        </div>
                                    </div>
                                ))}

                                {ministryPriority.length < 5 && (
                                    <div className="mt-6 pt-6 border-t border-white/5 border-dashed">
                                        <p className="text-xs font-medium text-muted-foreground mb-3 tracking-wide uppercase">Hinzufügen</p>
                                        <div className="flex flex-wrap gap-2">
                                            {AVAILABLE_MINISTRIES.filter(m => !ministryPriority.includes(m.ministry)).map(m => (
                                                <button
                                                    key={m.ministry}
                                                    onClick={() => handleAddMinistry(m.ministry)}
                                                    className="px-3 py-1.5 bg-secondary/30 hover:bg-party-spd/20 hover:text-party-spd border border-white/5 hover:border-party-spd/30 rounded-lg text-xs transition-all duration-200"
                                                >
                                                    + {m.ministry}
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

                    {/* Section 3: Policy Budget & Guidelines */}
                    <div className="glass-card p-6 rounded-2xl border border-white/5 shadow-xl backdrop-blur-md relative overflow-hidden group hover:shadow-2xl transition-all duration-500">
                        <div className="absolute top-0 right-0 w-64 h-64 bg-german-gold/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 group-hover:bg-german-gold/10 transition-colors duration-700 pointer-events-none" />

                        <div className="relative">
                            <div className="flex justify-between items-start mb-6">
                                <div>
                                    <h3 className="font-display font-bold text-2xl mb-2 flex items-center gap-3">
                                        <span className="w-8 h-8 rounded-lg bg-german-gold text-white flex items-center justify-center text-sm font-bold shadow-lg shadow-german-gold/20">3</span>
                                        Schwerpunkte & Guidelines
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

                            <div className="space-y-6">
                                {POLICY_CLUSTERS.map(domain => (
                                    <div key={domain} className="space-y-2 p-3 bg-secondary/10 rounded-xl border border-white/5">
                                        <div className="flex justify-between text-sm items-end mb-1">
                                            <span className="font-bold text-foreground">{POLICY_CLUSTER_DISPLAY_NAMES[domain]}</span>
                                            <span className="text-muted-foreground font-mono text-xs">{policies[domain].value}</span>
                                        </div>
                                        {/* Slider */}
                                        <div className="relative h-2 bg-secondary/50 rounded-full overflow-hidden mb-3">
                                            <div
                                                className="absolute top-0 left-0 h-full bg-german-gold transition-all duration-300 rounded-full shadow-[0_0_10px_rgba(255,204,0,0.3)]"
                                                style={{ width: `${policies[domain].value}%` }}
                                            />
                                            <input
                                                type="range"
                                                aria-label={POLICY_CLUSTER_DISPLAY_NAMES[domain]}
                                                min="0" max="100" step="10"
                                                value={policies[domain].value}
                                                onChange={(e) => handlePolicyChange(domain, parseInt(e.target.value))}
                                                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                                            />
                                        </div>
                                        {/* Guideline Input */}
                                        <input
                                            type="text"
                                            aria-label={`Leitlinie: ${POLICY_CLUSTER_DISPLAY_NAMES[domain]}`}
                                            placeholder={`Spezifische Anweisung für ${POLICY_CLUSTER_DISPLAY_NAMES[domain]}... (z.B. "Kein Limit")`}
                                            className="w-full bg-black/20 border border-white/5 rounded-lg px-3 py-2 text-xs text-secondary-foreground placeholder:text-muted-foreground/50 outline-none focus:border-german-gold/50 transition-colors"
                                            value={policies[domain].guideline}
                                            onChange={(e) => handleGuidelineChange(domain, e.target.value)}
                                        />
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Section 4: Negotiators */}
                    <div className="glass-card p-6 rounded-2xl border border-white/5 shadow-xl backdrop-blur-md relative overflow-hidden group hover:shadow-2xl transition-all duration-500">
                        <div className="absolute top-0 right-0 w-64 h-64 bg-zinc-900/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 group-hover:bg-zinc-900/10 transition-colors duration-700 pointer-events-none" />

                        <div className="relative">
                            <h3 className="font-display font-bold text-2xl mb-6 flex items-center gap-3">
                                <span className="w-8 h-8 rounded-lg bg-zinc-900 text-white flex items-center justify-center text-sm font-bold shadow-lg shadow-zinc-900/20">4</span>
                                Team
                            </h3>

                            <div className="grid gap-3">
                                {Object.entries(negotiators).map(([domain, currentId]) => {
                                    const politician = SPD_POLITICIANS.find((p: PoliticianProfile) => p.id === currentId);

                                    return (
                                        <div key={domain} className="flex items-center justify-between p-2 rounded-xl bg-white/5 border border-white/5 hover:border-white/10 transition-all">
                                            <div className="flex items-center gap-3">
                                                <div className="w-8 h-8 rounded-full bg-zinc-800 flex items-center justify-center text-xs font-bold border border-white/10 shadow-sm relative overflow-hidden text-white">
                                                    <span className="z-10">{politician?.name.charAt(0)}</span>
                                                    <div className="absolute inset-0 bg-gradient-to-br from-white/5 to-transparent" />
                                                </div>
                                                <div className="min-w-0">
                                                    <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-0.5">{POLICY_CLUSTER_DISPLAY_NAMES[domain as PolicyCluster]}</div>

                                                    <div className="relative group/select">
                                                        <select
                                                            aria-label={`Verhandlungsführung: ${POLICY_CLUSTER_DISPLAY_NAMES[domain as PolicyCluster]}`}
                                                            className="appearance-none bg-transparent font-medium text-sm text-foreground pr-6 cursor-pointer outline-none hover:text-primary transition-colors py-0 w-full truncate"
                                                            value={currentId}
                                                            onChange={(e) => handleNegotiatorChange(domain as PolicyCluster, e.target.value)}
                                                        >
                                                            {SPD_POLITICIANS.map((p: PoliticianProfile) => (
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

            <div className="fixed bottom-0 left-0 right-0 px-4 py-3 sm:p-6 bg-background/80 backdrop-blur-xl border-t border-white/10 z-50">
                <div className="max-w-7xl mx-auto flex justify-between items-center gap-3">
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
                            onClick={() => isValid && onStartNegotiation({
                                ministryPriority,
                                clusterPositions: Object.fromEntries(
                                    POLICY_CLUSTERS.map(c => [c, { ambition: policies[c].value, guideline: policies[c].guideline }])
                                ) as Record<PolicyCluster, { ambition: number; guideline: string }>,
                                leadNegotiators: negotiators,
                                generalStrategy,
                                stance,
                            })}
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

const NEGOTIATING_LINES = [
    { value: 0, label: 'Mandat durchsetzen', hint: 'Die Delegation holt das Maximum für Ihre Prioritäten heraus, auch wenn die Basis murrt.' },
    { value: 50, label: 'Ausgewogen', hint: 'Die Delegation wägt Ihre Prioritäten gegen die Zustimmung der Flügel ab.' },
    { value: 100, label: 'Basis mitnehmen', hint: 'Die Delegation achtet vor allem darauf, dass die Flügel den Vertrag mittragen, auch auf Kosten Ihrer Prioritäten.' },
];

/** How hard the delegation pushes the mandate against what the members will accept. */
function NegotiatingLine({ value, onChange }: { value: number; onChange: (value: number) => void }) {
    const current = NEGOTIATING_LINES.find(line => line.value === value) ?? NEGOTIATING_LINES[1];
    return (
        <div className="glass-card p-6 rounded-2xl border border-white/5 shadow-xl backdrop-blur-md">
            <h3 className="font-display font-bold text-lg mb-1" id="negotiating-line">Verhandlungslinie</h3>
            <p className="text-sm text-muted-foreground mb-4">Steuert Ihre Delegation im Schnellmodus und den „Wert für Ihr Mandat“, wenn Sie selbst verhandeln. Sie wirkt dort, wo Ihr Mandat und die Flügel Verschiedenes wollen.</p>
            <div role="radiogroup" aria-labelledby="negotiating-line" className="grid grid-cols-3 gap-2">
                {NEGOTIATING_LINES.map(line => (
                    <button
                        key={line.value}
                        type="button"
                        role="radio"
                        aria-checked={line.value === current.value}
                        onClick={() => onChange(line.value)}
                        className={cn('rounded-lg border px-2 py-2 text-xs font-medium transition-colors',
                            line.value === current.value ? 'border-party-spd bg-party-spd text-white' : 'border-white/10 bg-secondary/30 text-muted-foreground hover:text-foreground')}
                    >
                        {line.label}
                    </button>
                ))}
            </div>
            <p className="text-xs text-muted-foreground mt-3 leading-relaxed">{current.hint}</p>
        </div>
    );
}

/** What the delegation is up against: seats, the partner's priorities and red lines, the member vote. */
function BargainingSituation({ ctx }: { ctx: ReturnType<typeof negotiationContext> }) {
    const partner = ctx.scenario.actors.find(actor => actor.id === ctx.partner)!;
    const salience = partner.preferences.salience;
    const priorities = [...ctx.scenario.issues].sort((a, b) => salience[b.id] - salience[a.id]).slice(0, 3);
    const { seats, memberVote } = ctx.scenario.params;
    return (
        <div className="glass-card p-6 rounded-xl border border-white/5 shadow-lg backdrop-blur-md space-y-4" role="region" aria-label="Verhandlungslage">
            <h3 className="font-display font-bold text-muted-foreground uppercase tracking-wider text-xs">Verhandlungslage</h3>
            <div className="text-sm">
                <p><strong>{seats[ctx.player]}</strong> SPD-Sitze, <strong>{seats[ctx.partner]}</strong> der Union.</p>
                <p className="text-muted-foreground">Verhandlungsgewicht der SPD: {Math.round(ctx.weights.player * 100)} %. Ein fairer Kompromiss teilt Ämter und Kurs ungefähr in diesem Verhältnis.</p>
            </div>
            <div className="text-sm">
                <p className="font-semibold">Wichtig für die {partyName(ctx, ctx.partner)}</p>
                <ul className="list-disc pl-4 text-muted-foreground">
                    {priorities.map(issue => <li key={issue.id}>{issue.label}</li>)}
                </ul>
            </div>
            <div className="text-sm">
                <p className="font-semibold">Rote Linien der Union</p>
                <ul className="list-disc pl-4 text-muted-foreground">
                    {(partner.redLines ?? []).map(line => <li key={line.label}>{line.label}</li>)}
                </ul>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
                Der Vertrag braucht eine Mehrheit im SPD-Mitgliedervotum ({memberVote.source}). Die Union kennt diese Hürde.
                Ressort-Prioritäten und Schwerpunkte bestimmen Ihr Mandat; Leitlinien, Strategie und Team wertet erst der Spielleiter aus (Meilenstein 3).
            </p>
        </div>
    );
}
