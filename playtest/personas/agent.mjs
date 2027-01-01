/**
 * The persona agent's pure parts: what it is told, what it may answer, how the
 * answers become reports and a digest. No browser and no network here, so the
 * contracts are unit-tested (`agent.test.ts`) and the runner (`run.mjs`) only
 * moves data between the page, the model and these functions.
 *
 * Every model answer is checked against a zod schema; a step that fails twice
 * is recorded as a failure of the run, never guessed (AGENTS.md, model output
 * is validated and logged).
 */
import { z } from 'zod';

export const FEELINGS = ['neugierig', 'begeistert', 'zufrieden', 'neutral', 'verwirrt', 'gelangweilt', 'frustriert', 'festgefahren'];
export const FINDING_KINDS = ['verwirrt', 'gelangweilt', 'begeistert', 'festgefahren', 'fehler', 'wunsch'];
export const ACTIONS = ['click', 'type', 'scroll_down', 'scroll_up', 'wait', 'back', 'quit'];

const severity = z.coerce.number().int().min(1).max(3);
const finding = z.object({ kind: z.enum(FINDING_KINDS), text: z.string().min(3), severity });

export const StepSchema = z.object({
  seeing: z.string().min(1),
  thought: z.string().min(1),
  feeling: z.enum(FEELINGS),
  finding: finding.nullish().transform(value => value ?? null),
  action: z.object({
    type: z.enum(ACTIONS),
    element: z.coerce.number().int().nonnegative().nullish(),
    text: z.string().nullish(),
    submit: z.boolean().nullish(),
  }).superRefine((action, ctx) => {
    if ((action.type === 'click' || action.type === 'type') && (action.element === undefined || action.element === null)) {
      ctx.addIssue({ code: 'custom', message: `${action.type} braucht "element" (die Nummer aus der Liste)` });
    }
    if (action.type === 'type' && !action.text?.trim()) ctx.addIssue({ code: 'custom', message: 'type braucht "text"' });
  }),
});

export const ReportSchema = z.object({
  summary: z.string().min(1),
  quote: z.string().min(1),
  understood: z.string().min(1),
  goalReached: z.boolean(),
  goalText: z.string().min(1),
  wouldReturn: z.coerce.number().int().min(0).max(10),
  moments: z.array(finding.extend({ step: z.coerce.number().int().min(0) })).max(10),
  suggestions: z.array(z.string()).max(6),
});

export const DigestSchema = z.object({
  themes: z.array(z.object({
    title: z.string().min(1),
    kind: z.enum(FINDING_KINDS),
    severity,
    personas: z.array(z.string()).min(1),
    // Only steps that exist: a wish from the persona's account has no step (0) and is dropped, not failed.
    evidence: z.array(z.object({ persona: z.string(), step: z.coerce.number().int().min(0) })).max(8).transform(list => list.filter(ev => ev.step >= 1)),
    what: z.string().min(1),
    fix: z.string().min(1),
  })).max(10),
  strengths: z.array(z.string()).max(6),
});

/** Parses a model's JSON answer against a schema: `{ ok, value }` or `{ ok: false, error }` naming what was wrong. */
export function parseAnswer(raw, schema) {
  let json;
  try {
    const text = String(raw ?? '').trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
    json = JSON.parse(text);
  } catch (error) {
    return { ok: false, error: `Kein gültiges JSON: ${error.message}` };
  }
  const result = schema.safeParse(json);
  if (result.success) return { ok: true, value: result.data };
  return { ok: false, error: result.error.issues.map(issue => `${issue.path.join('.') || '(Wurzel)'}: ${issue.message}`).join('; ') };
}

