"use client";

import { useState } from 'react';
import { aiOptions, clientTimeoutMs } from '@/lib/store/aiSettings';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useLocale } from 'next-intl';
import { Loader2, Send, Newspaper, BarChart3 } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { MediaSimulationOutput } from '@/lib/types/ai-contracts';
import { useGameStore } from '@/lib/store/gameStore';
import { coverageTone } from '@/lib/game-engine/world/media-norm';

interface PressReleaseModuleProps {
    onClose: () => void;
    onComplete?: (result: MediaSimulationOutput) => void;
    /** A draft to start from (the Game Master's text); the player can edit it before publishing. */
    initialText?: string;
}

export const PressReleaseModule = ({ onClose, onComplete, initialText = '' }: PressReleaseModuleProps) => {
    const [input, setInput] = useState(initialText);
    const [isLoading, setIsLoading] = useState(false);
    const [results, setResults] = useState<MediaSimulationOutput | null>(null);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const locale = useLocale();

    // Quick translation (can be moved to messages later)
    const t = {
        placeholder: locale === 'de' ? 'Gib deine Pressemitteilung hier ein...' : 'Enter your press release here...',
        submit: locale === 'de' ? 'Veröffentlichen' : 'Publish Release',
        simulating: locale === 'de' ? 'Simuliere Medienecho...' : 'Simulating Media Echo...',
        analysis: locale === 'de' ? 'Analyse' : 'Analysis',
        media: locale === 'de' ? 'Medienreaktionen' : 'Media Reactions'
    };

    const handleSubmit = async () => {
        if (!input.trim()) return;

        setIsLoading(true);
        setErrorMessage(null);
        try {
            // The press office's model, effort and waiting time (KI-Einstellungen). First the analyst reads the release;
            // the world computes each paper's tone from that reading (the same tone its story gets); then the papers write in it (G16).
            const ask = async <T,>(body: Record<string, unknown>): Promise<T> => {
                const response = await fetch('/api/simulate', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ pressRelease: input, locale, ...aiOptions('press'), ...body }),
                    signal: AbortSignal.timeout?.(clientTimeoutMs(2)),
                });
                const data = await response.json() as T & { error?: string; message?: string };
                if (!response.ok || data.error) throw new Error(data.message || data.error || 'Simulation failed');
                return data;
            };
            const reading = await ask<Pick<MediaSimulationOutput, 'analyst' | 'interpretation'>>({ step: 'interpret' });
            // The tone each paper's story gets in the world: its reading of the release, and its distance to a party all others exclude.
            const world = useGameStore.getState().state.world;
            const toneOf = (id: string) => (world?.actors[id] && reading.interpretation
              ? Math.round(coverageTone(world, world.actors[id], { ...reading.interpretation, subject: world.meta.player }) * 100) / 100 : 0);
            const papers = await ask<Pick<MediaSimulationOutput, 'bild' | 'taz' | 'faz'>>({ step: 'papers', tones: { bild: toneOf('bild'), taz: toneOf('taz'), faz: toneOf('faz') } });
            setResults({ ...papers, ...reading });
        } catch (error) {
            console.error('Simulation failed:', error);
            setErrorMessage(error instanceof Error ? error.message : 'Simulation failed');
        } finally {
            setIsLoading(false);
        }
    };

    if (results) {
        return (
            <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <Card className="md:col-span-2 border-primary/20">
                        <CardHeader className="pb-2">
                            <CardTitle className="text-lg flex items-center gap-2">
                                <Newspaper className="w-5 h-5 text-primary" />
                                {t.media}
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <Tabs defaultValue="bild">
                                <TabsList className="mb-4">
                                    <TabsTrigger value="bild" className="font-bold">BILD</TabsTrigger>
                                    <TabsTrigger value="taz" className="font-bold">TAZ</TabsTrigger>
                                    <TabsTrigger value="faz" className="font-bold">FAZ</TabsTrigger>
                                </TabsList>
                                <ScrollArea className="h-[400px] pr-4">
                                    <TabsContent value="bild" className="mt-0">
                                        <div className="prose dark:prose-invert prose-sm">
                                            <h3 className="font-semibold mb-3">{results.bild.headline}</h3>
                                            <ReactMarkdown>{results.bild.text}</ReactMarkdown>
                                        </div>
                                    </TabsContent>
                                    <TabsContent value="taz" className="mt-0">
                                        <div className="prose dark:prose-invert prose-sm">
                                            <h3 className="font-semibold mb-3">{results.taz.headline}</h3>
                                            <ReactMarkdown>{results.taz.text}</ReactMarkdown>
                                        </div>
                                    </TabsContent>
                                    <TabsContent value="faz" className="mt-0">
                                        <div className="prose dark:prose-invert prose-sm">
                                            <h3 className="font-semibold mb-3">{results.faz.headline}</h3>
                                            <ReactMarkdown>{results.faz.text}</ReactMarkdown>
                                        </div>
                                    </TabsContent>
                                </ScrollArea>
                            </Tabs>
                        </CardContent>
                    </Card>

                    <Card className="bg-muted/50">
                        <CardHeader className="pb-2">
                            <CardTitle className="text-lg flex items-center gap-2">
                                <BarChart3 className="w-5 h-5" />
                                {t.analysis}
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div>
                                <h4 className="font-semibold text-sm mb-1 text-muted-foreground">{locale === 'de' ? 'Zusammenfassung' : 'Summary'}</h4>
                                <p className="text-sm">{results.analyst.summary}</p>
                            </div>
                            <div>
                                <h4 className="font-semibold text-sm mb-1 text-success">{locale === 'de' ? 'Stärken' : 'Strengths'}</h4>
                                <p className="text-sm">{results.analyst.strengths}</p>
                            </div>
                            <div>
                                <h4 className="font-semibold text-sm mb-1 text-destructive">{locale === 'de' ? 'Schwächen' : 'Weaknesses'}</h4>
                                <p className="text-sm">{results.analyst.weaknesses}</p>
                            </div>

                            <div className="pt-4 border-t border-border mt-4">
                                <Button onClick={() => onComplete ? onComplete(results) : onClose()} className="w-full">
                                    {locale === 'de' ? 'Schließen' : 'Close'}
                                </Button>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-4">
            <div className="bg-muted/30 p-4 rounded-lg text-sm text-muted-foreground">
                <p>
                    {locale === 'de'
                        ? 'Verfass eine Pressemitteilung zu einem aktuellen Thema. Die KI wird simulieren, wie verschiedene Medien (BILD, TAZ, FAZ) darauf reagieren.'
                        : 'Draft a press release on a current topic. The AI will simulate how different media outlets (BILD, TAZ, FAZ) react to it.'}
                </p>
            </div>

            <Textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={t.placeholder}
                className="min-h-[300px] font-mono text-sm leading-relaxed p-6 resize-none"
            />

            {errorMessage && (
                <p className="text-sm text-destructive" role="alert">
                    {locale === 'de'
                        ? `Simulation fehlgeschlagen: ${errorMessage}`
                        : `Simulation failed: ${errorMessage}`}
                </p>
            )}

            <div className="flex justify-end gap-3">
                <Button variant="ghost" onClick={onClose}>
                    {locale === 'de' ? 'Abbrechen' : 'Cancel'}
                </Button>
                <Button onClick={handleSubmit} disabled={isLoading || !input.trim()} className="min-w-[150px]">
                    {isLoading ? (
                        <>
                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                            Processing...
                        </>
                    ) : (
                        <>
                            <Send className="w-4 h-4 mr-2" />
                            {t.submit}
                        </>
                    )}
                </Button>
            </div>
        </div>
    );
};
