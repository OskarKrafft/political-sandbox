import { NextResponse } from 'next/server';
import { aiRefusal, refusalDetail, refusalResponse } from '@/lib/server/ai-access';
import { callModel, checkModel, classify, DEFAULT_MODEL, failureResponse, modelName } from '@/lib/server/model';
import {
  gmInterpretRequestSchema, gmInterpretSystemPrompt, gmInterpretUserPrompt, gmJudgeRequestSchema, gmJudgeSystemPrompt, gmJudgeUserPrompt,
  gmNarrateRequestSchema, gmNarrateSystemPrompt, gmNarrateUserPrompt, gmPersonsRequestSchema, gmPersonsSystemPrompt, gmPersonsUserPrompt,
  parseGmJudgements, parseGmNarration, parseGmPersons, parseGmReading, RAW_LIMIT, requestHash,
} from '@/lib/modules/game-master';
import { gmExtendRequestSchema, gmExtendSystemPrompt, gmExtendUserPrompt, parseRuleDraft, ruleReconsiderPrompt, ruleRepairPrompt } from '@/lib/modules/rule-smith';
import { failureText } from '@/lib/modules/model-status';
import { IDEA_MODEL, readAiOptions, type Effort } from '@/lib/modules/ai-settings';

/** A slow model may think for minutes (the player chooses how long it may take, up to 15; October 28). */
// Vercel caps functions at 300 s on the Hobby plan (December 2026); locally `next start` ignores this.
export const maxDuration = 300;

interface Job {
  /** The task's name: the prompt cache key (`gm-<name>`) and the usage log's label. */
  name: string;
  requested?: string;
  /** The model when neither the player nor GM_MODEL chose one (default: the server's). */
  model?: string;
  /** The thinking effort when neither the player nor GM_REASONING chose one. */
  effort?: Effort;
  system: string;
  user: string;
  /** The validated answer as the response's fields, or null when it is unreadable. */
  parse(json: unknown): Record<string, unknown> | null;
  /** For an answer that did not make a valid result: what to tell the model so that it can try once more. */
  repair?(parsed: Record<string, unknown> | null): string | null;
  /** Which answer to keep after a repair (default: the second). */
  prefer?(first: Record<string, unknown> | null, second: Record<string, unknown> | null): 'first' | 'second';
}

/** Which task the body asks for, validated against its contract. */
function jobFor(body: unknown): Job | null {
  const interpret = gmInterpretRequestSchema.safeParse(body);
  if (interpret.success) {
    const request = interpret.data;
    return {
      name: 'interpret', requested: request.model, model: IDEA_MODEL, system: gmInterpretSystemPrompt(), user: gmInterpretUserPrompt(request.text, request.vocabulary),
      parse: json => { const reading = parseGmReading(json, request.vocabulary); return reading ? { reading } : null; },
    };
  }
  const judge = gmJudgeRequestSchema.safeParse(body);
  if (judge.success) {
    const request = judge.data;
    return {
      name: 'judge', requested: request.model, system: gmJudgeSystemPrompt(), user: gmJudgeUserPrompt(request),
      parse: json => { const judgements = parseGmJudgements(json, request); return judgements ? { judgements } : null; },
    };
  }
  const persons = gmPersonsRequestSchema.safeParse(body);
  if (persons.success) {
    const request = persons.data;
    return {
      // The persons' turn blocks the next month: minimal effort answers in ~3 s instead of ~5 s
      // with the same contract (measured December 4; the run waits on it after every fork).
      name: 'persons', requested: request.model, effort: 'minimal', system: gmPersonsSystemPrompt(), user: gmPersonsUserPrompt(request),
      parse: json => { const answer = parseGmPersons(json, request); return answer ? { ...answer } : null; },
    };
  }
  const extend = gmExtendRequestSchema.safeParse(body);
  if (extend.success) {
    const request = extend.data;
    return {
      name: 'extend', requested: request.model, model: IDEA_MODEL, system: gmExtendSystemPrompt(), user: gmExtendUserPrompt(request),
      parse: json => { const result = parseRuleDraft(json, request); return result ? { ...result } : null; },
      // A draft that does not make a rule of this world gets one more try, told why (owner's first live run).
      repair: parsed => (!parsed ? ruleRepairPrompt('Die Antwort war kein lesbares JSON-Objekt.') : typeof parsed.invalid === 'string' ? ruleRepairPrompt(parsed.invalid)
        // A draft on an axis that does not carry the parties' support: once more, asked to open the conflict as an issue of its own.
        : typeof parsed.reconsider === 'string' ? ruleReconsiderPrompt(parsed.reconsider) : null),
      // A usable first draft is kept when the second try makes none.
      prefer: (first, second) => (first && 'draft' in first && !(second && 'draft' in second) ? 'first' : 'second'),
    };
  }
  const narrate = gmNarrateRequestSchema.safeParse(body);
  if (narrate.success) {
    const request = narrate.data;
    return {
      name: 'narrate', requested: request.model, system: gmNarrateSystemPrompt(), user: gmNarrateUserPrompt(request),
      parse: json => { const narration = parseGmNarration(json, request); return narration ? { narration } : null; },
    };
  }
  return null;
}

