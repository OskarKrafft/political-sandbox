#!/usr/bin/env node
/**
 * AI playtester personas (`npm run playtest:personas`): each persona plays the
 * real game in a phone-sized Chromium with the live Game Master. Every round a
 * model sees the screenshot, the visible text and the numbered controls, and
 * answers as the persona with one action and, when something happens, a
 * finding. At the end each persona tells how it was; one more call clusters
 * everyone's findings into themes for the backlog.
 *
 * Output: playtest-output/personas/<stamp>/ — digest.md, index.html (every
 * step with its screenshot, for a phone), run.json, calls.jsonl (every model
 * call and its raw answer), <persona>/NN.jpg. With --publish the digest and
 * the screenshots it cites go to docs/playtesting/personas/<date>/.
 *
 * Settings (environment): PERSONAS=lena,murat (default all), PERSONA_MODEL
 * (default gpt-5.4-mini), PERSONA_EFFORT (default low), PERSONA_STEPS (caps
 * every persona's actions, for a quick run), PERSONA_PARALLEL (default 3),
 * PERSONA_SEED (default 42), PERSONA_BASE_URL (play a running server instead
 * of starting `next start` on port 3200), PERSONA_BUILD=1 (build first even
 * if a build exists), PERSONA_BUDGET_USD (default 1.50: the whole run's cost
 * cap, personas plus the Game Master the run triggers; personas stop at the
 * next step once it is spent, 0 = no cap), PLAYWRIGHT_CHROMIUM_EXECUTABLE.
 *
 * Cost (December 4, measured with gpt-5.4-mini): ~0.3 ct per persona step
 * (~2,300 input and ~170 output tokens) since the screenshot goes to the model
 * at phone size (~430 tokens instead of ~1,600 at 2×), plus about as much
 * again for the Game Master the run triggers. Every run ends with its cost
 * (digest, console); now.md has the estimate per run. The key: OPENAI_API_KEY
 * or `.env.local`; the server gets it too, so the Game Master is live.
 */
import { chromium } from 'playwright';
import OpenAI from 'openai';
import { spawn, execSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync, appendFileSync, copyFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PERSONAS, selectPersonas } from './personas.mjs';
import {
  StepSchema, ReportSchema, DigestSchema, parseAnswer, systemPrompt, stepPrompt, reportPrompt, digestPrompt,
  fallbackDigest, renderDigest, renderGallery, stepSeconds, usageCost, fmtDollars,
} from './agent.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const args = new Set(process.argv.slice(2));
const env = process.env;

// The key from the environment or .env.local (never printed, never written).
if (!env.OPENAI_API_KEY && existsSync(join(root, '.env.local'))) {
  for (const line of readFileSync(join(root, '.env.local'), 'utf8').split('\n')) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*"?([^"\n]*)"?\s*$/);
    if (match && !env[match[1]]) env[match[1]] = match[2];
  }
}
if (!env.OPENAI_API_KEY) {
  console.error('OPENAI_API_KEY fehlt (Umgebung oder .env.local). Die Personas brauchen ein Modell.');
  process.exit(1);
}

const MODEL = env.PERSONA_MODEL?.trim() || 'gpt-5.4-mini';
const EFFORT = env.PERSONA_EFFORT?.trim() || 'low';
const SEED = Number(env.PERSONA_SEED ?? 42);
const PARALLEL = Math.max(1, Number(env.PERSONA_PARALLEL ?? 3));
const STEP_CAP = env.PERSONA_STEPS ? Number(env.PERSONA_STEPS) : undefined;
const BUDGET = Math.max(0, Number(env.PERSONA_BUDGET_USD ?? 1.5) || 0);
const VIEWPORT = { width: 390, height: 844 };
const personas = selectPersonas(env.PERSONAS, PERSONAS).map(p => (STEP_CAP ? { ...p, maxSteps: Math.min(p.maxSteps, STEP_CAP) } : p));

