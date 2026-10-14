import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import { resetGameMasterAvailability } from '@/lib/game-master-client';
import { useIdeaStore } from '@/lib/store/ideaStore';
import { IdeaMode } from './IdeaMode';

const respond = (status: number, body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));

describe('the idea mode on screen', () => {
  beforeEach(() => {
    resetGameMasterAvailability();
    // No model is configured: the keyword search reads, the rules decide, and the example's own rule stands in.
    vi.stubGlobal('fetch', vi.fn((_url: string, init?: RequestInit) => (init?.method === 'GET' ? respond(200, { available: false }) : respond(503, { error: 'no_model' }))));
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
    useIdeaStore.setState({ open: true, phase: 'idea', run: null, reading: null, busy: null, problem: null, paused: false });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('turns an example into routes, plays the chosen one to a fork and shows the decision with its options', async () => {
    const onLeave = vi.fn();
    renderWithI18n(<IdeaMode onLeave={onLeave} onContinue={vi.fn()} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Was soll die SPD durchsetzen?');
    expect(screen.getByRole('list', { name: 'Ablauf' })).toHaveTextContent('IdeeWegeDurchspielenBilanz');
    fireEvent.click(screen.getByRole('button', { name: 'Eine Vermögensteuer einführen' }));
    expect(screen.getByLabelText('Ich möchte …')).toHaveValue('Ich möchte die Vermögensteuer wieder einführen.');
    fireEvent.click(screen.getByRole('button', { name: 'Durchspielen' }));

    // The routes: as drafted (fails in the coalition committee), halfway, a bargain with its prices; who is for and against.
    await waitFor(() => expect(screen.getByRole('article', { name: 'Wie gedacht' })).toBeInTheDocument(), { timeout: 15_000 });
    const drafted = screen.getByRole('article', { name: 'Wie gedacht' });
    expect(drafted).toHaveTextContent('Vermögensteuer: Steuersatz 0 → 1 %');
    expect(drafted).toHaveTextContent('Scheitert nach heutigem Stand im Koalitionsausschuss');
    expect(screen.getByRole('article', { name: 'Tauschgeschäft' })).toHaveTextContent('Der Preis für die Zustimmung der CDU/CSU im Koalitionsausschuss');
    const stances = screen.getByRole('region', { name: 'Wer ist dafür, wer dagegen?' });
    expect(stances).toHaveTextContent('CDU/CSU');

    fireEvent.click(within(drafted).getByRole('button', { name: 'Durchspielen' }));
    expect(screen.getByRole('region', { name: 'Was geschieht' })).toHaveTextContent('Die SPD bringt „Gesetz zur Änderung: Vermögensteuer“ ein');
    // The autopilot stops before the coalition committee decides against it.
    await act(async () => { await useIdeaStore.getState().advance(); });
    const fork = screen.getByRole('group', { name: 'Koalitionsausschuss: Ihr Entwurf würde heute scheitern' });
    expect(within(fork).getByRole('button', { name: /^Abstimmen lassen/ })).toBeInTheDocument();
    expect(within(fork).getByRole('button', { name: 'Game Master fragen' })).toBeDisabled();
    expect(screen.getByRole('region', { name: 'Mit Ihrer Idee und ohne' })).toHaveTextContent('SPD in den Umfragen');

    fireEvent.click(screen.getByRole('button', { name: 'Startseite' }));
    expect(onLeave).toHaveBeenCalled();
  }, 30_000);
});