/** The persona's standing instructions. */
export function systemPrompt(persona) {
  const entry = {
    idea: `Du neigst dazu, eine eigene Idee auszuprobieren${persona.idea ? ` – etwa: „${persona.idea}“ (in deinen Worten, du darfst sie abwandeln)` : ''}.`,
    campaign: `Du willst am liebsten eine ganze Partei durch die Legislatur führen${persona.idea ? `; eine eigene Idee hättest du auch: „${persona.idea}“` : ''}.`,
    free: 'Du hast keinen Plan; du tippst, was dich anspringt.',
  }[persona.entry];
  return [
    `Du bist ${persona.name}. Du spielst zum ersten Mal „Mehrheiten“, ein Politikspiel im Browser, auf deinem Smartphone.`,
    '',
    `Wer du bist: ${persona.who}`,
    `Was du weißt: ${persona.knows}`,
    `Was du willst: ${persona.wants}`,
    `Wie du liest und tippst: ${persona.reads}`,
    `Wann du aufhörst: ${persona.quitsWhen}`,
    `Wie du einsteigst: ${entry}`,
    `Deine Geduld: etwa ${persona.patienceMinutes} Minuten, höchstens ${persona.maxSteps} Aktionen.`,
    '',
    'So spielst du:',
    '- Verhalte dich wie diese Person, nicht wie ein Softwaretester und nicht wie eine KI. Du kennst das Spiel nicht. Du weißt nur, was du auf dem Bildschirm siehst und vorher gesehen hast.',
    '- Jede Runde bekommst du einen Screenshot des Handybildschirms, den sichtbaren Text und eine nummerierte Liste der Bedienelemente. Wähle genau eine Aktion.',
    '- Bedienelemente mit „unterhalb“ oder „oberhalb“ siehst du gerade nicht. Um sie zu benutzen, müsstest du erst scrollen – tu das nur, wenn diese Person es tun würde.',
    '- Wenn etwas lädt, entscheide, ob du wartest (wait) – so lange, wie diese Person warten würde.',
    '- Beende (quit), sobald die Person das Handy jetzt weglegen würde: aus Langeweile, Frust, Überforderung – oder weil sie zufrieden ist.',
    '- Denke in der Ich-Form, in der Sprache dieser Person, kurz (ein bis drei Sätze).',
    '',
    'Befunde: Melde einen Befund („finding“) nur, wenn wirklich etwas passiert: du verstehst etwas nicht (verwirrt), es zieht sich (gelangweilt), etwas gefällt dir richtig (begeistert), du weißt nicht weiter (festgefahren), etwas ist kaputt oder sachlich falsch (fehler), oder du vermisst etwas (wunsch). Sonst „finding“: null. Schweregrad: 1 = kleine Irritation, 2 = deutlich spürbar, 3 = würde mich zum Aufhören bringen. Beschreibe konkret, was du gesehen hast (Wortlaut, Knopf, Stelle), nicht allgemein.',
    '',
    'Antworte nur mit einem JSON-Objekt:',
    '{',
    '  "seeing": "was du auf dem Bildschirm wahrnimmst, ein Satz",',
    '  "thought": "dein innerer Monolog",',
    `  "feeling": eines von ${FEELINGS.map(f => `"${f}"`).join(', ')},`,
    `  "finding": null oder {"kind": eines von ${FINDING_KINDS.map(f => `"${f}"`).join(', ')}, "text": "…", "severity": 1|2|3},`,
    '  "action": {"type": "click" | "type" | "scroll_down" | "scroll_up" | "wait" | "back" | "quit", "element": Nummer (bei click und type), "text": "nur bei type", "submit": true|false (bei type: danach Enter drücken)}',
    '}',
  ].join('\n');
}

/**
 * Prices in US dollars per million tokens (OpenAI list prices, checked December 4, 2026; gpt-6-luna January 1, 2027):
 * input, cached input, output (reasoning tokens are billed as output). An unknown model is
 * priced like gpt-5.4-mini so that the budget never reads as free.
 */
export const PRICES = {
  'gpt-6-luna': { input: 0.1, cached: 0.01, output: 0.5 },
  'gpt-5.4-mini': { input: 0.75, cached: 0.075, output: 4.5 },
  'gpt-5.4-nano': { input: 0.2, cached: 0.02, output: 1.25 },
  'gpt-5.4': { input: 2.5, cached: 0.25, output: 15 },
};

/** What one call cost in US dollars, from the API's `usage` (chat completions shape). */
export function usageCost(model, usage) {
  if (!usage) return 0;
  const price = PRICES[model] ?? PRICES[Object.keys(PRICES).find(name => model?.startsWith(`${name}-`)) ?? 'gpt-5.4-mini'];
  const input = usage.prompt_tokens ?? 0;
  const cached = Math.min(input, usage.prompt_tokens_details?.cached_tokens ?? 0);
  const output = usage.completion_tokens ?? 0;
  return ((input - cached) * price.input + cached * price.cached + output * price.output) / 1_000_000;
}

/** Dollars as German text: „0,42 $“. */
export const fmtDollars = value => `${(value ?? 0).toFixed(2).replace('.', ',')} $`;

const fmtMinutes = seconds => `${(seconds / 60).toFixed(1).replace('.', ',')} min`;

/** Where an element sits relative to what the player sees. */
const placeLabel = el => (el.place === 'visible' ? 'sichtbar' : el.place === 'below' ? 'unterhalb' : 'oberhalb');