const berlin = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin', dateStyle: 'short', timeStyle: 'short' }).format(new Date());
const date = berlin.slice(0, 10);
const stamp = berlin.replace(' ', '_').replace(':', '');
// `--render=<run folder>` clusters and renders an earlier run again (after a change to the digest) without playing.
const renderFrom = process.argv.find(arg => arg.startsWith('--render='))?.slice('--render='.length);
const outDir = renderFrom ? resolve(renderFrom) : join(root, 'playtest-output', 'personas', stamp);
mkdirSync(outDir, { recursive: true });
const callsLog = join(outDir, 'calls.jsonl');
// The server the run starts logs the usage of every Game Master call here (MODEL_USAGE_LOG, lib/server/model.ts).
const gmUsageLog = join(outDir, 'gm-usage.jsonl');
let commit = 'unbekannt';
try { commit = execSync('git rev-parse --short HEAD', { cwd: root }).toString().trim(); } catch { /* not a checkout */ }

// ---------- the model ----------

const client = new OpenAI({ apiKey: env.OPENAI_API_KEY, timeout: 180_000, maxRetries: 2 });
let effortRefused = false;
let personaSpent = 0;

/** What the Game Master calls of this run cost so far (only when the run started the server itself). */
function gameMasterSpent() {
  if (!existsSync(gmUsageLog)) return 0;
  return readFileSync(gmUsageLog, 'utf8').split('\n').filter(Boolean).reduce((sum, line) => {
    try { const entry = JSON.parse(line); return sum + usageCost(entry.model, entry.usage); } catch { return sum; }
  }, 0);
}
const spent = () => personaSpent + gameMasterSpent();

