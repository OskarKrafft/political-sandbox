import { expect, test, type Page } from '@playwright/test';
import type { GameState } from '../lib/types/game-state';
import { dilemmaFor } from '../lib/game-data/campaign-events';
import { getAvailableCards } from '../lib/game-engine/action-availability';
import type { ActionDeckId } from '../lib/game-data/action-cards';
import type { NegotiationPrepData } from '../lib/types/negotiation';
import { negotiationContext, runDelegation } from '../lib/game-engine/negotiation';
import { DEFAULT_MANDATE } from '../lib/game-data/scenario-2025/negotiation';

// A fixed seed makes the world (shocks, initiatives) reproducible in every run.
const SEED = 42;

// Read the browser's actual saved game; never seed state or bypass the UI flow.
async function savedGame(page: Page): Promise<GameState> {
  return page.evaluate(() => {
    const saved = localStorage.getItem('political-sandbox-v5');
    if (!saved) throw new Error('The game has not been saved.');
    // Zustand wraps the persisted store in { state, version }; the store itself
    // contains the canonical game under its own `state` property.
    return JSON.parse(saved).state.state;
  });
}

// The talks are deterministic: the delegation and the partner are computed agents,
// so a test knows the agreement a mandate leads to.
function agreementFor(mandate: NegotiationPrepData) {
  const pkg = runDelegation(negotiationContext(mandate)).onTable;
  return { pkg, spdMinistries: Object.entries(pkg.ministryAllocation).filter(([, party]) => party === 'SPD').map(([ministry]) => ministry) };
}

// The mandate the first test sets through the preparation screen.
const E2E_MANDATE: NegotiationPrepData = {
  ...DEFAULT_MANDATE,
  ministryPriority: ['Finanzen', 'Justiz', 'Arbeit & Soziales', 'Verteidigung', 'Wohnen'],
  clusterPositions: { ...DEFAULT_MANDATE.clusterPositions, wirtschaft_arbeit_finanzen: { ambition: 60, guideline: '' } },
  stance: 100,
};

