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

// Vercel caps functions at 300 s on the Hobby plan (December 2026); locally `next start` ignores this.
export const maxDuration = 300;

const requestSchema = z.object({
    pressRelease: z.string().trim().min(1).max(5_000),
    model: z.string().optional(),
    locale: z.enum(['de', 'en']).default('en'),
});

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

export async function POST(request: Request) {
    try {
        if (!process.env.OPENAI_API_KEY?.trim()) {
            return NextResponse.json({ error: 'no_model', message: failureText('no_key') }, { status: 503 });
        }

        const body = await request.json().catch(() => null);
        const parsedRequest = requestSchema.safeParse(body);
        const options = readAiOptions(body);
        if (!parsedRequest.success) {
            return NextResponse.json({ error: 'Invalid press release request' }, { status: 400 });
        }
        const { pressRelease, model, locale } = parsedRequest.data;
        const selectedModel = modelName(options.model ?? model);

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

        const analystContent = analyst.raw || '{}';
        let analystData: Record<string, unknown>;
        try {
            const parsedAnalystData: unknown = JSON.parse(analystContent);
            analystData = isRecord(parsedAnalystData) ? parsedAnalystData : {};
        } catch (error) {
            console.error("Failed to parse analyst JSON", error);
            analystData = {
                analysis: { summary: "Fehler bei der Analyse.", strengths: "", weaknesses: "", recommendation: "" },
                interpretation: null
            };
        }

        const interpretation = parseInterpretation(analystData.interpretation);

        const analysis = isRecord(analystData.analysis) ? analystData.analysis : {};

        const finalResult: MediaSimulationOutput = {
            bild: parseMediaResponse(result.bild),
            taz: parseMediaResponse(result.taz),
            faz: parseMediaResponse(result.faz),
            analyst: {
                summary: stringValue(analysis.summary, 'Keine Analyse verfügbar.'),
                strengths: stringValue(analysis.strengths),
                weaknesses: stringValue(analysis.weaknesses),
                recommendation: stringValue(analysis.recommendation),
            },
            interpretation,
        };

        return NextResponse.json(finalResult);
    } catch (error: unknown) {
        return failureResponse(error);
    }
}
