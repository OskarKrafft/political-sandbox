import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useAiSettings } from '@/lib/store/aiSettings';
import { AiSettingsDialog } from './AiSettings';

/* "KI-Einstellungen" (owner, October 28): a model, a thinking effort and a test per role, and how long the AI may take. */
const LIST = { available: true, defaults: { model: 'gpt-5-mini', ideas: 'gpt-6-luna', effort: 'low', timeoutMs: 300_000, transcribe: 'gpt-4o-mini-transcribe' }, chat: ['gpt-5', 'gpt-4.1'], speech: ['gpt-4o-transcribe'] };

beforeEach(() => {
  useAiSettings.getState().reset();
  vi.stubGlobal('fetch', vi.fn(async (url: string) => new Response(JSON.stringify(String(url).startsWith('/api/models') ? LIST : { available: true, ok: true, model: 'gpt-5', effort: 'high', ms: 2100 }))));
});
afterEach(() => { vi.unstubAllGlobals(); });

describe('the AI settings', () => {
  it('lets the player choose a model and effort per role, test it, and set the waiting time', async () => {
    render(<AiSettingsDialog open onOpenChange={() => undefined} />);
    const gm = screen.getByRole('region', { name: 'Game Master' });
    const select = within(gm).getByLabelText('Modell: Game Master');
    await waitFor(() => expect(within(select).getByRole('option', { name: 'gpt-5' })).toBeInTheDocument());
    expect(within(select).getByRole('option', { name: 'Standard des Servers (gpt-5-mini)' })).toBeInTheDocument();
    expect(within(gm).getByText(/Beim Standard liest gpt-6-luna deine Ideen/)).toBeInTheDocument();
    fireEvent.change(select, { target: { value: 'gpt-5' } });
    expect(within(gm).queryByText(/Beim Standard liest/)).toBeNull();
    fireEvent.click(within(gm).getByRole('radio', { name: 'hoch' }));
    expect(useAiSettings.getState().roles.gm).toEqual({ model: 'gpt-5', effort: 'high' });
    fireEvent.click(within(gm).getByRole('button', { name: 'Testen' }));
    expect(await within(gm).findByRole('status')).toHaveTextContent('Verbunden: gpt-5, Denkaufwand hoch – Antwort nach 2,1 s.');
    // A model that does not think has no effort to choose.
    const press = screen.getByRole('region', { name: 'Pressestelle' });
    fireEvent.change(within(press).getByLabelText('Modell: Pressestelle'), { target: { value: 'gpt-4.1' } });
    expect(within(press).getByRole('radio', { name: 'hoch' })).toBeDisabled();
    // Any model by name, and the speech model apart.
    const goals = screen.getByRole('region', { name: 'Ziele übersetzen' });
    fireEvent.change(within(goals).getByLabelText('Modell: Ziele übersetzen'), { target: { value: '__custom__' } });
    fireEvent.change(within(goals).getByLabelText('Modellname: Ziele übersetzen'), { target: { value: 'o3' } });
    expect(useAiSettings.getState().roles.goals?.model).toBe('o3');
    expect(within(screen.getByRole('region', { name: 'Sprachnotizen' })).getByRole('option', { name: 'gpt-4o-transcribe' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: '10 Min.' }));
    expect(useAiSettings.getState().waitMinutes).toBe(10);
    fireEvent.click(screen.getByRole('button', { name: 'Alles auf Standard' }));
    expect(useAiSettings.getState()).toMatchObject({ roles: {}, waitMinutes: 5 });
  });

  it('says when a model does not take the chosen thinking effort', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => new Response(JSON.stringify(String(url).startsWith('/api/models') ? LIST : { available: true, ok: true, model: 'gpt-6.1-sol', ms: 1900 }))));
    render(<AiSettingsDialog open onOpenChange={() => undefined} />);
    const gm = screen.getByRole('region', { name: 'Game Master' });
    fireEvent.change(within(gm).getByLabelText('Modell: Game Master'), { target: { value: '__custom__' } });
    fireEvent.change(within(gm).getByLabelText('Modellname: Game Master'), { target: { value: 'gpt-6.1-sol' } });
    fireEvent.click(within(gm).getByRole('radio', { name: 'minimal' }));
    fireEvent.click(within(gm).getByRole('button', { name: 'Testen' }));
    expect(await within(gm).findByRole('status')).toHaveTextContent('Verbunden: gpt-6.1-sol – Antwort nach 1,9 s. Den Denkaufwand „minimal“ nimmt dieses Modell nicht an; es denkt nach eigenem Maß.');
  });

  it('unlocks a deployed game on this device with the access code, then shows the models', async () => {
    let unlocked = false;
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      if (String(url).startsWith('/api/ai-access')) {
        unlocked = JSON.parse(String(init?.body)).code === 'richtig';
        return new Response(JSON.stringify(unlocked ? { ok: true } : { ok: false, message: 'Der Code stimmt nicht.' }), { status: unlocked ? 200 : 403 });
      }
      return new Response(JSON.stringify(unlocked ? LIST : { ...LIST, available: false, reason: 'locked', chat: [], speech: [] }));
    }));
    render(<AiSettingsDialog open onOpenChange={() => undefined} />);
    const field = await screen.findByLabelText('Zugangscode');
    expect(screen.queryByText(/Kein Schlüssel eingerichtet/)).toBeNull();
    fireEvent.change(field, { target: { value: 'falsch' } });
    fireEvent.click(screen.getByRole('button', { name: 'Freischalten' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Der Code stimmt nicht.');
    fireEvent.change(field, { target: { value: 'richtig' } });
    fireEvent.click(screen.getByRole('button', { name: 'Freischalten' }));
    await waitFor(() => expect(screen.queryByLabelText('Zugangscode')).toBeNull());
    expect(within(screen.getByRole('region', { name: 'Game Master' })).getByRole('option', { name: 'gpt-5' })).toBeInTheDocument();
  });
});
