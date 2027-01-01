import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { GET, POST } from '@/app/api/game-master/route';

const mockCreate = vi.fn();

vi.mock('openai', () => {
  const MockOpenAI = vi.fn(function () {
    return { chat: { completions: { create: mockCreate } } };
  });
  return { default: MockOpenAI };
});

const VOCABULARY = {
  situation: 'Mai 2025',
  rules: [{ ref: 'rule:wealth_tax.ratePct', label: 'Vermögensteuer: Steuersatz', unit: '%', min: 0, max: 3, current: 0, issue: 'Steuern', procedure: 'Zustimmungsgesetz' }],
  cards: [], persons: [], offices: [], bills: [], issues: [], bases: [],
};
const JUDGE = {
  task: 'judge',
  bill: { title: 'Vermögensteuergesetz', changes: ['Steuersatz 0 → 1 %'], procedure: 'Zustimmungsgesetz', stage: 'Koalitionsausschuss' },
  situation: 'Juni 2025',
  crossings: [{ actor: 'CDU', name: 'CDU/CSU', identity: 'Union', line: 'Keine Vermögensteuer', ruleFirmness: 1, factors: '', withoutLine: 'dafür' }],
  bounds: { min: 0.25, max: 2 },
};

const PERSONS = {
  task: 'persons',
  situation: 'Juni 2025',
  persons: [{ id: 'csu-huber', name: 'Maximilian Huber', party: 'CDU/CSU', profile: 'Vorsitzender der CSU', options: [{ ref: 'statement:proposal:2:0:against', label: 'Gegen „Vermögensteuer“ Stellung beziehen', motive: 0.7 }] }],
  talents: [],
  limits: { statements: 2, dramatic: 1, criticisms: 2, spread: 0.2 },
};

const request = (body: unknown) => new NextRequest('http://localhost/api/game-master', { method: 'POST', body: JSON.stringify(body) });

