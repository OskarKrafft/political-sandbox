/**
 * The Game Master's model contract (vision Section 5; data model 5).
 *
 * Two jobs live here, both with the same discipline as the goal translator:
 * the model receives a projection of the world as a vocabulary and answers
 * with references into it; this module validates every reference and number
 * and drops what does not fit. The engine validates the result once more
 * against the live world (lib/game-engine/game-master.ts).
 *
 * 1. Interpreter and pathfinder: "Ich möchte …" → a reading with moves the
 *    player can make (bills as up to three routes, cards, assignments,
 *    appointments), a clarifying question when the intent is ambiguous, and
 *    the gaps the world cannot yet represent. It never decides whether
 *    anything passes.
 * 2. Judge of red lines: for a bill that crosses an actor's red line, a factor
 *    on the rule-based firmness within fixed bounds, with a reason. The vote
 *    itself is still computed by the model of the world.
 * 3. Voice of the persons (G29; owner: "immer KI"): once a month, which of
 *    the actions the engine offers each person takes (most do nothing), with
 *    a reason in their voice, and the convictions of talents who came up,
 *    within a spread — and, in the same call, which of the actions the engine
 *    offers each party other than the player's it takes (a motion, an
 *    initiative, a campaign; M3, third slice). The consequences are computed
 *    by the world.
 * 4. Narrator (owner: "Yes" to an AI narrator): the chief of staff's line on
 *    a month or an idea's end, and headlines of three papers — text only,
 *    from the facts the world computed, without invented numbers; nothing in
 *    the world reads it.
 *
 * Numbers in the answers are allowed only as parameters of rules (a tax rate)
 * and as the bounded firmness factor (data model 5).
 */

import { z } from 'zod';
import type { AssignmentTask, GmMove, GmReading } from '@/lib/types/world';
import { FIGURES_2025, PEOPLE_2025 } from '@/lib/game-data/scenario-2025/people';
import { REAL_POLITICIAN_SURNAMES } from './real-politicians';
import { toneWord, toneWords, type ToneWord } from '@/lib/text/tone';
import { withoutNumbers } from '@/lib/text/model-numbers';

// ------------------------------------------------------------------
// The vocabulary: what the model may refer to
// ------------------------------------------------------------------

const text = (max: number) => z.string().max(max);

export const gmVocabularySchema = z.object({
  /** The situation in a few German lines (month, role, capacity, pending decisions, goals). */
  situation: text(4_000),
  rules: z.array(z.object({
    ref: text(160), label: text(300), unit: text(60), min: z.number(), max: z.number(), current: z.number(),
    issue: text(120), procedure: text(160).optional(),
  })).max(400),
  cards: z.array(z.object({ ref: text(160), name: text(200), description: text(600), deck: text(60), blocked: text(300).optional(), press: z.boolean().optional() })).max(120),
  persons: z.array(z.object({
    ref: text(160), name: text(160), office: text(160).optional(), officeLabel: text(200).optional(), free: z.number(),
    skills: text(200), fields: text(300), wing: text(160).optional(),
    /** Whether ministry work is possible now (an implementation runs in the ministry). */
    ministry: z.boolean().optional(),
    /** Whether the person can file a parliamentary question (the opposition's group chair). */
    inquiry: z.boolean().optional(),
  })).max(120),
  offices: z.array(z.object({ ref: text(160), label: text(200), holder: text(160).optional() })).max(60),
  bills: z.array(z.object({ ref: text(160), title: text(300), stage: text(160), deciders: z.array(z.object({ ref: text(160), name: text(160) })).max(40) })).max(40),
  issues: z.array(z.object({ ref: text(160), label: text(160) })).max(60),
  bases: z.array(z.object({ ref: text(160), label: text(160) })).max(20),
  /** In opposition: the other parliamentary groups the team can talk to (December 2026). */
  groups: z.array(z.object({ ref: text(160), label: text(200) })).max(20).optional(),
  /** Interest groups an alliance can be offered to (L10, T3); absent in games without alliances. */
  allies: z.array(z.object({ ref: text(160), label: text(200) })).max(20).optional(),
  /**
   * The law as the world holds it (M3, fourth slice): the procedures with
   * their stages and legal basis, and for each rule the procedure its change
   * needs, its legal basis and what the Constitutional Court reviews. The GM
   * names anchors from here instead of from memory.
   */
  procedures: z.array(z.object({ ref: text(80), label: text(160), stages: text(800), basis: text(400) })).max(30).optional(),
  laws: z.array(z.object({ ref: text(160), label: text(300), procedure: text(80), basis: text(600).optional(), review: z.array(text(700)).max(4).optional() })).max(120).optional(),
  /** Which actors and processes the world models, so that the GM does not report them as gaps. */
  world: text(2_000).optional(),
});
export type GmVocabulary = z.infer<typeof gmVocabularySchema>;

export const gmInterpretRequestSchema = z.object({
  task: z.literal('interpret'),
  text: z.string().trim().min(3).max(1_500),
  vocabulary: gmVocabularySchema,
  model: z.string().optional(),
});
export type GmInterpretRequest = z.infer<typeof gmInterpretRequestSchema>;

// ------------------------------------------------------------------
// Interpreter: the model's answer and its validation
// ------------------------------------------------------------------

const moveSchema = z.object({
  type: z.enum(['bill', 'card', 'assignment', 'appointment']),
  label: z.string().max(80).optional(),
  rationale: z.string().max(600).default(''),
  title: z.string().max(200).optional(),
  changes: z.array(z.object({ ref: z.string(), value: z.number() })).max(12).optional(),
  approximate: z.boolean().optional(),
  ref: z.string().optional(),
  text: z.string().max(1_500).optional(),
  person: z.string().optional(),
  task: z.enum(['talk', 'appearance', 'base', 'ministry', 'group', 'inquiry', 'alliance']).optional(),
  bill: z.string().optional(),
  actor: z.string().optional(),
  issue: z.string().optional(),
  target: z.string().optional(),
  office: z.string().optional(),
});

const interpretAnswerSchema = z.object({
  understood: z.boolean().default(true),
  summary: z.string().max(600).default(''),
  level: z.string().max(120).default(''),
  anchors: z.array(z.string().max(160)).max(8).default([]),
  question: z.object({ text: z.string().max(400), options: z.array(z.string().max(240)).min(2).max(4) }).nullable().optional(),
  moves: z.array(z.unknown()).max(12).default([]),
  gaps: z.array(z.string().max(400)).max(6).default([]),
  note: z.string().max(800).default(''),
});

const TASK_KINDS = new Set(['talk', 'appearance', 'base', 'ministry', 'group', 'inquiry', 'alliance']);
type Loose = Record<string, unknown>;
const isObject = (value: unknown): value is Loose => !!value && typeof value === 'object' && !Array.isArray(value);
const cut = (value: unknown, max: number): unknown => (typeof value === 'string' ? value.slice(0, max) : value);
const prefixed = (value: unknown, prefix: string): unknown => (typeof value === 'string' && value && !value.includes(':') ? `${prefix}:${value}` : value);

/**
 * Models write the same move in several layouts (measured live on October
 * 22, 2026: a third of the proposed moves were dropped for their layout, not
 * their content): nested under its type ({"type": "card", "card": {"ref": …}}),
 * the task as an object ({"task": {"type": "ministry"}}), "description" for
 * the rationale, refs without their prefix, texts longer than the contract
 * allows. The contract is about what a move means: such layouts are brought
 * into the documented one and long texts are cut. References and values are
 * checked afterwards as strictly as before.
 */
