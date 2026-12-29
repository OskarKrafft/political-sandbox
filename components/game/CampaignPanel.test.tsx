import { isOppositionMotion } from '@/lib/game-engine/world/parties';
import { isCourtCase } from '@/lib/game-engine/world/legislation';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import { GameLoop } from '@/lib/game-engine/GameLoop';
import { budgetSituation, CAMPAIGN_END_ROUND, concludeCampaign, normalizeVoteShares, roundDate, withResult } from '@/lib/game-engine/Campaign';
import { governmentState } from '@/lib/game-engine/test-helpers';
import { ACTION_DECKS } from '@/lib/game-data/action-cards';
import { DilemmaPanel, GameRules, ImplementationQueue } from './CampaignPanel';
import { ActionMenu } from './ActionMenu';
import { findCard } from '@/lib/game-engine/action-availability';
import { createInitialState } from '@/lib/game-engine/GameState';
import { openingState } from '@/lib/game-engine/government';
import { CampaignEnd, CampaignSummary } from '../pages/CampaignSummary';
import { setGoals } from '@/lib/game-engine/goals';
import type { GameState } from '@/lib/types/game-state';
import { setModelValue } from '@/lib/game-engine/world/settings';
import { enactChanges, stepWorld } from '@/lib/game-engine/world/engine';

const loop = new GameLoop();
/** One month with no decision pending (dilemmas are tested separately). */
const month = (state: GameState): GameState => { const next = loop.advanceRound(state); return { ...next, campaign: { ...next.campaign, pendingDilemma: null } }; };

