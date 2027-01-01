/**
 * Which model does which job (owner, October 28: "I would like the option to
 * adjust the LLMs … and that there is no timeout issue in case some of the
 * better LLMs need some more time"). The player chooses per role in the
 * browser; the request carries the choice; the server validates it. Shared by
 * client and server (no network, no storage here).
 *
 * Every role uses the same OpenAI key. What a model answered is logged with
 * its name and effort, so a replay never asks again — whichever model is
 * chosen later.
 */

export type AiRole = 'gm' | 'narrator' | 'press' | 'goals' | 'transcribe';
export type Effort = 'minimal' | 'low' | 'medium' | 'high';

export const EFFORTS: readonly Effort[] = ['minimal', 'low', 'medium', 'high'];

export interface AiRoleInfo {
  id: AiRole;
  label: string;
  /** What the role does in the game, for the settings. */
  does: string;
  /** Whether the role uses a chat model (thinking effort applies) or a speech model. */
  kind: 'chat' | 'speech';
}

export const AI_ROLES: AiRoleInfo[] = [
  { id: 'gm', label: 'Game Master', kind: 'chat', does: 'Liest deine Absichten („Ich möchte …“), urteilt über rote Linien, entscheidet, was Personen und Parteien von sich aus tun, und entwirft Regeln, die die Welt noch nicht kennt.' },
  { id: 'narrator', label: 'Erzählerin und Schlagzeilen', kind: 'chat', does: 'Die Zeile deiner Büroleiterin und die Schlagzeilen von BILD, taz und FAZ zu jedem Monat und am Ende einer Idee.' },
  { id: 'press', label: 'Pressestelle', kind: 'chat', does: 'Das Medienecho auf deine Pressemitteilungen: drei Zeitungen und eine Analyse, die die Welt einordnet.' },
  { id: 'goals', label: 'Ziele übersetzen', kind: 'chat', does: 'Macht aus deinen Zielen in eigenen Worten prüfbare Bedingungen über die Welt.' },
  { id: 'transcribe', label: 'Sprachnotizen', kind: 'speech', does: 'Schreibt deine Playtest-Sprachnotizen ab.' },
];

/**
 * The model for reading an idea and drafting a rule, unless the player or
 * `GM_MODEL` chose one (January 1, 2027): the two large requests of the game. Measured on the same ideas, gpt-6-luna held every
 * check gpt-5.4-mini held at about a seventh of the cost and 1.5 times the
 * time (reading ~5 s, drafting ~12 s). Persons, goals, the narrator and the
 * press stay on the default: there it was flatter, slower or refused more.
 */
export const IDEA_MODEL = 'gpt-6-luna';

/** How long a model may answer (minutes), as the player can choose it. */
export const WAIT_CHOICES = [2, 5, 10, 15] as const;
/** The default patience: generous, because a hanging call can always be skipped at the end of a month. */
export const DEFAULT_WAIT_MINUTES = 5;
export const MIN_TIMEOUT_MS = 10_000;
export const MAX_TIMEOUT_MS = 15 * 60_000;

/** What a request may carry beside its task. */
export interface AiRequestOptions {
  model?: string;
  effort?: Effort;
  timeoutMs?: number;
}

/** Chat models of the OpenAI interface this game speaks to. */
export const CHAT_MODEL_PATTERN = /^(gpt-[a-z0-9.-]+|o\d[a-z0-9.-]*|chatgpt-[a-z0-9.-]+)$/i;
/** Speech-to-text models. */
export const SPEECH_MODEL_PATTERN = /^(gpt-[a-z0-9.-]*transcribe[a-z0-9.-]*|whisper-[a-z0-9.-]+)$/i;
/**
 * Models that think before answering and take a thinking effort: the o-series
 * and every GPT from 5 on (gpt-5.4-mini, gpt-6.1-…), except the chat
 * snapshots that answer without thinking (gpt-5-chat-latest).
 */
export const reasoningModel = (model: string): boolean => /^(o\d|gpt-([5-9]|\d{2,})(\.|-|$))/i.test(model) && !/-chat/i.test(model);

/** The options of a request, validated: an unknown model, effort or an absurd timeout is dropped, never trusted. */
export function readAiOptions(body: unknown, speech = false): AiRequestOptions {
  if (!body || typeof body !== 'object') return {};
  const raw = body as Record<string, unknown>;
  const options: AiRequestOptions = {};
  const pattern = speech ? SPEECH_MODEL_PATTERN : CHAT_MODEL_PATTERN;
  if (typeof raw.model === 'string' && pattern.test(raw.model.trim())) options.model = raw.model.trim();
  if (typeof raw.effort === 'string' && (EFFORTS as readonly string[]).includes(raw.effort)) options.effort = raw.effort as Effort;
  const timeout = Number(raw.timeoutMs);
  if (Number.isFinite(timeout) && timeout > 0) options.timeoutMs = Math.round(Math.min(MAX_TIMEOUT_MS, Math.max(MIN_TIMEOUT_MS, timeout)));
  return options;
}

/** What `/api/models` reports: whether a key is set, the server's defaults and the models the key can use. */
export interface ModelList {
  available: boolean;
  /** Why the AI is off although a key may be set: the device is not unlocked, or the deployment has no access code. */
  reason?: string;
  message?: string;
  /** What the server uses when the player chooses nothing. */
  defaults: { model: string; /** Reading ideas and drafting rules, where that is another model. */ ideas?: string; effort: string | null; timeoutMs: number; transcribe: string };
  chat: string[];
  speech: string[];
  /** Why the list is empty although a key is set. */
  error?: string;
}
