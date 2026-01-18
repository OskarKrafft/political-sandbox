"use client";

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { NegotiationPrepData, CoalitionAgreement } from '@/lib/game-engine/modules/CoalitionTypes';
import { ChevronRight, MessageSquare, BrainCircuit, CheckCircle2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface NegotiationViewProps {
    prepData: NegotiationPrepData;
    onNegotiationComplete: (agreement: CoalitionAgreement) => void;
    onBack: () => void;
}

export const NegotiationView = ({ prepData, onNegotiationComplete, onBack }: NegotiationViewProps) => {
    const [round, setRound] = useState(1);
    const [messages, setMessages] = useState<{ role: 'ai' | 'player', content: string }[]>([]);
    const [isThinking, setIsThinking] = useState(false);
    const [options, setOptions] = useState<{ text: string; impact: string }[]>([]);

    // Helper to generate options based on round and data
    const generateOptions = (currentRound: number) => {
        const topMinistry = prepData.ministryPriority[0] || "Arbeit & Soziales";
        const secondaryMinistry = prepData.ministryPriority[1] || "Umwelt";

        if (currentRound === 1) {
            return [
                {
                    text: `Wir bestehen auf dem ${topMinistry}, bieten aber Kompromisse beim Budget an.`,
                    impact: "Sichert Ministerium, kostet Budget"
                },
                {
                    text: `Das ${topMinistry} ist unverhandelbar. Wir können dafür bei der ${secondaryMinistry} flexibel sein.`,
                    impact: "Harte Linie, erhöht Spannung"
                }
            ];
        } else if (currentRound === 2) {
            const highPriorityPolicy = Object.entries(prepData.policies).reduce((a, b) => a[1] > b[1] ? a : b)[0];
            return [
                {
                    text: `Beim Thema ${highPriorityPolicy} können wir unsere Forderungen leicht abschwächen, wenn wir dafür Investitionen sichern.`,
                    impact: "Moderater Kompromiss"
                },
                {
                    text: `Keine Abstriche bei ${highPriorityPolicy}. Das ist unser Markenkern.`,
                    impact: "Risiko des Scheiterns steigt"
                }
            ];
        }
        return [];
    };

    // Initial AI Greeting
    useEffect(() => {
        setIsThinking(true);
        setTimeout(() => {
            const topMinistry = prepData.ministryPriority[0] || "Arbeit & Soziales";

            setMessages([
                {
                    role: 'ai',
                    content: `Willkommen. Wir haben Ihre Forderung nach dem ${topMinistry} geprüft. Das ist ein schmerzhafter Punkt für die Union. Was bieten Sie im Gegenzug an?`
                }
            ]);
            setOptions(generateOptions(1));
            setIsThinking(false);
        }, 1500);
    }, []); // Run on mount

    const handleOptionSelect = (optionText: string) => {
        setMessages(prev => [...prev, { role: 'player', content: optionText }]);
        setOptions([]); // Hide options during think time
        setIsThinking(true);

        const nextRound = round + 1;

        // Simulate AI response
        setTimeout(() => {
            setIsThinking(false);

            if (nextRound === 2) {
                setMessages(prev => [...prev, { role: 'ai', content: "Wir nehmen das zur Kenntnis. Nun zum nächsten Punkt: Ihre Ausgabenwünsche sprengen den Rahmen. Wo können wir kürzen?" }]);
                setRound(2);
                setOptions(generateOptions(2));
            } else {
                setMessages(prev => [...prev, { role: 'ai', content: "Gut, wir haben eine Basis. Lassen Sie uns die Details im Koalitionsvertrag festhalten." }]);
                setRound(3); // Finished
            }
        }, 2000);
    };

    return (
        <div className="space-y-8 animate-fade-in max-w-4xl mx-auto pb-20">
            <div className="text-center space-y-2">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-bold uppercase tracking-wider mb-2">
                    <BrainCircuit className="w-3 h-3" />
                    AI Verhandlungsmodus
                </div>
                <h1 className="font-display text-3xl font-bold">Koalitionsverhandlungen</h1>
                <p className="text-muted-foreground">Runde {round} von 3</p>
            </div>

            <div className="glass-card min-h-[500px] flex flex-col p-6 rounded-2xl border border-white/5 relative overflow-hidden shadow-2xl">
                <div className="flex-1 space-y-6 overflow-y-auto max-h-[600px] p-4 custom-scrollbar">
                    {messages.map((msg, idx) => (
                        <div key={idx} className={cn(
                            "flex gap-4 max-w-[85%] animate-fade-in-up",
                            msg.role === 'player' ? "ml-auto flex-row-reverse" : ""
                        )}>
                            <div className={cn(
                                "w-10 h-10 rounded-full flex items-center justify-center shrink-0 border-2 border-background shadow-lg",
                                msg.role === 'ai' ? "bg-zinc-800 text-white" : "bg-party-spd text-white"
                            )}>
                                {msg.role === 'ai' ? "C" : "S"}
                            </div>
                            <div className={cn(
                                "p-5 rounded-2xl text-base leading-relaxed shadow-sm",
                                msg.role === 'ai' ? "bg-white/5 border border-white/10 rounded-tl-none" : "bg-primary text-primary-foreground rounded-tr-none"
                            )}>
                                {msg.content}
                            </div>
                        </div>
                    ))}

                    {isThinking && (
                        <div className="flex gap-4 max-w-[80%] animate-pulse">
                            <div className="w-10 h-10 rounded-full bg-zinc-800 text-white flex items-center justify-center shrink-0 border-2 border-background">C</div>
                            <div className="p-5 rounded-2xl bg-white/5 border border-white/10 flex items-center gap-2 rounded-tl-none">
                                <span className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" />
                                <span className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce delay-100" />
                                <span className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce delay-200" />
                            </div>
                        </div>
                    )}
                </div>

                {/* Player Choices */}
                {options.length > 0 && !isThinking && (
                    <div className="mt-6 pt-6 border-t border-white/5 grid grid-cols-1 md:grid-cols-2 gap-4 animate-fade-in-up">
                        {options.map((opt, idx) => (
                            <button
                                key={idx}
                                onClick={() => handleOptionSelect(opt.text)}
                                disabled={isThinking}
                                className="p-5 rounded-xl bg-secondary/20 hover:bg-secondary/40 border border-white/5 text-left transition-all hover:scale-[1.02] active:scale-[0.98] group"
                            >
                                <div className="font-bold text-sm mb-1 group-hover:text-primary transition-colors">Option {String.fromCharCode(65 + idx)}</div>
                                <div className="text-sm mb-2">{opt.text}</div>
                                <div className="text-xs text-muted-foreground font-mono bg-black/20 inline-block px-2 py-1 rounded">
                                    👉 {opt.impact}
                                </div>
                            </button>
                        ))}
                    </div>
                )}
            </div>

            {/* Finish Button */}
            {round > 2 && !isThinking && (
                <div className="flex justify-center animate-fade-in">
                    <Button size="lg" onClick={() => onNegotiationComplete({} as any)} className="group shadow-xl shadow-primary/20">
                        Verhandlungen abschließen
                        <CheckCircle2 className="w-5 h-5 ml-2 group-hover:scale-110 transition-transform" />
                    </Button>
                </div>
            )}
        </div>
    );
};
