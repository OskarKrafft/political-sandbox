/**
 * The key a model call spends. `OPENAI_API_KEY_TESTING` is the owner's own
 * and set only on the live deployment; everywhere else it is absent and
 * `OPENAI_API_KEY` (a developer's or an agent session's key) is used.
 * Routes ask `aiRefusal` first, which turns a deployment without the owner's
 * key away, so a deployment never falls back to the other one.
 */
export const openAiKey = (): string | undefined => process.env.OPENAI_API_KEY_TESTING?.trim() || process.env.OPENAI_API_KEY?.trim() || undefined;