/** One round's message: the screen as text, the elements and the recent past. */
export function stepPrompt({ persona, step, playedSec, observation, history, lastResult }) {
  const recent = history.slice(-8).map(h => `#${h.n} ${h.feeling}: ${h.thought} → ${describeAction(h.action, h.elementName)}${h.result ? ` (${h.result})` : ''}`);
  const elements = observation.elements.map(el =>
    `[${el.id}] ${el.role} „${el.name}“ – ${placeLabel(el)}${el.disabled ? ', deaktiviert' : ''}${el.value ? `, Inhalt: „${el.value}“` : ''}${el.options ? `, Optionen: ${el.options.map(option => `„${option}“`).join(', ')} (wählen: type mit dem Text einer Option)` : ''}`);
  return [
    `Aktion ${step} von höchstens ${persona.maxSteps}. Gespielte Zeit: etwa ${fmtMinutes(playedSec)} (deine Geduld: ${persona.patienceMinutes} min).`,
    recent.length ? `Bisher:\n${recent.join('\n')}` : 'Du hast das Spiel gerade geöffnet.',
    lastResult ? `Ergebnis deiner letzten Aktion: ${lastResult}` : '',
    '',
    `Seite: ${observation.title} (${observation.path})${observation.loading ? ' – es lädt noch etwas' : ''}`,
    `Scrollposition: ${observation.scrollPct} % (Seite ist ${observation.pages.toFixed(1).replace('.', ',')} Bildschirme lang)`,
    '',
    'Sichtbarer Text:',
    observation.text || '(kein Text sichtbar)',
    '',
    'Bedienelemente:',
    elements.length ? elements.join('\n') : '(keine)',
  ].filter(line => line !== '').join('\n');
}

export function describeAction(action, elementName) {
  switch (action.type) {
    case 'click': return `tippt auf „${elementName ?? `#${action.element}`}“`;
    case 'type': return `tippt „${action.text}“ in „${elementName ?? `#${action.element}`}“${action.submit ? ' und drückt Enter' : ''}`;
    case 'scroll_down': return 'scrollt nach unten';
    case 'scroll_up': return 'scrollt nach oben';
    case 'wait': return 'wartet';
    case 'back': return 'geht zurück';
    case 'quit': return 'legt das Handy weg';
    default: return action.type;
  }
}

/**
 * Estimated playing time of one step in seconds: the share of the visible
 * words this person reads at their speed (at most 45 s), a few seconds to act,
 * and the real time the page made them wait.
 */
export function stepSeconds(persona, words, waitedMs) {
  const reading = Math.min(45, (words * (persona.readShare ?? 0.5)) / ((persona.wpm ?? 200) / 60));
  return Math.round(reading + 4 + waitedMs / 1000);
}

/** The request for the persona's own account after the session. */
export function reportPrompt(persona, session) {
  const log = session.steps.map(s =>
    `#${s.n} [${s.feeling}] sieht: ${s.seeing} | denkt: ${s.thought} | ${describeAction(s.action, s.elementName)}${s.result ? ` (${s.result})` : ''}${s.finding ? ` | BEFUND ${s.finding.kind}/${s.finding.severity}: ${s.finding.text}` : ''}`);
  return {
    system: `Du bist ${persona.name}. ${persona.who} Du hast gerade „Mehrheiten“ gespielt, ein Politikspiel auf dem Handy. Jetzt erzählst du einer Spieleentwicklerin ehrlich, wie es war – in deinen Worten, aber konkret. Antworte nur mit JSON.`,
    user: [
      `Was du wolltest: ${persona.wants}`,
      `Die Sitzung endete: ${ENDINGS[session.ended] ?? session.ended}. Gespielt: etwa ${fmtMinutes(session.playedSec)}, ${session.steps.length} Aktionen.`,
      '',
      'Dein Protokoll:',
      log.join('\n'),
      '',
      'Antworte mit:',
      '{',
      '  "summary": "zwei bis drei Sätze aus Sicht einer Beobachterin: was diese Person tat, wo es hakte, wo es trug",',
      '  "quote": "ein, zwei Sätze in deiner eigenen Stimme",',
      '  "understood": "worum es in dem Spiel geht – so, wie du es verstanden hast",',
      '  "goalReached": true|false,',
      '  "goalText": "ob du erreicht hast, was du wolltest, und warum (nicht)",',
      '  "wouldReturn": 0–10 (würdest du es morgen von dir aus wieder öffnen? 0–3 nein, 4–6 vielleicht, wenn mich jemand erinnert, 7–8 ja, 9–10 ich erzähle anderen davon – ehrlich, nicht höflich),',
      `  "moments": [{"step": Nummer, "kind": eines von ${FINDING_KINDS.map(f => `"${f}"`).join(', ')}, "text": "konkret", "severity": 1|2|3}] (die bis zu acht wichtigsten Momente),`,
      '  "suggestions": ["was das Spiel für dich ändern sollte", …] (höchstens fünf, konkret)',
      '}',
    ].join('\n'),
  };
}

