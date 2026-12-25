import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import { resetGameMasterAvailability } from '@/lib/game-master-client';
import { useIdeaStore } from '@/lib/store/ideaStore';
import { quickGovernment } from '@/lib/game-engine/quick-start';
import { buildBoard, offersFor, officePackages } from '@/lib/game-engine/majority';
import { ruleCatalog } from '@/lib/game-engine/world/extensions';
import { parseRuleDraft } from '@/lib/modules/rule-smith';
import { IdeaMode } from './IdeaMode';

const respond = (status: number, body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
// A new idea's world takes its seed from the address (`chooseSeed`), as `?seed=` does in the browser; without one it is random.
const pinSeed = (seed: number) => window.history.replaceState(null, '', `?seed=${seed}`);

describe('the idea mode on screen', () => {
  beforeEach(() => {
    resetGameMasterAvailability();
    // No model is configured: the keyword search reads, the rules decide, and the example's own rule stands in.
    vi.stubGlobal('fetch', vi.fn((_url: string, init?: RequestInit) => (init?.method === 'GET' ? respond(200, { available: false }) : respond(503, { error: 'no_model' }))));
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
    useIdeaStore.setState({ open: true, phase: 'idea', run: null, reading: null, busy: null, pending: null, clarification: null, problem: null, unruled: null, paused: false, narrations: {}, narrating: null, epilogue: null, plan: null, daily: null, readingAhead: null, turned: 0 });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    window.history.replaceState(null, '', '/');
  });

  it('asks before reading a question and sends only the confirmed proposal down the normal typed path', async () => {
    pinSeed(42);
    const question = 'Warum führen die nicht einfach eine Vermögensteuer ein?';
    const proposal = 'Eine Vermögensteuer einführen';
    await useIdeaStore.getState().submitIdea(question);
    renderWithI18n(<IdeaMode onLeave={vi.fn()} onContinue={vi.fn()} />);
    const field = screen.getByRole('textbox');
    expect(field).toHaveValue(question);
    expect(screen.getByText(proposal)).toBeInTheDocument();
    fireEvent.keyDown(field, { key: 'Enter', ctrlKey: true });
    expect(useIdeaStore.getState()).toMatchObject({ run: null, unruled: null, reading: null, busy: null });
    expect(fetch).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Check this proposal' }));
    expect(await screen.findByRole('heading', { level: 1, name: proposal }, { timeout: 15_000 })).toBeVisible();
    const run = useIdeaStore.getState().run!;
    expect(run.changes).toContainEqual(expect.objectContaining({ institution: 'wealth_tax', parameter: 'ratePct' }));
    expect(run.state.world!.log.filter(entry => entry.kind === 'intent').map(entry => entry.text)).toEqual([proposal]);
  });

  it('drops the suggestion when the player edits, including a negation, and accepts a different concrete idea', async () => {
    pinSeed(42);
    await useIdeaStore.getState().submitIdea('Warum führen die da oben nicht einfach eine Vermögensteuer ein?');
    renderWithI18n(<IdeaMode onLeave={vi.fn()} onContinue={vi.fn()} />);
    const field = screen.getByRole('textbox');
    const edit = (value: string) => {
      fireEvent.change(field, { target: { value } });
      expect(screen.queryByRole('button', { name: 'Check this proposal' })).toBeNull();
      fireEvent.keyDown(field, { key: 'Enter', ctrlKey: true });
    };
    edit('Keine Vermögensteuer einführen');
    expect(useIdeaStore.getState().clarification?.kind).toBe('direction');
    edit('Das ganze System verändern');
    expect(useIdeaStore.getState().clarification?.kind).toBe('system');
    expect(fetch).not.toHaveBeenCalled();
    const idea = 'Mieterräte in öffentlichen Wohnungen einführen';
    edit(idea);
    expect(await screen.findByRole('heading', { level: 1, name: idea }, { timeout: 15_000 })).toBeVisible();
    expect(useIdeaStore.getState().run!.changes).toContainEqual(expect.objectContaining({ institution: 'tenant_councils' }));
  });

  it('turns an example into routes, plays the chosen one to a fork and shows the decision with its options', async () => {
    pinSeed(42);
    const onLeave = vi.fn();
    renderWithI18n(<IdeaMode onLeave={onLeave} onContinue={vi.fn()} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Was soll die SPD durchsetzen?');
    expect(screen.getByRole('list', { name: 'Ablauf' })).toHaveTextContent('IdeeMehrheitDurchspielenBilanz');
    // A tap on an example starts it on its own rule: no second tap, no reading of words whose rule the game knows, only
    // the world being built (persona quick check, December 23, 2026).
    fireEvent.click(screen.getByRole('button', { name: 'Eine Vermögensteuer einführen' }));
    expect(screen.getByLabelText('Ich möchte …')).toHaveValue('Ich möchte die Vermögensteuer wieder einführen.');
    expect(screen.getByRole('status')).toHaveTextContent('Die Regierung wird gebildet …');
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Idee lesen lassen' })).toBeNull();

    // The majority builder: the gates as decided today, the share, the concessions; the routes as presets.
    const path = await screen.findByRole('region', { name: /^Der Weg: Zustimmungsgesetz/ }, { timeout: 15_000 });
    expect(path).toHaveTextContent('Koalitionsausschuss');
    expect(screen.getAllByText('Vermögensteuer: Steuersatz 0 → 1 %').length).toBeGreaterThan(0);
    expect(screen.getByText('Scheitert im Koalitionsausschuss')).toBeInTheDocument();
    // The gate where it fails names what carries it through: over the Union's red line no smaller share and no single
    // offer. While the player reads, the chief of staff finds a package of several levers that carries the whole way,
    // in the words of its cards; one tap sets it (persona quick check, December 23, 2026: "combine offers" read as dead).
    expect(await within(path).findByText(/^Deine Büroleiterin findet ein Paket, das trägt \(\d+ Punkte\):$/, {}, { timeout: 10_000 })).toBeInTheDocument();
    // The bar beneath offers the same package, not the defeat: its button sets it, bringing it in as it is stays a quiet
    // second tap (persona quick check, December 23, 2026: both players brought the failing package in and lost).
    const bar = screen.getByRole('region', { name: 'Dein Paket' });
    expect(bar).toHaveTextContent(/Was hilft: das Paket deiner Büroleiterin · \d+ Punkte/);
    expect(within(bar).getByRole('button', { name: 'Übernehmen' })).toBeEnabled();
    expect(within(bar).queryByRole('button', { name: 'Einbringen' })).toBeNull();
    expect(within(path).getByText('Deine ganze Idee')).toBeInTheDocument();
    expect(within(path).getByText(/^Preis der CDU\/CSU: /)).toBeInTheDocument();
    fireEvent.click(within(path).getByRole('button', { name: 'Übernehmen' }));
    expect(screen.getByRole('radio', { name: '100 %' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByText(/^Trägt heute/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Pur' }));
    const union = screen.getAllByRole('button', { name: /Preis der CDU\/CSU/ });
    expect(union.length).toBeGreaterThan(0);
    // Half the idea with the chief of staff's bargain carries today; back to the idea as drafted.
    fireEvent.click(screen.getByRole('button', { name: /^Tausch:/ }));
    expect(screen.getByRole('radio', { name: '50 %' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByText(/^Trägt heute/)).toBeInTheDocument();
    // What it costs stands where the track leads, before „Einbringen“ (December 23, 2026): the bargain's new debt.
    expect(within(path).getByRole('group', { name: 'Was dein Paket bewirkt' })).toHaveTextContent(/Bundeshaushalt\s*kostet \d+ Mrd\. € im Jahr/);
    fireEvent.click(screen.getByRole('button', { name: 'Pur' }));
    expect(screen.getByText('Scheitert im Koalitionsausschuss')).toBeInTheDocument();

    fireEvent.click(within(bar).getByRole('button', { name: 'Trotzdem einbringen' }));
    expect(screen.getByRole('region', { name: 'Was geschieht' })).toHaveTextContent('Die SPD bringt „Gesetz zur Änderung: Vermögensteuer“ ein');
    // Over the Union's red line no talk moves it: nothing is asked before the committee votes ("let it vote" was clicked
    // out of duty, persona run Dec 22). The vote stands in the story, and the defeat's card comes with the ways on.
    await act(async () => { await useIdeaStore.getState().advance(); });
    const story = screen.getByRole('region', { name: 'Was geschieht' });
    const fork = screen.getByRole('group', { name: 'Gescheitert im Koalitionsausschuss' });
    expect(within(fork).getAllByRole('button', { name: /^Neu ansetzen/ }).length).toBeGreaterThan(0);
    // The new attempt says what it would do once it works, before it is chosen: the bargain's bill for the Bund.
    expect(within(fork).getByRole('button', { name: /^Neu ansetzen: Tauschgeschäft/ })).toHaveTextContent(/Wenn es voll wirkt\s*Bundeshaushalt\s*kostet \d+ Mrd\. € im Jahr/);
    expect(within(fork).queryByRole('button', { name: /^Abstimmen lassen/ })).toBeNull();
    expect(within(fork).getByRole('button', { name: 'Büroleiterin fragen' })).toBeDisabled();
    expect(screen.getByRole('region', { name: 'Mit deiner Idee und ohne' })).toHaveTextContent('SPD in den Umfragen');
    // The decision comes into view title first and takes the focus; the story's head names the month, and its first
    // button leads to the decision that waits (persona run Dec 22: the phone was left at the panels beneath the story).
    expect(document.activeElement).toBe(within(fork).getByRole('heading', { name: 'Gescheitert im Koalitionsausschuss' }));
    expect(window.HTMLElement.prototype.scrollIntoView).toHaveBeenLastCalledWith({ block: 'start', behavior: 'smooth' });
    expect(within(story).getByRole('heading', { level: 2 })).toHaveTextContent(/^Was geschieht · \S+ 20\d\d$/);
    expect(within(story).queryByRole('button', { name: /Bis zur nächsten Entscheidung/ })).toBeNull();
    fireEvent.click(within(story).getByRole('button', { name: /^Deine Entscheidung/ }));
    expect(window.HTMLElement.prototype.scrollIntoView).toHaveBeenCalledTimes(2);

    // The player's own move at the decision: the words stay in the field while she reads, the reading shows right there,
    // and once she has answered, what she made of it takes the focus (persona run Dec 22: "nothing happened").
    const own = within(fork).getByLabelText('Oder in eigenen Worten');
    fireEvent.change(own, { target: { value: 'Ich gehe mit der Idee in eine Talkshow.' } });
    fireEvent.submit(own.closest('form')!);
    expect(own).toHaveValue('Ich gehe mit der Idee in eine Talkshow.');
    expect(own).toHaveAttribute('readonly');
    expect(within(fork).getByRole('button', { name: /Sie liest/ })).toBeDisabled();
    expect(within(fork).getByRole('status')).toHaveTextContent('Deine Büroleiterin liest deine Antwort');
    await waitFor(() => expect(own).toHaveValue(''));
    expect(own).not.toHaveAttribute('readonly');
    await waitFor(() => expect(document.activeElement).toSatisfy((element: Element) => fork.contains(element) && (element.hasAttribute('data-new-way') || element.hasAttribute('data-words-summary'))));

    fireEvent.click(screen.getByRole('button', { name: 'Startseite' }));
    expect(onLeave).toHaveBeenCalled();
  }, 30_000);

  it('shows the idea while the office takes it up, from the start page too, holds the field and the examples still meanwhile, and lets the player take another', async () => {
    renderWithI18n(<IdeaMode onLeave={vi.fn()} onContinue={vi.fn()} />);
    // As the start page does it: the idea goes straight to the office (persona run, December 22, 2026: the field stood
    // empty, an example tapped meanwhile was ignored, and the builder opened on the other idea).
    let reading: Promise<void> = Promise.resolve();
    act(() => { reading = useIdeaStore.getState().submitIdea('Ich möchte die Vermögensteuer wieder einführen.', [{ kind: 'set_parameter', institution: 'wealth_tax', parameter: 'ratePct', value: 1 }]); });
    const field = screen.getByLabelText('Ich möchte …');
    expect(field).toHaveValue('Ich möchte die Vermögensteuer wieder einführen.');
    expect(field).toHaveAttribute('readonly');
    expect(screen.getByRole('button', { name: 'Mindestlohn auf 15 Euro' })).toBeDisabled();
    await act(async () => { await reading; });
    expect(await screen.findByRole('heading', { level: 1, name: 'Ich möchte die Vermögensteuer wieder einführen.' }, { timeout: 15_000 })).toBeInTheDocument();
    // Another idea without leaving: back to an empty field.
    fireEvent.click(screen.getByRole('button', { name: 'Andere Idee' }));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Was soll die SPD durchsetzen?');
    expect(screen.getByLabelText('Ich möchte …')).toHaveValue('');
    expect(screen.getByLabelText('Ich möchte …')).not.toHaveAttribute('readonly');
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
    useIdeaStore.setState({ paused: true });
    // Over the red line the committee votes at once (nothing to weigh before it), and the month is narrated.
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
    // Her line in the story is marked where it stands, too: on a phone the panel beside the story is not shown.
    const line = within(screen.getByRole('region', { name: 'Was geschieht' })).getByText(narration.aside).closest('li')!;
    expect(within(line).getByTitle('Von der KI geschrieben (gpt-test)')).toHaveTextContent('von der KI geschrieben');
  }, 30_000);

  it('after a defeat the builder opens again on the world as it stands, says why the last draft failed, and its package plays on (persona run Dec 22)', async () => {
    pinSeed(42);
    await act(async () => { await useIdeaStore.getState().submitIdea('Ich möchte die Vermögensteuer wieder einführen.', [{ kind: 'set_parameter', institution: 'wealth_tax', parameter: 'ratePct', value: 1 }]); });
    act(() => useIdeaStore.getState().chooseOption('drafted'));
    useIdeaStore.setState({ paused: true });
    await act(async () => { await useIdeaStore.getState().advance(); });
    renderWithI18n(<IdeaMode onLeave={vi.fn()} onContinue={vi.fn()} />);
    const fork = screen.getByRole('group', { name: 'Gescheitert im Koalitionsausschuss' });
    fireEvent.click(within(fork).getByRole('button', { name: /^Selbst ein Paket schnüren/ }));

    // Back in the builder: the steps say Mehrheit, its head says why the last draft failed.
    expect(screen.getByRole('list', { name: 'Ablauf' }).querySelector('[aria-current="step"]')).toHaveTextContent('Mehrheit');
    const head = (await screen.findByText('Neuer Anlauf')).closest('header')!;
    expect(head).toHaveTextContent(/Gescheitert im Koalitionsausschuss: CDU\/CSU sagt Nein, denn „Keine Wiedereinführung der Vermögensteuer“ ist für sie eine rote Linie\./);
    const path = screen.getByRole('region', { name: /^Der Weg: Zustimmungsgesetz/ });
    fireEvent.click(await within(path).findByRole('button', { name: 'Übernehmen' }, { timeout: 10_000 }));
    expect(screen.getByText(/^Trägt heute/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Einbringen' }));

    // The story goes on with the second draft, the first one's defeat still in it; its head shows the new draft's way.
    const story = screen.getByRole('region', { name: 'Was geschieht' });
    expect(within(story).getByText(/^Station 1 von 4: Koalitionsausschuss im [A-ZÄÖÜ][a-zäöü]+( 20\d\d)?$/)).toBeInTheDocument();
    expect(story).toHaveTextContent('Gescheitert im Koalitionsausschuss: „Gesetz zur Änderung: Vermögensteuer“.');
    // Titled after the idea; the concessions by name, their numbers on tap.
    expect(story).toHaveTextContent(/Die SPD bringt „Gesetz zur Änderung: Vermögensteuer und weiterer Regeln“ ein: Vermögensteuer: Steuersatz 0 → 0,75 %; dazu \d Zugeständnisse: [^→]+wie viel\?\./);
    // The package's talk is held before the committee decides, in a sentence (it read „spricht mit CDU/CSU“).
    expect(story).toHaveTextContent('Stefan Lorenz spricht mit der CDU/CSU: CDU/CSU trägt');
    expect(useIdeaStore.getState().run!.proposals).toHaveLength(2);
    expect(useIdeaStore.getState().run!.decisions.map(decision => decision.label)).toEqual([expect.stringMatching(/^Wie gedacht/), 'Selbst ein Paket schnüren', expect.stringMatching(/^Dein Paket: 75 % deiner Idee – /), 'Stefan Lorenz spricht mit der CDU/CSU']);
  }, 30_000);

  it('says while the office searches, and honestly when no package carries: what bringing it in costs, and the way out (persona quick check, December 23, 2026)', async () => {
    pinSeed(42);
    await act(async () => { await useIdeaStore.getState().submitIdea('Ich möchte eine Vermögensteuer von drei Prozent.', [{ kind: 'set_parameter', institution: 'wealth_tax', parameter: 'ratePct', value: 3 }]); });
    renderWithI18n(<IdeaMode onLeave={vi.fn()} onContinue={vi.fn()} />);
    const path = screen.getByRole('region', { name: /^Der Weg: Zustimmungsgesetz/ });
    expect(path).toHaveTextContent('Was hilft: Deine Büroleiterin sucht ein Paket, das trägt …');
    // The bar says so too, and its button waits for the office's answer; bringing it in as it is stays possible.
    const bar = screen.getByRole('region', { name: 'Dein Paket' });
    expect(bar).toHaveTextContent('Deine Büroleiterin sucht ein Paket …');
    expect(within(bar).getByRole('button', { name: 'Übernehmen' })).toBeDisabled();
    expect(within(bar).getByRole('button', { name: 'Trotzdem einbringen' })).toBeEnabled();
    const honest = await within(path).findByText(/^Deine Büroleiterin findet heute kein Paket, das trägt\./, {}, { timeout: 10_000 });
    expect(honest).toHaveTextContent('Deine Büroleiterin findet heute kein Paket, das trägt. Bringst du es so ein, sagt die CDU/CSU im Koalitionsausschuss Nein – das merkt sie sich, und die Presse schreibt von deiner Niederlage. Oder versuch eine andere Idee.');
    expect(within(path).queryByRole('button', { name: 'Übernehmen' })).toBeNull();
    expect(within(bar).queryByRole('button', { name: 'Übernehmen' })).toBeNull();
    // No points for a package that fails (it read „0 Punkte, wenn es so Gesetz wird“), and the other idea is one tap away.
    expect(bar).toHaveTextContent(/Punkte, solange es scheitert/);
    expect(within(bar).getByRole('button', { name: 'Trotzdem einbringen' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Andere Idee' })).toBeInTheDocument();
  }, 30_000);

  it('asks the partner\'s reading of its red line when the package goes in: a hard one keeps the builder open with the reading and its reason, the next tap puts it in without asking again (persona run, December 22, 2026)', async () => {
    const judgeCalls: string[] = [];
    let answer: (response: Response) => void = () => {};
    vi.stubGlobal('fetch', vi.fn((_url: string, init?: RequestInit) => {
      if (init?.method === 'GET') return respond(200, { available: true });
      const body = JSON.parse(String(init?.body)) as { task: string; crossings?: { party: string; line: string }[] };
      if (body.task !== 'judge') return respond(200, { ok: false, error: 'unreadable' });
      judgeCalls.push(JSON.stringify(body.crossings));
      return new Promise<Response>(resolve => { answer = resolve; });
    }));
    pinSeed(42);
    await act(async () => { await useIdeaStore.getState().submitIdea('Ich möchte die Vermögensteuer wieder einführen.', [{ kind: 'set_parameter', institution: 'wealth_tax', parameter: 'ratePct', value: 1 }]); });
    renderWithI18n(<IdeaMode onLeave={vi.fn()} onContinue={vi.fn()} />);
    const path = screen.getByRole('region', { name: /^Der Weg: Zustimmungsgesetz/ });
    fireEvent.click(await within(path).findByRole('button', { name: 'Übernehmen' }, { timeout: 10_000 }));
    expect(screen.getByText(/^Trägt heute/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Einbringen' }));

    // The verdict waits for the Union's reading; the package cannot go in twice meanwhile.
    expect(await screen.findByText('Die CDU/CSU prüft deinen Entwurf …')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Einbringen' })).toBeDisabled();
    expect(path.closest('[inert]')).not.toBeNull();
    expect(judgeCalls).toHaveLength(1);
    await act(async () => {
      answer(new Response(JSON.stringify({
        ok: true, provenance: { model: 'gpt-test', hash: 'j' },
        judgements: [{ actor: 'CDU', line: 'Keine Wiedereinführung der Vermögensteuer', factor: 2, reason: 'Die Union hat im Wahlkampf ein klares Nein versprochen.' }],
      }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    });

    // Read harder than the rules said, the package would fail: the builder stays open, says why in words and judges with it.
    const reason = await screen.findByText('„Die Union hat im Wahlkampf ein klares Nein versprochen.“');
    const note = reason.closest('p')!;
    expect(note).toHaveTextContent(/Die CDU\/CSU liest ihre rote Linie „Keine Wiedereinführung der Vermögensteuer“ härter als nach den Regeln/);
    expect(within(note).getByTitle('Von der KI eingeschätzt (gpt-test)')).toBeInTheDocument();
    expect(screen.queryByText(/^Trägt heute/)).not.toBeInTheDocument();
    expect(useIdeaStore.getState().run!.proposals).toHaveLength(0);
    expect(useIdeaStore.getState().run!.judgedAhead?.lines).toHaveLength(1);

    // The player may still put it in: no second question, the bill takes the reading, and the month's judge does not ask again.
    fireEvent.click(screen.getByRole('button', { name: 'Trotzdem einbringen' }));
    expect(await screen.findByRole('region', { name: 'Was geschieht' })).toBeInTheDocument();
    useIdeaStore.setState({ paused: true });
    const run = useIdeaStore.getState().run!;
    expect(run.state.world!.proposals!.find(proposal => proposal.id === run.proposals[0])!.judgements).toEqual([expect.objectContaining({ actor: 'CDU', factor: 2, model: 'gpt-test' })]);
    await act(async () => { await useIdeaStore.getState().advance(); });
    expect(judgeCalls).toHaveLength(1);
    expect(useIdeaStore.getState().run!.fork?.title).toBe('Gescheitert im Koalitionsausschuss');
  }, 40_000);

  it('puts the package in at once when the partner reads its red line no harder than the rules, the reading on the bill (persona run, December 22, 2026)', async () => {
    vi.stubGlobal('fetch', vi.fn((_url: string, init?: RequestInit) => {
      if (init?.method === 'GET') return respond(200, { available: true });
      const body = JSON.parse(String(init?.body)) as { task: string };
      if (body.task !== 'judge') return respond(200, { ok: false, error: 'unreadable' });
      return respond(200, { ok: true, provenance: { model: 'gpt-test', hash: 'j' }, judgements: [{ actor: 'CDU', line: 'Keine Wiedereinführung der Vermögensteuer', factor: 0.6, reason: 'Ein Tausch lässt die Union das Gesicht wahren.' }] });
    }));
    pinSeed(42);
    await act(async () => { await useIdeaStore.getState().submitIdea('Ich möchte die Vermögensteuer wieder einführen.', [{ kind: 'set_parameter', institution: 'wealth_tax', parameter: 'ratePct', value: 1 }]); });
    renderWithI18n(<IdeaMode onLeave={vi.fn()} onContinue={vi.fn()} />);
    fireEvent.click(await within(screen.getByRole('region', { name: /^Der Weg: Zustimmungsgesetz/ })).findByRole('button', { name: 'Übernehmen' }, { timeout: 10_000 }));
    fireEvent.click(screen.getByRole('button', { name: 'Einbringen' }));
    expect(await screen.findByRole('region', { name: 'Was geschieht' })).toBeInTheDocument();
    const run = useIdeaStore.getState().run!;
    expect(run.judgedAhead).toBeUndefined();
    expect(run.state.world!.proposals!.find(proposal => proposal.id === run.proposals[0])!.judgements).toEqual([expect.objectContaining({ actor: 'CDU', model: 'gpt-test', reason: 'Ein Tausch lässt die Union das Gesicht wahren.' })]);
  }, 40_000);

  /** A Game Master whose judge answers when the test says so; every judge request is counted. */
  const heldJudge = () => {
    const held: { calls: number; answer: (judgements: unknown[]) => void } = { calls: 0, answer: () => {} };
    vi.stubGlobal('fetch', vi.fn((_url: string, init?: RequestInit) => {
      if (init?.method === 'GET') return respond(200, { available: true });
      const body = JSON.parse(String(init?.body)) as { task: string };
      if (body.task !== 'judge') return respond(200, { ok: false, error: 'unreadable' });
      held.calls++;
      return new Promise<Response>(resolve => {
        held.answer = judgements => resolve(new Response(JSON.stringify({ ok: true, provenance: { model: 'gpt-test', hash: 'j' }, judgements }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
      });
    }));
    return held;
  };
  const hardLine = [{ actor: 'CDU', line: 'Keine Wiedereinführung der Vermögensteuer', factor: 2, reason: 'Die Union hat im Wahlkampf ein klares Nein versprochen.' }];

  it('reads the red lines of the office\'s package while the player builds: nothing waits, the reading stands where it will be said, and the verdict and the remedy know it before the tap (persona quick check, December 23, 2026)', async () => {
    const judge = heldJudge();
    pinSeed(42);
    await act(async () => { await useIdeaStore.getState().submitIdea('Ich möchte die Vermögensteuer wieder einführen.', [{ kind: 'set_parameter', institution: 'wealth_tax', parameter: 'ratePct', value: 1 }]); });
    renderWithI18n(<IdeaMode onLeave={vi.fn()} onContinue={vi.fn()} />);
    const path = screen.getByRole('region', { name: /^Der Weg: Zustimmungsgesetz/ });
    const bar = screen.getByRole('region', { name: 'Dein Paket' });
    // The office's package carries by the rules; the Union reads its line on it meanwhile, and the player may go on.
    await within(path).findByRole('button', { name: 'Übernehmen' }, { timeout: 10_000 });
    const pending = await screen.findByText('Die CDU/CSU liest ihre rote Linie „Keine Wiedereinführung der Vermögensteuer“ …', {}, { timeout: 5_000 });
    expect(judge.calls).toBe(1);
    expect(path.closest('[inert]')).toBeNull();
    expect(within(bar).getByRole('button', { name: 'Übernehmen' })).toBeEnabled();
    const notes = pending.closest('div')!;

    // Read harder than the rules: the note takes the pending line's place, and the office no longer promises a package
    // that the Union would stop. The page stays where it is: the player did not tap anything.
    await act(async () => { judge.answer(hardLine); });
    const reason = await screen.findByText('„Die Union hat im Wahlkampf ein klares Nein versprochen.“');
    expect(reason.closest('p')).toHaveTextContent(/Die CDU\/CSU liest ihre rote Linie „Keine Wiedereinführung der Vermögensteuer“ härter als nach den Regeln/);
    expect(screen.queryByText(/Linie „Keine Wiedereinführung der Vermögensteuer“ …$/)).toBeNull();
    expect(vi.mocked(window.HTMLElement.prototype.scrollIntoView).mock.contexts).not.toContain(notes);
    expect(await within(path).findByText(/^Deine Büroleiterin findet heute kein Paket, das trägt\./, {}, { timeout: 10_000 })).toBeInTheDocument();
    expect(within(bar).queryByRole('button', { name: 'Übernehmen' })).toBeNull();

    // Bringing it in anyway asks nothing again: the bill takes the reading.
    fireEvent.click(within(bar).getByRole('button', { name: 'Trotzdem einbringen' }));
    expect(await screen.findByRole('region', { name: 'Was geschieht' })).toBeInTheDocument();
    useIdeaStore.setState({ paused: true });
    const run = useIdeaStore.getState().run!;
    expect(run.state.world!.proposals!.find(proposal => proposal.id === run.proposals[0])!.judgements).toEqual([expect.objectContaining({ actor: 'CDU', factor: 2, model: 'gpt-test' })]);
    expect(judge.calls).toBe(1);
  }, 40_000);

  it('waits at „Einbringen“ for a reading still under way: a hard one keeps the builder open and shows where it is said', async () => {
    const judge = heldJudge();
    pinSeed(42);
    await act(async () => { await useIdeaStore.getState().submitIdea('Ich möchte die Vermögensteuer wieder einführen.', [{ kind: 'set_parameter', institution: 'wealth_tax', parameter: 'ratePct', value: 1 }]); });
    renderWithI18n(<IdeaMode onLeave={vi.fn()} onContinue={vi.fn()} />);
    const path = screen.getByRole('region', { name: /^Der Weg: Zustimmungsgesetz/ });
    const remedy = await within(path).findByRole('button', { name: 'Übernehmen' }, { timeout: 10_000 });
    await screen.findByText(/^Die CDU\/CSU liest ihre rote Linie/, {}, { timeout: 5_000 });
    fireEvent.click(remedy);
    expect(screen.getByText(/^Trägt heute/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Einbringen' }));

    // The tap waits for the reading under way, under the words the bar uses for it; nothing is asked twice.
    expect(await screen.findByText('Die CDU/CSU prüft deinen Entwurf …')).toBeInTheDocument();
    expect(path.closest('[inert]')).not.toBeNull();
    expect(judge.calls).toBe(1);
    await act(async () => { judge.answer(hardLine); });
    const reason = await screen.findByText('„Die Union hat im Wahlkampf ein klares Nein versprochen.“');
    expect(screen.queryByText(/^Trägt heute/)).not.toBeInTheDocument();
    expect(useIdeaStore.getState().run!.proposals).toHaveLength(0);
    expect(vi.mocked(window.HTMLElement.prototype.scrollIntoView).mock.contexts).toContain(reason.closest('p')!.parentElement);
    expect(judge.calls).toBe(1);
  }, 40_000);

  it('counts the first package for the day\'s challenge, also when a new attempt after its defeat is enacted', async () => {
    const wealthTax = [{ kind: 'set_parameter' as const, institution: 'wealth_tax', parameter: 'ratePct', value: 1 }];
    const store = () => useIdeaStore.getState();
    pinSeed(42);
    await act(async () => { await store().submitIdea('Ich möchte die Vermögensteuer wieder einführen.', wealthTax); });
    // As in the day's challenge (its idea stands in): the pure idea goes in from the builder and fails at the Union's red line.
    useIdeaStore.setState({ daily: { number: 1, seed: 42, ideaId: 'wealth-tax', title: 'Vermögensteuer', icon: '💶' } });
    let world = store().run!.state.world!;
    let offers = offersFor(world, wealthTax);
    await act(async () => { await store().introduceBoard(buildBoard(world, wealthTax, 1, offers, [])!, offers, null); });
    const first = store().run!.proposals[0];
    expect(store().plan).toMatchObject({ bill: first, daily: { number: 1 } });
    await act(async () => { await store().advance(); });
    expect(store().run!.fork?.kind).toBe('failed');
    act(() => store().chooseOption('rebuild'));
    useIdeaStore.setState({ paused: true });
    const builder = renderWithI18n(<IdeaMode onLeave={vi.fn()} onContinue={vi.fn()} />);
    expect(screen.getByText('Mehrheit des Tages · Nr. 1').closest('header')).toHaveTextContent(/Gescheitert im Koalitionsausschuss: .+ Für den Tag zählt dein erstes Paket\./);
    builder.unmount();

    // The office's bargain carries the second attempt; the day's score stays with the first package.
    world = store().run!.state.world!;
    offers = offersFor(world, wealthTax);
    const preset = officePackages(store().run!, offers).find(entry => entry.label.startsWith('Tausch:'))!;
    await act(async () => { await store().introduceBoard(buildBoard(world, wealthTax, preset.share, offers, preset.offers)!, offers, null); });
    expect(store().run!.proposals).toHaveLength(2);
    expect(store().plan!.bill).toBe(first);
    for (let guard = 0; guard < 16 && store().run!.outcome === 'running'; guard++) {
      const fork = store().run!.fork;
      if (fork?.kind === 'before') act(() => store().chooseOption('proceed'));
      else if (fork) break;
      else await act(async () => { await store().advance(); });
    }
    expect(store().run!.outcome).toBe('enacted');
    renderWithI18n(<IdeaMode onLeave={vi.fn()} onContinue={vi.fn()} />);
    const score = screen.getByRole('region', { name: 'Deine Punkte' });
    expect(score).toHaveTextContent('Mehrheit des Tages · Nr. 1');
    expect(score).toHaveTextContent('Für den Tag zählt dein erstes Paket.');
    expect(within(score).getByLabelText(/^Stationen: gescheitert, nicht erreicht/)).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Ergebnis' })).toHaveTextContent('Beschlossen');
  }, 40_000);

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
    fireEvent.click(await screen.findByRole('button', { name: 'Regel entwerfen lassen' }, { timeout: 15_000 }));
    const card = await screen.findByRole('region', { name: 'Neue Regel: Tempolimit auf Autobahnen' });
    fireEvent.click(within(card).getByRole('button', { name: 'Aufnehmen und durchspielen' }));
    await screen.findByRole('region', { name: /^Der Weg/ });
    expect(screen.getAllByText(/Tempolimit auf Autobahnen: Tempolimit 0 → 70/).length).toBeGreaterThan(0);
    expect(useIdeaStore.getState().run!.state.world!.institutions.gen_tempolimit_auf_autobahnen.provenance).toBe('generated');
  }, 30_000);

  it('starts an example on its own rule without asking the model to read it, also when a model is there (December 23, 2026)', async () => {
    pinSeed(42);
    const asked: string[] = [];
    vi.stubGlobal('fetch', vi.fn((_url: string, init?: RequestInit) => {
      if (init?.method === 'GET') return respond(200, { available: true });
      asked.push(JSON.parse(String(init?.body)).task);
      return respond(200, { ok: false, error: 'unreadable' });
    }));
    renderWithI18n(<IdeaMode onLeave={vi.fn()} onContinue={vi.fn()} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Mindestlohn auf 15 Euro' }));
    await screen.findByRole('region', { name: /^Der Weg/ }, { timeout: 15_000 });
    expect(useIdeaStore.getState().run!.changes).toEqual([{ kind: 'set_parameter', institution: 'minimum_wage', parameter: 'hourlyEur', value: 15 }]);
    expect(asked).not.toContain('interpret');
    // Nothing failed: no note that the keyword search stood in for the model.
    expect(screen.queryByText(/Stichwortsuche statt KI/)).toBeNull();
    // The intent is logged as the example's words, read without a model (replay asks no one).
    expect(useIdeaStore.getState().run!.state.world!.log.some(entry => entry.kind === 'intent' && entry.text === 'Ich möchte den Mindestlohn auf 15 Euro erhöhen.')).toBe(true);
  }, 30_000);

  it("reads the player's own words with the model and says so meanwhile, with no grey button", async () => {
    pinSeed(42);
    let answer: (response: Response) => void = () => undefined;
    vi.stubGlobal('fetch', vi.fn((_url: string, init?: RequestInit) => {
      if (init?.method === 'GET') return respond(200, { available: true });
      return new Promise<Response>(resolve => { answer = resolve; });
    }));
    renderWithI18n(<IdeaMode onLeave={vi.fn()} onContinue={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Ich möchte …'), { target: { value: 'Ich möchte den Mindestlohn auf 14 Euro erhöhen.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Idee lesen lassen' }));
    expect(screen.getByRole('status')).toHaveTextContent('Die Regierung wird gebildet, und deine Büroleiterin liest deine Idee …');
    expect(screen.getByRole('progressbar', { name: 'Die Idee wird gelesen' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Idee lesen lassen' })).toBeNull();
    await waitFor(() => expect(vi.mocked(fetch).mock.calls.some(([, init]) => init?.method === 'POST')).toBe(true), { timeout: 10_000 });
    // No answer the game can use: the keyword search reads the words, and the builder opens on them.
    answer(new Response(JSON.stringify({ ok: false, error: 'unreadable' }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    await screen.findByRole('region', { name: /^Der Weg/ }, { timeout: 15_000 });
    expect(useIdeaStore.getState().run!.changes).toEqual([{ kind: 'set_parameter', institution: 'minimum_wage', parameter: 'hourlyEur', value: 14 }]);
    expect(screen.getByText(/^Stichwortsuche statt KI: /)).toBeInTheDocument();
  }, 30_000);
});