/** One JSON call, validated against `schema`; one more try that names what was wrong. Logged with its raw answer. */
async function ask({ persona, step, kind, system, user, image, schema }) {
  const messages = [
    { role: 'system', content: system },
    // At phone size (390×844 css px) the screenshot costs ~430 tokens; at 2× it cost ~1,600 and showed the model nothing the text does not say.
    { role: 'user', content: image ? [{ type: 'text', text: user }, { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${image}`, detail: 'high' } }] : user },
  ];
  let tokens = 0;
  let cost = 0;
  for (let attempt = 1; attempt <= 2; attempt++) {
    const started = Date.now();
    let raw = '';
    let usage;
    try {
      const request = { model: MODEL, messages, response_format: { type: 'json_object' }, prompt_cache_key: `persona-${persona}-${kind}`, ...(effortRefused ? {} : { reasoning_effort: EFFORT }) };
      let completion;
      try {
        completion = await client.chat.completions.create(request);
      } catch (error) {
        if (error?.status !== 400 || !/reasoning/i.test(error?.message ?? '')) throw error;
        effortRefused = true;
        delete request.reasoning_effort;
        completion = await client.chat.completions.create(request);
      }
      raw = completion.choices[0]?.message?.content ?? '';
      usage = completion.usage;
      tokens += usage?.total_tokens ?? 0;
      const callCost = usageCost(MODEL, usage);
      cost += callCost;
      personaSpent += callCost;
    } catch (error) {
      appendFileSync(callsLog, `${JSON.stringify({ persona, step, kind, attempt, ms: Date.now() - started, error: String(error?.message ?? error).slice(0, 400) })}\n`);
      if (attempt === 2) return { ok: false, error: String(error?.message ?? error), tokens, cost };
      continue;
    }
    const parsed = parseAnswer(raw, schema);
    appendFileSync(callsLog, `${JSON.stringify({ persona, step, kind, attempt, model: MODEL, ms: Date.now() - started, usage, user: user.slice(0, 4000), raw, valid: parsed.ok, error: parsed.ok ? undefined : parsed.error })}\n`);
    if (parsed.ok) return { ok: true, value: parsed.value, tokens, cost };
    messages.push({ role: 'assistant', content: raw }, { role: 'user', content: `Deine Antwort passt nicht zum Format: ${parsed.error}. Antworte noch einmal, nur mit dem JSON-Objekt.` });
  }
  return { ok: false, error: 'zweimal ungültig', tokens, cost };
}

// ---------- the server ----------

let server;
async function startServer() {
  if (env.PERSONA_BASE_URL) return env.PERSONA_BASE_URL.replace(/\/$/, '');
  if (args.has('--build') || env.PERSONA_BUILD === '1' || !existsSync(join(root, '.next', 'BUILD_ID'))) {
    console.log('Baue die App (npm run build) …');
    execSync('npm run build', { cwd: root, stdio: 'inherit', env: { ...env, NEXT_TELEMETRY_DISABLED: '1' } });
  }
  const port = Number(env.PERSONA_PORT ?? 3200);
  server = spawn(join(root, 'node_modules', '.bin', 'next'), ['start', '-H', '127.0.0.1', '-p', String(port)], {
    cwd: root, env: { ...env, NEXT_TELEMETRY_DISABLED: '1', MODEL_USAGE_LOG: gmUsageLog }, stdio: ['ignore', 'pipe', 'pipe'],
  });
  server.stderr.on('data', chunk => appendFileSync(join(outDir, 'server.log'), chunk));
  server.stdout.on('data', chunk => appendFileSync(join(outDir, 'server.log'), chunk));
  const base = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 90; i++) {
    try { if ((await fetch(`${base}/de`)).ok) return base; } catch { /* not up yet */ }
    await new Promise(r => setTimeout(r, 1000));
  }
  throw new Error(`Der Server auf ${base} antwortet nicht (siehe ${join(outDir, 'server.log')}).`);
}
const stopServer = () => { try { server?.kill('SIGTERM'); } catch { /* gone */ } };
process.on('exit', stopServer);
process.on('SIGINT', () => { stopServer(); process.exit(130); });

// ---------- the page ----------

/** Labels the controls a player could use and reads what is on the screen. Runs in the page. */
function readScreen() {
  const H = window.innerHeight;
  document.querySelectorAll('[data-pt]').forEach(el => el.removeAttribute('data-pt'));
  const hidden = el => !!el.closest('[aria-hidden="true"], [inert]');
  const box = el => {
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return null;
    const style = getComputedStyle(el);
    if (style.visibility === 'hidden' || style.display === 'none' || Number(style.opacity) === 0 || hidden(el)) return null;
    return r;
  };
  const clean = text => String(text ?? '').replace(/\s+/g, ' ').trim();
  const nameOf = el => clean(
    el.getAttribute('aria-label')
    || (el.getAttribute('aria-labelledby') ?? '').split(/\s+/).map(id => document.getElementById(id)?.innerText ?? '').join(' ')
    || (el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`)?.innerText)
    || el.innerText
    || el.getAttribute('placeholder') || el.getAttribute('title')
    || el.querySelector('[aria-label]')?.getAttribute('aria-label'),
  ).slice(0, 100) || '(ohne Beschriftung)';
  const TAG_ROLE = { A: 'link', BUTTON: 'button', TEXTAREA: 'textfeld', SELECT: 'auswahl', SUMMARY: 'aufklappen' };
  const selector = 'button, a[href], input:not([type=hidden]), textarea, select, summary, [role=button], [role=tab], [role=radio], [role=checkbox], [role=switch], [role=link], [role=menuitem], [role=option], [role=slider], [contenteditable=""], [contenteditable=true]';
  const found = [];
  for (const el of document.querySelectorAll(selector)) {
    if (found.some(f => f.el.contains(el))) continue; // a control inside a control counts once
    const r = box(el);
    if (!r) continue;
    const role = el.getAttribute('role') || (el.tagName === 'INPUT' ? (['checkbox', 'radio', 'range'].includes(el.type) ? el.type : 'textfeld') : TAG_ROLE[el.tagName]) || el.tagName.toLowerCase();
    const place = r.bottom <= 0 ? 'above' : r.top >= H ? 'below' : 'visible';
    const value = (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') && el.type !== 'checkbox' && el.type !== 'radio' ? clean(el.value).slice(0, 80)
      : el.tagName === 'SELECT' ? clean(el.selectedOptions[0]?.text ?? '').slice(0, 80) : '';
    // A phone opens its own picker for a list; the agent sees the options instead (persona run 11 tapped a closed list nine times).
    const options = el.tagName === 'SELECT' ? [...el.options].filter(option => option.value !== '').map(option => clean(option.text).slice(0, 60)).slice(0, 40) : undefined;
    // The options' values, in the same order: a label cut to 60 characters names no option (quick check, December 23, 2026:
    // Selin's pick of „SPD – Regierungsfraktion: …“ timed out four times).
    const values = el.tagName === 'SELECT' ? [...el.options].filter(option => option.value !== '').map(option => option.value).slice(0, 40) : undefined;
    const checked = el.getAttribute('aria-checked') === 'true' || el.getAttribute('aria-selected') === 'true' || el.getAttribute('aria-pressed') === 'true' || el.checked;
    found.push({ el, values, role: checked ? `${role} (gewählt)` : role, name: el.tagName === 'SELECT' ? clean(el.getAttribute('aria-label') || (el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`)?.innerText) || el.options[0]?.text || '').slice(0, 100) || '(ohne Beschriftung)' : nameOf(el), place, disabled: el.disabled || el.getAttribute('aria-disabled') === 'true', value, options, top: r.top });
  }
  const visible = found.filter(f => f.place === 'visible');
  const below = found.filter(f => f.place === 'below').slice(0, 20);
  const above = found.filter(f => f.place === 'above').slice(-8);
  const elements = [...visible, ...below, ...above].slice(0, 70).map((f, i) => {
    f.el.setAttribute('data-pt', String(i + 1));
    return { id: i + 1, role: f.role, name: f.name, place: f.place, disabled: f.disabled, value: f.value, ...(f.options ? { options: f.options, values: f.values } : {}) };
  });
  // The text on the screen, in reading order.
  const parts = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let last = null;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = clean(node.textContent);
    if (!text) continue;
    const parent = node.parentElement;
    if (!parent || ['SCRIPT', 'STYLE', 'NOSCRIPT'].includes(parent.tagName)) continue;
    const r = box(parent);
    if (!r || r.bottom <= 0 || r.top >= H) continue;
    if (parent === last) parts[parts.length - 1] += ` ${text}`; else parts.push(text);
    last = parent;
  }
  const text = parts.join('\n').slice(0, 3500);
  const doc = document.scrollingElement ?? document.documentElement;
  const max = Math.max(1, doc.scrollHeight - H);
  const loading = [...document.querySelectorAll('[aria-busy="true"], [role="progressbar"], .animate-spin')].some(el => box(el));
  return {
    title: document.title, path: location.pathname + location.search, text, words: text.split(/\s+/).filter(Boolean).length,
    elements, scrollPct: Math.round((window.scrollY / max) * 100), pages: doc.scrollHeight / H, loading,
    heading: clean(document.querySelector('h1')?.innerText).slice(0, 120),
  };
}

/**
 * Waits for the page to come to rest: the network quiet (at most `ms`), the
 * turning month gone (persona quick check, December 23, 2026: the screenshot
 * caught the full-screen month turn, its controls listed only „Notiz“, and the
 * persona reported a missing „Weiter“ button), and a moment for animations.
 */
async function settle(page, ms = 10_000) {
  const started = Date.now();
  await page.waitForLoadState('networkidle', { timeout: ms }).catch(() => {});
  await page.locator('.month-turn').first().waitFor({ state: 'detached', timeout: ms }).catch(() => {});
  await page.waitForTimeout(700);
  return Date.now() - started;
}

/** Carries out one action and says what visibly changed. */
async function act(page, action, before) {
  const target = action.element ? page.locator(`[data-pt="${action.element}"]`).first() : null;
  const element = action.element ? before.elements.find(el => el.id === action.element) : null;
  if ((action.type === 'click' || action.type === 'type') && (!element || !(await target.count()))) {
    return { result: `Element ${action.element} gibt es nicht`, failed: true, waited: 0 };
  }
  if (action.type === 'click' && element.disabled) return { result: 'reagiert nicht (der Knopf ist ausgegraut)', failed: false, waited: 0 };
  try {
    switch (action.type) {
      case 'click':
        // A list opens the phone's picker: the options are in the element list; one is chosen with type.
        if (element.options) return { result: `Auswahlliste offen: ${element.options.join(' · ')} – wähle mit type und dem Text einer Option`, failed: false, waited: 0 };
        await target.click({ timeout: 6000 });
        break;
      case 'type':
        if (element.options) {
          const wanted = String(action.text ?? '').trim().toLowerCase();
          const exact = element.options.findIndex(option => option.toLowerCase() === wanted);
          const index = exact >= 0 ? exact : element.options.findIndex(option => option.toLowerCase().includes(wanted) || (wanted.length >= 8 && wanted.startsWith(option.toLowerCase())));
          if (index < 0) return { result: `keine Option „${action.text}“ in dieser Liste`, failed: true, waited: 0 };
          await target.selectOption(element.values?.[index] !== undefined ? { value: element.values[index] } : { label: element.options[index] }, { timeout: 6000 });
          break;
        }
        await target.fill(action.text, { timeout: 6000 });
        if (action.submit) await target.press('Enter');
        break;
      case 'scroll_down':
      case 'scroll_up':
        await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2);
        await page.mouse.wheel(0, (action.type === 'scroll_down' ? 1 : -1) * VIEWPORT.height * 0.75);
        break;
      case 'back': await page.goBack({ timeout: 8000 }).catch(() => {}); break;
      case 'wait': await page.waitForTimeout(3000); break;
    }
  } catch (error) {
    return { result: `ging nicht: ${String(error.message).split('\n')[0].slice(0, 140)}`, failed: true, waited: 0 };
  }
  const waited = await settle(page, action.type === 'wait' ? 20_000 : 10_000) + (action.type === 'wait' ? 3000 : 0);
  const after = await page.evaluate(readScreen).catch(() => null);
  let result;
  if (!after) result = 'die Seite lädt neu';
  else if (after.path !== before.path) result = `neue Seite: ${after.heading || after.title}`;
  else if (after.heading && after.heading !== before.heading) result = `neuer Bildschirm: „${after.heading}“`;
  else if (after.text === before.text && after.scrollPct === before.scrollPct) result = 'nichts sichtbar passiert';
  else result = 'der Bildschirm hat sich verändert';
  if (element && element.place !== 'visible' && action.type === 'click') result += ' (das Element lag außerhalb des Bildschirms)';
  return { result, failed: false, waited };
}

// ---------- one persona ----------

async function play(browser, base, persona) {
  const dir = join(outDir, persona.id);
  mkdirSync(dir, { recursive: true });
  const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'de-DE', timezoneId: 'Europe/Berlin', serviceWorkers: 'block' });
  const page = await context.newPage();
  const errors = { page: [], console: [], http: [] };
  page.on('pageerror', error => errors.page.push(String(error.message).split('\n')[0]));
  page.on('console', msg => { if (msg.type() === 'error') errors.console.push(msg.text().split('\n')[0]); });
  page.on('response', response => { if (response.status() >= 500) errors.http.push(`${response.status()} ${new URL(response.url()).pathname}`); });

  const session = { persona, steps: [], playedSec: 0, tokens: 0, cost: 0, ended: 'maxSteps', errors };
  const log = text => console.log(`[${persona.id}] ${text}`);
  try {
    await page.goto(`${base}/de?seed=${SEED}`, { timeout: 60_000 });
    await settle(page);
    let lastResult = '';
    let failures = 0;
    let invalid = 0;
    for (let n = 1; n <= persona.maxSteps; n++) {
      if (BUDGET && spent() >= BUDGET) {
        log(`Kostenlimit erreicht (${fmtDollars(spent())} von ${fmtDollars(BUDGET)}): diese Persona hört hier auf.`);
        session.ended = 'budget';
        break;
      }
      const observation = await page.evaluate(readScreen);
      const name = String(n).padStart(2, '0');
      // The full-resolution shot is for people (gallery); the model gets the phone-size one.
      writeFileSync(join(dir, `${name}.jpg`), await page.screenshot({ type: 'jpeg', quality: 72 }));
      const shot = await page.screenshot({ type: 'jpeg', quality: 70, scale: 'css' });
      writeFileSync(join(dir, `${name}-s.jpg`), shot);
      const answer = await ask({
        persona: persona.id, step: n, kind: 'step', system: systemPrompt(persona),
        user: stepPrompt({ persona, step: n, playedSec: session.playedSec, observation, history: session.steps, lastResult }),
        image: shot.toString('base64'), schema: StepSchema,
      });
      session.tokens += answer.tokens;
      session.cost += answer.cost;
      if (!answer.ok) {
        log(`Schritt ${n}: keine gültige Antwort (${answer.error})`);
        if (++invalid >= 2) { session.ended = 'error'; session.failure = answer.error; break; }
        continue;
      }
      invalid = 0;
      const decision = answer.value;
      const element = observation.elements.find(el => el.id === decision.action.element);
      const step = {
        n, path: observation.path, screenshot: `${persona.id}/${name}.jpg`, thumb: `${persona.id}/${name}-s.jpg`,
        seeing: decision.seeing, thought: decision.thought, feeling: decision.feeling, finding: decision.finding,
        action: decision.action, elementName: element?.name, result: '',
      };
      session.steps.push(step);
      log(`#${n} ${decision.feeling}: ${decision.thought.slice(0, 110)} → ${decision.action.type}${element ? ` „${element.name.slice(0, 40)}“` : ''}${decision.finding ? `  [${decision.finding.kind}/${decision.finding.severity}]` : ''}`);
      if (decision.action.type === 'quit') {
        session.playedSec += stepSeconds(persona, observation.words, 0);
        session.ended = 'quit';
        break;
      }
      const outcome = await act(page, decision.action, observation);
      step.result = outcome.result;
      lastResult = outcome.result;
      session.playedSec += stepSeconds(persona, observation.words, outcome.waited);
      failures = outcome.failed ? failures + 1 : 0;
      if (failures >= 3) { session.ended = 'stuck'; break; }
    }
  } catch (error) {
    session.ended = 'error';
    session.failure = String(error.message).split('\n')[0];
    log(`Abbruch: ${session.failure}`);
    await page.screenshot({ type: 'jpeg', quality: 70, path: join(dir, 'zz-error.jpg') }).catch(() => {});
  }
  await context.close();

  if (session.steps.length) {
    const { system, user } = reportPrompt(persona, session);
    const report = await ask({ persona: persona.id, step: 0, kind: 'report', system, user, schema: ReportSchema });
    session.tokens += report.tokens;
    session.cost += report.cost;
    if (report.ok) session.report = report.value; else session.failure ??= `Bericht: ${report.error}`;
  }
  writeFileSync(join(dir, 'session.json'), JSON.stringify(session, null, 2));
  log(`fertig: ${session.ended}, ${session.steps.length} Aktionen, wiederkommen ${session.report?.wouldReturn ?? '?'}/10`);
  return session;
}

// ---------- the run ----------

async function playAll() {
  const base = await startServer();
  let liveGameMaster = false;
  try { const models = await (await fetch(`${base}/api/models`)).json(); liveGameMaster = !!models.available; } catch { /* unknown */ }
  console.log(`Personas: ${personas.map(p => p.id).join(', ')} · Modell ${MODEL} (${EFFORT}) · ${base} · Game Master ${liveGameMaster ? 'live' : 'ohne Modell'} · Kostenlimit ${BUDGET ? fmtDollars(BUDGET) : 'keins'}`);
  const executablePath = env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?.trim() || undefined;
  const browser = await chromium.launch(executablePath ? { executablePath } : {});
  const queue = [...personas];
  const sessions = [];
  await Promise.all(Array.from({ length: Math.min(PARALLEL, queue.length) }, async () => {
    while (queue.length) sessions.push(await play(browser, base, queue.shift()));
  }));
  await browser.close();
  stopServer();
  sessions.sort((a, b) => personas.indexOf(a.persona) - personas.indexOf(b.persona));
  const meta = { date, stamp, commit, model: `${MODEL} (${effortRefused ? 'ohne Denkaufwand' : EFFORT})`, seed: SEED, viewport: VIEWPORT, liveGameMaster, base };
  return { meta, sessions };
}

async function main() {
  const { meta, sessions } = renderFrom ? JSON.parse(readFileSync(join(outDir, 'run.json'), 'utf8')) : await playAll();
  const prompt = digestPrompt(sessions);
  const clustered = await ask({ persona: '*', step: 0, kind: 'digest', ...prompt, schema: DigestSchema });
  const digest = clustered.ok ? clustered.value : fallbackDigest(sessions);
  if (!renderFrom) {
    meta.cost = { personas: personaSpent, gameMaster: gameMasterSpent(), gameMasterLogged: !env.PERSONA_BASE_URL, budget: BUDGET || undefined };
    console.log(`Kosten: ${fmtDollars(meta.cost.personas + meta.cost.gameMaster)} (Personas ${fmtDollars(meta.cost.personas)}, Game Master ${fmtDollars(meta.cost.gameMaster)})`);
  }
  const run = { meta, sessions, digest, digestByModel: clustered.ok };
  writeFileSync(join(outDir, 'run.json'), JSON.stringify(run, null, 2));
  writeFileSync(join(outDir, 'digest.md'), renderDigest(run));
  writeFileSync(join(outDir, 'index.html'), renderGallery(run));

  if (args.has('--publish') || env.PERSONA_PUBLISH === '1') {
    // One folder per day; a second run that day gets its time too, so earlier digests stay comparable.
    const byDay = join(root, 'docs', 'playtesting', 'personas', meta.date);
    // A run rendered again goes back to its own folder; it never overwrites another run's digest.
    const byStamp = join(root, 'docs', 'playtesting', 'personas', renderFrom ? basename(outDir) : meta.stamp);
    const docs = renderFrom && existsSync(byStamp) ? byStamp : !existsSync(byDay) ? byDay : byStamp;
    mkdirSync(docs, { recursive: true });
    // Only the screenshots the digest cites, at phone size (css pixels).
    const cited = new Set([
      ...digest.themes.flatMap(theme => theme.evidence.map(ev => `${ev.persona}:${ev.step}`)),
      ...sessions.flatMap(s => (s.report?.moments ?? []).map(m => `${s.persona.id}:${m.step}`)),
    ]);
    for (const s of sessions) for (const step of s.steps) {
      if (!cited.has(`${s.persona.id}:${step.n}`)) continue;
      mkdirSync(join(docs, s.persona.id), { recursive: true });
      copyFileSync(join(outDir, step.thumb), join(docs, step.thumb));
    }
    writeFileSync(join(docs, 'digest.md'), renderDigest(run, { thumbs: true }));
    console.log(`Veröffentlicht: ${docs}/digest.md`);
  }
  console.log(`\nDigest: ${join(outDir, 'digest.md')}\nGalerie: ${join(outDir, 'index.html')}`);
  const broken = sessions.filter(s => s.ended === 'error');
  if (broken.length === sessions.length) process.exit(1);
}

main().catch(error => { console.error(error); stopServer(); process.exit(1); });