export const ENDINGS = {
  quit: 'die Person hat aufgehört',
  maxSteps: 'die Zahl der Aktionen war erreicht',
  stuck: 'mehrere Aktionen hintereinander gingen nicht',
  error: 'ein Fehler im Testlauf',
  budget: 'das Kostenlimit des Testlaufs war erreicht',
};

/** The request to cluster everyone's findings into themes for the backlog. */
export function digestPrompt(sessions) {
  const lines = sessions.flatMap(s => [
    `## ${s.persona.id} (${s.persona.name}), Ende: ${s.ended}, wiederkommen: ${s.report?.wouldReturn ?? '?'}/10`,
    ...s.steps.filter(step => step.finding).map(step => `- #${step.n} ${step.finding.kind}/${step.finding.severity}: ${step.finding.text} (Bildschirm: ${step.seeing})`),
    ...(s.report?.moments ?? []).map(m => `- Rückblick #${m.step} ${m.kind}/${m.severity}: ${m.text}`),
    ...(s.report?.suggestions ?? []).map(text => `- Vorschlag (ohne Schritt): ${text}`),
  ]);
  return {
    system: 'Du bist Lead Game Designer von „Mehrheiten“, einem Politikspiel für Menschen in ganz Deutschland. KI-Playtester-Personas haben das Spiel auf dem Handy gespielt. Fasse ihre Befunde zu Themen für das Backlog zusammen: dieselbe Ursache bei mehreren Personas ist ein Thema. Ordne nach Wirkung auf die ersten zehn Minuten und darauf, ob Menschen weiterspielen. Sei konkret (Bildschirm, Wortlaut), schlage eine konkrete Änderung vor und erfinde nichts, was nicht in den Befunden steht. Belege jedes Thema mit Schritten (#n oder Rückblick #n) aus den Protokollen – nur Nummern, die dort stehen. Antworte nur mit JSON.',
    user: [
      lines.join('\n'),
      '',
      'Antworte mit:',
      '{',
      `  "themes": [{"title": "kurz", "kind": eines von ${FINDING_KINDS.map(f => `"${f}"`).join(', ')}, "severity": 1|2|3, "personas": ["id", …], "evidence": [{"persona": "id", "step": Nummer}], "what": "was passiert, konkret", "fix": "konkreter Vorschlag"}] (höchstens acht, wichtigstes zuerst),`,
      '  "strengths": ["was trägt und erhalten bleiben soll", …] (höchstens fünf)',
      '}',
    ].join('\n'),
  };
}

/** Themes without a model: every finding of severity 2 or 3, most severe first. */
export function fallbackDigest(sessions) {
  const themes = sessions
    .flatMap(s => s.steps.filter(step => step.finding && step.finding.kind !== 'begeistert' && step.finding.severity >= 2)
      .map(step => ({ ...step.finding, persona: s.persona.id, step: step.n })))
    .sort((a, b) => b.severity - a.severity)
    .slice(0, 8)
    .map(f => ({ title: f.text.slice(0, 70), kind: f.kind, severity: f.severity, personas: [f.persona], evidence: [{ persona: f.persona, step: f.step }], what: f.text, fix: '—' }));
  const strengths = sessions.flatMap(s => s.steps.filter(step => step.finding?.kind === 'begeistert').map(step => `${step.finding.text} (${s.persona.id})`)).slice(0, 5);
  return { themes, strengths };
}

