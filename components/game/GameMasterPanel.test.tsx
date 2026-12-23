import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import { governmentState } from '@/lib/game-engine/test-helpers';
import { resetGameMasterAvailability } from '@/lib/game-master-client';
import { useState } from 'react';
import type { GameState } from '@/lib/types/game-state';
import { GameLoop } from '@/lib/game-engine/GameLoop';
import { ruleCatalog } from '@/lib/game-engine/world/extensions';
import { parseRuleDraft } from '@/lib/modules/rule-smith';
import { GameMasterPanel, type GameMasterHandlers } from './GameMasterPanel';

const handlers = (): GameMasterHandlers => ({
  onRecordIntent: vi.fn(() => 'intent:4:99'),
  onIntroduce: vi.fn(),
  onOpenWorkshop: vi.fn(),
  onPlayCard: vi.fn(),
  onAssign: vi.fn(),
  onAppoint: vi.fn(),
});

const respond = (status: number, body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
/** A fetch for the GM route: the availability check, then the answers. */
const gmFetch = (available: boolean, answer: (body: { task: string; text?: string }) => Promise<Response>) =>
  vi.fn((_url: string, init?: RequestInit) => (init?.method === 'GET' ? respond(200, { available }) : answer(JSON.parse(String(init?.body)))));
const posts = (mock: ReturnType<typeof gmFetch>) => mock.mock.calls.filter(call => call[1]?.method === 'POST').map(call => JSON.parse(String(call[1]?.body)));

describe('"Ich möchte …": the chief of staff, with the Game Master behind her', () => {
  beforeEach(() => resetGameMasterAvailability());
  afterEach(() => vi.unstubAllGlobals());

  it('turns "Ich möchte …" into routes the world previews, and introduces the chosen one with the player\'s words', async () => {
    const fetchMock = gmFetch(true, body => {
      if (body.task === 'interpret') {
        return respond(200, {
          ok: true,
          reading: {
            summary: 'Du willst die Vermögensteuer zurück.', level: 'Zustimmungsgesetz', anchors: ['Art. 106 Abs. 2 GG'],
            moves: [
              { kind: 'bill', label: 'Erster Schritt', rationale: '0,5 % ab 2 Mio. €', changes: [{ institution: 'wealth_tax', parameter: 'ratePct', value: 0.5 }] },
              { kind: 'assignment', person: 'spd-becker', task: { kind: 'appearance', issue: 'budget_taxes' }, rationale: 'Er wirbt dafür.' },
            ],
            gaps: ['Eine Vermögensabgabe als einmalige Abgabe kennt die Welt noch nicht.'], note: '',
          },
          provenance: { model: 'gpt-5-mini', hash: 'abcd1234', raw: '{}' },
        });
      }
      return respond(200, { ok: true, judgements: [{ actor: 'CDU', line: 'Keine Wiedereinführung der Vermögensteuer', factor: 0.25, reason: 'Als befristete Solidarabgabe könnte die Union zustimmen.' }], provenance: { model: 'gpt-5-mini', hash: 'ffff0000' } });
    });
    vi.stubGlobal('fetch', fetchMock);
    const state = governmentState(4, 4);
    const calls = handlers();
    renderWithI18n(<GameMasterPanel state={state} {...calls} />);

    fireEvent.change(screen.getByLabelText('Ich möchte …'), { target: { value: 'die Vermögensteuer wieder einführen' } });
    fireEvent.click(screen.getByRole('button', { name: 'Übersetzen' }));
    const reading = await screen.findByRole('article', { name: 'Lesart deiner Büroleiterin' });
    expect(fetchMock.mock.calls[0][0]).toBe('/api/game-master');
    expect(posts(fetchMock)[0]).toMatchObject({ task: 'interpret', text: 'Ich möchte die Vermögensteuer wieder einführen' });
    expect(calls.onRecordIntent).toHaveBeenCalledWith('Ich möchte die Vermögensteuer wieder einführen', expect.objectContaining({ summary: 'Du willst die Vermögensteuer zurück.' }), expect.objectContaining({ model: 'gpt-5-mini' }));
    expect(reading).toHaveTextContent('Du willst die Vermögensteuer zurück.');
    // The article is cited in the world's own law: the player sees it is not only the model's word.
    expect(reading).toHaveTextContent('Rechtsgrundlagen: Art. 106 Abs. 2 GG (im Recht der Welt hinterlegt)');
    expect(reading).toHaveTextContent('Was diese Welt noch nicht kennt');
    expect(reading).toHaveTextContent('Geschrieben von der KI (gpt-5-mini) · im Protokoll');

    // The route is previewed by the world: the Union's red line blocks it today.
    const bill = within(reading).getByRole('listitem', { name: /Vorschlag 1: Gesetz zur Änderung: Vermögensteuer/ });
    expect(bill).toHaveTextContent('Vermögensteuer: Steuersatz 0 → 0,5 %');
    expect(bill).toHaveTextContent(/scheitert nach heutigem Stand im Koalitionsausschuss/);
    expect(bill).toHaveTextContent(/CDU\/CSU: rote Linie „Keine Wiedereinführung der Vermögensteuer“ · Festigkeit [\d,]+ nach Regel/);

    // The GM judges the line for this draft; the preview follows the model with the judgement.
    fireEvent.click(within(bill).getByRole('button', { name: 'Game Master einschätzen lassen' }));
    expect(await within(bill).findByText(/Game Master: ×0,25 – Als befristete Solidarabgabe/)).toBeInTheDocument();
    // By default every line the draft crosses is judged (owner: "öfter fragen").
    expect(posts(fetchMock)[1]).toMatchObject({ task: 'judge', crossings: expect.arrayContaining([expect.objectContaining({ actor: 'CDU' }), expect.objectContaining({ actor: 'AFD' })]) });

    fireEvent.click(within(bill).getByRole('button', { name: 'Einbringen' }));
    expect(calls.onIntroduce).toHaveBeenCalledWith(
      { changes: [{ institution: 'wealth_tax', parameter: 'ratePct', value: 0.5 }] },
      expect.objectContaining({
        intent: { id: 'intent:4:99', text: 'Ich möchte die Vermögensteuer wieder einführen' },
        judgements: expect.objectContaining({ lines: [expect.objectContaining({ factor: 0.25 })] }),
      }),
    );
    expect(bill).toHaveTextContent('Eingebracht');

    const assignment = within(reading).getByRole('listitem', { name: /Vorschlag 2: Torsten Becker: Auftritt zu Steuern & Haushalt/ });
    fireEvent.click(within(assignment).getByRole('button', { name: 'Beauftragen' }));
    expect(calls.onAssign).toHaveBeenCalledWith('spd-becker', { kind: 'appearance', issue: 'budget_taxes' });
  });

  it('says what she does while she reads, where the button stood (persona quick check, December 23, 2026: a grey „Liest …“ read as a hung game)', async () => {
    let answer: (response: Response) => void = () => {};
    vi.stubGlobal('fetch', gmFetch(true, () => new Promise<Response>(resolve => { answer = resolve; })));
    renderWithI18n(<GameMasterPanel state={governmentState(4, 4)} {...handlers()} />);
    fireEvent.change(screen.getByLabelText('Ich möchte …'), { target: { value: 'die Vermögensteuer wieder einführen' } });
    fireEvent.click(screen.getByRole('button', { name: 'Übersetzen' }));
    expect(await screen.findByRole('progressbar', { name: 'Deine Büroleiterin liest deine Idee' })).toBeInTheDocument();
    expect(screen.getByText('Deine Büroleiterin liest deine Idee …')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Übersetzen' })).toBeNull();
    answer(new Response(JSON.stringify({ error: 'model_failed', message: 'Zeitüberschreitung' }), { status: 502, headers: { 'Content-Type': 'application/json' } }));
    await waitFor(() => expect(screen.queryByRole('progressbar')).toBeNull());
    expect(screen.getByRole('button', { name: 'Übersetzen' })).toBeEnabled();
  });

  it('falls back to the keyword search when no model is configured, and says so', async () => {
    const fetchMock = gmFetch(false, () => respond(503, { error: 'no_model' }));
    vi.stubGlobal('fetch', fetchMock);
    const calls = handlers();
    renderWithI18n(<GameMasterPanel state={governmentState(4, 4)} {...calls} />);
    fireEvent.change(screen.getByLabelText('Ich möchte …'), { target: { value: 'den Mindestlohn auf 15 Euro anheben' } });
    fireEvent.click(screen.getByRole('button', { name: 'Übersetzen' }));
    const reading = await screen.findByRole('article', { name: 'Lesart deiner Büroleiterin' });
    expect(reading).toHaveTextContent('Stichwortsuche statt KI. Kein KI-Schlüssel eingerichtet: OPENAI_API_KEY fehlt in .env.local');
    expect(within(reading).getByRole('listitem', { name: /Vorschlag 1: Gesetz zur Änderung: Gesetzlicher Mindestlohn/ })).toHaveTextContent(/Mindestlohn: .*12,82 → 15 €\/h/);
    expect(calls.onRecordIntent).toHaveBeenCalledWith('Ich möchte den Mindestlohn auf 15 Euro anheben', expect.anything(), expect.objectContaining({ model: 'local' }));
    await waitFor(() => expect(screen.getByText(/Ohne KI-Modell: deine Büroleiterin sucht nach Stichworten/)).toBeInTheDocument());
    // No model call was made: the session asked once whether a model is configured.
    expect(posts(fetchMock)).toEqual([]);
  });

  it('asks back when the intent is ambiguous, and sends the answer with the intent', async () => {
    const fetchMock = gmFetch(true, () => respond(200, {
      ok: true,
      reading: { summary: 'Mehr Geld für Familien.', level: '', anchors: [], question: { text: 'Über Steuern oder über Leistungen?', options: ['Über Steuern', 'Über Leistungen'] }, moves: [], gaps: [], note: '' },
      provenance: { model: 'gpt-5-mini', hash: '1' },
    }));
    vi.stubGlobal('fetch', fetchMock);
    renderWithI18n(<GameMasterPanel state={governmentState(4, 4)} {...handlers()} />);
    fireEvent.change(screen.getByLabelText('Ich möchte …'), { target: { value: 'Familien entlasten' } });
    fireEvent.click(screen.getByRole('button', { name: 'Übersetzen' }));
    const question = await screen.findByRole('group', { name: 'Rückfrage deiner Büroleiterin' });
    fireEvent.click(within(question).getByRole('button', { name: 'Über Leistungen' }));
    await waitFor(() => expect(posts(fetchMock)).toHaveLength(2));
    expect(posts(fetchMock)[1].text).toBe('Ich möchte Familien entlasten – Über Steuern oder über Leistungen? Über Leistungen');

    // Owner: "hier muss weiter freitext möglich sein" – the answer can be the player's own words.
    const again = await screen.findByRole('group', { name: 'Rückfrage deiner Büroleiterin' });
    fireEvent.change(within(again).getByLabelText('Antwort in eigenen Worten'), { target: { value: 'beides, aber nur für Alleinerziehende' } });
    fireEvent.click(within(again).getByRole('button', { name: 'Antworten' }));
    await waitFor(() => expect(posts(fetchMock)).toHaveLength(3));
    expect(posts(fetchMock)[2].text).toContain('Über Steuern oder über Leistungen? beides, aber nur für Alleinerziehende');
  });

  it('does not say "ich möchte" twice, and forgets a failed test once a model answers', async () => {
    let tested = false;
    const fetchMock = vi.fn((url: string, init?: RequestInit) => {
      if (String(url).includes('check=1')) { tested = true; return respond(200, { available: true, ok: false, error: 'rate_limit', message: 'OpenAI-Limit deines Kontos erreicht.' }); }
      if (init?.method === 'GET') return respond(200, { available: true });
      return respond(200, { ok: true, reading: { summary: 'Verstanden.', level: '', anchors: [], moves: [], gaps: [], note: '' }, provenance: { model: 'gpt-5-mini', hash: '2' } });
    });
    vi.stubGlobal('fetch', fetchMock);
    renderWithI18n(<GameMasterPanel state={governmentState(4, 4)} {...handlers()} />);
    fireEvent.click(screen.getByRole('button', { name: 'KI-Verbindung testen' }));
    expect(await screen.findByText(/KI nicht verbunden: OpenAI-Limit/)).toBeInTheDocument();
    expect(tested).toBe(true);
    // A limit is not a missing model: the hint still offers the model.
    expect(screen.queryByText(/Ohne KI-Modell/)).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Ich möchte …'), { target: { value: 'Ich möchte Chatbots in der EU verbieten' } });
    fireEvent.click(screen.getByRole('button', { name: 'Übersetzen' }));
    await screen.findByRole('article', { name: 'Lesart deiner Büroleiterin' });
    expect(posts(fetchMock as never)[0].text).toBe('Ich möchte Chatbots in der EU verbieten');
    expect(screen.queryByText(/KI nicht verbunden/)).not.toBeInTheDocument();
  });

  it('tests the AI connection on request and says what is wrong (owner: the connection failed silently)', async () => {
    vi.stubGlobal('fetch', vi.fn((url: string) => respond(200, String(url).includes('check=1')
      ? { available: true, ok: false, error: 'quota', message: 'Das Kontingent des API-Schlüssels ist erschöpft (bei OpenAI das Ausgabenlimit des Schlüssels und das Guthaben prüfen).' }
      : { available: true })));
    renderWithI18n(<GameMasterPanel state={governmentState(4, 4)} {...handlers()} />);
    fireEvent.click(screen.getByRole('button', { name: 'KI-Verbindung testen' }));
    expect(await screen.findByText(/KI nicht verbunden: Das Kontingent des API-Schlüssels ist erschöpft/)).toBeInTheDocument();
  });

  it('lets the world grow by the rule an idea lacks: drafted by the rule smith, taken in, then routes like any rule (M4)', async () => {
    const start = governmentState(4, 4);
    const result = parseRuleDraft({
      possible: true, label: 'Tempolimit auf Autobahnen', description: 'Höchstgeschwindigkeit auf Bundesautobahnen.', legalLevel: 'statute', procedure: 'procedure:federal_law',
      basis: 'Art. 74 Abs. 1 Nr. 22 GG (Straßenverkehr)', issue: 'issue:climate_energy', lag: 3,
      parameters: [{ key: 'limit', label: 'Tempolimit', unit: 'km/h unter 200', min: 0, max: 100, reference: 0 }],
      positions: [{ issue: 'issue:climate_energy', parameter: 'limit', perUnit: 0.002 }],
      problems: [{ issue: 'issue:climate_energy', parameter: 'limit', perUnit: -0.00005, assumption: 'new' }],
      routes: [{ label: 'Tempo 130', values: { limit: 70 } }, { label: 'Tempo 150', values: { limit: 50 } }],
      uncertainty: 'Die Einsparung hängt vom Verkehr ab.', sources: ['Umweltbundesamt 2023'],
      assumption: { question: 'Wie viel CO₂ spart ein Tempolimit?', defaultOption: 'Wie das UBA schätzt', options: [
        { label: 'Wenig', value: 0.4, rationale: 'Auf vielen Abschnitten wird ohnehin langsam gefahren.', sources: [] },
        { label: 'Wie das UBA schätzt', value: 1, rationale: 'Rund 6,7 Mio. t CO₂ im Jahr bei Tempo 120.', sources: ['Umweltbundesamt 2023'] },
      ] },
    }, { catalog: ruleCatalog(start.world!) });
    const draft = result && 'draft' in result ? result.draft : null;
    const fetchMock = gmFetch(true, body => body.task === 'extend'
      ? respond(200, { ok: true, draft, provenance: { model: 'gpt-5-mini', hash: 'e1' } })
      : respond(200, { ok: true, reading: { summary: 'Ein Tempolimit auf Autobahnen.', level: 'Bundesgesetz', anchors: [], moves: [], gaps: ['Ein Tempolimit kennt die Welt noch nicht.'], note: '' }, provenance: { model: 'gpt-5-mini', hash: 'i1' } }));
    vi.stubGlobal('fetch', fetchMock);
    const grown = vi.fn();
    function Harness() {
      const [state, setState] = useState<GameState>(start);
      return <GameMasterPanel state={state} {...handlers()} onGrowWorld={(rule, intent, provenance) => {
        const next = new GameLoop().extendWorld(state, rule, intent, provenance);
        setState(next);
        grown(rule, intent, provenance);
        const entry = next.world!.log.at(-1);
        return entry?.kind === 'extension' ? entry.draft : null;
      }} />;
    }
    renderWithI18n(<Harness />);
    fireEvent.change(screen.getByLabelText('Ich möchte …'), { target: { value: 'ein Tempolimit von 130' } });
    fireEvent.click(screen.getByRole('button', { name: 'Übersetzen' }));
    const reading = await screen.findByRole('article', { name: 'Lesart deiner Büroleiterin' });
    fireEvent.click(within(reading).getByRole('button', { name: 'Regel entwerfen lassen' }));
    const card = await screen.findByRole('region', { name: 'Neue Regel: Tempolimit auf Autobahnen' });
    expect(posts(fetchMock)[1]).toMatchObject({ task: 'extend', text: 'Ich möchte ein Tempolimit von 130', gap: 'Ein Tempolimit kennt die Welt noch nicht.' });
    expect(card).toHaveTextContent('Entwurf der KI (gpt-5-mini)');
    expect(card).toHaveTextContent('Einspruchsgesetz');
    expect(card).toHaveTextContent('heute 0 → 70 (Tempo 130)');
    expect(card).toHaveTextContent('Klima & Energie: Richtung „hohe Klimaambition“ (+14 Punkte)');
    expect(card).toHaveTextContent('Lindert: Energiekosten und Klimarückstand (je nach Annahme „Wie viel CO₂ spart ein Tempolimit?“)');
    // What is contested comes as a new assumption, every option with its factor and the position behind it.
    expect(card).toHaveTextContent('Strittig – eine neue Annahme');
    expect(card).toHaveTextContent('Wenig (Wirkung ×0,4) – Auf vielen Abschnitten wird ohnehin langsam gefahren.');
    expect(card).toHaveTextContent('Wie das UBA schätzt (Wirkung ×1, voreingestellt) – Rund 6,7 Mio. t CO₂ im Jahr bei Tempo 120. (Umweltbundesamt 2023)');

    fireEvent.click(within(card).getByRole('button', { name: 'In die Welt aufnehmen' }));
    expect(grown).toHaveBeenCalledWith(draft, 'Ich möchte ein Tempolimit von 130', expect.objectContaining({ model: 'gpt-5-mini' }));
    // The idea on the new rule: routes previewed by the world like any bill.
    const routes = await screen.findAllByRole('listitem', { name: /^Vorschlag \d+: Gesetz zur Änderung: Tempolimit auf Autobahnen/ });
    expect(routes).toHaveLength(2);
    expect(routes[0]).toHaveTextContent('Tempo 130');
    expect(routes[0]).toHaveTextContent('Tempolimit auf Autobahnen: Tempolimit 0 → 70');
    // The Union judges it by its own preferences: the new rule meets the same politics as any other.
    expect(routes[0]).toHaveTextContent(/Einspruchsgesetz: scheitert nach heutigem Stand im Koalitionsausschuss – CDU\/CSU blockiert/);
    expect(within(routes[0]).getByRole('button', { name: 'Einbringen' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Neue Regel: Tempolimit auf Autobahnen' })).toHaveTextContent('Neue Regel dieser Welt');
    expect(screen.getByRole('region', { name: 'Neue Regel: Tempolimit auf Autobahnen' })).toHaveTextContent('Strittig: Wie viel CO₂ spart ein Tempolimit?');
  });
});
