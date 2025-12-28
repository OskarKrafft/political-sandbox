import { NextResponse } from 'next/server';
import OpenAI from 'openai';
import { getPersona } from '@/lib/personas';

export async function POST(request: Request) {
    try {
        const apiKey = process.env.OPENAI_API_KEY;
        if (!apiKey) {
            return NextResponse.json({ error: 'OpenAI API key not configured' }, { status: 500 });
        }

        const openai = new OpenAI({
            apiKey: apiKey,
        });

        const { pressRelease, model, locale = 'en' } = await request.json(); // Default to 'en'

        if (!pressRelease) {
            return NextResponse.json({ error: 'Press release is required' }, { status: 400 });
        }

        // Validate model
        const validModels = ['gpt-4o', 'gpt-5-nano', 'gpt-5-mini', 'gpt-5'];
        const selectedModel = validModels.includes(model) ? model : 'gpt-5-nano';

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
        let analystData;
        try {
            analystData = JSON.parse(analystContent);
        } catch (e) {
            console.error("Failed to parse analyst JSON", e);
            analystData = {
                analysis: { summary: "Fehler bei der Analyse.", strengths: "", weaknesses: "", recommendation: "" },
                gameState: { publicSentiment: 0, partyCohesion: 0, budgetImpact: 0 }
            };
        }

        // Combine everything
        const finalResult = {
            ...result, // bild, taz, faz
            analyst: analystData.analysis,
            gameState: analystData.gameState
        };

        return NextResponse.json(finalResult);
    } catch (error: any) {
        console.error('Simulation error:', error);
        return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
    }
}
