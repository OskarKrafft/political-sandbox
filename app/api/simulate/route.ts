import { aiRefusal } from '@/lib/server/ai-access';
import { NextResponse } from 'next/server';
import { callModel, failureResponse, modelName } from '@/lib/server/model';
import { failureText } from '@/lib/modules/model-status';
import { z } from 'zod';
import { getPersona } from '@/lib/personas';
import type {
    MediaPersonaOutput,
    MediaSimulationOutput,
} from '@/lib/types/ai-contracts';
import { parseInterpretation } from '@/lib/modules/press-interpretation';
import { readAiOptions } from '@/lib/modules/ai-settings';
import { TONE_TAGS, declaredTone, toneWord, toneWords, type ToneWord } from '@/lib/text/tone';

// Vercel caps functions at 300 s on the Hobby plan (December 2026); locally `next start` ignores this.
export const maxDuration = 300;

const tone = z.number().min(-1).max(1);
const requestSchema = z.object({
    pressRelease: z.string().trim().min(1).max(5_000),
    model: z.string().optional(),
    locale: z.enum(['de', 'en']).default('en'),
    /**
     * G16 (December 14, 2026): the press office runs in two steps so that the
     * papers write in the tone the world computes. `interpret` reads the
     * release (the analyst's interpretation and feedback, no papers); the
     * client computes each paper's tone from it (`outletTone`, the same tone
     * the world gives the story) and sends `tones` for the papers' texts.
     * Without either, the old single pass runs (papers first).
     */
    step: z.enum(['interpret', 'papers']).optional(),
    tones: z.object({ bild: tone, taz: tone, faz: tone }).optional(),
});

type PaperKey = 'bild' | 'taz' | 'faz';
const PAPERS: PaperKey[] = ['bild', 'taz', 'faz'];

const SENTIMENT: Record<ToneWord, MediaPersonaOutput['sentiment']> = { kritisch: 'negative', neutral: 'neutral', positiv: 'positive' };

