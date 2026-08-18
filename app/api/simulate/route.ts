import { NextResponse } from 'next/server';
import OpenAI from 'openai';
import { z } from 'zod';
import { getPersona } from '@/lib/personas';
import type {
    MediaPersonaOutput,
    MediaSimulationOutput,
} from '@/lib/types/ai-contracts';
import { PARTY_IDS } from '@/lib/types/enums';
import type { Party, SPDFaction } from '@/lib/types/enums';

const requestSchema = z.object({
    pressRelease: z.string().trim().min(1).max(5_000),
    model: z.string().optional(),
    locale: z.enum(['de', 'en']).default('en'),
});

const SPD_FACTIONS: SPDFaction[] = ['jusos', 'seeheimer', 'parlamentarische_linke'];

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

const boundedNumber = (value: unknown, min: number, max: number): number => {
    if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
    return Math.min(max, Math.max(min, value));
};

const stringValue = (value: unknown, fallback = ''): string =>
    typeof value === 'string' ? value : fallback;

const sanitizeImpactRecord = <Key extends string>(
    value: unknown,
    allowedKeys: readonly Key[],
    min: number,
    max: number,
): Partial<Record<Key, number>> => {
    if (!isRecord(value)) return {};

    return Object.fromEntries(
        allowedKeys
            .filter((key) => typeof value[key] === 'number')
            .map((key) => [key, boundedNumber(value[key], min, max)]),
    ) as Partial<Record<Key, number>>;
};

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
        const apiKey = process.env.OPENAI_API_KEY;
        if (!apiKey) {
            return NextResponse.json({ error: 'OpenAI API key not configured' }, { status: 500 });
        }

        const openai = new OpenAI({
            apiKey: apiKey,
        });

        const parsedRequest = requestSchema.safeParse(await request.json());
        if (!parsedRequest.success) {
            return NextResponse.json({ error: 'Invalid press release request' }, { status: 400 });
        }
        const { pressRelease, model, locale } = parsedRequest.data;

        // Validate model
        const validModels = ['gpt-4o', 'gpt-5-nano', 'gpt-5-mini', 'gpt-5'];
        const selectedModel = model && validModels.includes(model) ? model : 'gpt-5-nano';

        // Define the simulation tasks
        const tasks = [
            { key: 'bild', system: getPersona('bild', locale) },
            { key: 'taz', system: getPersona('taz', locale) },
            { key: 'faz', system: getPersona('faz', locale) },
        ];

        // Run media simulations in parallel
        const mediaResults = await Promise.all(
            tasks.map(async (task) => {
                const completion = await openai.chat.completions.create({
                    model: selectedModel,
                    messages: [
                        { role: 'system', content: task.system },
                        { role: 'user', content: `Here is the press release:\n\n${pressRelease}` },
                    ],
                });
                return { key: task.key, content: completion.choices[0].message.content || '' };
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

        const analystCompletion = await openai.chat.completions.create({
            model: selectedModel,
            messages: [
                { role: 'system', content: getPersona('analyst', locale) },
                { role: 'user', content: `Hier ist die ursprüngliche Pressemitteilung:\n\n${pressRelease}\n\nUnd hier sind die simulierten Medienreaktionen:\n\n${mediaContext}` },
            ],

            response_format: { type: "json_object" }
        });

        const analystContent = analystCompletion.choices[0].message.content || '{}';
        let analystData: Record<string, unknown>;
        try {
            const parsedAnalystData: unknown = JSON.parse(analystContent);
            analystData = isRecord(parsedAnalystData) ? parsedAnalystData : {};
        } catch (error) {
            console.error("Failed to parse analyst JSON", error);
            analystData = {
                analysis: { summary: "Fehler bei der Analyse.", strengths: "", weaknesses: "", recommendation: "" },
                impacts: { publicApproval: 0, factionImpacts: {}, pollImpacts: {} }
            };
        }

        const legacyState = isRecord(analystData.gameState) ? analystData.gameState : {};
        const impactData = isRecord(analystData.impacts) ? analystData.impacts : null;
        const legacyPublicImpact = boundedNumber(legacyState.publicSentiment, -10, 10);
        const legacyCohesionImpact = boundedNumber(legacyState.partyCohesion, -10, 10);
        const impacts: MediaSimulationOutput['impacts'] = impactData ? {
            publicApproval: boundedNumber(impactData.publicApproval, -10, 10),
            factionImpacts: sanitizeImpactRecord(impactData.factionImpacts, SPD_FACTIONS, -10, 10),
            pollImpacts: sanitizeImpactRecord<Party>(impactData.pollImpacts, PARTY_IDS, -5, 5),
        } : {
            publicApproval: legacyPublicImpact,
            factionImpacts: {
                jusos: legacyCohesionImpact,
                seeheimer: legacyCohesionImpact,
                parlamentarische_linke: legacyCohesionImpact,
            },
            pollImpacts: { SPD: legacyPublicImpact / 5 },
        };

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
            impacts,
        };

        return NextResponse.json(finalResult);
    } catch (error: unknown) {
        console.error('Simulation error:', error);
        const message = error instanceof Error ? error.message : 'Internal Server Error';
        return NextResponse.json({ error: message }, { status: 500 });
    }
}
