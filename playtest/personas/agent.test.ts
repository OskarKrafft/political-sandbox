// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { PERSONAS, selectPersonas } from './personas.mjs';
import {
  DigestSchema, ReportSchema, StepSchema, digestPrompt, fallbackDigest, parseAnswer, renderDigest, renderGallery,
  stepPrompt, stepSeconds, systemPrompt, usageCost, fmtDollars,
} from './agent.mjs';

const lena = PERSONAS.find(p => p.id === 'lena')!;

const step = (n: number, extra: Record<string, unknown> = {}) => ({
  n, path: '/de', screenshot: `lena/${String(n).padStart(2, '0')}.jpg`, thumb: `lena/${String(n).padStart(2, '0')}-s.jpg`,
  seeing: 'Die Startseite', thought: 'Was soll ich hier tun?', feeling: 'verwirrt', finding: null,
  action: { type: 'click', element: 3 }, elementName: 'Los', result: 'nichts sichtbar passiert', ...extra,
});

const session = {
  persona: lena, playedSec: 300, tokens: 12000, ended: 'quit', errors: { page: ['TypeError: x is undefined'], console: [], http: ['500 /api/game-master'] },
  steps: [
    step(1, { finding: { kind: 'verwirrt', text: '„Koalitionsausschuss“ verstehe ich nicht', severity: 2 } }),
    step(2, { finding: { kind: 'begeistert', text: 'Die Wahlnacht ist spannend', severity: 1 } }),
    step(3, { action: { type: 'quit' } }),
  ],
  report: {
    summary: 'Lena fand den Einstieg, verlor sich aber in Fachbegriffen.', quote: 'Voll spannend, aber was heißt das alles?',
    understood: 'Man macht Politik.', goalReached: false, goalText: 'Kein Gesetz durchgebracht.', wouldReturn: 6,
    moments: [{ step: 1, kind: 'verwirrt', text: 'Fachbegriff', severity: 2 }], suggestions: ['Begriffe erklären'],
  },
};

describe('personas', () => {
  it('are complete and unique, and selectable by id', () => {
    expect(new Set(PERSONAS.map(p => p.id)).size).toBe(PERSONAS.length);
    for (const p of PERSONAS) {
      expect(p.maxSteps).toBeGreaterThan(5);
      expect(['idea', 'campaign', 'free']).toContain(p.entry);
      expect(p.who.length).toBeGreaterThan(40);
    }
    expect(selectPersonas('').length).toBe(PERSONAS.length);
    expect(selectPersonas('murat, Lena').map(p => p.id)).toEqual(['lena', 'murat']);
    expect(() => selectPersonas('nobody')).toThrow(/Unbekannte Persona/);
  });
});

describe('the step contract', () => {
  it('accepts a valid step and normalises a missing finding to null', () => {
    const parsed = parseAnswer(JSON.stringify({ seeing: 'a', thought: 'b', feeling: 'neugierig', action: { type: 'scroll_down' } }), StepSchema);
    expect(parsed.ok).toBe(true);
    expect(parsed.ok && parsed.value.finding).toBeNull();
  });

  it('accepts fenced JSON and coerces a severity given as text', () => {
    const raw = '```json\n{"seeing":"a","thought":"b","feeling":"verwirrt","finding":{"kind":"verwirrt","text":"Was ist das?","severity":"2"},"action":{"type":"click","element":"4"}}\n```';
    const parsed = parseAnswer(raw, StepSchema);
    expect(parsed.ok && parsed.value.finding?.severity).toBe(2);
    expect(parsed.ok && parsed.value.action.element).toBe(4);
  });

  it('rejects a click without an element, typing without text, unknown feelings and broken JSON', () => {
    const base = { seeing: 'a', thought: 'b', feeling: 'neutral' };
    expect(parseAnswer(JSON.stringify({ ...base, action: { type: 'click' } }), StepSchema)).toMatchObject({ ok: false, error: expect.stringMatching(/element/) });
    expect(parseAnswer(JSON.stringify({ ...base, action: { type: 'type', element: 2 } }), StepSchema).ok).toBe(false);
    expect(parseAnswer(JSON.stringify({ ...base, feeling: 'glücklich', action: { type: 'wait' } }), StepSchema).ok).toBe(false);
    expect(parseAnswer('{not json', StepSchema)).toMatchObject({ ok: false, error: expect.stringMatching(/JSON/) });
  });

  it('checks reports and digests', () => {
    expect(ReportSchema.safeParse(session.report).success).toBe(true);
    expect(ReportSchema.safeParse({ ...session.report, wouldReturn: 11 }).success).toBe(false);
    expect(DigestSchema.safeParse({ themes: [], strengths: [] }).success).toBe(true);
  });
});