export function normalizeMove(candidate: unknown): unknown {
  if (!isObject(candidate)) return candidate;
  let move: Loose = { ...candidate };
  if (typeof move.type !== 'string' && typeof move.kind === 'string') move.type = move.kind;
  for (const key of [String(move.type), 'move', 'details']) {
    const inner = move[key];
    if (!isObject(inner)) continue;
    const rest = { ...move };
    delete rest[key];
    move = { ...rest, ...inner, type: move.type };
  }
  if (isObject(move.task)) {
    const task = move.task;
    const kind = [task.type, task.task_type, task.kind, task.task, task.name].find(value => typeof value === 'string' && TASK_KINDS.has(value));
    move = { ...task, ...move, type: move.type, task: kind };
  }
  if (move.type === 'card' && !move.ref && typeof move.card === 'string') move.ref = move.card;
  if (typeof move.rationale !== 'string' || !move.rationale.trim()) {
    const reason = [move.description, move.reason, move.begruendung].find(value => typeof value === 'string' && value.trim());
    if (reason) move.rationale = reason;
  }
  if (Array.isArray(move.changes)) {
    move.changes = move.changes.map(change => (isObject(change) ? { ...change, ref: prefixed(change.ref ?? change.rule, 'rule') } : change));
  }
  if (move.type === 'card') move.ref = prefixed(move.ref, 'card');
  move.person = prefixed(move.person, 'person');
  move.office = prefixed(move.office, 'office');
  move.bill = prefixed(move.bill, 'bill');
  move.actor = prefixed(move.actor, 'actor');
  move.issue = prefixed(move.issue, 'issue');
  return { ...move, label: cut(move.label, 80), rationale: cut(move.rationale, 600), title: cut(move.title, 200), text: cut(move.text, 1_500) };
}

/** The answer's texts cut to the contract's lengths and its lists to their limits (see `normalizeMove`). */
export function normalizeAnswer(raw: unknown): unknown {
  if (!isObject(raw)) return raw;
  const texts = (value: unknown, count: number, max: number) => (Array.isArray(value)
    ? value.map(entry => (isObject(entry) ? entry.text ?? entry.description ?? entry.gap : entry)).filter(entry => typeof entry === 'string').slice(0, count).map(entry => (entry as string).slice(0, max))
    : value);
  const question = isObject(raw.question) && typeof raw.question.text === 'string' && Array.isArray(raw.question.options) && raw.question.options.length >= 2
    ? { text: raw.question.text.slice(0, 400), options: texts(raw.question.options, 4, 240) }
    : null;
  return {
    ...raw,
    summary: cut(raw.summary, 600), level: cut(raw.level, 120), note: cut(raw.note, 800),
    anchors: texts(raw.anchors, 8, 160), gaps: texts(raw.gaps, 6, 400), question,
    moves: Array.isArray(raw.moves) ? raw.moves.slice(0, 12) : raw.moves,
  };
}

/** At most this many routes for one bill idea, and moves in all. */
export const MAX_BILL_ROUTES = 3;
export const MAX_MOVES = 6;

/**
 * The chief of staff speaks in words, not in the game's references: "(z. B.
 * rule:speed_limit.kmh)" and bare references are taken out of what the player
 * reads (owner's live run, October 15).
 */
export function withoutRefs(text: string): string {
  return text
    .replace(/\s*\((?:z\.\s*B\.\s*|etwa\s+|e\.\s*g\.\s*)?(?:rule|bill|card|person|actor|issue|office|wing|channel|line|procedure):[^)]*\)/gi, '')
    .replace(/\b(?:rule|bill|card|person|actor|issue|office|wing|channel|line|procedure):[A-Za-z0-9_.:-]+/g, '')
    .replace(/\s+([.,;:])/g, '$1').replace(/\(\s*\)/g, '').replace(/\s{2,}/g, ' ').trim();
}

const strip = (ref: string | undefined, prefix: string): string | null => (ref && ref.startsWith(`${prefix}:`) ? ref.slice(prefix.length + 1) : null);

/**
 * Validates the model's answer against the vocabulary. Unknown references are
 * dropped with a note; values are held within each rule's range. Returns null
 * for an answer that cannot be read at all.
 */
export function parseGmReading(raw: unknown, vocabulary: GmVocabulary): GmReading | null {
  const parsed = interpretAnswerSchema.safeParse(normalizeAnswer(raw));
  if (!parsed.success) return null;
  const answer = parsed.data;
  const notes: string[] = [];
  const rules = new Map(vocabulary.rules.map(rule => [rule.ref, rule]));
  const cards = new Map(vocabulary.cards.map(card => [card.ref, card]));
  const persons = new Map(vocabulary.persons.map(person => [person.ref, person]));
  const offices = new Set(vocabulary.offices.map(office => office.ref));
  const bills = new Map(vocabulary.bills.map(bill => [bill.ref, bill]));
  const issues = new Set(vocabulary.issues.map(issue => issue.ref));
  const bases = new Set(vocabulary.bases.map(base => base.ref));
  const groups = new Set((vocabulary.groups ?? []).map(group => group.ref));
  const allies = new Set((vocabulary.allies ?? []).map(ally => ally.ref));
  const moves: GmMove[] = [];
  let dropped = 0;
  let clamped = false;
  let routes = 0;

  for (const candidate of answer.moves) {
    const parsedMove = moveSchema.safeParse(normalizeMove(candidate));
    if (!parsedMove.success) { dropped++; continue; }
    const move = parsedMove.data;
    const rationale = withoutRefs(move.rationale);
    if (move.type === 'bill') {
      if (routes >= MAX_BILL_ROUTES) continue;
      const changes = [];
      let valid = !!move.changes?.length;
      for (const change of move.changes ?? []) {
        const rule = rules.get(change.ref);
        const id = strip(change.ref, 'rule');
        if (!rule || !id || !Number.isFinite(change.value)) { valid = false; break; }
        const value = Math.min(rule.max, Math.max(rule.min, change.value));
        if (value !== change.value) clamped = true;
        const dot = id.indexOf('.');
        changes.push({ institution: id.slice(0, dot), parameter: id.slice(dot + 1), value });
      }
      if (!valid || !changes.length) { dropped++; continue; }
      routes++;
      moves.push({
        kind: 'bill', label: move.label?.trim() || `Weg ${routes}`, rationale, changes,
        ...(move.title?.trim() ? { title: move.title.trim() } : {}), ...(move.approximate ? { approximate: true } : {}),
      });
    } else if (move.type === 'card') {
      const card = move.ref ? cards.get(move.ref) : undefined;
      if (!card) { dropped++; continue; }
      moves.push({ kind: 'card', card: strip(card.ref, 'card')!, rationale, ...(card.press && move.text?.trim() ? { text: move.text.trim() } : {}) });
    } else if (move.type === 'assignment') {
      const person = move.person ? persons.get(move.person) : undefined;
      const task = person ? assignmentTask(move, bills, issues, bases, groups, !!person.inquiry, allies, rules) : null;
      if (!person || !task) { dropped++; continue; }
      moves.push({ kind: 'assignment', person: strip(person.ref, 'person')!, task, rationale });
    } else {
      const person = move.person ? persons.get(move.person) : undefined;
      if (!person || !move.office || !offices.has(move.office)) { dropped++; continue; }
      moves.push({ kind: 'appointment', office: strip(move.office, 'office')!, person: strip(person.ref, 'person')!, rationale });
    }
    if (moves.length >= MAX_MOVES) break;
  }

  const anchors = resolveAnchors(answer.anchors, vocabulary);
  if (dropped) notes.push(dropped === 1 ? 'Ein Vorschlag passte nicht zu den Regeln und Personen dieser Welt und wurde verworfen.' : `${dropped} Vorschläge passten nicht zu den Regeln und Personen dieser Welt und wurden verworfen.`);
  if (clamped) notes.push('Werte außerhalb des möglichen Bereichs wurden auf die Grenze gesetzt.');
  const question = answer.question && answer.question.text.trim() ? { text: withoutRefs(answer.question.text), options: answer.question.options.map(option => withoutRefs(option)).filter(Boolean) } : undefined;
  return {
    summary: withoutRefs(answer.summary) || (answer.understood ? 'Deine Idee in Zügen dieser Welt.' : 'Die Idee lässt sich so noch nicht in Züge übersetzen.'),
    level: answer.level.trim(),
    anchors,
    ...(question && question.options.length >= 2 ? { question } : {}),
    moves,
    gaps: answer.gaps.map(gap => withoutRefs(gap)).filter(Boolean),
    note: [withoutRefs(answer.note), ...notes].filter(Boolean).join(' '),
  };
}