describe('POST /api/game-master', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.OPENAI_API_KEY = 'test-key';
    delete process.env.GM_MODEL;
    delete process.env.GM_REASONING;
  });

  it('says plainly that no model is available without an API key (the game falls back to its local search)', async () => {
    delete process.env.OPENAI_API_KEY;
    const response = await POST(request({ task: 'interpret', text: 'Vermögensteuer', vocabulary: VOCABULARY }));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: 'no_model' });
  });

  it('tells the game whether a model is configured, without calling one', async () => {
    expect(await (await GET(new NextRequest('http://localhost/api/game-master'))).json()).toEqual({ available: true });
    delete process.env.OPENAI_API_KEY;
    expect(await (await GET(new NextRequest('http://localhost/api/game-master'))).json()).toEqual({ available: false });
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('uses the model, thinking effort and waiting time the player chose for the role (KI-Einstellungen)', async () => {
    mockCreate.mockResolvedValue({ choices: [{ message: { content: JSON.stringify({ understood: true, summary: 'x', moves: [] }) } }] });
    const data = await (await POST(request({ task: 'interpret', text: 'Ich möchte eine Vermögensteuer', vocabulary: VOCABULARY, model: 'gpt-5', effort: 'high', timeoutMs: 600_000 }))).json();
    expect(mockCreate).toHaveBeenCalledWith(expect.objectContaining({ model: 'gpt-5', reasoning_effort: 'high' }));
    expect(data.provenance).toMatchObject({ model: 'gpt-5', effort: 'high' });
    // An invalid choice is not trusted: the server's default answers.
    mockCreate.mockClear();
    await POST(request({ task: 'interpret', text: 'Ich möchte eine Vermögensteuer', vocabulary: VOCABULARY, model: 'not a model', effort: 'max' }));
    expect(mockCreate).toHaveBeenCalledWith(expect.objectContaining({ model: 'gpt-6-luna', reasoning_effort: 'low' }));
    // The connection test can try the chosen model.
    const check = await (await GET(new NextRequest('http://localhost/api/game-master?check=1&model=gpt-5&effort=medium'))).json();
    expect(check).toMatchObject({ ok: true, model: 'gpt-5', effort: 'medium' });
  });

  it('rejects malformed requests', async () => {
    expect((await POST(request({ task: 'interpret', text: '', vocabulary: VOCABULARY }))).status).toBe(400);
    expect((await POST(request({ task: 'judge', crossings: [] }))).status).toBe(400);
    expect((await POST(request({ task: 'rule' }))).status).toBe(400);
    expect((await POST(request({ ...PERSONS, persons: [] }))).status).toBe(400);
  });

  it('reads ideas with the task\'s own model only while nobody chose one, and falls back to the default when the key cannot use it', async () => {
    const reading = { choices: [{ message: { content: JSON.stringify({ understood: true, summary: 'Eine Vermögensteuer', moves: [] }) } }] };
    const ask = { task: 'interpret', text: 'Ich möchte eine Vermögensteuer', vocabulary: VOCABULARY };
    const missing = Object.assign(new Error('The model does not exist'), { status: 404, code: 'model_not_found' });
    mockCreate.mockRejectedValueOnce(missing).mockResolvedValueOnce(reading);
    expect(await (await POST(request(ask))).json()).toMatchObject({ ok: true, provenance: { model: 'gpt-5.4-mini' } });
    expect(mockCreate.mock.calls.map(call => call[0].model)).toEqual(['gpt-6-luna', 'gpt-5.4-mini']);
    // A model the player or the server chose is never swapped in silence.
    mockCreate.mockReset().mockRejectedValue(missing);
    expect((await (await POST(request({ ...ask, model: 'gpt-6-luna' }))).json()).ok).not.toBe(true);
    expect(new Set(mockCreate.mock.calls.map(call => call[0].model))).toEqual(new Set(['gpt-6-luna']));
    vi.stubEnv('GM_MODEL', 'gpt-5');
    mockCreate.mockReset().mockResolvedValue(reading);
    expect((await (await POST(request(ask))).json()).provenance.model).toBe('gpt-5');
    vi.unstubAllEnvs();
  });

  it('interprets an intent: the validated reading with model, request hash and raw answer for the log', async () => {
    const raw = JSON.stringify({ understood: true, summary: 'Eine Vermögensteuer von 1 %', moves: [{ type: 'bill', label: 'Ambitioniert', changes: [{ ref: 'rule:wealth_tax.ratePct', value: 1 }] }] });
    mockCreate.mockResolvedValue({ choices: [{ message: { content: raw } }] });
    const data = await (await POST(request({ task: 'interpret', text: 'Ich möchte eine Vermögensteuer', vocabulary: VOCABULARY }))).json();
    expect(data).toMatchObject({
      ok: true,
      reading: { summary: 'Eine Vermögensteuer von 1 %', moves: [{ kind: 'bill', label: 'Ambitioniert', changes: [{ institution: 'wealth_tax', parameter: 'ratePct', value: 1 }] }] },
      provenance: { model: 'gpt-6-luna', hash: expect.stringMatching(/^[0-9a-f]{8}$/), raw },
    });
    const call = mockCreate.mock.calls[0][0];
    expect(call.response_format).toEqual({ type: 'json_object' });
    expect(call.reasoning_effort).toBe('low');
    expect(data.provenance.effort).toBe('low');
    expect(call.messages[1].content).toContain('rule:wealth_tax.ratePct');
  });

  it('judges red lines within the bounds', async () => {
    mockCreate.mockResolvedValue({ choices: [{ message: { content: JSON.stringify({ judgements: [{ actor: 'CDU', line: 'Keine Vermögensteuer', factor: 9, reason: 'Kernversprechen.' }] }) } }] });
    const data = await (await POST(request(JUDGE))).json();
    expect(data).toMatchObject({ ok: true, judgements: [{ actor: 'CDU', line: 'Keine Vermögensteuer', factor: 2, reason: 'Kernversprechen.' }], provenance: { model: 'gpt-5.4-mini' } });
  });

  it('lets the persons choose among the offered actions (G29)', async () => {
    mockCreate.mockResolvedValue({ choices: [{ message: { content: JSON.stringify({ choices: [{ person: 'csu-huber', ref: 'statement:proposal:2:0:against', reason: 'Nicht mit Bayern.' }, { person: 'csu-huber', ref: 'defect:AFD', reason: 'erfunden' }] }) } }] });
    const data = await (await POST(request(PERSONS))).json();
    expect(data).toMatchObject({ ok: true, choices: [{ person: 'csu-huber', ref: 'statement:proposal:2:0:against', reason: 'Nicht mit Bayern.' }], convictions: {}, provenance: { model: 'gpt-5.4-mini' } });
    expect(mockCreate.mock.calls[0][0].messages[1].content).toContain('statement:proposal:2:0:against');
    // The persons' turn blocks the next month: it thinks minimally unless the player chose otherwise.
    // The model's interface calls it `none`; the log keeps the game's word.
    expect(mockCreate.mock.calls[0][0].reasoning_effort).toBe('none');
    expect(data.provenance.effort).toBe('minimal');
    mockCreate.mockClear();
    await POST(request({ ...PERSONS, effort: 'medium' }));
    expect(mockCreate.mock.calls[0][0].reasoning_effort).toBe('medium');
  });

  it('drafts a missing rule in the world\'s grammar, held to the catalog it was sent (the rule smith, M4)', async () => {
    const EXTEND = {
      task: 'extend', text: 'Ich möchte Chatbots verbieten', gap: 'Keine Regel für KI.',
      catalog: {
        issues: [{ ref: 'issue:economy_industry', label: 'Wirtschaft & Industrie', low: 'Markt', high: 'Staat', problem: 'Deindustrialisierung' }],
        channels: [{ ref: 'channel:business', label: 'Unternehmen' }], lines: [], assumptions: [],
        procedures: [{ ref: 'procedure:federal_law', label: 'Einspruchsgesetz', basis: 'Art. 76–78 GG' }],
        rules: [{ ref: 'rule:minimum_wage', label: 'Gesetzlicher Mindestlohn' }], examples: ['rule:minimum_wage | Gesetzlicher Mindestlohn | …'],
      },
    };
    mockCreate.mockResolvedValueOnce({ choices: [{ message: { content: JSON.stringify({
      possible: true, label: 'Chatbot-Verbot', description: 'Verbietet generative Chatbots.', legalLevel: 'statute', procedure: 'procedure:federal_law', basis: 'Art. 74 GG',
      issue: 'issue:economy_industry', lag: 6, parameters: [{ key: 'strictness', label: 'Strenge', unit: 'Index', min: 0, max: 1, reference: 0 }],
      positions: [{ issue: 'issue:economy_industry', parameter: 'strictness', perUnit: 0.2 }], incidence: [{ parameter: 'strictness', channel: 'channel:business', eurPerUnit: -80 }],
      routes: [{ label: 'Verbot', values: { strictness: 1 } }], uncertainty: 'Umstritten.', sources: [],
    }) } }] });
    const data = await (await POST(request(EXTEND))).json();
    expect(data).toMatchObject({ ok: true, draft: { id: 'gen_chatbot_verbot', procedure: 'federal_law', issue: 'economy_industry', routes: [{ label: 'Verbot', values: { strictness: 1 } }] }, provenance: { model: 'gpt-6-luna' } });
    expect(mockCreate.mock.calls[0][0].messages[0].content).toContain('Regelschmied');
    expect(mockCreate.mock.calls[0][0].messages[1].content).toContain('Was der Welt dafür fehlt: Keine Regel für KI.');
    // A draft that makes no rule of this world gets one more try, told why (owner's live run: "nicht lesbar").
    mockCreate.mockClear();
    mockCreate.mockResolvedValueOnce({ choices: [{ message: { content: JSON.stringify({ possible: true, label: 'Chatbot-Verbot', issue: 'issue:economy_industry', parameters: [{ key: 'strictness', label: 'Strenge', min: 0, max: 1, reference: 0 }], positions: [], routes: [{ label: 'Verbot', values: { strictness: 1 } }] }) } }] });
    mockCreate.mockResolvedValueOnce({ choices: [{ message: { content: JSON.stringify({ possible: true, label: 'Chatbot-Verbot', issue: 'issue:economy_industry', parameters: [{ key: 'strictness', label: 'Strenge', min: 0, max: 1, reference: 0 }], positions: [{ issue: 'issue:economy_industry', parameter: 'strictness', perUnit: 0.2 }], routes: [{ label: 'Verbot', values: { strictness: 1 } }] }) } }] });
    const repaired = await (await POST(request(EXTEND))).json();
    expect(repaired).toMatchObject({ ok: true, draft: { id: 'gen_chatbot_verbot', positions: [{ perUnit: 0.2 }] } });
    expect(mockCreate).toHaveBeenCalledTimes(2);
    expect(mockCreate.mock.calls[1][0].messages[1].content).toContain('Dein Entwurf ließ sich nicht verwenden: Der Entwurf sagte nicht, wohin die Regel die Politik');
    // A reasoned refusal is passed on as such.
    mockCreate.mockResolvedValueOnce({ choices: [{ message: { content: JSON.stringify({ possible: false, reason: 'Eine Rede ist keine Regel.' }) } }] });
    expect(await (await POST(request(EXTEND))).json()).toMatchObject({ ok: true, refused: 'Eine Rede ist keine Regel.' });
  });

  it('narrates a month: the chief of staff\'s line and headlines, checked against the facts it was given', async () => {
    const NARRATE = {
      task: 'narrate', occasion: 'month', month: 'Juni 2025', idea: 'Vermögensteuer',
      facts: ['Koalitionsausschuss: Gesetz zur Änderung: Vermögensteuer: abgelehnt (CDU/CSU dagegen)'], standing: 'SPD in den Umfragen: 15,2 %',
    };
    mockCreate.mockResolvedValue({ choices: [{ message: { content: JSON.stringify({
      aside: 'Die Union sagt nicht Nein. Sie sagt: so nicht.',
      headlines: [{ outlet: 'BILD', text: 'STEUER-HAMMER GESTOPPT!' }, { outlet: 'Spiegel', text: 'Erfunden' }, { outlet: 'FAZ', text: 'SPD verliert 4 Punkte' }],
    }) } }] });
    const data = await (await POST(request(NARRATE))).json();
    expect(data).toMatchObject({ ok: true, narration: { aside: 'Die Union sagt nicht Nein. Sie sagt: so nicht.', headlines: [{ outlet: 'BILD', text: 'STEUER-HAMMER GESTOPPT!' }] }, provenance: { model: 'gpt-5.4-mini' } });
    expect(data.narration.dropped[0]).toContain('(4)');
    expect(mockCreate.mock.calls[0][0].messages[0].content).toContain('Büroleiterin');
    expect(mockCreate.mock.calls[0][0].messages[1].content).toContain('Koalitionsausschuss: Gesetz zur Änderung: Vermögensteuer: abgelehnt');
    expect((await POST(request({ ...NARRATE, facts: [] }))).status).toBe(400);
  });

  it('survives unreadable output and failed calls, and honours a configured model', async () => {
    process.env.GM_MODEL = 'gpt-5';
    mockCreate.mockResolvedValueOnce({ choices: [{ message: { content: 'kein json' } }] });
    expect(await (await POST(request(JUDGE))).json()).toMatchObject({ ok: false, error: 'unreadable', provenance: { model: 'gpt-5' } });
    mockCreate.mockRejectedValueOnce(new Error('Request timed out.'));
    const failed = await POST(request({ task: 'interpret', text: 'Vermögensteuer', vocabulary: VOCABULARY }));
    expect(failed.status).toBe(504);
    expect(await failed.json()).toMatchObject({ error: 'timeout', message: expect.stringContaining('zu lange') });
    // A rejected key is named as such, so the player knows what to fix.
    mockCreate.mockRejectedValueOnce(Object.assign(new Error('Incorrect API key provided'), { status: 401 }));
    const rejected = await POST(request({ task: 'interpret', text: 'Vermögensteuer', vocabulary: VOCABULARY }));
    expect(await rejected.json()).toMatchObject({ error: 'auth', message: expect.stringContaining('Schlüssel wurde abgelehnt') });
  });

  it('tests the connection on request with one tiny call and reports what works', async () => {
    mockCreate.mockResolvedValueOnce({ choices: [{ message: { content: '{"ok": true}' } }] });
    const ok = await (await GET(new NextRequest('http://localhost/api/game-master?check=1'))).json();
    expect(ok).toMatchObject({ available: true, ok: true, model: 'gpt-5.4-mini', ms: expect.any(Number) });
    mockCreate.mockRejectedValueOnce(Object.assign(new Error('The model `gpt-9` does not exist'), { status: 404 }));
    const missing = await (await GET(new NextRequest('http://localhost/api/game-master?check=1'))).json();
    expect(missing).toMatchObject({ available: true, ok: false, error: 'model', message: expect.stringContaining('In den KI-Einstellungen ein anderes wählen') });
    delete process.env.OPENAI_API_KEY;
    expect(await (await GET(new NextRequest('http://localhost/api/game-master?check=1'))).json()).toMatchObject({ available: false, error: 'no_key' });
  });

  it('deliberates at low effort by default, as configured, and not at all for models without reasoning', async () => {
    const answer = { choices: [{ message: { content: JSON.stringify({ judgements: [] }) } }] };
    mockCreate.mockResolvedValue(answer);
    const low = await (await POST(request(JUDGE))).json();
    process.env.GM_REASONING = 'medium';
    const medium = await (await POST(request(JUDGE))).json();
    process.env.GM_REASONING = 'ultra';
    await POST(request(JUDGE));
    process.env.GM_MODEL = 'gpt-4o';
    const plain = await (await POST(request(JUDGE))).json();
    expect(mockCreate.mock.calls.map(call => call[0].reasoning_effort)).toEqual(['low', 'medium', 'low', undefined]);
    expect([low.provenance.effort, medium.provenance.effort, plain.provenance.effort]).toEqual(['low', 'medium', undefined]);
    // The effort is part of the request: the same prompt at another effort is another request.
    expect(low.provenance.hash).not.toBe(medium.provenance.hash);
  });
});
