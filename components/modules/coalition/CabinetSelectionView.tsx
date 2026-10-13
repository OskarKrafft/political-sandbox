"use client";

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ChevronRight, Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { PoliticianProfile } from '@/lib/types/static-data';
import type { Ministry } from '@/lib/types/enums';
import { SPD_POLITICIANS } from '@/lib/game-data/politicians';
import { calculateCabinetChemistry } from '@/lib/game-engine/modules/CoalitionLogic';

interface CabinetSelectionViewProps {
    obtainedMinistries: Ministry[];
    onFormCabinet: (assignments: Record<Ministry, string>, chemistry: number) => void;
    onBack: () => void;
}

export const CabinetSelectionView = ({ obtainedMinistries, onFormCabinet, onBack }: CabinetSelectionViewProps) => {
    const [assignments, setAssignments] = useState<Record<Ministry, string>>({} as Record<Ministry, string>);

    const handleAssign = (ministry: Ministry, politicianId: string) => {
        // If politician is already assigned elsewhere, unassign them there
        const newAssignments = { ...assignments };
        Object.keys(newAssignments).forEach(m => {
            if (newAssignments[m as Ministry] === politicianId) {
                delete newAssignments[m as Ministry];
            }
        });
        newAssignments[ministry] = politicianId;
        setAssignments(newAssignments);
    };

    // Calculate Chemistry Live
    const currentCabinet = Object.values(assignments)
        .map(id => SPD_POLITICIANS.find((p: PoliticianProfile) => p.id === id))
        .filter((p): p is PoliticianProfile => !!p);

    const chemistry = Math.round(calculateCabinetChemistry(currentCabinet));

    const isComplete = obtainedMinistries.every(m => assignments[m]);

    return (
        <div className="space-y-8 animate-fade-in">
            <div className="text-center space-y-4">
                <h1 className="font-display text-3xl lg:text-4xl tracking-tight">
                    Das neue <span className="text-german-gold">Kabinett</span>
                </h1>
                <p className="text-muted-foreground max-w-2xl mx-auto">
                    Besetzen Sie Ihre Ministerien mit Köpfen der SPD. Die Auswahl prägt noch nicht das Regieren: Einzelne Ministerinnen und Minister wirken in dieser Version nicht auf die Welt.
                </p>
            </div>

            <div className="grid lg:grid-cols-3 gap-8">
                {/* LEFT: Ministry List */}
                <div className="lg:col-span-2 space-y-6">
                    {obtainedMinistries.map(ministry => (
                        <div key={ministry} role="group" aria-label={ministry} className="glass-card p-6 rounded-xl border border-white/10">
                            <h3 className="font-display font-semibold text-lg mb-4 flex items-center gap-2">
                                <span className="text-party-spd">🏛</span> {ministry}
                            </h3>

                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                                {SPD_POLITICIANS.map((politician: PoliticianProfile) => {
                                    const isSelected = assignments[ministry] === politician.id;
                                    const isAssignedElsewhere = Object.values(assignments).includes(politician.id) && !isSelected;

                                    return (
                                        <button
                                            key={politician.id}
                                            onClick={() => !isAssignedElsewhere && handleAssign(ministry, politician.id)}
                                            disabled={isAssignedElsewhere}
                                            aria-pressed={isSelected}
                                            className={cn(
                                                "relative p-3 rounded-lg border text-left transition-all",
                                                isSelected
                                                    ? "bg-party-spd/20 border-party-spd ring-1 ring-party-spd"
                                                    : isAssignedElsewhere
                                                        ? "opacity-40 cursor-not-allowed bg-muted"
                                                        : "bg-secondary/20 border-white/5 hover:bg-secondary/40"
                                            )}
                                        >
                                            <div className="flex items-center gap-3 mb-2">
                                                <div className="w-8 h-8 rounded-full bg-zinc-800 flex items-center justify-center text-xs font-bold text-white shrink-0">
                                                    {politician.name.charAt(0)}
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="font-bold text-sm truncate">{politician.name}</p>
                                                    <p className="text-[10px] text-muted-foreground truncate">{politician.role}</p>
                                                </div>
                                            </div>

                                            <div className="text-[10px] text-muted-foreground">
                                                {politician.strengths.slice(0, 2).join(', ')}
                                            </div>

                                            {isSelected && (
                                                <div className="absolute top-2 right-2 text-party-spd">
                                                    <Check className="w-4 h-4" />
                                                </div>
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    ))}
                </div>

                {/* RIGHT: Cabinet Stats */}
                <div className="space-y-6">
                    <div className="glass-card p-6 rounded-xl sticky top-8 border-t-4 border-party-spd">
                        <h3 className="font-display font-semibold text-xl mb-6">Regierungs-Check</h3>

                        <div className="space-y-6">
                            <div>
                                <div className="flex justify-between mb-2">
                                    <span className="text-sm font-medium">Kabinettschemie (Vorschau)</span>
                                    <span className={cn("font-bold", chemistry > 75 ? "text-green-400" : chemistry < 50 ? "text-red-400" : "text-yellow-400")}>
                                        {chemistry}%
                                    </span>
                                </div>
                                <div className="h-2 bg-secondary rounded-full overflow-hidden">
                                    <div
                                        className={cn("h-full transition-all duration-500", chemistry > 75 ? "bg-green-500" : chemistry < 50 ? "bg-red-500" : "bg-yellow-500")}
                                        style={{ width: `${chemistry}%` }}
                                    />
                                </div>
                                <p className="text-xs text-muted-foreground mt-2">
                                    Vorschau: Die Chemie zeigt die Mischung der Parteiflügel. Sie wirkt in dieser Version noch nicht auf das Spiel.
                                </p>
                            </div>

                            <div className="space-y-2 pt-4 border-t border-white/10">
                                <p className="text-sm font-medium mb-2">Gewählte Minister:</p>
                                {currentCabinet.length === 0 && <p className="text-xs text-muted-foreground italic">Noch niemand gewählt</p>}
                                {currentCabinet.map(p => (
                                    <div key={p.id} className="flex justify-between text-xs">
                                        <span>{p.name}</span>
                                        <span className="text-muted-foreground">{p.role}</span>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="pt-8 mt-4 space-y-3">
                            <Button
                                variant="default"
                                size="lg"
                                className="w-full group"
                                disabled={!isComplete}
                                onClick={() => onFormCabinet(assignments, chemistry)}
                            >
                                Regierung vereidigen
                                <ChevronRight className="w-5 h-5 ml-2 group-hover:translate-x-1 transition-transform" />
                            </Button>
                            <Button variant="ghost" className="w-full" onClick={onBack}>
                                ← Zurück zum Koalitionsvertrag
                            </Button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