/** Article citations in a legal text ("Art. 127, 130 AEUV", "Art. 1 Abs. 1 i. V. m. Art. 20 Abs. 1 GG" as two). */
export function citations(text: string): string[] {
  const found: string[] = [];
  for (const match of text.matchAll(/((?:Art\.\s?\d+[a-z]?[^;:()]*?)+)\s(GG|AEUV|EUV)\b/g)) {
    for (const part of match[1].split(/(?=Art\.)/)) {
      const article = part.replace(/\s*(?:i\.\s?V\.\s?m\.|und|sowie|bzw\.|oder|,)\s*$/, '').replace(/\s+/g, ' ').trim();
      if (/^Art\.\s?\d/.test(article)) found.push(`${article} ${match[2]}`);
    }
  }
  return found;
}

/**
 * The anchors as legal citations. Given the law of the world (M3, fourth
 * slice), the model often names a rule or procedure by its reference
 * ("proc:eu_treaty"): those are replaced by the citations in the world's
 * legal basis, so the anchors the player reads come from the world's data.
 */
function resolveAnchors(anchors: string[], vocabulary: GmVocabulary): string[] {
  const procedures = new Map((vocabulary.procedures ?? []).map(procedure => [procedure.ref, procedure]));
  const laws = new Map((vocabulary.laws ?? []).map(law => [law.ref, law]));
  const fromText = (text: string) => { const found = citations(text); return found.length ? found : [text.slice(0, 160)]; };
  const resolved = anchors.flatMap(anchor => {
    const ref = anchor.trim();
    if (!ref) return [];
    const procedure = procedures.get(ref);
    if (procedure) return fromText(procedure.basis);
    const law = ref.startsWith('rule:') ? laws.get(ref) ?? laws.get(ref.split('.')[0]) : undefined;
    if (law) return fromText(law.basis ?? procedures.get(law.procedure)?.basis ?? law.label);
    // A reference the law does not list says nothing a player can read.
    if (/^(rule|proc|card|person|office|bill|actor|issue|wing):/.test(ref)) return [];
    return [ref];
  });
  return [...new Set(resolved)].slice(0, 8);
}

function assignmentTask(
  move: z.infer<typeof moveSchema>, bills: Map<string, GmVocabulary['bills'][number]>, issues: Set<string>, bases: Set<string>,
  groups: Set<string> = new Set(), inquiry = false, allies: Set<string> = new Set(), rules: Map<string, GmVocabulary['rules'][number]> = new Map(),
): AssignmentTask | null {
  if (move.task === 'talk') {
    const bill = move.bill ? bills.get(move.bill) : undefined;
    if (!bill || !move.actor || !bill.deciders.some(decider => decider.ref === move.actor)) return null;
    return { kind: 'talk', proposal: strip(bill.ref, 'bill')!, actor: strip(move.actor, 'actor')! };
  }
  if (move.task === 'appearance') return move.issue && issues.has(move.issue) ? { kind: 'appearance', issue: strip(move.issue, 'issue')! } : null;
  if (move.task === 'base') {
    if (!move.target || !bases.has(move.target)) return null;
    return { kind: 'base', target: move.target === 'members' ? 'members' : strip(move.target, 'wing')! };
  }
  if (move.task === 'ministry') return { kind: 'ministry' };
  if (move.task === 'group') {
    const ref = move.target ?? move.actor;
    return ref && groups.has(ref) ? { kind: 'group', party: strip(ref, 'actor')! } : null;
  }
  if (move.task === 'alliance') {
    // One rule, named as in a bill; the group answers in the world, not here.
    const ref = move.target ?? move.actor;
    const change = move.changes?.[0];
    const rule = change ? rules.get(change.ref) : undefined;
    const id = rule ? strip(rule.ref, 'rule') : null;
    if (!ref || !allies.has(ref) || !change || !rule || !id || !Number.isFinite(change.value)) return null;
    const dot = id.indexOf('.');
    return { kind: 'alliance', group: strip(ref, 'actor')!, demand: { institution: id.slice(0, dot), parameter: id.slice(dot + 1), value: Math.min(rule.max, Math.max(rule.min, change.value)) } };
  }
  if (move.task === 'inquiry') return inquiry && move.issue && issues.has(move.issue) ? { kind: 'inquiry', issue: strip(move.issue, 'issue')! } : null;
  return null;
}

