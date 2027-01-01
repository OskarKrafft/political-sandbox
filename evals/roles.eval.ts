/**
 * The other model roles, live (January 1, 2027): what the persons do, how firm
 * a red line is, the narrator, the goals and the press office, each asked once
 * the way the game asks. `npm run eval` covers reading and drafting with
 * recorded answers; this file only runs live, because its value is the text a
 * model writes and the seconds it takes:
 *
 *   GM_MODEL=gpt-6-luna npm run eval:live -- evals/roles.eval.ts
 */

import { afterAll, describe, expect, it, vi } from 'vitest';
import { governmentState } from '@/lib/game-engine/test-helpers';
import { GameLoop } from '@/lib/game-engine/GameLoop';
import { monthFacts, monthReport } from '@/lib/game-engine/briefing';
import { cockpitKpis } from '@/lib/game-engine/cockpit';
import { dueJudgements, judgeRequest, personsRequest } from '@/lib/game-engine/game-master';
import { goalVocabulary } from '@/lib/game-engine/goals';
import type { GameState } from '@/lib/types/game-state';

const LIVE = process.env.EVAL_LIVE === '1';
if (LIVE && !process.env.OPENAI_API_KEY?.trim()) process.env.OPENAI_API_KEY = 'added-by-proxy';

const calls = vi.hoisted(() => [] as { raw: string; ms: number }[]);
vi.mock('@/lib/server/model', async original => {
  const actual = await original<typeof import('@/lib/server/model')>();
  return { ...actual, callModel: async (call: Parameters<typeof actual.callModel>[0]) => { const answer = await actual.callModel(call); calls.push(answer); return answer; } };
});

const gm = await import('@/app/api/game-master/route');
const goals = await import('@/app/api/goals/route');
const press = await import('@/app/api/simulate/route');

const lines: string[] = [];
const ask = async (name: string, route: { POST: (request: never) => Promise<Response> }, body: unknown) => {
  calls.length = 0;
  const started = performance.now();
  const response = await route.POST(new Request('http://eval.local/api', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) as never);
  const data = await response.json();
  const { provenance: _provenance, interpretation, ...said } = data as Record<string, unknown>;
  void _provenance;
  lines.push(`## ${name}: ${((performance.now() - started) / 1000).toFixed(1)} s, ${calls.length} Aufrufe, HTTP ${response.status}`, JSON.stringify(name.startsWith('Presse: Analyse') ? { ...said, interpretation } : said, null, 1));
  return { status: response.status, data };
};

const loop = new GameLoop();
/** A wealth tax on its way: the partner's red line, persons with something to say. */
function withBill(): GameState {
  return loop.introduceBill(governmentState(4, 4), { changes: [{ institution: 'wealth_tax', parameter: 'ratePct', value: 1 }] });
}

describe.skipIf(!LIVE)('the other model roles, live', () => {
  it('persons', async () => {
    const asked = personsRequest(withBill().world!)!;
    expect((await ask('Figuren', gm, asked.request)).status).toBe(200);
  });
  it('judge', async () => {
    const world = withBill().world!;
    const due = dueJudgements(world)[0];
    expect((await ask('Urteil', gm, judgeRequest(world, due.proposal, due.crossings, due.stages))).status).toBe(200);
  });
  it('narrate', async () => {
    const next = loop.advanceRound(withBill());
    const report = monthReport(next)!;
    const standing = ['Der Spieler führt die SPD als Juniorpartner der CDU/CSU.', ...cockpitKpis(next).map(kpi => `${kpi.label}: ${kpi.value.toFixed(kpi.digits)}${kpi.unit}`)].join('\n');
    lines.push(`Fakten: ${monthFacts(report).join(' | ')}`);
    expect((await ask('Erzählerin', gm, { task: 'narrate', occasion: 'month', month: report.month, facts: monthFacts(report), standing, previous: [], headlines: true, tones: { BILD: -0.6, taz: 0.5, FAZ: -0.2 } })).status).toBe(200);
  });
  it('goals', async () => {
    const vocabulary = goalVocabulary(governmentState(3).world!);
    for (const text of ['Ich will, dass Mieten bezahlbar bleiben und die SPD wieder über 25 Prozent kommt.', 'Weniger Arbeitslose, ohne neue Schulden zu machen.']) expect((await ask(`Ziel „${text}“`, goals, { text, vocabulary })).status).toBe(200);
  });
  it('press', async () => {
    const pressRelease = 'Die SPD will die Vermögensteuer wieder einführen. Wer mehr als zwei Millionen Euro besitzt, soll ein Prozent im Jahr zahlen. Das Geld fließt in Schulen und Kitas. „Starke Schultern tragen mehr“, sagt die Parteispitze.';
    await ask('Presse: Analyse', press, { pressRelease, locale: 'de', step: 'interpret' });
    await ask('Presse: drei Zeitungen', press, { pressRelease, locale: 'de', step: 'papers', tones: { bild: -0.7, taz: 0.6, faz: -0.3 } });
  });
});

afterAll(() => { if (LIVE) console.log(lines.join('\n')); });