/** A quote without the quotation marks a model sometimes adds itself. */
export const unquote = text => String(text ?? '').trim().replace(/^[„“"'‚‘»«]+|[„“"'‚‘»«]+$/g, '').trim();

const KIND_LABEL = { verwirrt: 'Verwirrt', gelangweilt: 'Gelangweilt', begeistert: 'Begeistert', festgefahren: 'Festgefahren', fehler: 'Fehler', wunsch: 'Wunsch' };
const SEVERITY_LABEL = ['', 'klein', 'deutlich', 'Abbruchgrund'];
const ENDING_SHORT = { quit: 'aufgehört', maxSteps: 'Limit', stuck: 'festgefahren', error: 'Testfehler', budget: 'Kostenlimit' };

/** The whole run as Markdown: the table, the themes, each persona, technical errors, lines for now.md. */
export function renderDigest(run, { thumbs = false } = {}) {
  const { sessions, digest, meta } = run;
  // The screenshot of a step, relative to the digest: full size in the run folder, phone size where published.
  const shotOf = (session, n) => {
    const step = session.steps.find(s => s.n === n);
    return step ? (thumbs ? step.thumb : step.screenshot) : undefined;
  };
  const evidenceLine = ev => {
    const session = sessions.find(s => s.persona.id === ev.persona);
    const step = session?.steps.find(s => s.n === ev.step);
    if (!session || !step) return null;
    const shot = shotOf(session, step.n);
    return `${session.persona.name.split(',')[0]} #${step.n}: „${step.thought}“${shot ? ` [Screenshot](${shot})` : ''}`;
  };
  const out = [];
  out.push(`# KI-Playtest mit Personas – ${meta.date}`, '');
  out.push(`Build \`${meta.commit}\` · Persona-Modell \`${meta.model}\` · Seed ${meta.seed} · Game Master ${meta.liveGameMaster ? 'live' : 'ohne Modell'} · ${meta.viewport.width}×${meta.viewport.height} (Handy)`, '');
  if (meta.cost) {
    const { personas: p = 0, gameMaster: gm = 0, budget } = meta.cost;
    out.push(`Kosten: ${fmtDollars(p + gm)} (Personas ${fmtDollars(p)}, Game Master ${meta.cost.gameMasterLogged === false ? 'nicht gemessen' : fmtDollars(gm)})${budget ? ` · Limit ${fmtDollars(budget)}` : ''}`, '');
  }
  out.push('> Simulierte Spieler, kein beobachteter Playtest (Vision 11.5, Lücke G47): Die Personas finden Reibung – Wortlaut, Sackgassen, Wartezeiten, Fachsprache. Ob Menschen das Spiel verstehen und mögen, zeigen nur Menschen.', '');
  out.push('## Auf einen Blick', '');
  out.push('| Persona | Aktionen | Spielzeit | Ende | Wiederkommen | Ziel erreicht | Modell-Tokens | Kosten |', '|---|---|---|---|---|---|---|---|');
  for (const s of sessions) {
    out.push(`| ${s.persona.name} | ${s.steps.length} | ${fmtMinutes(s.playedSec)} | ${ENDING_SHORT[s.ended] ?? s.ended} | ${s.report ? `${s.report.wouldReturn}/10` : '–'} | ${s.report ? (s.report.goalReached ? 'ja' : 'nein') : '–'} | ${(s.tokens ?? 0).toLocaleString('de-DE')} | ${s.cost === undefined ? '–' : fmtDollars(s.cost)} |`);
  }
  out.push('');
  out.push('## Die wichtigsten Befunde', '');
  digest.themes.forEach((theme, i) => {
    out.push(`### ${i + 1}. ${theme.title}`);
    out.push(`*${KIND_LABEL[theme.kind]} · ${SEVERITY_LABEL[theme.severity]} · ${theme.personas.join(', ')}*`, '');
    out.push(theme.what, '');
    out.push(`**Vorschlag:** ${theme.fix}`, '');
    for (const line of theme.evidence.map(evidenceLine).filter(Boolean)) out.push(`- ${line}`);
    out.push('');
  });
  if (digest.strengths.length) {
    out.push('## Was trägt', '', ...digest.strengths.map(text => `- ${text}`), '');
  }
  out.push('## Die Personas', '');
  for (const s of sessions) {
    out.push(`### ${s.persona.name}`, '');
    if (s.report) {
      out.push(`> „${unquote(s.report.quote)}“`, '');
      out.push(s.report.summary, '');
      out.push(`**Verstanden:** ${s.report.understood}  `, `**Ziel:** ${s.report.goalText}`, '');
      if (s.report.moments.length) {
        out.push('| # | Moment | | Screenshot |', '|---|---|---|---|');
        for (const m of s.report.moments) {
          const shot = shotOf(s, m.step);
          out.push(`| ${m.step} | ${KIND_LABEL[m.kind]} (${m.severity}) | ${m.text.replace(/\|/g, '/')} | ${shot ? `[ansehen](${shot})` : ''} |`);
        }
        out.push('');
      }
      if (s.report.suggestions.length) out.push('Wünsche:', ...s.report.suggestions.map(text => `- ${text}`), '');
    } else {
      out.push(`Kein Bericht (${s.failure ?? 'unbekannt'}).`, '');
    }
  }
  const tech = sessions.flatMap(s => [...(s.errors?.page ?? []), ...(s.errors?.console ?? []), ...(s.errors?.http ?? [])].map(e => `${s.persona.id}: ${e}`));
  out.push('## Technische Fehler', '');
  out.push(tech.length ? [...new Set(tech)].slice(0, 30).map(e => `- \`${e.slice(0, 220).replace(/`/g, "'")}\``).join('\n') : 'Keine Seitenfehler, Konsolenfehler oder Serverfehler (5xx).', '');
  out.push('## Für now.md und das Backlog', '');
  for (const theme of digest.themes.slice(0, 5)) out.push(`- **${theme.title}** (${theme.personas.join(', ')}; ${SEVERITY_LABEL[theme.severity]}): ${theme.fix}`);
  out.push('');
  return out.join('\n');
}