/** System prompt of the interpreter; the vocabulary follows in the user message. */
export function gmInterpretSystemPrompt(): string {
  return [
    'Du bist der Game Master von „Mehrheiten“, einem Politiksimulationsspiel über Deutschland ab 2025. Parteien und Institutionen sind echt, alle Personen erfunden: nenne nie reale Politikerinnen oder Politiker.',
    'Der Spieler führt eine Partei im Bundestag – welche, mit wem sie regiert oder ob sie in der Opposition ist, steht unter „Lage“ (Rolle); die Legislatur endet mit der nächsten Bundestagswahl.',
    'Deine Aufgabe: Übersetze die Absicht des Spielers („Ich möchte …“) in Züge dieses Spiels. Ob etwas durchkommt und was es bewirkt, berechnet die Simulation durch Akteure und Verfahren – nie du.',
    'Mögliche Züge (verwende ausschließlich die Referenzen aus den Listen, erfinde keine):',
    '- "bill": ein Gesetzentwurf, der Parameter geltender Regeln setzt ("changes": [{"ref": "rule:…", "value": Zahl im angegebenen Bereich}]). Biete bis zu drei Wege an, wenn es eine echte Wahl gibt (z. B. "Ambitioniert", "Kompromiss", "Erster Schritt"), jeweils mit "label", kurzer Begründung ("rationale") und optional einem Titel im Stil deutscher Gesetzgebung.',
    '- "card": eine Aktion aus dem Aktionsmenü ("ref": "card:…"); sie ist die Hauptaktion des Monats. Für eine Pressemitteilung schreibe den Text in "text" (Deutsch, höchstens 600 Zeichen).',
    '- "assignment": ein Auftrag an eine Person im Amt mit freien Aufträgen ("person": "person:…", "task"): "talk" (Gespräch über einen laufenden Entwurf mit einem seiner Entscheider: "bill": "bill:…", "actor": "actor:…"), "appearance" (Auftritt in den Medien zu einem Thema: "issue": "issue:…"), "base" (Basisarbeit: "target": "wing:…" oder "members"), "ministry" (Umsetzung im eigenen Ressort, nur für Ministerinnen und Minister), "alliance" (Bündnis mit einem Verband aus „Verbände“: "actor": "actor:…"; er organisiert ein Jahr lang Mitglieder, die Partei verspricht ihm dafür genau eine Regeländerung: "changes": [{"ref": "rule:…", "value": Zahl}]); in der Opposition außerdem "group" (Gespräch mit einer anderen Fraktion aus „Fraktionen“: "actor": "actor:…") und "inquiry" (Kleine Anfrage zu einem Thema, nur wo „Anfrage möglich“ steht: "issue": "issue:…").',
    '- "appointment": eine Umbesetzung ("office": "office:…", "person": "person:…"), nur wenn der Spieler Personalentscheidungen will.',
    'Regeln:',
    '- Nennt der Spieler einen Wert („auf 15 Euro“) oder will er etwas ganz („abschaffen“), biete zuerst einen Entwurf an, der genau das setzt. Eine Karte ersetzt ihn nur, wenn sie laut „Genau“ dasselbe tut; eine Karte mit einem kleineren Schritt ist höchstens ein weiterer Weg.',
    '- Jede politische Absicht ist zulässig. Bewerte sie nicht politisch und rate nicht ab; nenne Hürden sachlich.',
    '- Zahlen nur als Parameterwerte von Regeln. Nenne nie Wirkungen wie Umfragewerte oder Zustimmung.',
    '- Kann die Welt die Idee nicht genau abbilden (eine neue Institution, Steuer oder ein neuer Akteur), schlage die nächstbeste Annäherung vor ("approximate": true) und beschreibe in "gaps", was der Welt fehlt. Antworte nie nur mit „nicht möglich“.',
    '- Ist die Absicht so mehrdeutig, dass sich die Züge unterscheiden würden, stelle eine Rückfrage ("question": {"text", "options": 2–4 kurze Antworten}); du kannst trotzdem Züge für die wahrscheinlichste Lesart anbieten.',
    '- "level": die rechtliche Ebene in wenigen Worten (z. B. "Bundesgesetz", "Grundgesetzänderung", "EU-Verträge", "Parteiarbeit", "Regierungshandeln"). "anchors": die Rechtsgrundlagen als Artikel (z. B. "Art. 127 AEUV", "Art. 79 Abs. 2 GG"), aus „Recht“ für die Verfahren und Regeln, die deine Züge berühren; weitere nur, wenn du sie sicher kennst.',
    '- "gaps": nur, was der Welt wirklich fehlt (eine Institution, Steuer, ein Akteur, ein Verfahren, das nirgends steht). Was unter „Was die Welt abbildet“ und „Recht“ steht – Verfahren mit allen Stufen, der Bundesrat mit den Landesregierungen, das Bundesverfassungsgericht mit seinen Prüfmaßstäben, die EU-Mitgliedstaaten, die EZB, Interessengruppen, Medien, Haushalt –, ist abgebildet und keine Lücke. Gesetzestechnik (Übergangsfristen, Verwaltungsdetails) ist keine Lücke.',
    '- Wähle nur Züge, die jetzt möglich sind: Karten ohne "gesperrt", Personen mit freien Aufträgen, "ministry" nur, wo „Ressortarbeit möglich“ steht. Gesperrtes darfst du in "note" erwähnen.',
    '- Höchstens sechs Züge. Antworte auf Deutsch, knapp und konkret.',
    'Jeder Zug ist ein flaches Objekt, genau so (Werte sind Beispiele):',
    '  {"type": "bill", "label": "Kompromiss", "rationale": "…", "title": "…", "changes": [{"ref": "rule:…", "value": 14}], "approximate": false}',
    '  {"type": "card", "ref": "card:…", "rationale": "…", "text": "nur für die Pressemitteilung"}',
    '  {"type": "assignment", "person": "person:…", "task": "talk", "bill": "bill:…", "actor": "actor:…", "rationale": "…"}',
    '  {"type": "assignment", "person": "person:…", "task": "appearance", "issue": "issue:…", "rationale": "…"}',
    '  {"type": "assignment", "person": "person:…", "task": "base", "target": "wing:… oder members", "rationale": "…"}',
    '  {"type": "appointment", "office": "office:…", "person": "person:…", "rationale": "…"}',
    'Stimme: Die Spielerin liest "summary", "question", "note" und "rationale" als Worte ihrer Büroleiterin – loyal, illusionslos, trocken; sie duzt die Spielerin und spricht in der ersten Person („Wenn ich dich richtig verstehe …“). Sie bleibt in der Welt: keine Referenzen wie rule:… oder bill:…, keine Wörter wie Simulation, Spiel oder Spielwelt; sie verspricht keinen Erfolg und rät nicht ab.',
    '"gaps" sind ein nüchterner Vermerk für die Entwickler, was der Welt fehlt: in Klartext, ohne Referenzen.',
    'Antworte nur mit JSON: {"understood": boolean, "summary": "1–2 Sätze: wie du die Absicht verstehst", "level": string, "anchors": [string], "question": {"text": string, "options": [string]} | null, "moves": [...], "gaps": [string], "note": string}',
  ].join('\n');
}

const fmt = (value: number) => String(Math.round(value * 1000) / 1000);

/**
 * The interpreter's user message: the world's vocabulary first, the player's
 * intent last (December 23, 2026). The vocabulary is about 10,000 tokens and
 * the same for every reading in one state (the start page's government for
 * every visitor), so behind the system prompt it is a prefix the model
 * provider caches; with the intent first nothing after the system prompt was
 * ever cached. Measured live (gpt-5.4-mini, low effort, four ideas each):
 * 10,368 of 10,526 input tokens cached from the second reading on, readings
 * in 4.6–6.1 s instead of 6.1–8.4 s, and cached input bills at a fraction.
 */
export function gmInterpretUserPrompt(intent: string, vocabulary: GmVocabulary): string {
  const procedures = new Map(vocabulary.procedures?.map(p => [p.ref, p.label]));
  const laws = new Map(vocabulary.laws?.map(law => [law.ref, law]));
  const section = (title: string, lines: string[]) => (lines.length ? `${title}\n${lines.join('\n')}` : `${title}\n(keine)`);
  return [
    `Lage:\n${vocabulary.situation}`,
    section('Regeln (ref | Bedeutung | Einheit | Bereich | aktuell | Thema | Verfahren):', vocabulary.rules.map(rule => {
      const law = laws.get(rule.ref.slice(0, rule.ref.lastIndexOf('.')));
      // Older clients already include the law name in each label.
      const label = law && !rule.label.startsWith(law.label + ': ') ? law.label + ': ' + rule.label : rule.label;
      const procedure = rule.procedure ?? (law && procedures.get(law.procedure)) ?? 'offen';
      return `${rule.ref} | ${label} | ${rule.unit} | ${fmt(rule.min)}–${fmt(rule.max)} | aktuell ${fmt(rule.current)} | ${rule.issue} | ${procedure}`;
    })),
    section('Aktionsmenü (ref | Name | Bereich | Beschreibung | Status):', vocabulary.cards.map(card => `${card.ref} | ${card.name} | ${card.deck} | ${card.description} | ${card.blocked ? `gesperrt: ${card.blocked}` : 'frei'}${card.press ? ' | braucht Text' : ''}`)),
    section('Personen (ref | Name | Amt | freie Aufträge | Stärken | Fachgebiete | Flügel):', vocabulary.persons.map(person => `${person.ref} | ${person.name} | ${person.office ? `${person.office} (${person.officeLabel ?? ''})` : 'ohne Amt'} | ${person.free}${person.ministry ? ', Ressortarbeit möglich' : ''}${person.inquiry ? ', Anfrage möglich' : ''} | ${person.skills} | ${person.fields} | ${person.wing ?? '–'}`)),
    section('Ämter (ref | Amt | Inhaber):', vocabulary.offices.map(office => `${office.ref} | ${office.label} | ${office.holder ?? 'unbesetzt'}`)),
    section('Laufende eigene Entwürfe (ref | Titel | nächste Entscheidung | Entscheider):', vocabulary.bills.map(bill => `${bill.ref} | ${bill.title} | ${bill.stage} | ${bill.deciders.map(decider => `${decider.ref} (${decider.name})`).join(', ') || '–'}`)),
    section('Themen (ref | Thema):', vocabulary.issues.map(issue => `${issue.ref} | ${issue.label}`)),
    section('Basisarbeit (ref | mit wem):', vocabulary.bases.map(base => `${base.ref} | ${base.label}`)),
    ...(vocabulary.groups?.length ? [section('Fraktionen für Gespräche (ref | Fraktion):', vocabulary.groups.map(group => `${group.ref} | ${group.label}`))] : []),
    ...(vocabulary.allies?.length ? [section('Verbände für ein Bündnis (ref | Verband):', vocabulary.allies.map(ally => `${ally.ref} | ${ally.label}`))] : []),
    ...(vocabulary.procedures?.length ? [section('Recht – Verfahren (ref | Verfahren | Stufen | Rechtsgrundlage):', vocabulary.procedures.map(procedure => `${procedure.ref} | ${procedure.label} | ${procedure.stages} | ${procedure.basis}`))] : []),
    ...(vocabulary.laws?.length ? [section('Recht – Regeln (ref | Regel | Verfahren | Rechtsgrundlage | Karlsruhe prüft):', vocabulary.laws.map(law => `${law.ref} | ${law.label} | ${law.procedure} | ${law.basis ?? '–'} | ${law.review?.join('; ') || '–'}`))] : []),
    ...(vocabulary.world ? [`Was die Welt abbildet:\n${vocabulary.world}`] : []),
    `Absicht des Spielers:\n${intent}`,
  ].join('\n\n');
}

