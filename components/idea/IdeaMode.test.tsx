import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import { resetGameMasterAvailability } from '@/lib/game-master-client';
import { useIdeaStore } from '@/lib/store/ideaStore';
import { quickGovernment } from '@/lib/game-engine/quick-start';
import { ruleCatalog } from '@/lib/game-engine/world/extensions';
import { parseRuleDraft } from '@/lib/modules/rule-smith';
import { IdeaMode } from './IdeaMode';

const respond = (status: number, body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));

describe('the idea mode on screen', () => {
  beforeEach(() => {
    resetGameMasterAvailability();
    // No model is configured: the keyword search reads, the rules decide, and the example's own rule stands in.
    vi.stubGlobal('fetch', vi.fn((_url: string, init?: RequestInit) => (init?.method === 'GET' ? respond(200, { available: false }) : respond(503, { error: 'no_model' }))));
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
    useIdeaStore.setState({ open: true, phase: 'idea', run: null, reading: null, busy: null, problem: null, unruled: null, paused: false, narrations: {}, narrating: null, epilogue: null, plan: null, daily: null });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('turns an example into routes, plays the chosen one to a fork and shows the decision with its options', async () => {
    const onLeave = vi.fn();
    renderWithI18n(<IdeaMode onLeave={onLeave} onContinue={vi.fn()} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Was soll die SPD durchsetzen?');
    expect(screen.getByRole('list', { name: 'Ablauf' })).toHaveTextContent('IdeeMehrheitDurchspielenBilanz');
    fireEvent.click(screen.getByRole('button', { name: 'Eine Vermögensteuer einführen' }));
    expect(screen.getByLabelText('Ich möchte …')).toHaveValue('Ich möchte die Vermögensteuer wieder einführen.');
    fireEvent.click(screen.getByRole('button', { name: 'Idee lesen lassen' }));

    // The majority builder: the gates as decided today, the share, the concessions; the routes as presets.
    const path = await screen.findByRole('region', { name: /^Der Weg: Zustimmungsgesetz/ }, { timeout: 15_000 });
    expect(path).toHaveTextContent('Koalitionsausschuss');
    expect(screen.getAllByText('Vermögensteuer: Steuersatz 0 → 1 %').length).toBeGreaterThan(0);
    expect(screen.getByText('Scheitert im Koalitionsausschuss')).toBeInTheDocument();
    const union = screen.getAllByRole('button', { name: /Preis der CDU\/CSU/ });
    expect(union.length).toBeGreaterThan(0);
    // Half the idea with the chief of staff's bargain carries today; back to the idea as drafted.
    fireEvent.click(screen.getByRole('button', { name: /^Tausch:/ }));
    expect(screen.getByRole('radio', { name: '50 %' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByText(/^Trägt heute/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Pur' }));
    expect(screen.getByText('Scheitert im Koalitionsausschuss')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Einbringen' }));
    expect(screen.getByRole('region', { name: 'Was geschieht' })).toHaveTextContent('Die SPD bringt „Gesetz zur Änderung: Vermögensteuer“ ein');
    // The autopilot stops before the coalition committee decides against it.
    await act(async () => { await useIdeaStore.getState().advance(); });
    const fork = screen.getByRole('group', { name: 'Koalitionsausschuss: dein Entwurf würde heute scheitern' });
    expect(within(fork).getByRole('button', { name: /^Abstimmen lassen/ })).toBeInTheDocument();
    expect(within(fork).getByRole('button', { name: 'Büroleiterin fragen' })).toBeDisabled();
    expect(screen.getByRole('region', { name: 'Mit deiner Idee und ohne' })).toHaveTextContent('SPD in den Umfragen');

    fireEvent.click(screen.getByRole('button', { name: 'Startseite' }));
    expect(onLeave).toHaveBeenCalled();
  }, 30_000);

  it('lets the Game Master narrate a month: the chief of staff\'s line and the papers\' headlines, marked as AI and fiction', async () => {
    const narration = {
      aside: 'Die Union sagt so nicht. Das ist in Koalitionen fast schon ein Vielleicht.',
      headlines: [{ outlet: 'BILD', text: 'STEUER-STREIT IN DER KOALITION!' }, { outlet: 'taz', text: 'Reich bleibt reich' }, { outlet: 'FAZ', text: 'Union stoppt Vermögensteuer' }],
      dropped: [],
    };
    const asked: string[] = [];
    vi.stubGlobal('fetch', vi.fn((_url: string, init?: RequestInit) => {
      if (init?.method === 'GET') return respond(200, { available: true });
      const body = JSON.parse(String(init?.body)) as { task: string };
      asked.push(body.task);
      return body.task === 'narrate' ? respond(200, { ok: true, narration, provenance: { model: 'gpt-test', hash: 'abc' } }) : respond(200, { ok: false, error: 'unreadable' });
    }));
    const store = useIdeaStore.getState();
    await act(async () => { await store.submitIdea('Ich möchte die Vermögensteuer wieder einführen.', [{ kind: 'set_parameter', institution: 'wealth_tax', parameter: 'ratePct', value: 1 }]); });
    act(() => useIdeaStore.getState().chooseOption('drafted'));
    await act(async () => { await useIdeaStore.getState().advance(); });
    act(() => useIdeaStore.getState().chooseOption('proceed'));
    useIdeaStore.setState({ paused: true });
    await act(async () => { await useIdeaStore.getState().advance(); });
    await waitFor(() => expect(Object.keys(useIdeaStore.getState().narrations)).toHaveLength(1));
    expect(asked).toContain('narrate');

    renderWithI18n(<IdeaMode onLeave={vi.fn()} onContinue={vi.fn()} />);
    const press = screen.getByRole('region', { name: 'Pressespiegel' });
    expect(press).toHaveTextContent('STEUER-STREIT IN DER KOALITION!');
    expect(press).toHaveTextContent('Fiktion, von der KI (gpt-test) geschrieben über das, was in diesem Monat geschehen ist. Die Schlagzeilen selbst verändern nichts.');
    const narrator = screen.getByText('Deine Büroleiterin').closest('figure')!;
    expect(narrator).toHaveTextContent(narration.aside);
    expect(within(narrator).getByTitle('Geschrieben vom Game Master (gpt-test)')).toBeInTheDocument();
  }, 30_000);

  it('plays an idea the world has no rule for: the rule smith drafts it, the player takes it in, the routes follow (M4)', async () => {
    const result = parseRuleDraft({
      possible: true, label: 'Tempolimit auf Autobahnen', description: 'Höchstgeschwindigkeit auf Bundesautobahnen.', legalLevel: 'statute', procedure: 'procedure:federal_law',
      issue: 'issue:climate_energy', lag: 3, parameters: [{ key: 'limit', label: 'Tempolimit', unit: 'km/h weniger', min: 0, max: 100, reference: 0 }],
      positions: [{ issue: 'issue:climate_energy', parameter: 'limit', perUnit: 0.002 }], routes: [{ label: 'Tempo 130', values: { limit: 70 } }],
    }, { catalog: ruleCatalog(quickGovernment(4).world!) });
    const draft = result && 'draft' in result ? result.draft : null;
    vi.stubGlobal('fetch', vi.fn((_url: string, init?: RequestInit) => {
      if (init?.method === 'GET') return respond(200, { available: true });
      const body = JSON.parse(String(init?.body));
      if (body.task === 'interpret') return respond(200, { ok: true, reading: { summary: 'Ein Tempolimit von 130 km/h.', level: 'Bundesgesetz', anchors: [], moves: [], gaps: ['Ein Tempolimit kennt die Welt noch nicht.'], note: '' }, provenance: { model: 'gpt-test', hash: 'i' } });
      if (body.task === 'extend') return respond(200, { ok: true, draft, provenance: { model: 'gpt-test', hash: 'e' } });
      return respond(200, { ok: false, error: 'unreadable' });
    }));
    renderWithI18n(<IdeaMode onLeave={vi.fn()} onContinue={vi.fn()} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Tempolimit 130' }));
    fireEvent.click(screen.getByRole('button', { name: 'Idee lesen lassen' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Regel entwerfen lassen' }, { timeout: 15_000 }));
    const card = await screen.findByRole('region', { name: 'Neue Regel: Tempolimit auf Autobahnen' });
    fireEvent.click(within(card).getByRole('button', { name: 'Aufnehmen und durchspielen' }));
    await screen.findByRole('region', { name: /^Der Weg/ });
    expect(screen.getAllByText(/Tempolimit auf Autobahnen: Tempolimit 0 → 70/).length).toBeGreaterThan(0);
    expect(useIdeaStore.getState().run!.state.world!.institutions.gen_tempolimit_auf_autobahnen.provenance).toBe('generated');
  }, 30_000);
});