function toneInstruction(value: number, locale: 'de' | 'en'): string {
    const words = TONE_TAGS[locale];
    const word = words[toneWord(value)];
    return locale === 'de'
        ? `\n\nDein Ton gegenüber dem Absender ist vom Weltmodell berechnet: ${word} (${value.toLocaleString('de-DE')} auf einer Skala von −1 bis 1). Schreib genau in diesem Ton. Erste Zeile: „TON: ${words.kritisch} | ${words.neutral} | ${words.positiv}“ (der Ton, in dem du schreibst), danach Schlagzeile und Text.`
        : `\n\nYour tone towards the sender is computed by the world model: ${word} (${value} on a scale from −1 to 1). Write in exactly this tone. First line: "TONE: ${words.kritisch} | ${words.neutral} | ${words.positiv}" (the tone you write in), then headline and text.`;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

const stringValue = (value: unknown, fallback = ''): string =>
    typeof value === 'string' ? value : fallback;

const parseMediaResponse = (content: string): MediaPersonaOutput => {
    const lines = content.split('\n').map((line) => line.trim()).filter(Boolean);
    const headline = (lines[0] || 'Medienreaktion').replace(/^#+\s*/, '');
    const text = lines.slice(1).join('\n\n') || content;

    return {
        headline,
        text,
        sentiment: 'neutral',
    };
};

/** The analyst's JSON: feedback for the press team and the interpretation the world reads (never effects). */
function parseAnalyst(raw: string): Pick<MediaSimulationOutput, 'analyst' | 'interpretation'> {
    let data: Record<string, unknown>;
    try {
        const parsed: unknown = JSON.parse(raw || '{}');
        data = isRecord(parsed) ? parsed : {};
    } catch (error) {
        console.error("Failed to parse analyst JSON", error);
        data = { analysis: { summary: "Fehler bei der Analyse.", strengths: "", weaknesses: "", recommendation: "" }, interpretation: null };
    }
    const analysis = isRecord(data.analysis) ? data.analysis : {};
    return {
        analyst: {
            summary: stringValue(analysis.summary, 'Keine Analyse verfügbar.'),
            strengths: stringValue(analysis.strengths),
            weaknesses: stringValue(analysis.weaknesses),
            recommendation: stringValue(analysis.recommendation),
        },
        interpretation: parseInterpretation(data.interpretation),
    };
}

export async function POST(request: Request) {
    try {
        const refusal = aiRefusal(request);
        if (refusal) return NextResponse.json({ error: 'no_model', message: failureText(refusal) }, { status: 503 });

        const body = await request.json().catch(() => null);
        const parsedRequest = requestSchema.safeParse(body);
        const options = readAiOptions(body);
        if (!parsedRequest.success) {
            return NextResponse.json({ error: 'Invalid press release request' }, { status: 400 });
        }
        const { pressRelease, model, locale, step, tones } = parsedRequest.data;
        const selectedModel = modelName(options.model ?? model);

        if (step === 'interpret') {
            // The release alone: what it says and how it frames it. The papers come after the world has computed their tone.
            const analyst = await callModel({
                system: getPersona('analyst', locale),
                user: locale === 'de'
                    ? `Hier ist die Pressemitteilung:\n\n${pressRelease}\n\nMedienreaktionen liegen noch nicht vor: Schätze die Resonanz aus der Mitteilung selbst.`
                    : `Here is the press release:\n\n${pressRelease}\n\nNo media reactions exist yet: estimate the resonance from the release itself.`,
                model: selectedModel, effort: options.effort, timeoutMs: options.timeoutMs, task: 'press-analyst',
            });
            const data = parseAnalyst(analyst.raw);
            return NextResponse.json({ analyst: data.analyst, interpretation: data.interpretation });
        }

        if (tones) {
            // Each paper in the tone the world computed; a text in another tone gets one more try, then is withheld.
            const papers = await Promise.all(PAPERS.map(async key => {
                const computed = tones[key];
                const allowed = toneWords(computed);
                for (let attempt = 0; attempt < 2; attempt++) {
                    const answer = await callModel({ system: getPersona(key, locale) + toneInstruction(computed, locale), user: `Here is the press release:\n\n${pressRelease}`, json: false, model: selectedModel, effort: options.effort, timeoutMs: options.timeoutMs, task: `press-${key}` });
                    const { tone: said, rest } = declaredTone(answer.raw, locale);
                    if (said && allowed.includes(said)) return [key, { ...parseMediaResponse(rest), sentiment: SENTIMENT[toneWord(computed)] }] as const;
                }
                const withheld: MediaPersonaOutput = {
                    headline: locale === 'de' ? 'Kein Text im berechneten Ton' : 'No text in the computed tone',
                    text: locale === 'de' ? `Die Zeitung berichtet ${TONE_TAGS.de[toneWord(computed)]}; der Text des Modells traf diesen Ton zweimal nicht und wird nicht gezeigt.` : `The paper reports in a ${TONE_TAGS.en[toneWord(computed)]} tone; the model's text missed it twice and is not shown.`,
                    sentiment: SENTIMENT[toneWord(computed)],
                };
                return [key, withheld] as const;
            }));
            return NextResponse.json(Object.fromEntries(papers) as Pick<MediaSimulationOutput, PaperKey>);
        }

        // Define the simulation tasks
        const tasks = [
            { key: 'bild', system: getPersona('bild', locale) },
            { key: 'taz', system: getPersona('taz', locale) },
            { key: 'faz', system: getPersona('faz', locale) },
        ];

        // Run media simulations in parallel
        const mediaResults = await Promise.all(
            tasks.map(async (task) => {
                const answer = await callModel({ system: task.system, user: `Here is the press release:\n\n${pressRelease}`, json: false, model: selectedModel, effort: options.effort, timeoutMs: options.timeoutMs, task: `press-${task.key}` });
                return { key: task.key, content: answer.raw };
            })
        );

        // Construct the result object
        const result: Record<string, string> = {};
        mediaResults.forEach((r) => {
            result[r.key] = r.content;
        });

        // Run Analyst simulation
        const mediaContext = `
    Reaktion BILD:
    ${result.bild}

    Reaktion TAZ:
    ${result.taz}

    Reaktion FAZ:
    ${result.faz}
    `;

        const analyst = await callModel({
            system: getPersona('analyst', locale),
            user: `Hier ist die ursprüngliche Pressemitteilung:\n\n${pressRelease}\n\nUnd hier sind die simulierten Medienreaktionen:\n\n${mediaContext}`,
            model: selectedModel,
            effort: options.effort,
            timeoutMs: options.timeoutMs,
            task: 'press-analyst',
        });

        const { analyst: analystResult, interpretation } = parseAnalyst(analyst.raw);

        const finalResult: MediaSimulationOutput = {
            bild: parseMediaResponse(result.bild),
            taz: parseMediaResponse(result.taz),
            faz: parseMediaResponse(result.faz),
            analyst: analystResult,
            interpretation,
        };

        return NextResponse.json(finalResult);
    } catch (error: unknown) {
        return failureResponse(error);
    }
}