// ------------------------------------------------------------------
// Judge: how firm is a red line in this situation, for this bill?
// ------------------------------------------------------------------

export const gmJudgeRequestSchema = z.object({
  task: z.literal('judge'),
  bill: z.object({ title: text(300), changes: z.array(text(400)).max(20), procedure: text(200), stage: text(200) }),
  situation: text(4_000),
  crossings: z.array(z.object({
    actor: text(120), name: text(160), identity: text(1_500), line: text(300),
    ruleFirmness: z.number(), factors: text(600), withoutLine: text(400),
  })).min(1).max(12),
  bounds: z.object({ min: z.number(), max: z.number() }),
  model: z.string().optional(),
});
export type GmJudgeRequest = z.infer<typeof gmJudgeRequestSchema>;

const judgeAnswerSchema = z.object({
  judgements: z.array(z.object({ actor: z.string(), line: z.string(), factor: z.number(), reason: z.string().max(600).default('') })).max(12).default([]),
});

export interface ParsedJudgement { actor: string; line: string; factor: number; reason: string }

/** Validates the judge's answer: only the crossings asked about, factors within the bounds, a reason for each. */
export function parseGmJudgements(raw: unknown, request: Pick<GmJudgeRequest, 'crossings' | 'bounds'>): ParsedJudgement[] | null {
  const parsed = judgeAnswerSchema.safeParse(raw);
  if (!parsed.success) return null;
  const asked = new Set(request.crossings.map(crossing => `${crossing.actor}\u0000${crossing.line}`));
  const seen = new Set<string>();
  const result: ParsedJudgement[] = [];
  for (const judgement of parsed.data.judgements) {
    const key = `${judgement.actor}\u0000${judgement.line}`;
    if (!asked.has(key) || seen.has(key) || !Number.isFinite(judgement.factor)) continue;
    seen.add(key);
    const reason = judgement.reason.trim();
    result.push({
      actor: judgement.actor, line: judgement.line,
      factor: Math.round(Math.min(request.bounds.max, Math.max(request.bounds.min, judgement.factor)) * 100) / 100,
      reason: reason || 'Ohne Begründung.',
    });
  }
  return result;
}

export function gmJudgeSystemPrompt(): string {
  return [
    'Du bist der Game Master von „Mehrheiten“, einem Politiksimulationsspiel über Deutschland ab 2025. Parteien und Institutionen sind echt, alle Personen erfunden: nenne nie reale Politikerinnen oder Politiker.',
    'Ein Gesetzentwurf überschreitet rote Linien von Parteien. Das Modell des Spiels berechnet eine Festigkeit jeder Linie nach Regeln (1 = so fest wie versprochen; Krise, Haushaltslücke und nahe Wahl verschieben sie) und entscheidet danach über die Stimme.',
    'Deine Aufgabe: Schätze für jede Linie einen Faktor auf diese Festigkeit, der berücksichtigt, was die Regeln nicht sehen: wie zentral die Linie für die Identität und die heutige Führung der Partei ist, wie der Entwurf geschnitten ist (Ausnahmen, Freibeträge, Größe), ob die Partei ihr Gesicht wahren kann (andere Bezeichnung, Gegenleistung, Befristung), Symbolik und öffentliche Stimmung.',
    '- Faktor 1: Die Regel trifft es. Unter 1: die Linie ist hier weicher. Über 1: fester. Bleibe im angegebenen Bereich.',
    '- Du entscheidest nicht, wie die Partei abstimmt; das berechnet das Modell aus dem Faktor und allem anderen.',
    '- Bewerte nicht politisch, ob der Entwurf gut ist. Begründe in ein bis zwei Sätzen auf Deutsch, aus Sicht der Partei.',
    'Antworte nur mit JSON: {"judgements": [{"actor": string, "line": string, "factor": number, "reason": string}]}',
  ].join('\n');
}

export function gmJudgeUserPrompt(request: GmJudgeRequest): string {
  return [
    `Entwurf: ${request.bill.title}`,
    `Änderungen:\n${request.bill.changes.map(change => `- ${change}`).join('\n')}`,
    `Verfahren: ${request.bill.procedure}; nächste Entscheidung: ${request.bill.stage}`,
    `Lage:\n${request.situation}`,
    `Erlaubter Faktor: ${fmt(request.bounds.min)} bis ${fmt(request.bounds.max)}`,
    'Rote Linien (actor | Partei | Linie | Festigkeit nach Regel | Faktoren der Lage | ohne die Linie):',
    ...request.crossings.map(crossing => `${crossing.actor} | ${crossing.name} | ${crossing.line} | ${fmt(crossing.ruleFirmness)} | ${crossing.factors || 'keine'} | ${crossing.withoutLine}`),
    'Selbstverständnis der Parteien:',
    ...[...new Map(request.crossings.map(crossing => [crossing.actor, crossing])).values()].map(crossing => `${crossing.name}: ${crossing.identity}`),
  ].join('\n');
}

// ------------------------------------------------------------------
// Persons as actors (G29)
// ------------------------------------------------------------------

export const gmPersonsRequestSchema = z.object({
  task: z.literal('persons'),
  situation: text(4_000),
  persons: z.array(z.object({
    id: text(120), name: text(160), party: text(120), profile: text(1_200),
    options: z.array(z.object({ ref: text(200), label: text(300), motive: z.number() })).min(1).max(12),
  })).max(40),
  talents: z.array(z.object({
    id: text(120), name: text(160), party: text(120), profile: text(600),
    issues: z.array(z.object({ id: text(80), label: text(160), lowPole: text(160), highPole: text(160), wing: z.number() })).max(8),
  })).max(12),
  // The parties other than the player's (M3, third slice): motions, initiatives and campaigns on offer.
  parties: z.array(z.object({
    id: text(40), name: text(120), role: text(60), profile: text(800),
    options: z.array(z.object({ ref: text(200), label: text(300), motive: z.number() })).min(1).max(8),
  })).max(12).default([]),
  limits: z.object({ statements: z.number(), dramatic: z.number(), criticisms: z.number(), spread: z.number(), parties: z.number().default(0) }),
  // What was already decided this month when the Game Master is asked again (the limits are what is left).
  earlier: z.array(text(300)).max(60).optional(),
  model: z.string().optional(),
}).refine(request => request.persons.length + request.talents.length + request.parties.length > 0);
export type GmPersonsRequest = z.infer<typeof gmPersonsRequestSchema>;

