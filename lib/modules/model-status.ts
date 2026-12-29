/**
 * Why a model call failed, in words the player can act on (shared by the
 * server routes and the game screen). The game never stalls on a failure: it
 * falls back to its rules and says which failure it was (owner, October 14:
 * "really make sure this is an AI-centric game" — a silent fallback hid that
 * the connection did not work).
 */

export type ModelFailure = 'no_key' | 'locked' | 'no_code' | 'auth' | 'model' | 'quota' | 'rate_limit' | 'timeout' | 'network' | 'bad_request' | 'unreadable' | 'unknown';

export const MODEL_FAILURES: readonly ModelFailure[] = ['no_key', 'locked', 'no_code', 'auth', 'model', 'quota', 'rate_limit', 'timeout', 'network', 'bad_request', 'unreadable', 'unknown'];

const TEXT: Record<ModelFailure, string> = {
  no_key: 'Kein KI-Schlüssel eingerichtet: OPENAI_API_KEY fehlt in .env.local (danach den Server neu starten).',
  locked: 'Die KI antwortet hier nur auf Geräten, die mit dem Zugangscode freigeschaltet sind (Einstellungen → KI-Einstellungen). Ohne sie spielt das Spiel nach seinen eigenen Regeln.',
  no_code: 'Die KI ist auf dieser Adresse aus, bis auf dem Server der Schlüssel (OPENAI_API_KEY_TESTING) und ein Zugangscode stehen (AI_ACCESS_CODE, mindestens 16 Zeichen), danach neu bereitstellen.',
  auth: 'Der API-Schlüssel wurde abgelehnt. Bitte den Schlüssel in .env.local prüfen.',
  model: 'Das gewählte Modell steht für diesen Schlüssel nicht zur Verfügung oder antwortet nicht über die Chat-Schnittstelle, die das Spiel nutzt. In den KI-Einstellungen ein anderes wählen (oder GM_MODEL in .env.local ändern).',
  quota: 'Das Kontingent des API-Schlüssels ist erschöpft (bei OpenAI das Ausgabenlimit des Schlüssels und das Guthaben prüfen).',
  rate_limit: 'OpenAI meldet ein Limit deines Kontos (Anfragen oder Tokens). Gleich noch einmal versuchen; hält es an, Guthaben und Limits bei OpenAI prüfen.',
  timeout: 'Die KI hat zu lange gebraucht und wurde abgebrochen.',
  network: 'Der Server erreicht OpenAI nicht (Netzwerk oder Proxy).',
  bad_request: 'OpenAI hat die Anfrage abgelehnt.',
  unreadable: 'Die Antwort der KI war nicht lesbar.',
  unknown: 'Unbekannter Fehler bei der KI.',
};

export const isModelFailure = (value: unknown): value is ModelFailure => typeof value === 'string' && (MODEL_FAILURES as readonly string[]).includes(value);

/** OpenAI's rate-limit message, read: which limit, how far over it, how long to wait. */
export interface RateLimit {
  unit?: 'requests' | 'tokens';
  per?: 'min' | 'day';
  limit?: number;
  requested?: number;
  /** A single request is larger than the limit itself: waiting does not help. */
  tooLarge: boolean;
  waitMs?: number;
  /** OpenAI says a payment method would raise the limit (the free tier). */
  noPayment: boolean;
}

/** "Please try again in 6m0s" / "in 1.5s" / "in 340ms" → milliseconds. */
function waitFrom(text: string): number | undefined {
  const span = /try again in ([\d.hms]+)/i.exec(text)?.[1];
  if (!span) return undefined;
  let ms = 0;
  for (const [, value, unit] of span.matchAll(/(\d+(?:\.\d+)?)(ms|h|m|s)/g)) ms += Number(value) * (unit === 'h' ? 3_600_000 : unit === 'm' ? 60_000 : unit === 's' ? 1_000 : 1);
  return ms > 0 ? Math.ceil(ms) : undefined;
}

export function readRateLimit(detail: string): RateLimit {
  const match = /on (requests|tokens) per (min|day)\b[^:]*:\s*Limit (\d+)(?:, Used (\d+))?, Requested (\d+)/i.exec(detail);
  const unit = match ? (match[1].toLowerCase() as 'requests' | 'tokens') : undefined;
  const limit = match ? Number(match[3]) : undefined;
  const requested = match ? Number(match[5]) : undefined;
  return {
    unit,
    per: match ? (match[2].toLowerCase() as 'min' | 'day') : undefined,
    limit,
    requested,
    tooLarge: /request too large/i.test(detail) || (limit !== undefined && requested !== undefined && requested > limit),
    waitMs: waitFrom(detail),
    noPayment: /payment method/i.test(detail),
  };
}

const n = (value: number) => value.toLocaleString('de-DE');

/** The rate limit in words the player can act on (owner, October 15: "warum funktioniert meine ai verbindung nicht?"). */
function rateLimitText(detail: string): string {
  const read = readRateLimit(detail);
  const what = read.unit === 'tokens' ? 'Tokens' : 'Anfragen';
  const per = read.per === 'day' ? 'pro Tag' : 'pro Minute';
  const sentences: string[] = [];
  if (read.tooLarge) {
    sentences.push(`Eine einzelne Anfrage des Game Masters${read.requested ? ` (${n(read.requested)} Tokens)` : ''} ist größer als das Limit deines OpenAI-Kontos${read.limit ? ` (${n(read.limit)} ${what} ${per})` : ''} – Warten hilft nicht.`);
  } else {
    sentences.push(`OpenAI-Limit deines Kontos erreicht${read.limit ? `: ${n(read.limit)} ${what} ${per}` : ''}.`);
    const when = read.waitMs ? (read.waitMs >= 90_000 ? `${Math.round(read.waitMs / 60_000)} min` : `${Math.max(1, Math.round(read.waitMs / 1000))} s`) : null;
    sentences.push(when ? `Wieder möglich in etwa ${when}.` : read.per === 'day' ? 'Erst später wieder möglich (Tageslimit).' : 'Gleich noch einmal versuchen.');
  }
  if (read.noPayment || read.tooLarge || read.per === 'day') sentences.push('Höhere Limits gibt es mit Guthaben bei OpenAI (platform.openai.com → Settings → Billing; die Limits stehen unter Settings → Limits).');
  return sentences.join(' ');
}

/** Provider detail without identifiers or links. */
const clean = (detail: string) => detail.replace(/sk-[A-Za-z0-9_-]+/g, 'sk-…').replace(/org-[A-Za-z0-9]+/g, 'org-…').replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim();

/** The player-facing sentence for a failure, with the provider's detail where it helps. */
export function failureText(failure: unknown, detail?: unknown): string {
  if (failure === 'rate_limit' && typeof detail === 'string' && detail.trim()) return rateLimitText(detail);
  const base = isModelFailure(failure) ? TEXT[failure] : TEXT.unknown;
  const extra = typeof detail === 'string' && detail.trim() && (failure === 'bad_request' || failure === 'unknown' || failure === 'model') ? ` (${clean(detail).slice(0, 160)})` : '';
  return base + extra;
}

/** What a connection test reports. */
export interface ModelCheck {
  available: boolean;
  ok?: boolean;
  model?: string;
  /** The thinking effort the test answered with (reasoning models). */
  effort?: string;
  ms?: number;
  error?: ModelFailure;
  message?: string;
}