describe('prompts', () => {
  it('give the persona its life, its idea and the answer format', () => {
    const system = systemPrompt(lena);
    expect(system).toContain('Lena, 17');
    expect(system).toContain(lena.idea);
    expect(system).toContain('"action"');
  });

  it('show the screen with numbered controls, where they are, and the recent past', () => {
    const text = stepPrompt({
      persona: lena, step: 4, playedSec: 90, lastResult: 'nichts sichtbar passiert', history: session.steps,
      observation: { title: 'Mehrheiten', path: '/de', text: 'Was würdest du ändern?', words: 4, loading: true, scrollPct: 0, pages: 3.2,
        elements: [{ id: 1, role: 'button', name: 'Los', place: 'visible', disabled: false, value: '' }, { id: 2, role: 'link', name: 'Mehr', place: 'below', disabled: true, value: '' }] },
    });
    expect(text).toContain('[1] button „Los“ – sichtbar');
    expect(text).toContain('[2] link „Mehr“ – unterhalb, deaktiviert');
    expect(text).toContain('es lädt noch etwas');
    expect(text).toContain('Ergebnis deiner letzten Aktion: nichts sichtbar passiert');
    expect(text).toContain('1,5 min');
  });

  it('show a list with its options, to be chosen with type (a phone opens its own picker)', () => {
    const text = stepPrompt({
      persona: lena, step: 2, playedSec: 30, lastResult: null, history: [],
      observation: { title: 'Mehrheiten', path: '/de', text: 'Gesetzeswerkstatt', words: 1, loading: false, scrollPct: 0, pages: 1,
        elements: [{ id: 1, role: 'auswahl', name: 'Regel wählen …', place: 'visible', disabled: false, value: 'Regel wählen …', options: ['Gesetzlicher Mindestlohn', 'Vermögensteuer'] }] },
    });
    expect(text).toContain('[1] auswahl „Regel wählen …“ – sichtbar, Inhalt: „Regel wählen …“, Optionen: „Gesetzlicher Mindestlohn“, „Vermögensteuer“ (wählen: type mit dem Text einer Option)');
  });

  it('cluster findings across personas', () => {
    const { user } = digestPrompt([session]);
    expect(user).toContain('#1 verwirrt/2: „Koalitionsausschuss“ verstehe ich nicht');
    expect(user).toContain('Vorschlag (ohne Schritt): Begriffe erklären');
    expect(user).toContain('Rückblick #1 verwirrt/2: Fachbegriff');
  });
});

describe('reports', () => {
  it('estimate playing time from reading speed, acting and waiting', () => {
    expect(stepSeconds({ ...lena, wpm: 120, readShare: 1 }, 60, 2000)).toBe(30 + 4 + 2);
    expect(stepSeconds({ ...lena, wpm: 60, readShare: 1 }, 1000, 0)).toBe(45 + 4); // reading is capped
  });

  it('fall back to the severe findings without a model', () => {
    const digest = fallbackDigest([session]);
    expect(digest.themes).toHaveLength(1);
    expect(digest.themes[0]).toMatchObject({ kind: 'verwirrt', personas: ['lena'], evidence: [{ persona: 'lena', step: 1 }] });
    expect(digest.strengths[0]).toContain('Wahlnacht');
  });

  it('render a digest with the table, themes, screenshots, errors and lines for now.md', () => {
    const run = { meta: { date: '2026-12-04', commit: 'abc1234', model: 'm', seed: 42, viewport: { width: 390, height: 844 }, liveGameMaster: true }, sessions: [session], digest: fallbackDigest([session]) };
    const md = renderDigest(run);
    expect(md).toContain('| Lena, 17, Schülerin | 3 | 5,0 min | aufgehört | 6/10 | nein |');
    expect(md).toContain('[Screenshot](lena/01.jpg)');
    expect(md).toContain('500 /api/game-master');
    expect(md).toContain('## Für now.md und das Backlog');
    expect(renderDigest(run, { thumbs: true })).toContain('[Screenshot](lena/01-s.jpg)');
    const html = renderGallery(run);
    expect(html).toContain('<img loading="lazy" src="lena/01.jpg"');
    expect(html).not.toContain('<script');
  });

  describe('cost', () => {
    it('prices a call from its usage, cached input at a tenth', () => {
      const usage = { prompt_tokens: 2000, prompt_tokens_details: { cached_tokens: 1024 }, completion_tokens: 300 };
      expect(usageCost('gpt-5.4-mini', usage)).toBeCloseTo((976 * 0.75 + 1024 * 0.075 + 300 * 4.5) / 1e6, 10);
      expect(usageCost('gpt-5.4-nano', usage)).toBeLessThan(usageCost('gpt-5.4-mini', usage));
      // A dated snapshot is priced like its family, an unknown model like the default, never as free.
      expect(usageCost('gpt-5.4-mini-2026-03-17', usage)).toBe(usageCost('gpt-5.4-mini', usage));
      expect(usageCost('some-new-model', usage)).toBe(usageCost('gpt-5.4-mini', usage));
      expect(usageCost('gpt-5.4-mini', undefined)).toBe(0);
      expect(fmtDollars(0.4249)).toBe('0,42 $');
    });

    it('shows the run\'s cost in the digest', () => {
      const run = { meta: { date: '2026-12-04', commit: 'abc1234', model: 'gpt-5.4-mini (low)', seed: 42, liveGameMaster: true, viewport: { width: 390, height: 844 }, cost: { personas: 0.31, gameMaster: 0.12, budget: 1.5 } }, sessions: [{ ...session, cost: 0.05 }], digest: { themes: [], strengths: [] } };
      const md = renderDigest(run);
      expect(md).toContain('Kosten: 0,43 $ (Personas 0,31 $, Game Master 0,12 $) · Limit 1,50 $');
      expect(md).toContain('| 0,05 $ |');
    });
  });
});