const personsAnswerSchema = z.object({
  choices: z.array(z.object({ person: z.string(), ref: z.string().nullable().default(null), reason: z.string().max(600).default('') })).max(60).default([]),
  convictions: z.record(z.string(), z.record(z.string(), z.number())).default({}),
  parties: z.array(z.object({ party: z.string(), ref: z.string().nullable().default(null), reason: z.string().max(600).default('') })).max(24).default([]),
});

export interface ParsedPersonChoice { person: string; ref: string; reason: string }
export interface ParsedPartyChoice { party: string; ref: string; reason: string }
export interface ParsedPersons { choices: ParsedPersonChoice[]; convictions: Record<string, Record<string, number>>; parties: ParsedPartyChoice[] }

/**
 * Validates the persons' answer: only persons asked about, only the actions
 * offered to each (the first per person), a reason for each; convictions only
 * for the talents asked about, on their issues, within the spread. The monthly
 * limits are enforced by the engine.
 */
export function parseGmPersons(raw: unknown, request: Pick<GmPersonsRequest, 'persons' | 'talents' | 'limits'> & { parties?: GmPersonsRequest['parties'] }): ParsedPersons | null {
  const parsed = personsAnswerSchema.safeParse(raw);
  if (!parsed.success) return null;
  const offered = new Map(request.persons.map(person => [person.id, new Set(person.options.map(option => option.ref))]));
  const seen = new Set<string>();
  const choices: ParsedPersonChoice[] = [];
  for (const choice of parsed.data.choices) {
    if (!choice.ref || seen.has(choice.person) || !offered.get(choice.person)?.has(choice.ref)) continue;
    seen.add(choice.person);
    choices.push({ person: choice.person, ref: choice.ref, reason: choice.reason.trim().slice(0, 300) || 'Ohne Begründung.' });
  }
  const spread = request.limits.spread;
  const convictions: Record<string, Record<string, number>> = {};
  for (const talent of request.talents) {
    const proposed = parsed.data.convictions[talent.id];
    if (!proposed) continue;
    const issues = new Set(talent.issues.map(issue => issue.id));
    const bounded = Object.fromEntries(Object.entries(proposed)
      .filter(([issue, value]) => issues.has(issue) && Number.isFinite(value))
      .map(([issue, value]) => [issue, Math.round(Math.min(spread, Math.max(-spread, value)) * 1000) / 1000]));
    if (Object.keys(bounded).length) convictions[talent.id] = bounded;
  }
  const offeredToParties = new Map((request.parties ?? []).map(party => [party.id, new Set(party.options.map(option => option.ref))]));
  const acted = new Set<string>();
  const parties: ParsedPartyChoice[] = [];
  for (const choice of parsed.data.parties) {
    if (!choice.ref || acted.has(choice.party) || !offeredToParties.get(choice.party)?.has(choice.ref)) continue;
    acted.add(choice.party);
    parties.push({ party: choice.party, ref: choice.ref, reason: choice.reason.trim().slice(0, 300) || 'Ohne Begründung.' });
  }
  return { choices, convictions, parties };
}

export function gmPersonsSystemPrompt(): string {
  return [
    'Du bist der Game Master von „Mehrheiten“, einem Politiksimulationsspiel über Deutschland ab 2025. Du gibst den Personen der Parteien eine Stimme. Parteien und Institutionen sind echt, alle Personen erfunden: nenne nie reale Politikerinnen oder Politiker.',
    'Für jede Person nennt das Spiel die Handlungen, für die sie in diesem Monat ein Motiv hat, mit einer Neigung nach den Regeln des Spiels (über 0: sie würde eher handeln). Entscheide, wer was tut — aus ihrem Profil, ihren Überzeugungen, ihrem Ehrgeiz und ihrer Loyalität und der Lage.',
    '- Die meisten Personen tun in einem Monat nichts. Wähle nur, was zu der Person und der Lage passt; du darfst von der Neigung abweichen.',
    '- Wähle für eine Person höchstens eine der angebotenen Handlungen, mit ihrem ref. Was nicht angeboten ist, gibt es nicht.',
    '- Grenzen pro Monat, je nach Lage (in der Reihenfolge deiner Liste angewandt; was darüber hinausgeht, verfällt): Stellungnahmen, öffentliche Kritik an einer Parteiführung (höchstens eine pro Flügel oder Partei), dramatische Schritte (Rücktritt, Kampfkandidatur, Parteiwechsel).',
    '- Zu einem Entwurf spricht je Partei höchstens eine Person dafür und eine dagegen: Wähle je Partei die passendste Stimme, nicht mehrere derselben Partei auf derselben Seite. Ordne deine Liste nach Wichtigkeit.',
    '- Die Spielerin ist die Managerin ihrer Partei, keine Person darin. Eine Kampfkandidatur richtet sich gegen die Parteivorsitzende; der Parteitag entscheidet einen Monat später.',
    '- Die Folgen berechnet das Spiel; du entscheidest nur, wer handelt. Begründe jede Handlung in einem Satz auf Deutsch, aus Sicht der Person, politisch und sachlich: keine Aussagen über Privatleben, keine Zitate realer Personen. Was reale Personen im Spiel tun, ist Fiktion.',
    '- Für neue Talente setzt du Überzeugungen: je Thema eine Abweichung vom Flügel (oder der Partei) im angegebenen Spielraum, negativ zum ersten Pol, positiv zum zweiten. Passend zu Herkunft und Profil; nicht jedes Thema braucht eine Abweichung.',
    '- Auch die Parteien außer der des Spielers handeln: ein Antrag im Bundestag (Opposition), eine Initiative im Koalitionsausschuss (Koalitionspartner) oder eine Kampagne. Höchstens eine Handlung je Partei, insgesamt nicht mehr als die Grenze; die meisten Parteien tun in einem Monat nichts davon. Wähle, was zu ihrem Selbstverständnis, ihrer Lage in den Umfragen und ihrer Rolle passt; die Begründung aus Sicht der Partei in einem Satz.',
    'Antworte nur mit JSON: {"choices": [{"person": string, "ref": string, "reason": string}], "convictions": {"<talent id>": {"<issue id>": number}}, "parties": [{"party": string, "ref": string, "reason": string}]}',
  ].join('\n');
}

