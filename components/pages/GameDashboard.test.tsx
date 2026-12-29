import { NextIntlClientProvider } from 'next-intl';
import messages from '@/messages/en.json';
import { screen, fireEvent, waitFor, within } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import { GameDashboard } from './GameDashboard';
import { useGameStore } from '@/lib/store/gameStore';
import { useUiPreferences } from '@/lib/store/uiPreferences';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { Mock } from 'vitest';
import type { ReactNode } from 'react';
import type { GameState } from '@/lib/types/game-state';
import { createInitialState } from '@/lib/game-engine/GameState';
import { ACTION_DECKS } from '@/lib/game-data/action-cards';
import { governmentState } from '@/lib/game-engine/test-helpers';
import { GameLoop } from '@/lib/game-engine/GameLoop';
import { resetGameMasterAvailability } from '@/lib/game-master-client';

vi.mock('@/lib/store/gameStore', () => ({
    useGameStore: vi.fn(),
}));

vi.mock('recharts', async (importOriginal) => {
    const Actual = await importOriginal<typeof import('recharts')>();
    return {
        ...Actual,
        ResponsiveContainer: ({ children }: { children: ReactNode }) => <div className="recharts-responsive-container">{children}</div>,
    };
});

describe('the game screen (Lagezentrum)', () => {
    const mockState: GameState = {
        ...createInitialState(),
        gameStarted: true,
        round: { number: 4, month: 5, year: 2025 },
        actionPlayed: false,
        publicApproval: 61,
        polls: { SPD: 15.2, CDU: 28.5, GRUNE: 13.8, AFD: 20.1, FDP: 5.2, LINKE: 4.1, BSW: 3.0, SSW: 0.2 },
        pollHistory: [],
        mediaNarratives: [],
        factionApproval: { jusos: 60, seeheimer: 65, parlamentarische_linke: 55 },
        memberApproval: 77,
        coalition: { isActive: true, partners: ['SPD', 'CDU'], leadingParty: 'CDU', playerRole: 'vice-chancellor', ministryAllocation: {}, stability: 65 },
        events: [],
        hand: [],
    };
    const playAction = vi.fn();
    const advanceRound = vi.fn();
    const mockUseGameStore = useGameStore as unknown as Mock & { getState: () => unknown };
    // The Game Master's background calls read the store's latest state, as the real store's getState gives it.
    mockUseGameStore.getState = () => mockUseGameStore();
    const store = (state: GameState, extra: Record<string, unknown> = {}) => mockUseGameStore.mockReturnValue({
        state, resetGame: vi.fn(), resolveDilemma: vi.fn(), playAction, advanceRound, introduceBill: vi.fn(), setAssumption: vi.fn(), setModelValue: vi.fn(), assignTask: vi.fn(), appoint: vi.fn(), backContest: vi.fn(), setLine: vi.fn(), amendBill: vi.fn(), ...extra,
    });

    beforeEach(() => {
        playAction.mockReset();
        advanceRound.mockReset();
        useUiPreferences.setState({ detailLevel: 'advanced', lessonsOff: false, lessonsSeen: [], lessonMonth: null, tourDone: false });
        store(mockState);
    });

    it('shows the month and the numbers that matter in the header, and the polls at a glance', () => {
        renderWithI18n(<GameDashboard />);
        expect(screen.getAllByText(/2025/).length).toBeGreaterThan(0);
        const kpis = screen.getByRole('list', { name: 'Kennzahlen' });
        // Each number with its reading in a word (October 28: readable at a glance); a tap explains it.
        expect(within(kpis).getByRole('button', { name: /^SPD in Umfragen: 15,2 %, (über|unter|wie bei) der Wahl 2025/ })).toBeDefined();
        expect(within(kpis).getByRole('button', { name: /^Zustimmung zur Regierung: 61, stark/ })).toBeDefined();
        expect(within(kpis).getByRole('button', { name: /^Parteibasis: 77, geschlossen/ })).toBeDefined();
        expect(within(kpis).getByRole('button', { name: /^Koalition: 65, hält/ })).toBeDefined();
        // No history yet: no trend lines.
        expect(kpis.querySelector('polyline')).toBeNull();
        // The polls of every party live behind the SPD's number (and in Analyse), not in a second card on Lage (concept art board 2).
        const glance = screen.getByRole('region', { name: 'Lage auf einen Blick' });
        expect(within(glance).queryByRole('region', { name: 'Umfragen' })).toBeNull();
        fireEvent.click(within(kpis).getByRole('button', { name: /^Koalition/ }));
        expect(screen.getByText(/Unter 20 verlässt/)).toBeDefined();
        fireEvent.click(within(kpis).getByRole('button', { name: /^SPD in Umfragen/ }));
        fireEvent.click(screen.getByRole('button', { name: 'Verlauf aller Parteien' }));
        expect(screen.getByText(/Polling Trends/i)).toBeDefined();
    });

    it('leads with the briefing and the player\'s move; the dossiers hold the depth', async () => {
        const loop = new GameLoop();
        const state = loop.advanceRound(loop.advanceRound(governmentState(2)));
        const setAssumption = vi.fn();
        store({ ...state, campaign: { ...state.campaign, pendingDilemma: null } }, { setAssumption });
        renderWithI18n(<GameDashboard />);
        const briefing = screen.getByRole('region', { name: 'Lagevortrag' });
        expect(within(briefing).getByRole('heading', { level: 2 })).toHaveTextContent(/^Mai 2025$/);
        expect(within(briefing).getByRole('list', { name: 'Auf dem Tisch' })).toBeDefined();
        expect(within(briefing).getByRole('heading', { name: 'Deine Ziele' })).toBeDefined();
        expect(screen.getByRole('heading', { name: /^Dein Zug im / })).toBeDefined();
        // The advisers' suggestions follow once computed.
        expect((await screen.findAllByRole('listitem', { name: /^Empfehlung: / })).length).toBeGreaterThan(0);
        // Every action is in the menu, one click away (audit, December 15: the Lage shows what needs a decision), with its procedure today.
        expect(screen.queryByRole('listitem', { name: 'Aktion: Mindestlohn-Paket einbringen' })).toBeNull();
        fireEvent.click(screen.getByRole('button', { name: /^Alle \d+ Aktionen ansehen$/ }));
        expect(screen.getByRole('listitem', { name: 'Aktion: Mindestlohn-Paket einbringen' })).toHaveTextContent(/Einspruchsgesetz: /);
        // Analyse: the situation with its assumptions, and why things changed.
        fireEvent.mouseDown(screen.getByRole('tab', { name: 'Analyse' }));
        fireEvent.mouseDown(screen.getByRole('tab', { name: 'Lagebild' }));
        expect(screen.getByRole('region', { name: 'Lagebild' })).toBeDefined();
        fireEvent.change(screen.getByLabelText('Bremst strengere Mietregulierung den Wohnungsneubau?'), { target: { value: 'strong' } });
        expect(setAssumption).toHaveBeenCalledWith('rent_control_supply', 'strong');
        fireEvent.mouseDown(screen.getByRole('tab', { name: 'Warum?' }));
        const why = screen.getByRole('region', { name: 'Warum hat sich das verändert?' });
        expect(within(why).getByText(/^Im April 2025:/)).toBeDefined();
    }, 20_000);

    it('puts the month on one desk at the simple level: aims first, then moves, then what a move does; played by the last tap only', async () => {
        useUiPreferences.setState({ detailLevel: 'simple', lessonsOff: true });
        const state = governmentState(4);
        store(state, { assignTask: vi.fn() });
        renderWithI18n(<GameDashboard />);
        const desk = screen.getByRole('region', { name: 'Auf deinem Tisch' });
        // The move is open, and it asks what the player wants; the menu sorted by office is gone at this level.
        expect(within(desk).getByRole('button', { name: /^Dein Zug/ })).toHaveAttribute('aria-expanded', 'true');
        expect(screen.queryByRole('button', { name: /^Alle \d+ Aktionen ansehen$/ })).toBeNull();
        const aims = within(desk).getByRole('list', { name: 'Was du erreichen kannst' });
        fireEvent.click(within(aims).getByRole('button', { name: /^Für etwas Großes kämpfen/ }));
        const moves = within(desk).getByRole('list', { name: 'Züge: Für etwas Großes kämpfen' });
        fireEvent.click(within(moves).getByRole('button', { name: /^Steuergerechtigkeitsreform/ }));
        // What happens and whether it carries, before anything is played.
        expect(within(desk).getByText('Kommt das durch?').parentElement).toHaveTextContent(/Heute würde das Gesetz .* scheitern/);
        expect(within(desk).getByRole('button', { name: 'So ändern, dass es durchkommt' })).toBeDefined();
        expect(playAction).not.toHaveBeenCalled();
        fireEvent.click(within(desk).getByRole('button', { name: 'Trotzdem einbringen' }));
        expect(playAction).toHaveBeenCalledTimes(1);
        // The team is a matter of its own, one tap away.
        fireEvent.click(within(desk).getByRole('button', { name: /^Aus deinem Team/ }));
        fireEvent.click(within(desk).getByRole('button', { name: 'Aufträge vergeben' }));
        expect(within(desk).getByRole('button', { name: 'Auftrag an Jonas Weidner' })).toBeDefined();
        expect(within(desk).getByRole('button', { name: /^Dein Zug/ })).toHaveAttribute('aria-expanded', 'false');
    });

    it('opens the desk at the decision that holds the month, and keeps the move closed until it has fallen', () => {
        useUiPreferences.setState({ detailLevel: 'simple', lessonsOff: true });
        let state = governmentState(4, 8);
        const loop = new GameLoop();
        for (let month = 0; month < 12 && !state.campaign.pendingDilemma; month++) state = loop.advanceRound(state);
        store(state);
        renderWithI18n(<GameDashboard />);
        const desk = screen.getByRole('region', { name: 'Auf deinem Tisch' });
        expect(within(desk).getByText('Jetzt entscheiden').closest('button')).toHaveAttribute('aria-expanded', 'true');
        expect(within(desk).getAllByRole('button', { name: /^Wählen: / }).length).toBeGreaterThan(1);
        expect(within(desk).queryByRole('list', { name: 'Was du erreichen kannst' })).toBeNull();
        expect(within(desk).getAllByRole('button', { name: /^Zur Entscheidung/ })).toHaveLength(1);
    });

    it('opens the first month on Lage itself: no welcome dialog, no tour, no step-by-step card (owner, December 16)', () => {
        useUiPreferences.setState({ detailLevel: 'simple', lessonsOff: false, lessonsSeen: [], lessonMonth: null, tourDone: false });
        store(governmentState(4));
        renderWithI18n(<GameDashboard />);
        expect(screen.queryByRole('dialog')).toBeNull();
        expect(screen.queryByRole('note', { name: /^Hinweis: / })).toBeNull();
        expect(screen.queryByText('Dein Einstieg')).toBeNull();
        // Every tab is open from the start.
        for (const tab of screen.getAllByRole('tab')) expect(tab).not.toHaveAttribute('aria-disabled', 'true');
        expect(screen.getByRole('region', { name: 'Auf deinem Tisch' })).toBeDefined();
    });

    it('hands the routine to the advisers through the store, and takes it back with a digest (vision pillar 8)', async () => {
        useUiPreferences.setState({ lessonsOff: true });
        vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
        const loop = new GameLoop();
        let current = governmentState(4, 42);
        const adoptState = vi.fn((next: GameState) => { current = next; });
        advanceRound.mockImplementation(() => { current = loop.advanceRound(current); });
        const handlers = { resetGame: vi.fn(), resolveDilemma: vi.fn(), playAction, advanceRound, introduceBill: vi.fn(), setAssumption: vi.fn(), setModelValue: vi.fn(), assignTask: vi.fn(), appoint: vi.fn(), backContest: vi.fn(), setLine: vi.fn(), amendBill: vi.fn(), recordJudgements: vi.fn(), recordPersons: vi.fn(), adoptState };
        mockUseGameStore.mockImplementation(() => ({ state: current, ...handlers }));
        try {
            renderWithI18n(<GameDashboard />);
            fireEvent.click(screen.getByRole('button', { name: 'Den Beratern übergeben' }));
            const dialog = screen.getByRole('dialog', { name: 'Den Beratern übergeben' });
            fireEvent.click(within(dialog).getByRole('radio', { name: '3 Monate' }));
            fireEvent.click(within(dialog).getByRole('button', { name: 'Übergeben' }));
            const done = await screen.findByRole('dialog', { name: 'Während du delegiert hast' }, { timeout: 25_000 });
            // The advisers' moves went in as the player's moves, and the months ended through the store.
            expect(adoptState).toHaveBeenCalled();
            expect(advanceRound).toHaveBeenCalled();
            expect(current.round.number).toBeGreaterThan(4);
            expect(within(done).getByRole('complementary', { name: 'Warum die Berater zurückgeben' }).textContent).toMatch(/\S/);
            expect(within(done).getByRole('list', { name: 'Die Monate' })).toHaveTextContent('Deine Berater:');
        } finally {
            vi.unstubAllGlobals();
            advanceRound.mockReset();
        }
    }, 30_000);

    it('keeps the advisers waiting while a decision is the player\'s', () => {
        let state = governmentState(4, 8);
        const loop = new GameLoop();
        for (let month = 0; month < 12 && !state.campaign.pendingDilemma; month++) state = loop.advanceRound(state);
        store(state);
        renderWithI18n(<GameDashboard />);
        expect(screen.getByRole('button', { name: 'Den Beratern übergeben' })).toBeDisabled();
    });

    it('puts the team to work between the cards: assignments in the move, the squad in its own dossier', () => {
        const assignTask = vi.fn();
        const appoint = vi.fn();
        store(governmentState(4), { assignTask, appoint });
        renderWithI18n(<GameDashboard />);
        const moves = screen.getByRole('region', { name: 'Aufträge an dein Team' });
        expect(moves).toHaveTextContent(/Aufträge frei in diesem Monat/);
        fireEvent.click(within(moves).getByRole('button', { name: 'Aufträge vergeben' }));
        fireEvent.click(within(moves).getByRole('button', { name: 'Auftrag an Jonas Weidner' }));
        const dialog = screen.getByRole('dialog', { name: 'Auftrag an dein Team' });
        fireEvent.click(within(dialog).getByLabelText('Basisarbeit'));
        fireEvent.click(within(dialog).getByRole('button', { name: 'Auftrag erteilen' }));
        expect(assignTask).toHaveBeenCalledWith('spd-weidner', expect.objectContaining({ kind: 'base' }));
        fireEvent.click(within(dialog).getByRole('button', { name: 'Abbrechen' }));
        // Television has one door (screen audit 2): the team's interview opens the studio of the Presse slot.
        fireEvent.click(within(moves).getByRole('button', { name: 'Auftrag an Jonas Weidner' }));
        fireEvent.click(within(screen.getByRole('dialog', { name: 'Auftrag an dein Team' })).getByLabelText('Fernsehinterview', { exact: true }));
        fireEvent.click(within(screen.getByRole('dialog', { name: 'Auftrag an dein Team' })).getByRole('button', { name: 'Ins Studio' }));
        expect(screen.getByRole('dialog', { name: /^Klartext um zehn: Interview mit Jonas Weidner$/ })).toBeInTheDocument();
        expect(screen.queryByRole('dialog', { name: 'Auftrag an dein Team' })).toBeNull();
        fireEvent.keyDown(window, { key: 'Escape' });
        expect(screen.queryByRole('dialog', { name: /^Klartext um zehn/ })).toBeNull();
        fireEvent.mouseDown(screen.getByRole('tab', { name: 'Team' }));
        expect(screen.getByRole('region', { name: 'Team' })).toHaveTextContent('Reserve');
    });

    it('plays a card straight from the menu and then lets the player end the month, with its report', async () => {
        const loop = new GameLoop();
        const advanced = loop.advanceRound(governmentState(3));
        const state = { ...advanced, campaign: { ...advanced.campaign, pendingDilemma: null } };
        store(state);
        renderWithI18n(<GameDashboard />);
        fireEvent.click(screen.getByRole('button', { name: /^Alle \d+ Aktionen ansehen$/ }));
        fireEvent.mouseDown(screen.getByRole('tab', { name: /Party Affairs|Parteiinternes/ }));
        fireEvent.click(screen.getByRole('button', { name: `${ACTION_DECKS.party[0].name} spielen` }));
        expect(playAction).toHaveBeenCalledWith(ACTION_DECKS.party[0]);
        // Ending the month first asks whether a Game Master is there (here: no server), then the month ends.
        fireEvent.click(screen.getAllByRole('button', { name: /^Monat (ohne Karte )?beenden/ })[0]);
        await waitFor(() => expect(advanceRound).toHaveBeenCalledOnce());
        expect(screen.getByRole('dialog', { name: /^Monatsbilanz / })).toBeDefined();
    });

    it('reads the situation into moves on every screen, and hands a sentence to the Game Master (October 28)', async () => {
        const loop = new GameLoop();
        const state = loop.advanceRound(loop.advanceRound(governmentState(2, 42)));
        store({ ...state, campaign: { ...state.campaign, pendingDilemma: null } });
        renderWithI18n(<GameDashboard />);
        // On Lage the findings read from the numbers stand behind the key numbers (concept art board 2), each a tap away.
        expect(screen.queryByRole('heading', { name: 'Was die Lage von dir verlangt' })).toBeNull();
        fireEvent.mouseDown(screen.getByRole('tab', { name: 'Analyse' }));
        fireEvent.mouseDown(screen.getByRole('tab', { name: 'Atlas' }));
        expect((await screen.findAllByRole('listitem', { name: /^Handlungsbedarf: Im Bundesrat fehlen dir \d+ sichere Stimmen/ })).length).toBeGreaterThan(0);
        // No link from the Länder to the Länder.
        expect(screen.queryByRole('button', { name: /Wie die Länder heute stimmen würden/ })).toBeNull();
        // Where the party's chances and weaknesses lie stands with the party's plans (Vorhaben › Partei).
        fireEvent.mouseDown(screen.getByRole('tab', { name: 'Vorhaben' }));
        fireEvent.click(screen.getByRole('radio', { name: 'Partei' }));
        const situation = await screen.findByRole('region', { name: 'Lagebeurteilung' });
        expect(within(situation).getByRole('heading', { name: 'Wo deine Chancen und Schwächen liegen' })).toBeDefined();
        fireEvent.click(within(situation).getAllByRole('button', { name: 'Den Game Master fragen' })[0]);
        await waitFor(() => expect((screen.getByLabelText('Ich möchte …') as HTMLTextAreaElement).value).toMatch(/^… beim Thema .+ (Kompetenz zeigen|einen eigenen Akzent setzen)$/));
        expect(screen.getByLabelText('Ich möchte …')).toHaveFocus();
    }, 30_000);

    it('never keeps the player waiting for a slow model: "Nicht länger warten" ends the month with the rules (October 28)', async () => {
        resetGameMasterAvailability();
        // A model is configured, but its answers never come.
        vi.stubGlobal('fetch', vi.fn((_url: string, init?: RequestInit) => (init?.method === 'POST' ? new Promise(() => undefined) : Promise.resolve(new Response(JSON.stringify({ available: true }))))));
        try {
            const loop = new GameLoop();
            const advanced = loop.advanceRound(governmentState(3));
            store({ ...advanced, campaign: { ...advanced.campaign, pendingDilemma: null } });
            renderWithI18n(<GameDashboard />);
            await waitFor(() => expect(fetch).toHaveBeenCalledWith('/api/game-master', expect.objectContaining({ method: 'GET' })));
            fireEvent.click(screen.getAllByRole('button', { name: /^Monat (ohne Karte )?beenden/ })[0]);
            fireEvent.click(await screen.findByRole('button', { name: 'Nicht länger warten' }));
            await waitFor(() => expect(advanceRound).toHaveBeenCalledOnce());
            expect(screen.getByRole('dialog', { name: /^Monatsbilanz / })).toBeDefined();
        } finally {
            vi.unstubAllGlobals();
            resetGameMasterAvailability();
        }
    });

    it('confirms the card played this month and the bill it introduced, and keeps the workshop open for bills', () => {
        const card = ACTION_DECKS.government.find(entry => entry.id === 'gov-minimum-wage')!;
        const state = new GameLoop().resolveAction(governmentState(4), card);
        store(state);
        renderWithI18n(<GameDashboard />);
        // The card's bill is said in its note, with whether it carries and when (month walk, December 23): no second
        // „Eingebracht“ line under another name, and a way up to its card on Lage.
        const note = screen.getByRole('status', { name: 'Gespielt' });
        expect(note).toHaveTextContent(/^Gespielt: Mindestlohn-Paket vorgelegtNach heutigem Stand trägt die Mehrheit durch alle Stufen\. Beschluss frühestens im September 2025\.Gesetzlicher Mindestlohn: Mindestlohn etwas höher/);
        expect(screen.queryByRole('status', { name: 'Eingebracht' })).toBeNull();
        const scroll = vi.fn();
        document.getElementById('focus-bill')!.scrollIntoView = scroll;
        fireEvent.click(within(note).getByRole('button', { name: 'Zum Gesetz' }));
        expect(scroll).toHaveBeenCalledOnce();
        // The menu folds away until the next month; it can still be read.
        expect(screen.queryByRole('tab', { name: /Party Affairs|Parteiinternes/ })).toBeNull();
        fireEvent.click(screen.getByRole('button', { name: 'Für den nächsten Monat ansehen' }));
        fireEvent.mouseDown(screen.getByRole('tab', { name: /Party Affairs|Parteiinternes/ }));
        // The month's card is played: the others say when they open again.
        expect(screen.getByRole('button', { name: `${ACTION_DECKS.party[0].name}: nächsten Monat wieder` })).toBeDisabled();
        expect(screen.queryByText('Diesen Monat hast du schon eine Karte gespielt.')).toBeNull();
        expect(screen.getByRole('button', { name: 'Gesetzentwurf schreiben' })).toBeEnabled();
    });

    it('frames the game in six tabs and a gear: the calendar, the plans, and an own move handed to the Game Master (concept art round 5)', async () => {
        const loop = new GameLoop();
        const state = loop.advanceRound(governmentState(8, 4));
        store({ ...state, campaign: { ...state.campaign, pendingDilemma: null } }, { recordIntent: vi.fn(() => null) });
        renderWithI18n(<GameDashboard />);
        const areas = screen.getByRole('tablist', { name: 'Bereiche' });
        expect(within(areas).getAllByRole('tab').map(tab => tab.textContent?.replace(/\d+$/, ''))).toEqual(['Lage', 'Kalender', 'Vorhaben', 'Analyse', 'Team', 'Presse']);
        fireEvent.mouseDown(screen.getByRole('tab', { name: 'Kalender' }));
        expect(screen.getByRole('group', { name: /^Kalender Oktober 2025$/ })).toBeDefined();
        expect(screen.getAllByText('Bundesrat').length).toBeGreaterThan(0);
        fireEvent.mouseDown(screen.getByRole('tab', { name: 'Vorhaben' }));
        expect(screen.getByRole('heading', { level: 1, name: 'Was du durchsetzen willst' })).toBeDefined();
        // "Eigener Zug": the player's words go to the Game Master's field on the Lage tab.
        fireEvent.click(screen.getByRole('button', { name: /Ich will, dass/ }));
        fireEvent.change(screen.getByPlaceholderText('Ich will, dass …'), { target: { value: 'die Mietpreisbremse verschärfen' } });
        fireEvent.click(screen.getByRole('button', { name: /An den Game Master/ }));
        await waitFor(() => expect((screen.getByLabelText('Ich möchte …') as HTMLTextAreaElement).value).toBe('die Mietpreisbremse verschärfen'));
        fireEvent.click(screen.getByRole('button', { name: 'Einstellungen' }));
        fireEvent.click(screen.getByRole('tab', { name: 'Darstellung' }));
        expect(screen.getByRole('radiogroup', { name: 'Detailstufe' })).toBeDefined();
    }, 20_000);

    it('puts a pending decision first: the month cannot end, and its button leads to the decision from any area', () => {
        vi.useFakeTimers();
        const state = governmentState(4);
        state.campaign.pendingDilemma = { instanceId: 'first-hundred-days:4', dilemmaId: 'first-hundred-days', round: 4 };
        store(state);
        renderWithI18n(<GameDashboard />);
        expect(screen.getByRole('heading', { name: 'Die ersten 100 Tage: Profil oder Kompromiss?' })).toBeDefined();
        expect(screen.queryAllByRole('button', { name: /^Monat (ohne Karte )?beenden/ })).toHaveLength(0);
        expect(screen.getAllByText('Erst entscheidest du: „Die ersten 100 Tage: Profil oder Kompromiss?“ – die Karte steht oben im Monat.').length).toBeGreaterThan(0);
        expect(screen.queryByRole('region', { name: 'Empfehlungen der Berater' })).toBeNull();
        // From another area (persona run 8: the Länder), the button switches back to the month.
        fireEvent.mouseDown(screen.getByRole('tab', { name: 'Vorhaben' }));
        expect(screen.queryByRole('heading', { name: 'Die ersten 100 Tage: Profil oder Kompromiss?' })).toBeNull();
        fireEvent.click(screen.getAllByRole('button', { name: 'Zur Entscheidung' })[0]);
        expect(screen.getByRole('heading', { name: 'Die ersten 100 Tage: Profil oder Kompromiss?' })).toBeDefined();
        vi.runAllTimers();
        vi.useRealTimers();
    });

    it('shows right after a decision what it sets off, until the month ends (persona run 9)', () => {
        const state = governmentState(4);
        state.campaign.pendingDilemma = { instanceId: 'first-hundred-days:4', dilemmaId: 'first-hundred-days', round: 4 };
        // The store takes the decision: the next render sees the month without it.
        const resolveDilemma = vi.fn(() => store({ ...state, campaign: { ...state.campaign, pendingDilemma: null } }, { resolveDilemma }));
        store(state, { resolveDilemma });
        const { rerender } = renderWithI18n(<GameDashboard />);
        fireEvent.click(screen.getByRole('button', { name: 'Wählen: Mitgliederforen im ganzen Land starten' }));
        expect(resolveDilemma).toHaveBeenCalledWith('first-hundred-days:4', 'listen');
        const card = screen.getByRole('region', { name: 'Was deine Entscheidung auslöst' });
        expect(card).toHaveTextContent('Entschieden · Die ersten 100 Tage: Profil oder Kompromiss?');
        expect(card).toHaveTextContent('Mitgliederforen im ganzen Land starten');
        expect(card).toHaveTextContent(/Beraterprognose/);
        // A new month: the month report takes over.
        store({ ...state, round: { ...state.round, number: 5 }, campaign: { ...state.campaign, pendingDilemma: null } }, { resolveDilemma });
        rerender(<NextIntlClientProvider locale="en" messages={messages} timeZone="UTC"><GameDashboard /></NextIntlClientProvider>);
        expect(screen.queryByRole('region', { name: 'Was deine Entscheidung auslöst' })).toBeNull();
    });

    it('opens the bill workshop and hands a draft to the engine', () => {
        const introduceBill = vi.fn();
        store(governmentState(4), { introduceBill });
        renderWithI18n(<GameDashboard />);
        fireEvent.click(screen.getByRole('button', { name: 'Gesetzentwurf schreiben' }));
        const workshop = screen.getByRole('dialog', { name: 'Gesetzeswerkstatt' });
        fireEvent.change(within(workshop).getByLabelText('Regel hinzufügen'), { target: { value: 'rail_investment' } });
        fireEvent.click(within(workshop).getByRole('button', { name: 'Hinzufügen' }));
        fireEvent.change(within(workshop).getByLabelText('Schieneninvestitionen: Zusätzliche Mittel'), { target: { value: '3' } });
        fireEvent.click(within(workshop).getByRole('button', { name: 'Gesetzentwurf einbringen' }));
        expect(introduceBill).toHaveBeenCalledWith({ title: '', changes: [{ institution: 'rail_investment', parameter: 'bnPerYear', value: 3 }] });
    });

    it('lets an expert change a model value, and hides it again at the simple level', () => {
        const setModelValue = vi.fn();
        store(governmentState(4), { setModelValue });
        useUiPreferences.setState({ detailLevel: 'expert' });
        const { unmount } = renderWithI18n(<GameDashboard />);
        fireEvent.click(screen.getByRole('button', { name: 'Einstellungen' }));
        fireEvent.click(screen.getByRole('tab', { name: 'Spiel' }));
        const panel = screen.getByRole('region', { name: 'Modellwerte' });
        fireEvent.change(within(panel).getByRole('searchbox'), { target: { value: 'Faktor Krise' } });
        const firmness = within(panel).getByLabelText('Rote Linien: Faktor Krise (genauer Wert)');
        fireEvent.change(firmness, { target: { value: '0.3' } });
        fireEvent.blur(firmness);
        expect(setModelValue).toHaveBeenCalledWith('situation.crisisFirmness', 0.3);
        unmount();

        // Back at the simple level, the model values are out of sight again.
        useUiPreferences.setState({ detailLevel: 'simple' });
        renderWithI18n(<GameDashboard />);
        expect(screen.queryByRole('region', { name: 'Modellwerte' })).toBeNull();
    // Renders the expert level's every model value, twice: slower than the default five seconds on a loaded machine.
    }, 15_000);
});