const esc = value => String(value ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const FEELING_ICON = { neugierig: '🤔', begeistert: '🤩', zufrieden: '🙂', neutral: '😐', verwirrt: '😕', gelangweilt: '🥱', frustriert: '😤', festgefahren: '🧱' };

/** A phone-friendly page of every step with its screenshot, for looking through a run. */
export function renderGallery(run) {
  const { sessions, meta } = run;
  const persona = s => `
<section id="${esc(s.persona.id)}">
  <h2>${esc(s.persona.name)}</h2>
  ${s.report ? `<blockquote>„${esc(unquote(s.report.quote))}“</blockquote><p class="meta">Wiederkommen ${s.report.wouldReturn}/10 · ${esc(ENDING_SHORT[s.ended] ?? s.ended)} · ${s.steps.length} Aktionen</p>` : ''}
  <ol>${s.steps.map(step => `
    <li class="${step.finding ? `f-${esc(step.finding.kind)}` : ''}">
      ${step.screenshot ? `<a href="${esc(step.screenshot)}"><img loading="lazy" src="${esc(step.screenshot)}" alt="Schritt ${step.n}"></a>` : ''}
      <div><p class="n">#${step.n} ${FEELING_ICON[step.feeling] ?? ''} ${esc(step.feeling)}</p>
      <p>${esc(step.thought)}</p>
      <p class="act">→ ${esc(describeAction(step.action, step.elementName))}${step.result ? ` <span>(${esc(step.result)})</span>` : ''}</p>
      ${step.finding ? `<p class="finding">${esc(KIND_LABEL[step.finding.kind])} (${step.finding.severity}): ${esc(step.finding.text)}</p>` : ''}</div>
    </li>`).join('')}
  </ol>
</section>`;
  return `<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Persona-Playtest ${esc(meta.date)}</title>
<style>
:root{--bg:#fafaf9;--fg:#1c1917;--muted:#78716c;--card:#fff;--line:#e7e5e4;--warn:#b45309;--bad:#b91c1c;--good:#15803d}
@media (prefers-color-scheme:dark){:root{--bg:#1c1917;--fg:#f5f5f4;--muted:#a8a29e;--card:#292524;--line:#44403c}}
body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.45 system-ui,sans-serif}
main{max-width:760px;margin:0 auto;padding:16px}
nav a{margin-right:12px;color:inherit}
h2{margin-top:40px}
blockquote{margin:0;font-style:italic}
.meta,.n,.act span{color:var(--muted);font-size:14px}
ol{list-style:none;padding:0}
li{display:grid;grid-template-columns:120px 1fr;gap:12px;padding:12px 0;border-top:1px solid var(--line)}
li img{width:120px;border-radius:8px;border:1px solid var(--line)}
li p{margin:0 0 6px}
.finding{font-weight:600;color:var(--warn)}
.f-fehler .finding,.f-festgefahren .finding{color:var(--bad)}
.f-begeistert .finding{color:var(--good)}
</style></head><body><main>
<h1>Persona-Playtest ${esc(meta.date)}</h1>
<p class="meta">Build ${esc(meta.commit)} · Modell ${esc(meta.model)} · Seed ${esc(meta.seed)}</p>
<nav>${sessions.map(s => `<a href="#${esc(s.persona.id)}">${esc(s.persona.name.split(',')[0])}</a>`).join('')}</nav>
${sessions.map(persona).join('\n')}
</main></body></html>`;
}