export function gmPersonsUserPrompt(request: GmPersonsRequest): string {
  const earlier = request.earlier ?? [];
  const lines = [
    `Lage:\n${request.situation}`,
    `Grenzen ${earlier.length ? 'für den Rest dieses Monats' : 'in diesem Monat'} (aus der Lage: strittige Entwürfe, Stimmung der Mitglieder, Umfragen, Krise, Wahl): höchstens ${request.limits.statements} Stellungnahmen, ${request.limits.criticisms} Fälle öffentlicher Kritik an einer Parteiführung, ${request.limits.dramatic} dramatische Schritte.`,
  ];
  if (earlier.length) {
    lines.push(`Seit deiner letzten Entscheidung hat sich die Lage durch Züge der Spielerin geändert. Schon für diesen Monat entschieden (gilt weiter; wer hier steht, wird nicht mehr gefragt):\n${earlier.map(entry => `- ${entry}`).join('\n')}`);
    lines.push('Gefragt wird nur nach dem, was neu ist. Auch hier gilt: Die meisten tun nichts.');
  }
  if (request.persons.length) {
    lines.push('Personen und angebotene Handlungen (ref | Handlung | Neigung):');
    for (const person of request.persons) {
      lines.push(`\n${person.id} — ${person.name} (${person.party}): ${person.profile}`);
      for (const option of person.options) lines.push(`  ${option.ref} | ${option.label} | ${fmt(Math.round(option.motive * 100) / 100)}`);
    }
  }
  if (request.talents.length) {
    lines.push(`\nNeue Talente (Überzeugungen setzen; Spielraum ±${fmt(request.limits.spread)}):`);
    for (const talent of request.talents) {
      lines.push(`\n${talent.id} — ${talent.name} (${talent.party}): ${talent.profile}`);
      for (const issue of talent.issues) lines.push(`  ${issue.id} | ${issue.label}: ${issue.lowPole} ↔ ${issue.highPole} | Flügel bei ${fmt(issue.wing)}`);
    }
  }
  if (request.parties.length) {
    lines.push(`\nParteien und angebotene Handlungen (höchstens ${request.limits.parties} in diesem Monat; ref | Handlung | Neigung):`);
    for (const party of request.parties) {
      lines.push(`\n${party.id} — ${party.name} (${party.role}): ${party.profile}`);
      for (const option of party.options) lines.push(`  ${option.ref} | ${option.label} | ${fmt(Math.round(option.motive * 100) / 100)}`);
    }
  }
  return lines.join('\n');
}

// ------------------------------------------------------------------
// Narrator: the chief of staff's line and the papers' headlines
// ------------------------------------------------------------------

/** The papers the narrator writes headlines for (media personas, lib/personas.ts). */
export const NARRATION_OUTLETS = ['BILD', 'taz', 'FAZ'] as const;
export type NarrationOutlet = (typeof NARRATION_OUTLETS)[number];

/** The longest fact the narrator is given (a longer one made the whole request invalid). */
export const NARRATION_FACT_LIMIT = 500;

/**
 * A fact as the narrator is given it: in words, without the model's numbers,
 * and within the limit, cut at a word (December 23, 2026: a vote's reasons on
 * a package with three concessions and a talk ran past 500 characters, the
 * route refused the request, and the month went unnarrated).
 */
