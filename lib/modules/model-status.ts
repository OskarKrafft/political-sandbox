/**
 * Why a model call failed, in words the player can act on (shared by the
 * server routes and the game screen). The game never stalls on a failure: it
 * falls back to its rules and says which failure it was (owner, October 14:
 * "really make sure this is an AI-centric game" — a silent fallback hid that
 * the connection did not work).
 */

export type ModelFailure = 'no_key' | 'auth' | 'model' | 'quota' | 'rate_limit' | 'timeout' | 'network' | 'bad_request' | 'unreadable' | 'unknown';

export const MODEL_FAILURES: readonly ModelFailure[] = ['no_key', 'auth', 'model', 'quota', 'rate_limit', 'timeout', 'network', 'bad_request', 'unreadable', 'unknown'];

const TEXT: Record<ModelFailure, string> = {
  no_key: 'Kein KI-Schlüssel eingerichtet: OPENAI_API_KEY fehlt in .env.local (danach den Server neu starten).',
  auth: 'Der API-Schlüssel wurde abgelehnt. Bitte den Schlüssel in .env.local prüfen.',
  model: 'Das gewählte Modell ist für diesen Schlüssel nicht verfügbar. GM_MODEL in .env.local ändern oder weglassen.',
  quota: 'Das Kontingent des API-Schlüssels ist erschöpft (Abrechnung bei OpenAI prüfen).',
  rate_limit: 'Zu viele Anfragen in kurzer Zeit. Gleich noch einmal versuchen.',
  timeout: 'Die KI hat zu lange gebraucht und wurde abgebrochen.',
  network: 'Der Server erreicht OpenAI nicht (Netzwerk oder Proxy).',
  bad_request: 'OpenAI hat die Anfrage abgelehnt.',
  unreadable: 'Die Antwort der KI war nicht lesbar.',
  unknown: 'Unbekannter Fehler bei der KI.',
};

export const isModelFailure = (value: unknown): value is ModelFailure => typeof value === 'string' && (MODEL_FAILURES as readonly string[]).includes(value);

/** The player-facing sentence for a failure, with the provider's detail where it helps. */
export function failureText(failure: unknown, detail?: unknown): string {
  const base = isModelFailure(failure) ? TEXT[failure] : TEXT.unknown;
  const extra = typeof detail === 'string' && detail.trim() && (failure === 'bad_request' || failure === 'unknown' || failure === 'model') ? ` (${detail.trim().slice(0, 160)})` : '';
  return base + extra;
}

/** What a connection test reports. */
export interface ModelCheck {
  available: boolean;
  ok?: boolean;
  model?: string;
  ms?: number;
  error?: ModelFailure;
  message?: string;
}
