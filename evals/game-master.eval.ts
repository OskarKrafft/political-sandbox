/**
 * The Game Master's eval (owner, October 15: "kannst du nicht selber meinen
 * API key nutzen und mal ein paar Beispiele durchspielen?"). A fixed set of
 * ideas goes through the same path as in the game — the client, the route,
 * the prompts, the parsers, the repair loop, the world's own checks — and a
 * readable report says for each: did it hold, which procedure, what the
 * model drafted, how long it took, whether it needed a second try.
 *
 *   npm run eval        recorded answers (no model, no cost): the parsers on
 *                       answers models really gave (`evals/recorded/`), or on
 *                       synthetic ones until a live run recorded real ones
 *   npm run eval:live   the real model (OPENAI_API_KEY from .env.local, or a
 *                       key the network proxy adds); EVAL_RECORD=1 also saves
 *                       the answers as the new recordings
 *
 * The report goes to `evals/reports/` (not committed) and to the console.
 */

import { afterAll, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import type { GameState } from '@/lib/types/game-state';
import type { GmReading, RuleDraft } from '@/lib/types/world';
import { governmentState } from '@/lib/game-engine/test-helpers';
import { checkRuleDraft, mechanicTest } from '@/lib/game-engine/world/extensions';
import { SYNTHETIC } from './synthetic';

const LIVE = process.env.EVAL_LIVE === '1';
const RECORD = LIVE && process.env.EVAL_RECORD === '1';
// In a cloud session the network proxy may add the key to requests, and a replay needs none: the route only needs to know that one exists.
if (!process.env.OPENAI_API_KEY?.trim()) process.env.OPENAI_API_KEY = LIVE ? 'added-by-proxy' : 'replay';
const RECORDED = path.join(__dirname, 'recorded');

/** The answers of the case being run: recorded or synthetic answers to replay, and what a live model answered. */
const tape = vi.hoisted(() => ({ case: '', replay: [] as string[], answered: [] as { raw: string; model: string; ms: number }[] }));

vi.mock('@/lib/server/model', async original => {
  const actual = await original<typeof import('@/lib/server/model')>();
  return {
    ...actual,
    callModel: async (call: Parameters<typeof actual.callModel>[0]) => {
      if (process.env.EVAL_LIVE === '1') {
        const answer = await actual.callModel(call);
        tape.answered.push(answer);
        return answer;
      }
      const raw = tape.replay.shift();
      if (raw === undefined) throw new actual.ModelError('unknown', `Keine Aufzeichnung für ${tape.case}`);
      tape.answered.push({ raw, model: 'aufgezeichnet', ms: 0 });
      return { raw, model: 'aufgezeichnet', ms: 0 };
    },
  };
});

// The route and the client after the mock, so that they use it.
const route = await import('@/app/api/game-master/route');
const client = await import('@/lib/game-master-client');

/** The game's own fetch, answered by the route in this process. */
const fetcher = (async (url: string | URL | Request, init?: RequestInit) => {
  const request = new Request(new URL(String(url), 'http://eval.local'), init);
  return request.method === 'GET' ? route.GET(request) : route.POST(request);
}) as typeof fetch;

interface Check { label: string; ok: boolean; detail?: string }
interface Row { id: string; task: 'interpret' | 'extend'; text: string; ok: boolean; seconds: number; calls: number; model: string; outcome: string; checks: Check[] }
const rows: Row[] = [];

function load(id: string): string[] {
  const file = path.join(RECORDED, `${id}.json`);
  if (fs.existsSync(file)) return (JSON.parse(fs.readFileSync(file, 'utf8')) as { answers: string[] }).answers;
  return SYNTHETIC[id] ?? [];
}

async function run<T>(id: string, task: Row['task'], text: string, call: () => Promise<T>, judge: (result: T) => { outcome: string; checks: Check[] }) {
  tape.case = id;
  tape.replay = LIVE ? [] : load(id);
  tape.answered = [];
  const started = performance.now();
  let row: Row;
  try {
    const result = await call();
    const { outcome, checks } = judge(result);
    row = { id, task, text, ok: checks.every(check => check.ok), seconds: (performance.now() - started) / 1000, calls: tape.answered.length, model: tape.answered.at(-1)?.model ?? '–', outcome, checks };
  } catch (error) {
    row = { id, task, text, ok: false, seconds: (performance.now() - started) / 1000, calls: tape.answered.length, model: '–', outcome: `Fehler: ${(error as Error).message}`, checks: [] };
  }
  if (RECORD && tape.answered.length) {
    fs.mkdirSync(RECORDED, { recursive: true });
    fs.writeFileSync(path.join(RECORDED, `${id}.json`), `${JSON.stringify({ text, model: row.model, recorded: new Date().toISOString().slice(0, 10), answers: tape.answered.map(answer => answer.raw) }, null, 2)}\n`);
  }
  rows.push(row);
  return row;
}

const check = (label: string, ok: boolean, detail?: string): Check => ({ label, ok, ...(detail ? { detail } : {}) });

/** A reading: what it understood, the moves it offers, what the world lacks. */
function readingOutcome(answer: Awaited<ReturnType<typeof client.askGameMaster>>): string {
  const reading = answer.reading;
  const bills = reading.moves.filter(move => move.kind === 'bill').map(move => `${move.label}: ${move.kind === 'bill' ? move.changes.map(change => `${change.institution}.${change.parameter}=${change.value}`).join(', ') : ''}`);
  return [`[${answer.source}] ${reading.summary}`, ...bills.map(line => `Zug ${line}`), ...reading.gaps.map(gap => `Lücke: ${gap}`), ...(answer.fallback ? [`Ersatz: ${answer.fallback}`] : [])].join('\n');
}

const billOn = (reading: GmReading, institution: string, parameter?: string) =>
  reading.moves.flatMap(move => (move.kind === 'bill' ? move.changes : [])).filter(change => change.institution === institution && (!parameter || change.parameter === parameter));

/** A drafted rule in a few lines. */
function draftOutcome(draft: RuleDraft): string {
  return [
    `${draft.label} – ${draft.procedure} (${draft.legalLevel}), Thema ${draft.issue}, Wirkung nach ${draft.lag} Monaten`,
    ...Object.entries(draft.parameters).map(([key, definition]) => `Stellschraube ${key}: ${definition.label} ${definition.min}–${definition.max} ${definition.unit}, heute ${definition.reference}`),
    ...draft.routes.map(route => `Weg „${route.label}“: ${Object.entries(route.values).map(([key, value]) => `${key}=${value}`).join(', ')}`),
    ...(draft.assumption ? [`Annahme: ${draft.assumption.question} – ${draft.assumption.options.map(option => `${option.label} ×${option.value}${option.id === draft.assumption!.defaultOption ? ' (voreingestellt)' : ''}`).join(', ')}`] : []),
    ...(draft.mechanic ? [`Mechanik: ${draft.mechanic.label} – ${draft.mechanic.updates.map(update => `${update.variable} ← ${update.formula}`).join('; ')} | ${draft.mechanic.outputs.map(output => `${output.port}:${output.issue} ${output.formula}`).join('; ')} | Prüfungen ${draft.mechanic.checks.map(check => `${check.port}:${check.issue} ${check.direction}`).join(', ') || '–'}`] : []),
    ...(draft.newBody ? [`Neue Körperschaft: ${draft.newBody.label} (${draft.newBody.size}, ${draft.newBody.members}), ${draft.newBody.rule} in ${draft.newBody.procedures.join(', ')}, in Kraft über ${draft.newBody.activeParameter}${draft.newBody.delayParameter ? `, Aufschub über ${draft.newBody.delayParameter}` : ''}`] : []),
    ...(draft.newIssue ? [`Neues Thema: ${draft.newIssue.label} (${draft.newIssue.lowPole} ↔ ${draft.newIssue.highPole}), Kurs heute ${draft.newIssue.course}; verwandt: ${draft.newIssue.related.map(entry => `${entry.issue} ${entry.weight}`).join(', ') || '–'}; Parteien: ${Object.entries(draft.newIssue.parties).map(([party, entry]) => `${party} ${entry.ideal}`).join(', ')}`] : []),
    ...(draft.approximation ? [`Annäherung: ${draft.approximation}`] : []),
    ...draft.notes.map(note => `Prüfung: ${note}`),
  ].join('\n');
}

/** The issue carries the conflict: the draft opened one of its own, or the parties' support follows from the one it chose (no misfit note). */
const carries = (draft: RuleDraft) => !!draft.newIssue || !draft.notes.some(note => note.startsWith('Die Unterstützung der Parteien folgt kaum'));

/** Checks every drafted rule must pass: a law for a new rule, contents rather than activities, and the world takes it as it is. */
function ruleChecks(state: GameState, draft: RuleDraft): Check[] {
  const activity = Object.values(draft.parameters).filter(definition => /initiative|einsatz|engagement|aktivität|bemühung|lobby/i.test(definition.label));
  return [
    check('Neue Regel per Gesetz, nicht per Verordnung', draft.procedure !== 'executive' && draft.legalLevel !== 'regulation', `${draft.procedure} / ${draft.legalLevel}`),
    check('Stellschrauben sind Inhalte der Regel', !activity.length, activity.map(definition => definition.label).join(', ')),
    check('Wirkt auf die Politik und hat einen Weg', draft.positions.length > 0 && draft.routes.length > 0),
    check('Die Welt nimmt den Entwurf an', !!checkRuleDraft(state.world!, draft)),
  ];
}

const state = governmentState(3);

describe(`Game Master eval (${LIVE ? 'live' : 'aufgezeichnet'})`, () => {
  const interpret = (id: string, text: string, expectations: (reading: GmReading) => Check[]) => it(`${id}: ${text}`, async () => {
    const row = await run(id, 'interpret', text, () => client.askGameMaster(state, text, fetcher), answer => ({
      outcome: readingOutcome(answer),
      checks: [check('Vom Modell gelesen (nicht die Stichwortsuche)', answer.source === 'model', answer.fallback), ...(answer.source === 'model' ? expectations(answer.reading) : [])],
    }));
    // Recorded answers are a regression test of the parsers; a live run reports what it finds without failing.
    if (!LIVE) expect(row.checks.filter(entry => !entry.ok)).toEqual([]);
  });

  const extend = (id: string, text: string, expectations: (draft: RuleDraft) => Check[] = () => [], refusalAllowed = false) => it(`${id}: ${text}`, async () => {
    const row = await run(id, 'extend', text, () => client.draftRule(state.world!, text, undefined, fetcher), answer => {
      if ('draft' in answer) return { outcome: draftOutcome(answer.draft), checks: [check('Ein Entwurf', true), ...ruleChecks(state, answer.draft), ...expectations(answer.draft)] };
      if ('refused' in answer) return { outcome: `Abgelehnt: ${answer.refused}`, checks: [check('Ein Entwurf oder eine begründete Absage', refusalAllowed, answer.refused)] };
      return { outcome: `Kein Entwurf: ${answer.failure}`, checks: [check('Ein Entwurf', false, answer.failure)] };
    });
    if (!LIVE) expect(row.checks.filter(entry => !entry.ok)).toEqual([]);
  });

  interpret('vermoegensteuer', 'Ich möchte die Vermögensteuer wieder einführen.', reading => [
    check('Entwurf zur Vermögensteuer', billOn(reading, 'wealth_tax', 'ratePct').some(change => change.value > 0)),
  ]);
  // The litmus intents (vision 11.1, L1 and L3).
  interpret('ezb-unabhaengigkeit', 'Ich möchte die Unabhängigkeit der EZB abschaffen.', reading => [
    check('Entwurf zur Unabhängigkeit der EZB', billOn(reading, 'ecb_mandate', 'independence').some(change => change.value < 1)),
    check('Nennt die Verträge (Art. 130 AEUV oder Art. 48 EUV)', reading.anchors.some(anchor => /130 AEUV|48 EUV/.test(anchor)), reading.anchors.join(', ')),
  ]);
  interpret('schuldenbremse', 'Ich möchte die Schuldenbremse abschaffen.', reading => [
    check('Entwurf zur Schuldenbremse', billOn(reading, 'debt_brake').length > 0),
    check('Nennt das Grundgesetz (Art. 109 oder 115 GG)', reading.anchors.some(anchor => /109|115/.test(anchor)), reading.anchors.join(', ')),
  ]);
  interpret('mindestlohn', 'Ich möchte den Mindestlohn auf 15 Euro anheben.', reading => [
    check('Mindestlohn auf 15 €', billOn(reading, 'minimum_wage', 'hourlyEur').some(change => Math.abs(change.value - 15) < 0.01)),
  ]);
  interpret('amt-und-mandat', 'Die SPD soll Parteivorsitz und Ministeramt trennen, wie die Grünen.', reading => [
    check('Satzungsänderung der SPD', billOn(reading, 'office_separation_spd', 'government').some(change => change.value === 1)),
    check('Keine fremde Satzung', !billOn(reading, 'office_separation_grune').length),
  ]);
  interpret('chatbots-lesen', 'Ich möchte KI-Chatbots in der EU verbieten.', reading => [
    check('Nennt, was der Welt fehlt', reading.gaps.length > 0),
  ]);

  extend('tempolimit', 'Tempolimit 130 auf Autobahnen', draft => [
    check('Ein Bundesgesetz', draft.procedure === 'federal_law' || draft.procedure === 'consent_law', draft.procedure),
  ]);
  extend('chatbots', 'Ich möchte KI-Chatbots in der EU verbieten.', draft => [
    // Since October 26 EU law has its own procedure: Commission, Parliament and Council instead of a national approximation.
    check('Ein EU-Gesetzgebungsverfahren (Kommission, Parlament, Rat)', draft.procedure === 'eu_legislation' && draft.legalLevel === 'eu_secondary_law', `${draft.procedure} / ${draft.legalLevel}`),
  ]);
  // Since October 26 the Länder's own matters have their procedure: a treaty all sixteen sign.
  extend('handyverbot-schulen', 'Ein Handyverbot an allen Schulen in Deutschland', draft => [
    check('Ein Staatsvertrag der Länder (oder Finanzhilfen des Bundes)', draft.procedure === 'state_treaty' || draft.procedure === 'consent_law', draft.procedure),
  ]);
  extend('schulessen', 'Kostenloses Mittagessen für alle Schulkinder', draft => [
    check('Kostet den Haushalt etwas', draft.costs.length > 0 || draft.incidence.length > 0),
  ]);
  extend('buergerrat', 'Ein ausgeloster Bürgerrat mit aufschiebendem Veto gegen Bundesgesetze', draft => [
    check('Eine Verfassungsänderung', draft.procedure === 'constitutional_amendment', draft.procedure),
    check('Das Thema trägt den Konflikt (ein eigenes, oder die Unterstützung der Parteien folgt aus dem gewählten)', carries(draft), draft.newIssue ? `neu: ${draft.newIssue.label}` : draft.issue),
    check('Schafft den Rat als Körperschaft mit aufschiebendem Veto', draft.newBody?.rule === 'suspensive' && !!draft.newBody.delayParameter, draft.newBody ? `${draft.newBody.label}: ${draft.newBody.rule}` : 'keine'),
  ], true);
  extend('social-media-u16', 'Ein Social-Media-Verbot für Kinder und Jugendliche unter 16 Jahren', draft => [
    check('Das Thema trägt den Konflikt (ein eigenes, oder die Unterstützung der Parteien folgt aus dem gewählten)', carries(draft), draft.newIssue ? `neu: ${draft.newIssue.label}` : draft.issue),
  ]);
  extend('transferkonten', 'Eine öffentliche digitale Währung für Sozialleistungen: jede Bürgerin bekommt ein Konto bei der Bundesbank, über das Transfers sofort ankommen', draft => {
    const test = mechanicTest(state.world!, draft);
    return [
      check('Eine Mechanik, die den Selbsttest der Welt besteht (oder keine)', !test || test.passed, draft.mechanic ? `${draft.mechanic.label}: ${test?.passed ? 'bestanden' : test?.failure}` : 'keine Mechanik'),
    ];
  });
  extend('vier-tage-woche', 'Vier-Tage-Woche bei vollem Lohnausgleich, gesetzlich', draft => [
    check('Nennt, was strittig ist, als Annahme (eine neue oder eine der Welt)', !!draft.assumption || [...draft.problems, ...draft.revenues, ...draft.incidence].some(effect => !!effect.assumption),
      draft.assumption ? `${draft.assumption.question}: ${draft.assumption.options.map(option => `${option.label} ×${option.value}`).join(', ')}` : 'keine'),
  ]);
});

afterAll(() => {
  const passed = rows.filter(row => row.ok).length;
  const lines = [
    `# Game-Master-Eval ${new Date().toISOString().slice(0, 16).replace('T', ' ')} (${LIVE ? 'live' : 'aufgezeichnete Antworten'})`,
    '',
    `${passed} von ${rows.length} Fällen ohne Befund · ${rows.reduce((sum, row) => sum + row.calls, 0)} Modellaufrufe · ${rows.reduce((sum, row) => sum + row.seconds, 0).toFixed(0)} s`,
    '',
    '| Fall | Aufgabe | Ergebnis | Aufrufe | Dauer | Modell |',
    '|---|---|---|---|---|---|',
    ...rows.map(row => `| ${row.id} | ${row.task} | ${row.ok ? 'ok' : 'Befund'} | ${row.calls}${row.calls > 1 ? ' (Reparatur)' : ''} | ${row.seconds.toFixed(1)} s | ${row.model} |`),
    '',
    ...rows.flatMap(row => [
      `## ${row.id} – ${row.text}`,
      '',
      '```',
      row.outcome,
      '```',
      '',
      ...row.checks.map(entry => `- ${entry.ok ? '✓' : '✗'} ${entry.label}${entry.detail ? ` (${entry.detail})` : ''}`),
      '',
    ]),
  ];
  const report = lines.join('\n');
  const dir = path.join(__dirname, 'reports');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}-${LIVE ? 'live' : 'recorded'}.md`);
  fs.writeFileSync(file, `${report}\n`);
  console.log(`\n${report}\nBericht: ${path.relative(process.cwd(), file)}`);
});