/**
 * The Game Master (vision Section 5). Five tasks:
 * - `interpret`: the player's intent → a reading with moves, validated
 *   against the vocabulary the client sent;
 * - `judge`: the firmness of red lines a bill crosses → bounded factors;
 * - `persons`: which of the offered actions the persons take this month, and
 *   the convictions of new talents (G29);
 * - `narrate`: the chief of staff's line and three papers' headlines on a
 *   month or an idea's end — text only, checked against the facts it was given;
 * - `extend`: the rule smith (M4, first slice) — a rule the world lacks for an
 *   idea, drafted in the world's grammar and held to its catalog and scale.
 * Every answer carries the model, its reasoning effort, the request's hash and the raw answer, which
 * the game logs so that a replay never asks again. Without an API key the
 * route says so and the game falls back to its local search and rule values.
 */
export async function POST(request: Request) {
  const refusal = aiRefusal(request);
  if (refusal) return refusalResponse(refusal);

  const body = await request.json().catch(() => null);
  const job = jobFor(body);
  if (!job) return NextResponse.json({ error: 'invalid_request' }, { status: 400 });

  // The player's choice for this role (KI-Einstellungen): model, thinking effort, waiting time — validated, never trusted.
  const options = readAiOptions(body);
  const requested = options.model ?? job.requested;
  let model = modelName(requested, job.model);
  // Only the task's own model gives way: a model somebody chose says that it is not available.
  const own = !!job.model && model === job.model && modelName(requested) === DEFAULT_MODEL;
  try {
    const call = (user: string) => callModel({ system: job.system, user, model, effort: options.effort ?? (process.env.GM_REASONING?.trim() ? undefined : job.effort), timeoutMs: options.timeoutMs, task: `gm-${job.name}` });
    const ask = async (user: string) => {
      const answer = await call(user).catch(error => {
        // A key without access to the task's model: the server's default reads instead.
        const failed = classify(error);
        if (!own || model === DEFAULT_MODEL || (failed.failure !== 'model' && failed.status !== 403)) throw error;
        model = DEFAULT_MODEL;
        return call(user);
      });
      let json: unknown = null;
      try { json = JSON.parse(answer.raw || '{}'); } catch { json = null; }
      // The effort is part of the request (another effort is another request) and of the logged provenance.
      const effort = answer.effort;
      return { parsed: job.parse(json), provenance: { model: answer.model, ...(effort ? { effort } : {}), hash: requestHash(model, effort ?? '', job.system, user), raw: answer.raw.slice(0, RAW_LIMIT) } };
    };
    let result = await ask(job.user);
    const problem = job.repair?.(result.parsed) ?? null;
    if (problem) {
      console.warn('Model answer did not hold, asking once more:', problem, result.provenance.raw.slice(0, 600));
      const retry = await ask(`${job.user}\n\n${problem}`);
      result = job.prefer?.(result.parsed, retry.parsed) === 'first' ? result : retry;
    }
    if (!result.parsed) console.warn('Unreadable model answer:', result.provenance.raw.slice(0, 600));
    return result.parsed ? NextResponse.json({ ok: true, ...result.parsed, provenance: result.provenance }) : NextResponse.json({ ok: false, error: 'unreadable', provenance: result.provenance });
  } catch (error: unknown) {
    return failureResponse(error);
  }
}

/**
 * Whether a model is configured (free: no model call). With `?check=1` the
 * route makes one tiny call and reports whether key, model and network work,
 * and how long it took ("KI-Verbindung testen").
 */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const refusal = aiRefusal(request);
  if (params.get('check') === '1') return NextResponse.json(refusal ? { available: false, error: refusal, message: failureText(refusal) } : await checkModel(readAiOptions(Object.fromEntries(params))));
  return NextResponse.json({ available: !refusal, ...(refusal ? refusalDetail(refusal) : {}) });
}