describe('campaign decisions and review', () => {
  it('shows how laws are made today, as the rules in force shape the procedures (Level 5)', () => {
    const state = governmentState(4);
    renderWithI18n(<GameRules state={state} />);
    const today = screen.getByLabelText('Wie Gesetze heute entstehen');
    expect(today).toHaveTextContent('Einspruchsgesetz: Koalitionsausschuss → Kabinett → Bundestag → Bundesrat (Einspruch)');
    expect(today).toHaveTextContent('„Mitwirkung des Bundesrates an der Gesetzgebung“');
    const reformed = { ...state, world: enactChanges(state.world!, [{ kind: 'set_parameter', institution: 'bundesrat_role', parameter: 'objection', value: 0 }], { id: 'test', title: 'Reform' }).world };
    renderWithI18n(<GameRules state={reformed} />);
    const after = screen.getAllByLabelText('Wie Gesetze heute entstehen')[1];
    expect(after).toHaveTextContent('Einspruchsgesetz: Koalitionsausschuss → Kabinett → Bundestag');
    expect(after).not.toHaveTextContent('Bundesrat (Einspruch)');
    expect(after).toHaveTextContent('Gesetze, die vorher eingebracht wurden, behalten ihr altes Verfahren');
  });

  it('shows what each choice does and the adviser forecast, and submits the exact pending choice', () => {
    const state = governmentState(4);
    state.campaign.pendingDilemma = { instanceId: 'first-hundred-days:4', dilemmaId: 'first-hundred-days', round: 4 };
    const choose = vi.fn();
    renderWithI18n(<DilemmaPanel state={state} onChoose={choose} />);
    const choice = screen.getByRole('article', { name: 'Mitgliederforen im ganzen Land starten' });
    expect(within(choice).getByText('Einbindung gegenüber Parteiflügel')).toBeInTheDocument();
    expect(within(choice).getByText(/Beraterprognose/)).toBeInTheDocument();
    expect(within(choice).queryByText(/In 2 Monaten/)).toBeNull();
    fireEvent.click(within(choice).getByRole('button', { name: 'Wählen: Mitgliederforen im ganzen Land starten' }));
    expect(choose).toHaveBeenCalledWith('first-hundred-days:4', 'listen', expect.objectContaining({ choiceTitle: 'Mitgliederforen im ganzen Land starten', round: 4 }));
  });

  it('presents a partner initiative as such', () => {
    const state = governmentState(6);
    state.campaign.pendingDilemma = { instanceId: 'initiative:cdu-migration:6', dilemmaId: 'initiative:cdu-migration', round: 6 };
    renderWithI18n(<DilemmaPanel state={state} onChoose={vi.fn()} />);
    expect(screen.getByText(/Initiative des Koalitionspartners/)).toBeInTheDocument();
    const block = screen.getByRole('article', { name: 'Blockieren' });
    expect(within(block).getByText('Öffentlicher Konflikt gegenüber CDU/CSU')).toBeInTheDocument();
  });

  it('offers unlocked reforms in the action menu, explains a locked one and follows a reform from bill to implementation', () => {
    const base = governmentState(4);
    const coalition = { ...base.coalition!, ministryAllocation: { ...base.coalition!.ministryAllocation, Wohnen: 'CDU' as const } };
    const reform = ACTION_DECKS.government.find(card => card.id === 'reform-education')!;
    const introduced = month(loop.resolveAction({ ...base, coalition }, reform));
    const play = vi.fn();
    const { unmount } = renderWithI18n(<ActionMenu state={introduced} onPlay={play} />);
    const education = screen.getByRole('listitem', { name: 'Aktion: Bildungschancen-Gesetz' });
    expect(education).toHaveTextContent('Im Verfahren');
    expect(within(education).queryByRole('button', { name: 'Bildungschancen-Gesetz spielen' })).toBeNull();
    const finance = screen.getByRole('button', { name: 'Steuergerechtigkeitsreform spielen' });
    expect(finance).toBeEnabled();
    fireEvent.click(finance);
    expect(play).toHaveBeenCalledWith(expect.objectContaining({ id: 'reform-fair-tax' }));
    // A closed card says it is locked, and why right under its name (December 23).
    const housing = screen.getByRole('button', { name: 'Gemeinnütziger Wohnungsbau: gesperrt' });
    expect(housing).toBeDisabled();
    expect(housing).toHaveTextContent('Gesperrt');
    const housingRow = screen.getByRole('listitem', { name: 'Aktion: Gemeinnütziger Wohnungsbau' });
    expect(housingRow).toHaveTextContent(/^Gemeinnütziger WohnungsbauReform aus dem KoalitionsvertragBenötigt das Ministerium Wohnen in deiner Hand/);
    // The adviser forecast is computed on request.
    fireEvent.click(screen.getByRole('button', { name: 'Prognose für Steuergerechtigkeitsreform' }));
    expect(screen.getByRole('listitem', { name: 'Aktion: Steuergerechtigkeitsreform' })).toHaveTextContent(/Beraterprognose/);
    unmount();
    // Nothing is implemented until the bill has passed its procedure.
    const { container } = renderWithI18n(<ImplementationQueue world={introduced.world!} />);
    expect(container).toBeEmptyDOMElement();

    let state = introduced;
    for (let step = 0; step < 4; step++) state = month(state);
    expect(state.world!.proposals![0]).toMatchObject({ title: 'Bildungschancen-Gesetz', status: 'enacted' });
    renderWithI18n(<ActionMenu state={state} onPlay={play} />);
    expect(screen.getByRole('listitem', { name: 'Aktion: Bildungschancen-Gesetz' })).toHaveTextContent('Beschlossen');
    renderWithI18n(<ImplementationQueue world={state.world!} />);
    expect(screen.getByRole('region', { name: 'In Umsetzung' })).toHaveTextContent('Startchancen- und Bildungsprogramm');
  });

  // Persona run, December 22: a greyed „Spielen" without a word after the month's card read as broken, and a wedge card
  // said „Liegt im Gesetzgebungsverfahren" about the player's earlier motion without naming it.
  it('says when a card opens again once the month\'s card is played', () => {
    const base = governmentState(4);
    const reform = ACTION_DECKS.government.find(card => card.id === 'reform-fair-tax')!;
    const played = loop.resolveAction({ ...base, hand: [reform] }, reform);
    expect(played.actionPlayed).toBe(true);
    renderWithI18n(<ActionMenu state={played} onPlay={vi.fn()} />);
    // A reform in its procedure says so in its own label, and where and when it is voted; other cards name the bill
    // (Campaign.test.ts).
    const fairTax = screen.getByRole('listitem', { name: 'Aktion: Steuergerechtigkeitsreform' });
    expect(fairTax).toHaveTextContent('Im Verfahren');
    expect(fairTax).toHaveTextContent('liegt noch im Koalitionsausschuss; abgestimmt wird zum Monatsende.');
    const waiting = screen.getAllByRole('button', { name: /: nächsten Monat wieder$/ });
    expect(waiting.length).toBeGreaterThan(0);
    for (const button of waiting) {
      expect(button).toBeDisabled();
      expect(button).toHaveTextContent('Nächsten Monat');
    }
    // A waiting card carries no warning: its button says when (the reason „schon eine Karte gespielt“ would repeat it).
    expect(within(waiting[0].closest('li')!).queryByText(/schon eine Karte gespielt/)).toBeNull();
  });

  // Persona quick check, December 23: after her wedge a Green player opened next month's cards, tapped the grey „Spielen“
  // of the next wedge twice and gave up; its reason stood at the card's foot, off the phone's screen, and named no way on.
  it('puts a locked card\'s reason under its name, with when it opens again', () => {
    const opening = loop.formOpposition(openingState(createInitialState(), 'GRUNE', 42));
    const wedged = loop.resolveAction(opening, findCard('opposition-wedge', opening.world)!);
    renderWithI18n(<ActionMenu state={wedged} onPlay={vi.fn()} />);
    const wedge = screen.getAllByRole('listitem').find(item => /^Aktion: Einen Antrag stellen, den auch die SPD will: /.test(item.getAttribute('aria-label') ?? ''))!;
    const button = within(wedge).getByRole('button', { name: /: gesperrt$/ });
    expect(button).toBeDisabled();
    expect(button).toHaveTextContent('Gesperrt');
    expect(button).not.toHaveTextContent('Spielen');
    // Name, then why and when, then what the card does.
    const reason = within(wedge).getByText(/liegt noch im Bundestag; abgestimmt wird Ende März 2025\.$/);
    expect(reason.previousElementSibling).toHaveTextContent(/^Einen Antrag stellen, den auch die SPD will: /);
    expect(reason).toHaveTextContent(/^„Antrag der Grünen: /);
  });

  it('presents the annual budget with amounts from the world\'s projection and the procedures of each bill', () => {
    const state = governmentState(5);
    const pending = budgetSituation(state)!;
    state.campaign.pendingDilemma = pending;
    const choose = vi.fn();
    renderWithI18n(<DilemmaPanel state={state} onChoose={choose} />);
    expect(screen.getByText(/Haushaltsaufstellung/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Haushalte 2025 und 2026: dein Entwurf' })).toBeInTheDocument();
    const balanced = screen.getByRole('article', { name: 'Ausgewogen konsolidieren' });
    expect(balanced).toHaveTextContent(/Haushaltsgesetz: /);
    expect(balanced).toHaveTextContent(/Zustimmungsgesetz: /);
    const emergency = screen.getByRole('article', { name: 'Eine Notlage erklären' });
    expect(emergency).toHaveTextContent(/Haushaltsgesetz mit Notlagenbeschluss: scheitert nach heutigem Stand im Koalitionsausschuss/);
    fireEvent.click(within(balanced).getByRole('button', { name: 'Wählen: Ausgewogen konsolidieren' }));
    expect(choose).toHaveBeenCalledWith(pending.instanceId, 'balanced', expect.objectContaining({ choiceTitle: 'Ausgewogen konsolidieren' }));
  });

  it('previews the procedure a choice would start and how it would fare today', () => {
    const state = governmentState(6);
    state.campaign.pendingDilemma = { instanceId: 'initiative:cdu-migration:6', dilemmaId: 'initiative:cdu-migration', round: 6 };
    renderWithI18n(<DilemmaPanel state={state} onChoose={vi.fn()} />);
    const agree = screen.getAllByRole('article')[0];
    expect(agree).toHaveTextContent(/(Einspruchsgesetz|Zustimmungsgesetz): (heute mehrheitsfähig|scheitert nach heutigem Stand)/);
  });

  it.each(['coalition_collapse', 'party_revolt', 'election'] as const)('shows a concrete %s ending and offers a restart', reason => {
    let state = governmentState(10);
    if (reason === 'party_revolt') state = concludeCampaign({ ...state, memberApproval: 20 });
    if (reason === 'election') state = withResult({ ...state, round: roundDate(CAMPAIGN_END_ROUND), polls: { ...state.polls, SPD: 10 } }, 'election');
    // A broken coalition ended the game only in saves from before several terms; such a save still shows its ending.
    if (reason === 'coalition_collapse') {
      state = { ...state, world: { ...state.world!, meta: { ...state.world!.meta, coalitionEndedBy: 'CDU' } } };
      state = { ...state, campaign: { ...state.campaign, result: { reason, endedAt: state.round, voteShares: normalizeVoteShares(state.polls), goals: [] } } };
    }
    const restart = vi.fn();
    renderWithI18n(<CampaignSummary state={state} onRestart={restart} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(reason === 'coalition_collapse' ? 'zerbrochen' : reason === 'party_revolt' ? 'Mandat' : 'Bilanz der Legislatur');
    fireEvent.click(screen.getByRole('button', { name: 'Neue Kampagne starten' }));
    expect(restart).toHaveBeenCalledOnce();
  });

  it('shows the balance of the player\'s goals with laws passed and failed, changed rules and the decision history', () => {
    let state = governmentState(4);
    state.world = setGoals(state.world!, [
      { text: 'Vermögensteuer einführen', summary: 'Vermögensteuer mindestens 1 %', conditions: [{ measure: { kind: 'parameter', institution: 'wealth_tax', parameter: 'ratePct' }, op: '>=', target: 1 }] },
      { text: 'Mehr Geld für Schulen', summary: 'Bildungsprogramm mindestens 3 Mrd. €', conditions: [{ measure: { kind: 'parameter', institution: 'education_programme', parameter: 'bnPerYear' }, op: '>=', target: 3 }] },
    ], 4);
    const education = ACTION_DECKS.government.find(card => card.id === 'reform-education')!;
    const fairTax = ACTION_DECKS.government.find(card => card.id === 'reform-fair-tax')!;
    state = month(loop.resolveAction({ ...state, hand: [education] }, education));
    state = month(loop.resolveAction({ ...state, hand: [fairTax] }, fairTax));
    for (let step = 0; step < 5; step++) state = month(state);
    state.campaign.decisions.push({ instanceId: 'test:4', dilemmaId: 'tax', choiceId: 'wealth', round: 4, title: 'Verteilungskonflikt', choiceTitle: 'Beiträge großer Vermögen' });
    // (The other parties table their own bills meanwhile; the player's are those the SPD authored.)
    const bills = state.world!.proposals!.filter(bill => bill.author === 'SPD');
    expect(bills.map(bill => [bill.title, bill.status])).toEqual([['Bildungschancen-Gesetz', 'enacted'], ['Steuergerechtigkeitsreform', 'failed']]);
    const others = state.world!.proposals!.filter(bill => bill.author !== 'SPD' && !isOppositionMotion(state.world!, bill));
    const final = { ...state, round: roundDate(CAMPAIGN_END_ROUND) };
    renderWithI18n(<CampaignSummary state={withResult(final, 'election')} onRestart={vi.fn()} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Bilanz der Legislatur');
    expect(screen.getByText(/1 von 2 Zielen erreicht/)).toBeInTheDocument();
    const balance = screen.getByRole('region', { name: 'Bilanz deiner Ziele' });
    expect(within(balance).getByRole('listitem', { name: 'Ziel: Mehr Geld für Schulen' })).toHaveTextContent('erreicht');
    expect(within(balance).getByRole('listitem', { name: 'Ziel: Vermögensteuer einführen' })).toHaveTextContent('verfehlt');
    const laws = screen.getByRole('region', { name: 'Gesetzgebungsbilanz' });
    const enacted = 1 + others.filter(bill => bill.status === 'enacted').length;
    const failed = 1 + others.filter(bill => bill.status === 'failed').length;
    expect(laws).toHaveTextContent(`${enacted} ${enacted === 1 ? 'Gesetz' : 'Gesetze'} beschlossen · ${failed} gescheitert`);
    expect(laws).toHaveTextContent(/Steuergerechtigkeitsreform.*im Koalitionsausschuss/);
    expect(screen.getByRole('region', { name: 'Veränderte Regeln' })).toHaveTextContent('Startchancen- und Bildungsprogramm');
    expect(screen.getByRole('region', { name: 'Veränderte Regeln' })).not.toHaveTextContent('Vermögensteuer');
    fireEvent.click(screen.getByText('Dein Entscheidungsweg'));
    expect(screen.getByText('Beiträge großer Vermögen')).toBeInTheDocument();
  });

  it('says when the campaign ran on the player\'s own model values, and which', () => {
    let state = governmentState(10);
    state.world = setModelValue(setModelValue(state.world!, 'situation.crisisFirmness', 0.4), 'situation.electionFirmness', 0.5);
    state = withResult({ ...state, round: roundDate(CAMPAIGN_END_ROUND) }, 'election');
    renderWithI18n(<CampaignSummary state={state} onRestart={vi.fn()} />);
    expect(screen.getByRole('note')).toHaveTextContent('Gespielt mit eigenen Modellwerten (1 Änderung)');
    expect(screen.getByRole('region', { name: 'Eigene Modellwerte' })).toHaveTextContent('Rote Linien: Faktor Krise 0,6 → 0,4');
  });

  it('lists rulings from Karlsruhe apart from laws and shows who won and lost', () => {
    const state = governmentState(4);
    let world = enactChanges(state.world!, [
      { kind: 'set_parameter', institution: 'budget_law', parameter: 'enactedForYear', value: 2029 },
      { kind: 'set_parameter', institution: 'basic_income_support', parameter: 'generosity', value: 0.2 },
      { kind: 'set_parameter', institution: 'minimum_wage', parameter: 'hourlyEur', value: 15 },
    ], { id: 'law', title: 'Gesetz' }).world;
    for (let step = 0; step < 20; step++) world = stepWorld(world);
    renderWithI18n(<CampaignSummary state={withResult({ ...state, world, round: roundDate(CAMPAIGN_END_ROUND) }, 'election')} onRestart={vi.fn()} />);
    const laws = screen.getByRole('region', { name: 'Gesetzgebungsbilanz' });
    expect(laws).toHaveTextContent(/Bundesverfassungsgericht\s*Richtervorlage: Bürgergeld \/ Grundsicherung · für nichtig erklärt/);
    // Only the government's bills count here (the partner's initiatives included); the opposition's motions are listed apart.
    const government = (world.proposals ?? []).filter(bill => !isCourtCase(world, bill) && !isOppositionMotion(world, bill));
    expect(laws).toHaveTextContent(`${government.filter(bill => bill.status === 'enacted').length} Gesetz`);
    if ((world.proposals ?? []).some(bill => isOppositionMotion(world, bill))) expect(laws).toHaveTextContent('Anträge der Opposition');
    const economy = screen.getByRole('region', { name: 'Haushalt und Wirtschaft' });
    expect(economy).toHaveTextContent(/Wer gewonnen, wer verloren hat.*Prekär Beschäftigte & Geringverdienende\+\d+ €/);
  });

  it('ends after an election the world held without telling the night twice, with the law then in force and every term', () => {
    const elected = loop.advanceRound(governmentState(CAMPAIGN_END_ROUND - 1, 42));
    const ended = loop.endGame(elected);
    const term = ended.campaign.terms![0];
    // A second term behind the player, in opposition (the record as the game keeps it).
    const state = { ...ended, campaign: { ...ended.campaign, terms: [term, { ...term, number: 2, from: term.election.round, governing: false }] } };
    renderWithI18n(<CampaignEnd state={state} onRestart={vi.fn()} />);
    // The era in scenes comes first (December 14, 2026); the full balance waits behind „Alle Details“.
    expect(screen.getByText('Urteil')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Überspringen' }));
    expect(screen.getByRole('region', { name: 'Teilen' })).toHaveTextContent('Mehrheiten · Meine Ära');
    fireEvent.click(within(screen.getByRole('region', { name: 'Teilen' })).getByRole('button', { name: 'Alle Details' }));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Bilanz der Legislatur');
    expect(screen.getByText(/Deine Bilanz in der Opposition/)).toBeInTheDocument();
    expect(screen.getByText(/Sperrklausel 5 %/)).toBeInTheDocument();
    const terms = screen.getByRole('region', { name: 'Deine Legislaturen' });
    expect(within(terms).getAllByRole('listitem')).toHaveLength(2);
    // (This world was created in round 49, so its first term starts there.)
    expect(terms).toHaveTextContent(/1\. Legislatur \(\d{4}–2029\) · CDU\/CSU und SPD, Kanzleramt CDU\/CSU · in der Regierung/);
    expect(terms).toHaveTextContent('in der Opposition');
  });
});