export function narrationFact(text: string): string {
  const plain = withoutNumbers(text);
  if (plain.length <= NARRATION_FACT_LIMIT) return plain;
  const cut = plain.slice(0, NARRATION_FACT_LIMIT - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > NARRATION_FACT_LIMIT / 2 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

export const gmNarrateRequestSchema = z.object({
  task: z.literal('narrate'),
  /** A month's story, the end of an idea's run, or an election night. */
  occasion: z.enum(['month', 'debrief', 'election']),
  month: text(60),
  /** The player's idea in their words (idea mode). */
  idea: text(600).optional(),
  /** What happened, as the world computed it: one line each. */
  facts: z.array(text(NARRATION_FACT_LIMIT)).min(1).max(30),
  /** Where the player's party stands (and, in the idea mode, where it would stand without the idea); it names the party. */
  standing: text(1_000),
  /** The narrator's own last lines, so that she does not repeat herself. */
  previous: z.array(text(300)).max(4).default([]),
  headlines: z.boolean().default(true),
  /**
   * How each paper covers the player this month, as the world computed it
   * (−1 to 1; `pressTones`, G16). A headline must declare its tone and keep
   * to it; a paper left out is not held to a tone.
   */
  tones: z.object({ BILD: z.number().min(-1).max(1).optional(), taz: z.number().min(-1).max(1).optional(), FAZ: z.number().min(-1).max(1).optional() }).optional(),
  model: z.string().optional(),
});
export type GmNarrateRequest = z.infer<typeof gmNarrateRequestSchema>;

const narrateAnswerSchema = z.object({
  aside: z.string().max(600).nullable().default(null),
  headlines: z.array(z.object({ outlet: z.string(), text: z.string().max(400), tone: z.string().optional() })).max(6).default([]),
});

export interface ParsedNarration {
  /** The chief of staff's line, or null when the model's line did not pass the checks. */
  aside: string | null;
  headlines: { outlet: NarrationOutlet; text: string }[];
  /** What was dropped and why (kept with the answer). */
  dropped: string[];
}

/** The longest line the narrator may speak, and the longest headline. */
export const ASIDE_LIMIT = 260;
export const HEADLINE_LIMIT = 120;

/** Numbers the narrator may always use: the sixteen Länder, the Bundesrat's 69 votes, the term's years. */
const KNOWN_NUMBERS = new Set(['16', '69', '630', '2025', '2026', '2027', '2028', '2029']);

/**
 * The scenario's people by surname, and the real politicians the game must
 * never name (all its people are fictional, owner, December 15, 2026). The
 * narrator may name only cast members the month's facts name (owner, October
 * 15: a taz headline put a party leader into an SPD quarrel she had no part in).
 */
const SURNAMES = [...new Set([...PEOPLE_2025, ...FIGURES_2025].map(person => person.name.trim().split(/\s+/).at(-1) ?? '').filter(name => name.length >= 3).concat(REAL_POLITICIAN_SURNAMES))];
const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// As written or in BILD's capitals; a genitive s is allowed ("Lorenz' Plan", "Bergers Plan").
const SURNAME_PATTERNS = SURNAMES.map(name => ({ name, pattern: new RegExp(`(?<!\\p{L})(?:${escapeRegExp(name)}|${escapeRegExp(name.toUpperCase())})[sS]?(?!\\p{L})`, 'u') }));
/** A known person the text names although the facts do not. */
export function unknownPerson(value: string, given: string): string | undefined {
  return SURNAME_PATTERNS.find(({ name, pattern }) => pattern.test(value) && !given.includes(name))?.name;
}

/**
 * A formal „Sie“ to the player (the game says „du“, owner, December 3, 2026):
 * Sie, Ihnen, Ihre … capitalised inside a sentence. At a sentence's start, or
 * after a colon or an opening quote, „Sie“ may be „sie“ (they), so it passes.
 * A live election night said „Für Ihre Idee heißt das …“ (December 23).
 */
export function formalAddress(value: string): string | undefined {
  for (const match of value.matchAll(/(?<!\p{L})(?:Sie|Ihnen|Ihr|Ihre|Ihrem|Ihren|Ihrer|Ihres)(?!\p{L})/gu)) {
    const before = value.slice(0, match.index).trimEnd();
    if (before === '' || /[.!?:„“"»(]$/.test(before)) continue;
    return match[0];
  }
  return undefined;
}

const numbersIn = (value: string): string[] =>
  (value.match(/\d+(?:[.,]\d+)*/g) ?? []).map(number => number.replace(/\.(?=\d{3}\b)/g, '').replace(',', '.'));

/**
 * Validates the narrator's answer. Text only, no effects: the line and the
 * headlines are trimmed, held to their length, and dropped when they use a
 * number the world did not give (vision 11.2: no invented figures) or a paper
 * the game does not know. One headline per paper.
 */
export function parseGmNarration(raw: unknown, request: Pick<GmNarrateRequest, 'facts' | 'standing' | 'month' | 'idea' | 'headlines' | 'tones'>): ParsedNarration | null {
  const parsed = narrateAnswerSchema.safeParse(raw);
  if (!parsed.success) return null;
  const given = new Set([...KNOWN_NUMBERS, ...[...request.facts, request.standing, request.month, request.idea ?? ''].flatMap(numbersIn)]);
  const invented = (value: string) => numbersIn(value).find(number => !given.has(number));
  const told = [...request.facts, request.standing, request.idea ?? ''].join('\n');
  const stranger = (value: string) => unknownPerson(value, told);
  const clean = (value: string) => value.trim().replace(/^[„"“»]+|[“"”«]+$/g, '').replace(/\s+/g, ' ').trim();
  const dropped: string[] = [];

  let aside: string | null = parsed.data.aside ? clean(parsed.data.aside) : null;
  if (aside && aside.length > ASIDE_LIMIT) { dropped.push('Der Satz der Büroleiterin war zu lang.'); aside = null; }
  if (aside && invented(aside)) { dropped.push(`Der Satz der Büroleiterin nannte eine Zahl, die die Welt nicht hergibt (${invented(aside)}).`); aside = null; }
  if (aside && stranger(aside)) { dropped.push(`Der Satz der Büroleiterin nannte eine Person, die in den Fakten nicht vorkommt (${stranger(aside)}).`); aside = null; }
  if (aside && formalAddress(aside)) { dropped.push(`Die Büroleiterin hat die Spielerin gesiezt („${formalAddress(aside)}“).`); aside = null; }
  if (aside !== null && aside.length < 8) aside = null;

  const headlines: ParsedNarration['headlines'] = [];
  if (request.headlines) {
    for (const headline of parsed.data.headlines) {
      const outlet = NARRATION_OUTLETS.find(name => name.toLowerCase() === headline.outlet.trim().toLowerCase());
      const value = clean(headline.text);
      if (!outlet || headlines.some(entry => entry.outlet === outlet) || value.length < 4) continue;
      if (value.length > HEADLINE_LIMIT) { dropped.push(`Eine Schlagzeile (${outlet}) war zu lang.`); continue; }
      const number = invented(value);
      if (number) { dropped.push(`Eine Schlagzeile (${outlet}) nannte eine Zahl, die die Welt nicht hergibt (${number}).`); continue; }
      const person = stranger(value);
      if (person) { dropped.push(`Eine Schlagzeile (${outlet}) nannte eine Person, die in den Fakten nicht vorkommt (${person}).`); continue; }
      // The world computed how this paper covers the player: a headline in another tone is the model's opinion, not the paper's (G16).
      const computed = request.tones?.[outlet];
      if (computed !== undefined) {
        const declared = headline.tone?.trim().toLowerCase();
        const allowed = toneWords(computed);
        if (!declared || !allowed.includes(declared as ToneWord)) { dropped.push(`Eine Schlagzeile (${outlet}) hatte nicht den Ton, den die Welt berechnet hat (${declared || 'ohne Angabe'} statt ${toneWord(computed)}).`); continue; }
      }
      headlines.push({ outlet, text: value });
    }
  }
  return { aside, headlines, dropped };
}

export function gmNarrateSystemPrompt(): string {
  return [
    'Du schreibst für „Mehrheiten“, ein Politiksimulationsspiel über Deutschland ab 2025. Die Spielerin führt eine Partei im Bundestag (welche, steht im „Stand“). Was im Spiel geschieht, ist Fiktion; berechnet hat es das Weltmodell.',
    'Du sprichst als die Büroleiterin der Spielerin: loyal, illusionslos, trocken. Sie kennt Berlin seit zwanzig Jahren und hat jede Krise schon einmal gesehen. Ton: pointiert, mit trockenem Witz, aber glaubwürdig – die Einsätze sind echt.',
    'Aufgabe:',
    '- "aside": ein bis zwei Sätze (höchstens 220 Zeichen) zum Monat (occasion "month"), zum Ende der Idee (occasion "debrief") oder am Wahlabend (occasion "election"), direkt an die Spielerin. Du duzt sie („du“, „dein“; nie „Sie“, „Ihnen“ oder „Ihre“). Kommentiere, was geschehen ist und was es heißt: mit einer Idee für die Idee, am Wahlabend für ihre Partei (ob eine Mehrheit sie braucht, ob sie verhandelt oder in die Opposition geht, wie es im „Stand“ steht), sonst für ihre Lage. Wiederhole dich nicht (deine letzten Sätze stehen dabei).',
    '- "headlines": wenn der Monat Berichtenswertes hat, je eine Schlagzeile von BILD (Boulevard, emotional, Großbuchstaben, Ausrufezeichen), taz (links-alternativ, ironisch, gern ein Wortspiel) und FAZ (nüchtern, bürgerlich, ordnungspolitisch), höchstens 100 Zeichen. Sonst eine leere Liste.',
    '- Der Ton jeder Zeitung gegenüber der Spielerin ist berechnet („Ton der Zeitungen“): Schreib jede Schlagzeile in genau diesem Ton und gib ihn als "tone" an ("kritisch", "neutral" oder "positiv"). Eine Zeitung, die laut Welt kritisch berichtet, jubelt nicht; eine wohlwollende spottet nicht über die Spielerin. Steht für eine Zeitung kein Ton da, wähle ihn nach den Fakten.',
    'Regeln:',
    '- Nur, was in den Fakten steht. Erfinde keine Ereignisse, Personen, Zitate oder Zahlen; Zahlen nur, wie sie in den Fakten oder im Stand stehen. Nenne nur Personen, die in den Fakten vorkommen.',
    '- Du entscheidest nichts und sagst keine Wirkungen voraus (keine Umfragewerte, keine Prozente, die nicht dastehen).',
    '- Alle Personen im Spiel sind erfunden, Parteien und Institutionen echt. Nenne nie reale Politikerinnen oder Politiker; keine Aussagen über Privatleben, keine erfundenen wörtlichen Zitate, niemand wird lächerlich gemacht.',
    '- Keine Parteinahme gegen Gruppen; Spott gilt dem Betrieb, nicht Menschen.',
    'Antworte nur mit JSON: {"aside": string, "headlines": [{"outlet": "BILD" | "taz" | "FAZ", "text": string, "tone": "kritisch" | "neutral" | "positiv"}]}',
  ].join('\n');
}

export function gmNarrateUserPrompt(request: GmNarrateRequest): string {
  return [
    `Anlass: ${request.occasion === 'debrief' ? 'Ende des Durchspielens der Idee' : request.occasion === 'election' ? `Wahlabend, ${request.month}` : `Monat ${request.month}`}`,
    ...(request.idea ? [`Die Idee der Spielerin: ${request.idea}`] : []),
    `Was geschehen ist:\n${request.facts.map(fact => `- ${fact}`).join('\n')}`,
    `Stand:\n${request.standing}`,
    request.previous.length ? `Deine letzten Sätze:\n${request.previous.map(line => `- ${line}`).join('\n')}` : 'Deine letzten Sätze: (keine)',
    request.headlines ? 'Schlagzeilen: ja, wenn berichtenswert.' : 'Schlagzeilen: nein (leere Liste).',
    ...(request.headlines && request.tones && Object.keys(request.tones).length
      ? [`Ton der Zeitungen gegenüber der Spielerin (von der Welt berechnet, −1 bis 1): ${NARRATION_OUTLETS.filter(outlet => request.tones![outlet] !== undefined).map(outlet => `${outlet} ${toneWord(request.tones![outlet]!)} (${request.tones![outlet]!.toLocaleString('de-DE')})`).join(', ')}.`]
      : []),
  ].join('\n\n');
}

// ------------------------------------------------------------------
// Provenance
// ------------------------------------------------------------------

/** FNV-1a (32 bit) of a request, as hex: every model call is logged with its input hash (data model 5). */
export function requestHash(...parts: string[]): string {
  let hash = 0x811c9dc5;
  for (const part of parts) {
    for (let index = 0; index < part.length; index++) {
      hash ^= part.charCodeAt(index);
      hash = Math.imul(hash, 0x01000193);
    }
    hash ^= 0x1f;
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/** The longest raw answer kept in a save. */
export const RAW_LIMIT = 6_000;