async function prepareNegotiations(page: Page) {
  await page.goto(`/de?seed=${SEED}`);
  await page.getByRole('button', { name: 'SIMULATION STARTEN', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Das Wahlergebnis liegt vor.' })).toBeVisible();
  await page.getByRole('button', { name: 'Koalitionsoptionen prüfen' }).click();
  await expect(page.getByRole('button', { name: /SPD \+ GRUNE/ })).toBeDisabled();
  await page.getByRole('button', { name: /CDU \+ SPD/ }).click();
  await page.getByRole('button', { name: 'Einladung annehmen' }).click();
}

test('quick coalition, cabinet, action effects, save reload and reset', async ({ page }, testInfo) => {
  const browserErrors: string[] = [];
  const unexpectedApiCalls: string[] = [];
  page.on('pageerror', error => browserErrors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') browserErrors.push(message.text());
  });
  // A regression must not turn this deterministic flow into a paid AI request.
  await page.route('**/api/**', route => {
    unexpectedApiCalls.push(route.request().url());
    return route.abort();
  });

  await test.step('Set a mandate and choose the recommended simulation', async () => {
    await prepareNegotiations(page);
    // The default mandate holds five ministries (Finance first); swap Environment for Justice.
    await expect(page.getByRole('button', { name: 'Finanzen höher priorisieren', exact: true })).toBeDisabled();
    await page.getByRole('button', { name: 'Umwelt entfernen', exact: true }).click();
    await page.getByRole('button', { name: '+ Justiz', exact: true }).click();
    // Keyboard activation also checks that the priority controls are accessible.
    const moveJusticeUp = page.getByRole('button', { name: 'Justiz höher priorisieren', exact: true });
    for (let move = 0; move < 3; move++) {
      await moveJusticeUp.focus();
      await moveJusticeUp.press('Enter');
    }
    await expect(page.getByRole('button', { name: '+ Umwelt', exact: true })).toHaveCount(0);
    const line = page.getByRole('radiogroup', { name: 'Verhandlungslinie' });
    await expect(line.getByRole('radio', { name: 'Ausgewogen' })).toHaveAttribute('aria-checked', 'true');
    await line.getByRole('radio', { name: 'Basis mitnehmen' }).click();
    await expect(line.getByRole('radio', { name: 'Basis mitnehmen' })).toHaveAttribute('aria-checked', 'true');
    const economicPolicy = page.getByRole('slider', { name: 'Wirtschaft, Arbeit & Finanzen', exact: true });
    await economicPolicy.focus();
    await economicPolicy.press('ArrowLeft');
    await expect(economicPolicy).toHaveValue('60');
    await page.getByRole('button', { name: 'Verhandlungen starten' }).click();
    await expect(page.getByRole('button', { name: /Selbst verhandeln/ })).toBeVisible();
    await page.getByRole('button', { name: /Simulation \(Schnell\)/ }).click();
    await expect(page.getByText(/Eröffnungsangebot der SPD-Delegation/)).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Koalitionsvertrag unterzeichnet' })).toBeVisible({ timeout: 10_000 });
    // The declared ministry is respected by the partner.
    await expect(page.getByText('Finanzen', { exact: true })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Startbedingungen' }).getByRole('group', { name: 'Mitgliedervotum' })).toContainText('% Ja');
  });

  const negotiated = agreementFor(E2E_MANDATE);
  await test.step('Fill every ministry with a distinct politician', async () => {
    await page.getByRole('button', { name: 'Kabinett bilden' }).click();
    const swearIn = page.getByRole('button', { name: 'Regierung vereidigen' });
    await expect(swearIn).toBeDisabled();
    const ministries = ['Finanzen', ...negotiated.spdMinistries.filter(ministry => ministry !== 'Finanzen')];
    await expect(page.getByRole('group')).toHaveCount(ministries.length);
    const politicians = ['Lars Klingbeil', 'Saskia Esken', 'Olaf Scholz', 'Hubertus Heil', 'Kevin Kühnert', 'Boris Pistorius', 'Klara Geywitz', 'Rolf Mützenich'];
    for (let index = 0; index < ministries.length; index++) {
      const ministry = page.getByRole('group', { name: ministries[index], exact: true });
      if (index > 0) {
        await expect(ministry.getByRole('button', { name: /Lars Klingbeil/ })).toBeDisabled();
        await expect(swearIn).toBeDisabled();
      }
      const candidate = ministry.getByRole('button', { name: new RegExp(politicians[index]) });
      await candidate.click();
      await expect(candidate).toHaveAttribute('aria-pressed', 'true');
    }
    await expect(swearIn).toBeEnabled();
    await swearIn.click();
  });

  await test.step('Set own goals: one translated from free text, one suggestion', async () => {
    await expect(page.getByRole('heading', { name: 'Ihre Ziele bis zur Wahl 2029' })).toBeVisible();
    const begin = page.getByRole('button', { name: 'Regierungsarbeit beginnen' });
    await expect(begin).toBeDisabled();
    // The model is stubbed: the browser receives a translation exactly as the API route returns it.
    const raw = JSON.stringify({ understood: true, summary: 'Mietdruck höchstens 0,5', conditions: [{ ref: 'problem.housing', op: '<=', target: 0.5 }], note: '' });
    await page.route('**/api/goals', async route => {
      expect(route.request().postDataJSON().vocabulary.some((item: { ref: string }) => item.ref === 'problem.housing')).toBe(true);
      await route.fulfill({ json: { ok: true, summary: 'Mietdruck höchstens 0,5', note: '', conditions: [{ measure: { kind: 'variable', variable: 'problem.housing' }, op: '<=', target: 0.5 }], interpretation: { model: 'stub', raw } } });
    });
    await page.getByRole('textbox', { name: 'Eigenes Ziel' }).fill('Wohnen muss wieder bezahlbar werden');
    await page.getByRole('button', { name: /In prüfbare Bedingungen übersetzen/ }).click();
    const proposal = page.getByRole('region', { name: 'Übersetzung der KI' });
    await expect(proposal).toContainText('Mietdruck höchstens 0,5');
    await proposal.getByLabel(/Zielwert: Problemdruck/).fill('0.55');
    await proposal.getByRole('button', { name: 'Ziel übernehmen' }).click();
    await page.getByRole('button', { name: 'Vorschlag übernehmen: Die Koalition hält bis zur Wahl.' }).click();
    await expect(begin).toBeEnabled();
    await begin.click();
    await expect(page.getByRole('heading', { name: 'Die ersten 100 Tage' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Ihre Ziele' })).toContainText('Wohnen muss wieder bezahlbar werden');
    await page.unroute('**/api/goals');
  });

  const government = await savedGame(page);
  expect(government.round).toEqual({ number: 2, month: 3, year: 2025 });
  expect(government.coalition).toMatchObject({ isActive: true, partners: ['CDU', 'SPD'], playerRole: 'vice-chancellor' });
  expect(government.agreement?.ministryAllocation).toEqual(negotiated.pkg.ministryAllocation);
  expect(government.agreement?.policyPriorities).toEqual(negotiated.pkg.policyPriorities);
  expect(government.agreement?.memberVote?.passed).toBe(true);
  // The world starts from the agreement's assessment (first history entry, before the first month ran).
  expect(government.world!.history['satisfaction.CDU'][0]).toBeCloseTo(government.agreement!.assessment!.partnerSatisfaction, 6);
  expect(government.cabinet).toHaveLength(negotiated.spdMinistries.length);
  expect(new Set(government.cabinet.map(member => member.politicianId)).size).toBe(negotiated.spdMinistries.length);
  expect(government.cabinet.find(member => member.ministry === 'Finanzen')?.politicianId).toBe('spd-klingbeil');

  expect(government.world!.goals).toEqual([
    expect.objectContaining({ text: 'Wohnen muss wieder bezahlbar werden', source: 'model', interpretation: { model: 'stub', raw: expect.any(String) },
      conditions: [{ measure: { kind: 'variable', variable: 'problem.housing' }, op: '<=', target: 0.55 }] }),
    expect.objectContaining({ text: 'Die Koalition hält bis zur Wahl.', source: 'suggestion' }),
  ]);
  expect(government.world?.meta.seed).toBe(SEED);
  expect(government.world?.meta.round).toBe(2);

  await test.step('Play a card: it introduces a bill, the procedure decides, the world computes the consequences', async () => {
    await page.getByRole('button', { name: /Regierungsgeschäfte/ }).click();
    const card = page.getByRole('region', { name: 'Kartenhand' }).getByRole('button', { name: /Mindestlohn-Paket einbringen/ });
    await expect(card).toContainText('Beraterprognose');
    await expect(card.getByRole('list', { name: 'Gesetzgebungsverfahren' })).toContainText('Einspruchsgesetz');
    await card.click();
    await expect(page.getByRole('heading', { name: 'SPD legt Mindestlohn-Paket vor' })).toBeVisible();
    await expect(page.getByRole('complementary')).toContainText('April 2025');
    await expect(page.getByRole('button', { name: /Mindestlohn-Paket einbringen/ })).toHaveCount(0);
    const afterAction = await savedGame(page);
    expect(afterAction.round.number).toBe(3);
    // A bill, not a decree: the coalition committee has decided its first stage, nothing is enacted yet.
    const bill = afterAction.world!.proposals![0];
    expect(bill).toMatchObject({ title: 'Gesetz zur Erhöhung des Mindestlohns', author: 'SPD', procedure: 'federal_law' });
    expect(bill.record[0]).toMatchObject({ kind: 'coalition' });
    expect(afterAction.world!.institutions.minimum_wage.parameters.hourlyEur).toBe(government.world!.institutions.minimum_wage.parameters.hourlyEur);
    await expect(page.getByRole('region', { name: 'Gesetzgebung' })).toContainText('Gesetz zur Erhöhung des Mindestlohns');
    expect(afterAction.discardedActionIds).toEqual(['gov-minimum-wage']);
    const played = afterAction.events.find(event => event.sourceActionId === 'gov-minimum-wage');
    expect(played).toMatchObject({ round: 2 });
    expect(played?.facts?.join(' ')).toContain('Vorschlag (Einspruchsgesetz): Gesetzlicher Mindestlohn: Mindestlohn 12,82 → 13,82 €/h');
    expect(afterAction.pollHistory).toHaveLength(3);
    expect(afterAction.pollHistory[2].results).toEqual(afterAction.polls);
    expect(afterAction.publicApproval).toBe(Math.round(afterAction.world!.variables['gov.approval']));
    await expect(page.getByRole('region', { name: 'Warum hat sich das verändert?' })).toContainText('Runde 3');
    await expect(page.getByRole('region', { name: 'Lagebild' })).toContainText('Drängendste Themen');
    await page.getByRole('button', { name: /Regierungsgeschäfte/ }).click();
    await expect(page.getByRole('button', { name: /Infrastruktur-Kompromiss schließen/ })).toBeVisible();
  });

  await test.step('Reload the full save and open the poll history', async () => {
    const beforeReload = await savedGame(page);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Die ersten 100 Tage' })).toBeVisible();
    expect(await savedGame(page)).toEqual(beforeReload);
    await expect(page.getByRole('button', { name: /Infrastruktur-Kompromiss schließen/ })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'SPD legt Mindestlohn-Paket vor' })).toBeVisible();
    await page.getByRole('button', { name: 'Details' }).click();
    await expect(page.getByRole('dialog', { name: 'Umfragetrends' })).toBeVisible();
    await page.keyboard.press('Escape');
    await page.screenshot({ path: testInfo.outputPath('dashboard.png'), fullPage: true });
  });

  await test.step('Cancel a module without consuming a card or a round', async () => {
    for (let draw = 0; draw < 3; draw++) {
      await page.getByRole('button', { name: /Medien & Öffentlichkeit/ }).click();
    }
    const beforeModule = await savedGame(page);
    await page.getByRole('button', { name: /Pressemitteilung veröffentlichen/ }).click();
    await expect(page.getByRole('dialog', { name: 'Press Office / Pressestelle' })).toBeVisible();
    await page.getByRole('button', { name: 'Abbrechen', exact: true }).click();
    expect(await savedGame(page)).toEqual(beforeModule);
  });

  await test.step('Draft a bill in the workshop: set an instrument, read the preview, introduce it', async () => {
    await page.getByRole('button', { name: 'Gesetzentwurf schreiben' }).click();
    const workshop = page.getByRole('dialog', { name: 'Gesetzeswerkstatt' });
    await workshop.getByLabel('Regel hinzufügen').selectOption('rail_investment');
    await workshop.getByRole('button', { name: 'Hinzufügen' }).click();
    await workshop.getByLabel('Schieneninvestitionen: Zusätzliche Mittel').fill('3');
    const preview = workshop.getByRole('region', { name: 'Vorschau des Entwurfs' });
    await expect(preview).toContainText('Einspruchsgesetz');
    await expect(preview).toContainText('Bund:');
    await workshop.getByRole('button', { name: 'Gesetzentwurf einbringen' }).click();
    await expect(workshop).toHaveCount(0);
    // A bill does not use the month: it binds part of the government's capacity until it is decided.
    const drafted = await savedGame(page);
    expect(drafted.round.number).toBe(3);
    expect(drafted.world!.proposals!.at(-1)).toMatchObject({ title: 'Gesetz zur Änderung: Schieneninvestitionen', author: 'SPD', procedure: 'federal_law' });
    await expect(page.getByRole('region', { name: 'Gesetzgebung' })).toContainText('Gesetz zur Änderung: Schieneninvestitionen');
    await page.getByRole('button', { name: 'Gesetzentwurf schreiben' }).click();
    await expect(workshop.getByRole('status', { name: 'Gestaltungskraft' })).toContainText('1 laufendes Verfahren bindet');
    await page.keyboard.press('Escape');
    await expect(workshop).toHaveCount(0);
    // How the situation shapes behaviour is visible in the situation report.
    await page.getByText('Verhalten nach Lage', { exact: true }).click();
    await expect(page.getByRole('region', { name: 'Haushaltsdisziplin' })).toContainText('führt das Finanzministerium');
    await page.getByRole('button', { name: 'Nächste Runde' }).click();
    await expect(page.getByRole('complementary')).toContainText('Mai 2025');
    expect((await savedGame(page)).round.number).toBe(4);
  });

  await test.step('Reset and verify the old government stays cleared after reload', async () => {
    await page.getByRole('button', { name: 'Spiel zurücksetzen', exact: true }).click();
    await expect(page.getByRole('button', { name: 'SIMULATION STARTEN', exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('button', { name: 'SIMULATION STARTEN', exact: true })).toBeVisible();
    const reset = await savedGame(page);
    expect(reset.gameStarted).toBe(false);
    expect(reset.round.number).toBe(1);
    expect(reset.coalition).toBeNull();
    expect(reset.agreement).toBeNull();
    expect(reset.cabinet).toEqual([]);
    expect(reset.hand).toEqual([]);
    expect(reset.discardedActionIds).toEqual([]);
    expect(reset.events).toEqual([]);
  });

  // Only the stubbed goal translation, which the player asked for, went to the API.
  expect(unexpectedApiCalls).toEqual([]);
  expect(browserErrors).toEqual([]);
});

test('negotiation preparation enforces the budget and minimum ministry count', async ({ page }) => {
  await prepareNegotiations(page);
  const start = page.getByRole('button', { name: 'Verhandlungen starten' });
  const economicPolicy = page.getByRole('slider', { name: 'Wirtschaft, Arbeit & Finanzen', exact: true });
  await economicPolicy.focus();
  await economicPolicy.press('ArrowRight');
  await expect(economicPolicy).toHaveValue('70');
  // Five ministries by default; the mandate needs at least three.
  for (const ministry of ['Umwelt', 'Wohnen']) {
    await page.getByRole('button', { name: `${ministry} entfernen`, exact: true }).focus();
    await page.getByRole('button', { name: `${ministry} entfernen`, exact: true }).press('Enter');
  }
  await expect(start).toBeEnabled();
  await page.getByRole('button', { name: 'Verteidigung entfernen', exact: true }).click();
  await expect(start).toBeDisabled();
  await page.getByRole('button', { name: '+ Umwelt', exact: true }).click();
  await expect(start).toBeEnabled();
  await page.getByRole('textbox', { name: 'Übergeordnete Strategie' }).fill('Sozialen Fortschritt sichern.');
  await start.click();
  await page.getByRole('button', { name: 'Abbrechen', exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'Übergeordnete Strategie' })).toHaveValue('Sozialen Fortschritt sichern.');
  await expect(start).toBeEnabled();
  expect((await savedGame(page)).coalition).toBeNull();
});

test('a complete campaign preserves dilemmas and consequences and reaches the election review', async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  const requests: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.route('**/api/**', route => { requests.push(route.request().url()); return route.abort(); });
  await prepareNegotiations(page);
  await page.getByRole('button', { name: 'Verhandlungen starten' }).click();
  await page.getByRole('button', { name: /Simulation \(Schnell\)/ }).click();
  await page.getByRole('button', { name: 'Kabinett bilden' }).click({ timeout: 10_000 });
  const ministries = page.getByRole('group');
  await expect(ministries).toHaveCount(agreementFor(DEFAULT_MANDATE).spdMinistries.length);
  for (let i = 0; i < await ministries.count(); i++) {
    await ministries.nth(i).getByRole('button', { disabled: false }).first().click();
  }
  await page.getByRole('button', { name: 'Regierung vereidigen' }).click();
  await page.getByRole('button', { name: 'Vorschlag übernehmen: Die SPD wird bei der Wahl 2029 deutlich stärker.' }).click();
  await page.getByRole('button', { name: 'Vorschlag übernehmen: Die Koalition hält bis zur Wahl.' }).click();
  await page.getByRole('button', { name: 'Regierungsarbeit beginnen' }).click();
  await expect(page.getByRole('region', { name: 'Ihre Ziele' })).toBeVisible();

  await test.step('The contract unlocks a reform; an introduced reform stays in its procedure', async () => {
    await page.getByText(/Regierungsauftrag & Reformen/).click();
    // The default mandate leaves the Environment Ministry to the Union: the climate fund stays locked.
    await expect(page.getByRole('button', { name: 'Sozialer Klimafonds auf die Hand nehmen' })).toBeDisabled();
    await page.getByRole('button', { name: 'Bildungschancen-Gesetz auf die Hand nehmen' }).click();
    await page.getByRole('region', { name: 'Kartenhand' }).getByRole('button', { name: /^Bildungschancen-Gesetz / }).click();
    expect((await savedGame(page)).discardedActionIds).toContain('reform-education');
    await expect(page.getByRole('button', { name: 'Bildungschancen-Gesetz auf die Hand nehmen' })).toHaveCount(0);
  });

  await page.getByRole('button', { name: 'Nächste Runde' }).click();
  let state = await savedGame(page);
  expect(state.round.number).toBe(4);
  await expect(page.getByRole('button', { name: 'Nächste Runde' })).toBeDisabled();
  await expect(page.getByRole('button', { name: /Regierungsgeschäfte/ })).toBeDisabled();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Die ersten 100 Tage: Profil oder Kompromiss?' })).toBeVisible();
  expect((await savedGame(page)).campaign.pendingDilemma).toEqual(state.campaign.pendingDilemma);
  await page.screenshot({ path: testInfo.outputPath('dilemma.png'), fullPage: true, animations: 'disabled' });
  await page.getByRole('button', { name: 'Wählen: Mitgliederforen im ganzen Land starten', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Gesetzgebung' })).toContainText('Bildungschancen-Gesetz');
  // Spring 2025: no budget law yet, so the provisional budget applies until the coalition passes one.
  await expect(page.getByRole('region', { name: 'Haushalt und Konjunktur' })).toContainText('Vorläufige Haushaltsführung');
  await expect(page.getByRole('region', { name: 'Wer gewinnt, wer verliert' })).toContainText('pro Haushalt und Monat');
  // The ECB's policy sits next to the budget: one rate for the whole euro area.
  await expect(page.getByRole('region', { name: 'Geldpolitik der EZB' })).toContainText('Einlagesatz');
  const chosen = await savedGame(page);
  expect(chosen.world!.actors.jusos.memory.at(-1)).toMatchObject({ kind: 'consultation', from: 'SPD' });
  await page.reload();
  await expect(page.getByRole('region', { name: 'Gesetzgebung' })).toContainText('Bildungschancen-Gesetz');
  expect((await savedGame(page)).campaign).toEqual(chosen.campaign);
  expect((await savedGame(page)).world).toEqual(chosen.world);

  const labels: Record<ActionDeckId, string> = { government: 'Regierungsgeschäfte', party: 'Parteiinternes', media: 'Medien & Öffentlichkeit', economy: 'Wirtschaftspolitik' };
  // A cooperative strategy, chosen from the visible/saved game through real controls only.
  const prefer = ['agreement', 'build', 'retraining', 'network', 'retrofit', 'pact', 'training', 'investment', 'unity', 'record', 'competence', 'mediate', 'deliver', 'soften'];
  for (let turns = 0; turns < 60; turns++) {
    state = await savedGame(page);
    if (state.campaign.result) break;
    const pending = state.campaign.pendingDilemma;
    if (pending) {
      const options = dilemmaFor(pending, state.world)!.choices;
      const choice = options.find(option => prefer.includes(option.id)) ?? options[0];
      await page.getByRole('button', { name: `Wählen: ${choice.title}`, exact: true }).click();
      state = await savedGame(page);
    }
    const decks: ActionDeckId[] = state.memberApproval < 45 ? ['party', 'government', 'economy', 'media']
      : state.coalition!.stability < 45 ? ['economy', 'party', 'government', 'media']
      : ['economy', 'government', 'media', 'party'];
    // A cooperative government does not open a fight over the ECB's treaty mandate.
    const next = decks.map(deck => ({ deck, card: getAvailableCards(state, deck).filter(card => !card.id.startsWith('economy-ecb-'))[0] })).find(entry => entry.card?.execution.kind === 'immediate');
    if (next?.card) {
      await page.getByRole('button', { name: new RegExp(labels[next.deck]) }).click();
      await page.getByRole('region', { name: 'Kartenhand' }).getByRole('button', { name: new RegExp(`^${next.card.name} `) }).click();
    } else {
      await page.getByRole('button', { name: 'Nächste Runde' }).click();
    }
  }
  const ended = await savedGame(page);
  expect(ended.round).toEqual({ number: 56, month: 9, year: 2029 });
  expect(ended.campaign.result?.reason).toBe('election');
  expect(ended.campaign.decisions.length).toBeGreaterThan(12);
  expect(ended.campaign.decisions.some(decision => decision.dilemmaId.startsWith('initiative:'))).toBe(true);
  await expect(page.getByRole('heading', { name: 'Simuliertes Wahlergebnis' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Bilanz der Legislatur');
  expect(ended.campaign.result!.goals).toHaveLength(2);
  expect(ended.campaign.result!.goals[1].met).toBe(true);
  await expect(page.getByRole('region', { name: 'Bilanz Ihrer Ziele' })).toContainText('Die Koalition hält bis zur Wahl.');
  await expect(page.getByRole('region', { name: 'Veränderte Regeln' })).toContainText('Startchancen- und Bildungsprogramm');
  await expect(page.getByRole('region', { name: 'Gesetzgebungsbilanz' })).toContainText('Bildungschancen-Gesetz');
  // Every summer the finance ministry drafted a budget; the coalition passed them through Bundestag and Bundesrat.
  expect(ended.campaign.decisions.filter(decision => decision.dilemmaId === 'budget-draft').length).toBeGreaterThanOrEqual(4);
  expect(ended.world!.institutions.budget_law.parameters.enactedForYear).toBeGreaterThanOrEqual(2029);
  await expect(page.getByRole('region', { name: 'Haushalt und Wirtschaft' })).toContainText('Schulden des Bundes');
  await expect(page.getByRole('region', { name: 'Haushalt und Wirtschaft' })).toContainText('Wer gewonnen, wer verloren hat');
  await expect(page.getByRole('region', { name: 'Haushalt und Wirtschaft' })).toContainText('Einlagesatz der EZB');
  // Interest groups campaigned for and against bills along the way.
  expect(ended.world!.proposals!.some(proposal => (proposal.campaigns?.length ?? 0) > 0)).toBe(true);
  expect(ended.world!.proposals!.filter(proposal => proposal.status === 'enacted').length).toBeGreaterThan(5);
  await expect(page.getByRole('button', { name: 'Nächste Runde' })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Simuliertes Wahlergebnis' })).toBeVisible();
  expect((await savedGame(page)).campaign.result).toEqual(ended.campaign.result);
  await page.screenshot({ path: testInfo.outputPath('campaign-finale.png'), fullPage: true, animations: 'disabled' });
  await page.getByRole('button', { name: 'Neue Kampagne starten' }).click();
  await expect(page.getByRole('button', { name: 'SIMULATION STARTEN' })).toBeVisible();
  expect((await savedGame(page)).campaign.result).toBeNull();
  expect(errors).toEqual([]);
  expect(requests).toEqual([]);
});
