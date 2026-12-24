import { expect, test, type Page } from '@playwright/test';
import type { GameState } from '../lib/types/game-state';
import { dilemmaFor } from '../lib/game-data/campaign-events';
import { getAvailableCards } from '../lib/game-engine/action-availability';
import type { ActionDeckId } from '../lib/game-data/action-cards';
import type { NegotiationPrepData } from '../lib/types/negotiation';
import { negotiationContext, runDelegation } from '../lib/game-engine/negotiation';
import { DEFAULT_MANDATE } from '../lib/game-data/scenario-2025/negotiation';
import { draftProposal } from '../lib/game-engine/world/legislation';
import { draftCrossings } from '../lib/game-engine/game-master';

// A fixed seed makes the world (shocks, initiatives) reproducible in every run.
const SEED = 42;

// Read the browser's actual saved game; never seed state or bypass the UI flow.
/**
 * The world without what the Game Master answered in the background: it is
 * asked when a month opens and after the player's moves, so its logged
 * answers can land between a move and the next look at the save.
 */
function withoutGameMaster(world: GameState['world']) {
  return world && { ...world, log: world.log.filter(entry => entry.kind !== 'persons' && entry.kind !== 'judgement') };
}
const lastInput = (state: GameState) => withoutGameMaster(state.world)!.log.at(-1);

/** The full menu of actions waits behind one line on the Lage (audit, December 15): open it when it is folded. */
async function openActions(page: Page) {
  const open = page.getByRole('button', { name: /^Alle \d+ Aktionen ansehen$/ });
  if (await open.count()) await open.click();
}

async function savedGame(page: Page): Promise<GameState> {
  return page.evaluate(() => {
    const saved = localStorage.getItem('political-sandbox-v5');
    if (!saved) throw new Error('The game has not been saved.');
    // Zustand wraps the persisted store in { state, version }; the store itself
    // contains the canonical game under its own `state` property.
    return JSON.parse(saved).state.state;
  });
}

/**
 * With a Game Master available, the game asks it in the background at the start
 * of every month which persons act (its answer is logged when it arrives). A
 * test that compares saved games waits for that answer, or it races with it.
 */
async function personsAnswered(page: Page) {
  await expect.poll(async () => {
    const world = (await savedGame(page)).world!;
    return world.log.some(entry => entry.kind === 'persons' && entry.round === world.meta.round);
  }, { message: "the Game Master's background answer for this month" }).toBe(true);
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
  await page.getByRole('button', { name: 'Als SPD beginnen' }).click();
  // Election night in scenes: the countdown, the result, the seats, the Länder, the call that opens the talks.
  await expect(page.getByRole('heading', { level: 1, name: 'Noch zehn Sekunden.' })).toBeVisible();
  await page.getByRole('button', { name: 'Zu den Zahlen' }).click();
  await expect(page.getByRole('heading', { level: 1, name: '16,4 Prozent.' })).toBeVisible();
  await page.getByRole('button', { name: 'Sitze zeigen' }).click();
  await expect(page.getByRole('region', { name: 'Rechnerische Mehrheiten' })).toContainText('Union + SPD328Mehrheit');
  await page.getByRole('button', { name: 'Das Land zeigen' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Ein Land, vier Farben.' })).toBeVisible();
  await page.getByRole('button', { name: 'Zum Telefon' }).click();
  await page.getByRole('button', { name: 'Rangehen' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Er will schnell sondieren.' })).toBeVisible();
  await page.getByRole('button', { name: 'Weiter zur Einladung' }).click();
  // The morning after: the Union's invitation and the delegation's mandate on one screen (December 16).
  await expect(page.getByRole('heading', { level: 1, name: 'Die Union lädt ein' })).toBeVisible();
  await expect(page.getByText(/die einzige Mehrheit ohne die AfD/)).toBeVisible();
}

/** The detail level, from the settings (a new player starts simple; the welcome dialog that asked is gone). */
async function chooseLevel(page: Page, level: 'Einfach' | 'Fortgeschritten' | 'Experte') {
  await page.getByRole('button', { name: 'Einstellungen' }).first().click();
  await page.getByRole('radiogroup', { name: 'Detailstufe' }).first().getByRole('radio', { name: level }).click();
  await page.getByRole('button', { name: 'Einstellungen' }).first().click();
}

test('quick coalition, cabinet, action effects, save reload and reset', async ({ page }, testInfo) => {
  // The whole opening, a month of play, saving, reloading and resetting: longer than the default minute.
  test.setTimeout(120_000);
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
  // The Game Master is stubbed for the whole game: a model is "available", answers come exactly as the API route returns them.
  const gmRequests: { task: string; crossings?: { actor: string; line: string }[] }[] = [];
  // The rate the stubbed GM proposes.
  const gmRate = 0.5;
  await page.route('**/api/game-master', async route => {
    if (route.request().method() === 'GET') return route.fulfill({ json: { available: true } });
    const body = route.request().postDataJSON();
    gmRequests.push(body);
    if (body.task === 'interpret') {
      expect(body.vocabulary.rules.some((rule: { ref: string }) => rule.ref === 'rule:wealth_tax.ratePct')).toBe(true);
      return route.fulfill({ json: {
        ok: true,
        reading: {
          summary: 'Du willst große Vermögen wieder besteuern.', level: 'Zustimmungsgesetz', anchors: ['Art. 106 Abs. 2 Nr. 1 GG'],
          moves: [{ kind: 'bill', label: 'Erster Schritt', rationale: 'Ein niedriger Satz mit hohem Freibetrag.', changes: [{ institution: 'wealth_tax', parameter: 'ratePct', value: gmRate }] }],
          gaps: ['Eine einmalige Vermögensabgabe kennt die Welt noch nicht.'], note: '',
        },
        provenance: { model: 'stub', hash: '0000aaaa', raw: '{}' },
      } });
    }
    if (body.task === 'narrate') {
      // The chief of staff on election night: text only, the world never reads it.
      return route.fulfill({ json: { ok: true, narration: { aside: 'Wir sind gebraucht. Das ist mehr, als das Ergebnis verspricht.', headlines: [], dropped: [] }, provenance: { model: 'stub', hash: '0000dddd', raw: '{}' } } });
    }
    if (body.task === 'persons') {
      // The Union's figures speak against a wealth tax when it is on the table; otherwise nobody acts (the model's choice).
      const against = (body.persons as { id: string; party: string; options: { ref: string; label: string }[] }[])
        .filter(person => person.party === 'CDU/CSU')
        .flatMap(person => person.options.filter(option => /^statement:.*:against$/.test(option.ref) && option.label.includes('Vermögensteuer')).map(option => ({ person: person.id, ref: option.ref })))[0];
      return route.fulfill({ json: {
        ok: true, choices: against ? [{ ...against, reason: 'Eine Substanzsteuer trifft den Mittelstand.' }] : [], convictions: {},
        provenance: { model: 'stub', hash: '0000cccc', raw: '{}' },
      } });
    }
    return route.fulfill({ json: { ok: true, judgements: body.crossings.map((crossing: { actor: string; line: string }) => ({ actor: crossing.actor, line: crossing.line, factor: 0.25, reason: 'Als befristete Abgabe kann die Union zustimmen.' })), provenance: { model: 'stub', hash: '0000bbbb', raw: '{}' } } });
  });

  await test.step('Set a mandate and choose the recommended simulation', async () => {
    await prepareNegotiations(page);
    // The mandate opens with the delegation's proposal (owner's ballot c06); two decisions are one tap away, the rest after that.
    await expect(page.getByRole('heading', { name: /^Wir bestehen auf dem Ressort Finanzen/ })).toBeVisible();
    await expect(page.getByRole('radiogroup', { name: 'Das Ressort, auf das du bestehst' }).getByRole('radio', { name: 'Finanzen' })).toHaveAttribute('aria-checked', 'true');
    await page.getByRole('button', { name: 'Mandat im Detail anpassen' }).click();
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
    // Who talks is the button itself: no dialog between the mandate and the talks.
    await expect(page.getByRole('button', { name: 'Selbst verhandeln' })).toBeVisible();
    await page.getByRole('button', { name: 'Delegation schicken' }).click();
    await expect(page.getByText(/Eröffnungsangebot der SPD-Delegation/)).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Koalitionsvertrag unterzeichnet' })).toBeVisible({ timeout: 10_000 });
    // The declared ministry is respected by the partner.
    await expect(page.getByText('Finanzen', { exact: true })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Startbedingungen' }).getByRole('group', { name: 'Mitgliedervotum' })).toContainText('% Ja');
  });

  const negotiated = agreementFor(E2E_MANDATE);
  await test.step('Form the team: one choice by hand, the rest suggested', async () => {
    // The contract shows the leadership's team, ready to swear in; changing it is the second way.
    await expect(page.getByRole('region', { name: 'Dein Team' }).getByRole('listitem')).toHaveCount(negotiated.spdMinistries.length + 3);
    await page.getByRole('button', { name: 'Team ändern' }).click();
    const swearIn = page.getByRole('button', { name: 'Regierung vereidigen' });
    // The leadership's suggestion fills every office; the player changes what they want.
    await expect(swearIn).toBeEnabled();
    // The SPD's ministries plus the parliamentary group and the general secretary.
    await expect(page.getByRole('group')).toHaveCount(negotiated.spdMinistries.length + 3);
    // Drag and drop: a person from the bench onto an office (the pointer moves past the activation distance first).
    await page.evaluate(() => window.scrollTo(0, 0));
    const pistorius = await page.getByRole('button', { name: /^Torsten Becker verschieben/ }).boundingBox();
    const finance = await page.getByRole('group', { name: 'Finanzen' }).boundingBox();
    await page.mouse.move(pistorius!.x + 30, pistorius!.y + 20);
    await page.mouse.down();
    await page.mouse.move(pistorius!.x + 50, pistorius!.y + 30, { steps: 5 });
    await page.mouse.move(finance!.x + finance!.width / 2, finance!.y + finance!.height / 2, { steps: 20 });
    // While carried, every office says how well the person would fit it.
    await expect(page.getByText(/^passt/).first()).toBeVisible();
    await page.mouse.up();
    await expect(page.getByLabel('Besetzung: Ministerium Finanzen')).toHaveValue('spd-becker');
    await page.getByLabel('Besetzung: Ministerium Finanzen').selectOption('spd-lorenz');
    await expect(page.getByRole('group', { name: 'Finanzen' })).toContainText('Stefan Lorenz');
    await expect(page.getByRole('group', { name: 'Finanzen' })).toContainText('Verhandlung');
    await page.getByRole('button', { name: 'Team vorschlagen' }).click();
    await expect(page.getByLabel('Besetzung: Ministerium Finanzen')).toHaveValue('spd-lorenz');
    await expect(page.getByLabel('Besetzung: Fraktionsvorsitz')).not.toHaveValue('spd-lorenz');
    await expect(swearIn).toBeEnabled();
    await swearIn.click();
  });

  await test.step('Set own goals: one translated from free text, one suggestion', async () => {
    await expect(page.getByRole('heading', { name: 'Deine Ziele bis zur Wahl 2029' })).toBeVisible();
    const begin = page.getByRole('button', { name: 'Regierungsarbeit beginnen' });
    // The first suggestion is taken already, said beside the start (December 23): one tap to the first month.
    await expect(begin).toBeEnabled();
    await expect(page.getByText('Dein Ziel: Die SPD wird bei der Wahl 2029 deutlich stärker.')).toBeVisible();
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
    // A problem's pressure is set on the Lagebild's scale from 0 to 100; the world keeps it as a share.
    await proposal.getByLabel(/Zielwert: Druck bei/).fill('55');
    await proposal.getByRole('button', { name: 'Ziel übernehmen' }).click();
    await page.getByRole('button', { name: 'Vorschlag übernehmen: Die Koalition hält bis zur Wahl.' }).click();
    await expect(begin).toBeEnabled();
    await begin.click();
    // The first month opens on Lage itself: no welcome dialog, no tour, no step-by-step card (owner, December 16).
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByText('Dein Einstieg')).toHaveCount(0);
    // The level is a setting; this test plays at the advanced one.
    await chooseLevel(page, 'Fortgeschritten');
    // The month opens with its briefing: the situation, what is on the desk, the player's goals.
    const briefing = page.getByRole('region', { name: 'Lagevortrag' });
    await expect(briefing).toContainText('Die ersten 100 Tage');
    await expect(briefing.getByRole('heading', { level: 2 })).toHaveText('März 2025');
    await expect(briefing).toContainText('Wohnen muss wieder bezahlbar werden');
    await expect(briefing.getByRole('list', { name: 'Auf dem Tisch' })).toContainText('Kein Haushalt für 2025');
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
  expect(government.cabinet.find(member => member.ministry === 'Finanzen')?.politicianId).toBe('spd-lorenz');
  // The team is part of the world: the chosen minister holds the office, the party's offices are filled.
  expect(government.world!.people!.offices['minister:Finanzen'].holder).toBe('spd-lorenz');
  expect(government.world!.people!.offices.group_leader.holder).toBeTruthy();
  expect(government.world!.people!.offices.general_secretary.holder).toBeTruthy();

  expect(government.world!.goals).toEqual([
    // Taken already when the goals screen opened (December 23).
    expect.objectContaining({ text: 'Die SPD wird bei der Wahl 2029 deutlich stärker.', source: 'suggestion' }),
    expect.objectContaining({ text: 'Wohnen muss wieder bezahlbar werden', source: 'model', interpretation: { model: 'stub', raw: expect.any(String) },
      conditions: [{ measure: { kind: 'variable', variable: 'problem.housing' }, op: '<=', target: 0.55 }] }),
    expect.objectContaining({ text: 'Die Koalition hält bis zur Wahl.', source: 'suggestion' }),
  ]);
  expect(government.world?.meta.seed).toBe(SEED);
  expect(government.world?.meta.round).toBe(2);

  await test.step('Play a card from the menu, end the month, read its report: the procedure decides, the world computes the consequences', async () => {
    // The advisers suggest moves with reasons and a forecast, computed in a Web Worker (the screen's thread stays free).
    await expect(page.getByRole('listitem', { name: /^Empfehlung: / }).first()).toBeVisible();
    // (The bundler starts it from a blob URL; the game starts no other worker.)
    expect(page.workers()).toHaveLength(1);
    expect(await page.workers()[0].evaluate(() => typeof self.onmessage)).toBe('function');
    await openActions(page);
    const action = page.getByRole('listitem', { name: 'Aktion: Mindestlohn-Paket einbringen' });
    await expect(action).toContainText('Einspruchsgesetz');
    await action.getByRole('button', { name: 'Prognose für Mindestlohn-Paket einbringen' }).click();
    await expect(action).toContainText('Beraterprognose');
    await action.getByRole('button', { name: 'Mindestlohn-Paket einbringen spielen' }).click();
    await expect(page.getByRole('status', { name: 'Gespielt' })).toContainText('Mindestlohn-Paket vorgelegt');
    // The card's bill under another title is said in the card's note, with whether it carries (month walk, December 23).
    await expect(page.getByRole('status', { name: 'Gespielt' })).toContainText(/Nach heutigem Stand (trägt die Mehrheit durch alle Stufen\. Beschluss frühestens im \S+ \d{4}\.|scheitert der Entwurf im )/);
    await expect(page.getByRole('status', { name: 'Eingebracht' })).toHaveCount(0);
    // Playing the card does not end the month: the player ends it when ready.
    const playedState = await savedGame(page);
    expect(playedState.round.number).toBe(2);
    expect(playedState.actionPlayed).toBe(true);
    // Other parties table their own motions too: find the player's bill by its title.
    expect(playedState.world!.proposals!.find(proposal => proposal.title === 'Gesetz zur Erhöhung des Mindestlohns')!.record).toEqual([]);
    await page.getByRole('banner').getByRole('button', { name: 'Monat beenden' }).click();
    const report = page.getByRole('dialog', { name: 'Monatsbilanz März 2025' });
    await expect(report.getByRole('region', { name: 'Gesetzgebung' })).toContainText('Gesetz zur Erhöhung des Mindestlohns');
    await expect(report.getByRole('region', { name: 'Deine Ziele' })).toContainText('Wohnen muss wieder bezahlbar werden');
    await report.getByRole('button', { name: 'Weiter in den April 2025' }).click();
    await expect(report).toHaveCount(0);
    await expect(page.getByRole('banner')).toContainText('April 2025');
    await openActions(page);
    await expect(page.getByRole('button', { name: 'Mindestlohn-Paket einbringen: gesperrt' })).toBeDisabled();
    const afterAction = await savedGame(page);
    expect(afterAction.round.number).toBe(3);
    // A bill, not a decree: the coalition committee has decided its first stage, nothing is enacted yet.
    const bill = afterAction.world!.proposals!.find(proposal => proposal.author === 'SPD')!;
    expect(bill).toMatchObject({ title: 'Gesetz zur Erhöhung des Mindestlohns', author: 'SPD', procedure: 'federal_law' });
    expect(bill.record[0]).toMatchObject({ kind: 'coalition' });
    expect(afterAction.world!.institutions.minimum_wage.parameters.hourlyEur).toBe(government.world!.institutions.minimum_wage.parameters.hourlyEur);
    // The cockpit's areas: legislation, why, the situation; the month stays one click away.
    await page.getByRole('tab', { name: 'Vorhaben' }).click();
    await expect(page.getByRole('region', { name: 'Gesetzgebung' })).toContainText('Gesetz zur Erhöhung des Mindestlohns');
    expect(afterAction.discardedActionIds).toEqual(['gov-minimum-wage']);
    const played = afterAction.events.find(event => event.sourceActionId === 'gov-minimum-wage');
    expect(played).toMatchObject({ round: 2 });
    expect(played?.facts?.join(' ')).toContain('Vorschlag (Einspruchsgesetz): Gesetzlicher Mindestlohn: Mindestlohn etwas höher \u2060(12,82 → 13,82 €/h)\u2060');
    expect(afterAction.pollHistory).toHaveLength(3);
    expect(afterAction.pollHistory[2].results).toEqual(afterAction.polls);
    expect(afterAction.publicApproval).toBe(Math.round(afterAction.world!.variables['gov.approval']));
    await page.getByRole('tab', { name: 'Analyse' }).click();
    await page.getByRole('tab', { name: 'Warum?' }).click();
    await expect(page.getByRole('region', { name: 'Warum hat sich das verändert?' })).toContainText('Im März 2025');
    await page.getByRole('tab', { name: 'Lagebild' }).click();
    await expect(page.getByRole('region', { name: 'Lagebild' })).toContainText('Drängendste Themen');
    await page.getByRole('tab', { name: 'Lage', exact: true }).click();
    await openActions(page);
    await expect(page.getByRole('listitem', { name: 'Aktion: Infrastruktur-Kompromiss schließen' })).toBeVisible();
  });

  await test.step('Reload the full save and open the poll history', async () => {
    const beforeReload = await savedGame(page);
    await page.reload();
    await expect(page.getByRole('region', { name: 'Lagevortrag' })).toContainText('Die ersten 100 Tage');
    // The chosen level is kept.
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(await savedGame(page)).toEqual(beforeReload);
    await openActions(page);
    await expect(page.getByRole('listitem', { name: 'Aktion: Infrastruktur-Kompromiss schließen' })).toBeVisible();
    await page.getByRole('tab', { name: 'Analyse' }).click();
    await page.getByRole('tab', { name: 'Chronik' }).click();
    await expect(page.getByRole('heading', { name: 'Mindestlohn-Paket vorgelegt' })).toBeVisible();
    // The player's poll in the Lage header explains itself and opens the history of all parties.
    await page.getByRole('tab', { name: 'Lage', exact: true }).click();
    await page.getByRole('main').getByRole('button', { name: /SPD in Umfragen/ }).first().click();
    await page.getByRole('button', { name: 'Verlauf aller Parteien' }).click();
    await expect(page.getByRole('dialog', { name: 'Umfragetrends' })).toBeVisible();
    await page.keyboard.press('Escape');
    await page.screenshot({ path: testInfo.outputPath('dashboard.png'), fullPage: true });
  });

  await test.step('Cancel a module without consuming a card or a round', async () => {
    await page.getByRole('tab', { name: 'Lage', exact: true }).click();
    await openActions(page);
    await page.getByRole('tab', { name: /Medien & Öffentlichkeit/ }).click();
    const beforeModule = await savedGame(page);
    await page.getByRole('button', { name: 'Pressemitteilung veröffentlichen spielen' }).click();
    await expect(page.getByRole('dialog', { name: 'Press Office / Pressestelle' })).toBeVisible();
    await page.getByRole('button', { name: 'Abbrechen', exact: true }).click();
    expect(await savedGame(page)).toEqual(beforeModule);
  });

  await test.step('Put the team to work between the cards: an appearance and a reshuffle', async () => {
    const before = await savedGame(page);
    const secretaryId = before.world!.people!.offices.general_secretary.holder!;
    const secretary = before.world!.people!.persons[secretaryId].name;
    const moves = page.getByRole('region', { name: 'Aufträge an dein Team' });
    // Lage shows one proposal from the team; every other assignment is one tap away (concept art board 2, December 16).
    await page.getByRole('region', { name: 'Vorschlag deines Teams' }).getByRole('button', { name: /Aufträge vergeben/ }).click();
    const dialog = page.getByRole('dialog', { name: 'Auftrag an dein Team' });
    await dialog.getByLabel('Person').selectOption(secretaryId);
    await dialog.getByLabel('Fernsehinterview', { exact: true }).check();
    await expect(dialog.getByRole('region', { name: 'Vorschau des Auftrags' })).toContainText('Wirkung');
    // Television has one door (screen audit 2): the team's interview is the Presse slot's studio, where the player answers.
    await dialog.getByRole('button', { name: 'Ins Studio' }).click();
    const studio = page.getByRole('dialog', { name: `Klartext um zehn: Interview mit ${secretary}` });
    await expect(studio).toBeVisible();
    for (let question = 0; question < 5 && await studio.getByRole('region', { name: 'Frage' }).count(); question++) {
      await studio.getByRole('region', { name: 'Frage' }).getByRole('button').first().click();
    }
    await studio.getByRole('button', { name: 'Abschließen' }).click();
    await expect(studio).toHaveCount(0);
    const worked = await savedGame(page);
    expect(worked.world!.people!.assignments).toEqual([expect.objectContaining({ person: secretaryId, task: expect.objectContaining({ kind: 'appearance', answers: expect.any(Array) }) })]);
    expect(lastInput(worked)).toMatchObject({ kind: 'assignment', person: secretaryId });
    await page.getByRole('tab', { name: 'Lage' }).click();
    await expect(moves.getByRole('list', { name: 'Aufträge dieses Monats' })).toContainText(`${secretary}: Interview zu`);

    // The team screen (concept art round 5): pick a person from the reserve, choose a role, read the consequences, reshuffle.
    await page.getByRole('tab', { name: 'Team' }).click();
    const fullReserve = page.getByRole('button', { name: /^Ganze Reserve/ });
    if (await fullReserve.count()) await fullReserve.click();
    await page.locator('[data-person-id="talent-hartwig"]').click();
    const hartwig = page.getByRole('region', { name: 'Person: Lena Hartwig' });
    await hartwig.getByRole('button', { name: /Rolle wählen/ }).click();
    await page.getByRole('button', { name: /Generalsekretariat/ }).first().click();
    await expect(page.getByRole('list', { name: 'Folgen' })).toContainText(secretary);
    await page.getByRole('button', { name: 'Umbesetzen' }).click();
    await expect(page.getByRole('region', { name: 'Person: Lena Hartwig' })).toBeVisible();
    const reshuffled = await savedGame(page);
    expect(reshuffled.world!.people!.offices.general_secretary.holder).toBe('talent-hartwig');
    expect(lastInput(reshuffled)).toMatchObject({ kind: 'appointment', office: 'general_secretary', person: 'talent-hartwig', from: secretaryId });
  });

  await test.step('Draft a bill in the workshop: set an instrument, read the preview, introduce it', async () => {
    await page.getByRole('tab', { name: 'Lage', exact: true }).click();
    await page.getByRole('button', { name: 'Gesetzentwurf schreiben' }).click();
    const workshop = page.getByRole('dialog', { name: 'Gesetzeswerkstatt' });
    await workshop.getByLabel('Regel hinzufügen').selectOption('rail_investment');
    await workshop.getByRole('button', { name: 'Hinzufügen' }).click();
    await workshop.getByLabel('Schieneninvestitionen: Zusätzliche Mittel (genauer Wert)').fill('3');
    const preview = workshop.getByRole('region', { name: 'Vorschau des Entwurfs' });
    await expect(preview).toContainText('Einspruchsgesetz');
    await expect(preview).toContainText('Bund:');
    await workshop.getByRole('button', { name: 'Gesetzentwurf einbringen' }).click();
    await expect(workshop).toHaveCount(0);
    // A bill does not use the month: it binds part of the government's capacity until it is decided.
    const drafted = await savedGame(page);
    expect(drafted.round.number).toBe(3);
    expect(drafted.world!.proposals!.at(-1)).toMatchObject({ title: 'Gesetz zur Änderung: Schieneninvestitionen', author: 'SPD', procedure: 'federal_law' });
    // The bill is confirmed where the player acted; the legislation area lists it.
    await expect(page.getByRole('status', { name: 'Eingebracht' })).toContainText('Eingebracht: Gesetz zur Änderung: Schieneninvestitionen');
    await page.getByRole('tab', { name: 'Vorhaben' }).click();
    await expect(page.getByRole('region', { name: 'Gesetzgebung' })).toContainText('Gesetz zur Änderung: Schieneninvestitionen');
    await page.getByRole('tab', { name: 'Lage', exact: true }).click();
    await page.getByRole('button', { name: 'Gesetzentwurf schreiben' }).click();
    await expect(workshop.getByRole('status', { name: 'Gestaltungskraft' })).toContainText('1 laufendes Verfahren bindet');
    await page.keyboard.press('Escape');
    await expect(workshop).toHaveCount(0);
    // How the situation shapes behaviour is visible in the situation report.
    await page.getByRole('tab', { name: 'Analyse' }).click();
    await page.getByRole('tab', { name: 'Lagebild' }).click();
    await page.getByText('Verhalten nach Lage', { exact: true }).click();
    await expect(page.getByRole('region', { name: 'Haushaltsdisziplin' })).toContainText('führt das Finanzministerium');
    // The simple level keeps the decisions and hides the model's machinery; the world is unchanged. The level lives in the settings (gear).
    await page.getByRole('button', { name: 'Einstellungen' }).click();
    await page.getByRole('radiogroup', { name: 'Detailstufe' }).getByRole('radio', { name: 'Einfach' }).click();
    await page.getByRole('tab', { name: 'Analyse' }).click();
    await expect(page.getByText('Verhalten nach Lage', { exact: true })).toHaveCount(0);
    expect(withoutGameMaster((await savedGame(page)).world)).toEqual(withoutGameMaster(drafted.world));
    // An expert sets a model value; it is logged like an assumption.
    await page.getByRole('button', { name: 'Einstellungen' }).click();
    await page.getByRole('radiogroup', { name: 'Detailstufe' }).getByRole('radio', { name: 'Experte' }).click();
    await page.getByRole('tab', { name: 'Spiel', exact: true }).click();
    const values = page.getByRole('region', { name: 'Modellwerte' });
    await values.getByRole('searchbox').fill('Faktor Krise');
    const firmness = values.getByLabel('Rote Linien: Faktor Krise (genauer Wert)');
    await firmness.fill('0.4');
    await firmness.press('Enter');
    await expect(values.getByRole('status', { name: 'Eigene Werte' })).toContainText('Rote Linien: Faktor Krise 0,6 → 0,4');
    const tuned = await savedGame(page);
    expect(tuned.world!.settings).toEqual({ 'situation.crisisFirmness': 0.4 });
    expect(lastInput(tuned)).toMatchObject({ kind: 'setting', setting: 'situation.crisisFirmness', value: 0.4, from: 0.6 });
    await page.getByRole('radiogroup', { name: 'Detailstufe' }).getByRole('radio', { name: 'Fortgeschritten' }).click();
    await page.getByRole('banner').getByRole('button', { name: 'Monat beenden' }).click();
    await page.getByRole('dialog', { name: /^Monatsbilanz / }).getByRole('button', { name: /^Weiter in den / }).click();
    await expect(page.getByRole('banner')).toContainText('Mai 2025');
    expect((await savedGame(page)).round.number).toBe(4);
  });

  await test.step('Ask the Game Master: an idea becomes routes the world previews; red lines are judged before the month ends', async () => {
    // A decision waits this month; the player chooses a course first.
    await page.getByRole('button', { name: 'Wählen: Einen gemeinsamen Fahrplan vereinbaren' }).click();
    // In this world the Union would reject a wealth tax even if its line were soft: a judgement cannot change the
    // decision, but the GM still judges how firm the line is (owner: "öfter fragen").
    const now = (await savedGame(page)).world!;
    const crossings = draftCrossings(now, draftProposal(now, 'SPD', [{ kind: 'set_parameter', institution: 'wealth_tax', parameter: 'ratePct', value: gmRate }], 'Entwurf')!);
    expect(crossings.find(crossing => crossing.actor === 'CDU')).toMatchObject({ softVote: 'no', matters: false });
    const before = gmRequests.length;
    // On Lage the Büroleiterin waits behind one „Eigener Zug“ line (concept art board 2, December 16).
    await page.getByRole('button', { name: /^Eigener Zug Sag deiner Büroleiterin/ }).click();
    const gm = page.getByRole('region', { name: 'Deine Büroleiterin' });
    await gm.getByLabel('Ich möchte …').fill('die Vermögensteuer wieder einführen');
    await gm.getByRole('button', { name: 'Übersetzen' }).click();
    const reading = gm.getByRole('article', { name: 'Lesart deiner Büroleiterin' });
    await expect(reading).toContainText('Du willst große Vermögen wieder besteuern.');
    await expect(reading).toContainText('Was diese Welt noch nicht kennt');
    const route = reading.getByRole('listitem', { name: /Vorschlag 1: Gesetz zur Änderung: Vermögensteuer/ });
    await expect(route).toContainText('Zustimmungsgesetz');
    await expect(route).toContainText(/CDU\/CSU: rote Linie „Keine Wiedereinführung der Vermögensteuer“/);
    await expect(route).toContainText('würde die Abstimmung nach heutigem Stand nicht kippen; sie zeigt aber, wie fest die Linie hier ist');
    await expect(route.getByRole('button', { name: 'Game Master einschätzen lassen' })).toBeVisible();
    await route.getByRole('button', { name: 'Einbringen' }).click();
    await expect(route).toContainText('Eingebracht');
    const asked = await savedGame(page);
    const intent = asked.world!.log.find(entry => entry.kind === 'intent');
    expect(intent).toMatchObject({ text: 'Ich möchte die Vermögensteuer wieder einführen', model: 'stub', hash: '0000aaaa' });
    expect(asked.world!.proposals!.at(-1)).toMatchObject({ title: 'Gesetz zur Änderung: Vermögensteuer', intent: { id: intent!.id, text: 'Ich möchte die Vermögensteuer wieder einführen' } });
    // Ending the month asks the GM about the Union's line first; even judged soft, the Union says no – the model decides.
    await page.getByRole('banner').getByRole('button', { name: 'Monat beenden' }).click();
    const report = page.getByRole('dialog', { name: /^Monatsbilanz / });
    const laws = report.getByRole('region', { name: 'Gesetzgebung' });
    await expect(laws).toContainText('Gescheitert im Koalitionsausschuss: Gesetz zur Änderung: Vermögensteuer');
    await expect(laws).toContainText('Game Master zu CDU/CSU: „Keine Wiedereinführung der Vermögensteuer“');
    await expect(laws).toContainText('den Game Master nach einem Weg fragen');
    // The Union's voice against the bill was the Game Master's choice; the world computed what followed.
    const persons = report.getByRole('region', { name: 'Personen' });
    await expect(persons).toContainText(/stellt sich gegen „Gesetz zur Änderung: Vermögensteuer“/);
    await expect(persons).toContainText('Gespielt vom Game Master');
    await report.getByRole('button', { name: /^Weiter in den / }).click();
    // After the month the Game Master also narrates it (text only): the chief of staff speaks in the month.
    // The new month's background question (persons) is awaited, so the count does not race with it.
    await personsAnswered(page);
    expect(gmRequests.slice(before).map(entry => entry.task).sort()).toEqual(['interpret', 'judge', 'narrate', 'persons', 'persons']);
    await expect(page.getByText('Wir sind gebraucht. Das ist mehr, als das Ergebnis verspricht.')).toBeVisible();
    expect(gmRequests.slice(before).find(entry => entry.task === 'judge')!.crossings).toEqual([expect.objectContaining({ actor: 'CDU', line: 'Keine Wiedereinführung der Vermögensteuer' })]);
    const decided = await savedGame(page);
    const bill = decided.world!.proposals!.find(proposal => proposal.intent)!;
    // Other parties' motions may have been judged in earlier months; this bill was judged once.
    expect(decided.world!.log.filter(entry => entry.kind === 'judgement' && entry.proposal === bill.id)).toEqual([expect.objectContaining({ model: 'stub', hash: '0000bbbb' })]);
    expect(bill).toMatchObject({ status: 'failed' });
    expect(bill.voices).toEqual([expect.objectContaining({ actor: 'CDU', stance: 'against' })]);
    expect(decided.world!.log.filter(entry => entry.kind === 'persons').at(-1)).toMatchObject({ model: 'stub', hash: '0000cccc' });
    expect(bill.record[0].votes!.byActor.CDU.reason).toContain('Einschätzung des Game Masters ×0,25');
    // The idea and what the world could not represent stay in the history.
    await expect(gm.getByText(/Frühere Ideen \(1\) · 1 Lücke der Welt vermerkt/)).toBeVisible();
  });

  await test.step('Leave for the start page: the game in play is cleared, the library keeps it to continue (October 28)', async () => {
    await personsAnswered(page);
    const playing = await savedGame(page);
    await page.getByRole('button', { name: 'Zur Startseite', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Als SPD beginnen' })).toBeVisible();
    const library = page.getByRole('region', { name: 'Weiterspielen' });
    await expect(library).toContainText('SPD · Spiel vom');
    await page.reload();
    await expect(page.getByRole('button', { name: 'Als SPD beginnen' })).toBeVisible();
    const reset = await savedGame(page);
    expect(reset.gameStarted).toBe(false);
    expect(reset.round.number).toBe(1);
    expect(reset.coalition).toBeNull();
    expect(reset.agreement).toBeNull();
    expect(reset.cabinet).toEqual([]);
    expect(reset.hand).toEqual([]);
    expect(reset.discardedActionIds).toEqual([]);
    expect(reset.events).toEqual([]);
    // Continue: the same game, at the same month, with its world.
    await page.getByRole('region', { name: 'Weiterspielen' }).getByRole('button', { name: /^Weiterspielen: / }).click();
    await expect(page.getByRole('heading', { name: 'Wo du stehst' })).toBeVisible();
    await page.getByRole('button', { name: 'Weiterspielen', exact: true }).click();
    const resumed = await savedGame(page);
    expect(resumed.gameId).toBe(playing.gameId);
    expect(resumed.round.number).toBe(playing.round.number);
    expect(resumed.world!.log.length, JSON.stringify(resumed.world!.log.slice(playing.world!.log.length))).toBe(playing.world!.log.length);
  });

  // Only the stubbed goal translation and Game Master, which the player used, went to the API.
  expect(unexpectedApiCalls).toEqual([]);
  expect(browserErrors).toEqual([]);
});

test('negotiation preparation enforces the budget and minimum ministry count', async ({ page }) => {
  await prepareNegotiations(page);
  await page.getByRole('button', { name: 'Mandat im Detail anpassen' }).click();
  const start = page.getByRole('button', { name: 'Delegation schicken' });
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
  // Both ways into the talks follow the same rule.
  await expect(page.getByRole('button', { name: 'Selbst verhandeln' })).toBeEnabled();
  await expect(page.getByRole('textbox', { name: 'Übergeordnete Strategie' })).toHaveValue('Sozialen Fortschritt sichern.');
  expect((await savedGame(page)).coalition).toBeNull();
});

test('a complete term preserves dilemmas and consequences, reaches the election, and the player stops there', async ({ page }, testInfo) => {
  // 50 months in which every party and person acts and votes are cast: about two minutes on a fast machine.
  test.setTimeout(240_000);
  const errors: string[] = [];
  const requests: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.route('**/api/**', route => { requests.push(route.request().url()); return route.abort(); });
  // Without a model the game asks once whether one is configured, and never calls one (no paid request).
  const modelCalls: string[] = [];
  await page.route('**/api/game-master', route => {
    if (route.request().method() === 'GET') return route.fulfill({ json: { available: false } });
    modelCalls.push(route.request().postData() ?? '');
    return route.fulfill({ status: 200, json: { ok: false, error: 'no_model' } });
  });
  await prepareNegotiations(page);
  await page.getByRole('button', { name: 'Delegation schicken' }).click();
  // The contract swears in the leadership's team with one tap.
  await expect(page.getByRole('region', { name: 'Dein Team' }).getByRole('listitem')).toHaveCount(agreementFor(DEFAULT_MANDATE).spdMinistries.length + 3, { timeout: 10_000 });
  await page.getByRole('button', { name: 'Regierung vereidigen' }).click();
  // The party's own result is taken already (December 23); the coalition's is added.
  await page.getByRole('button', { name: 'Vorschlag übernehmen: Die Koalition hält bis zur Wahl.' }).click();
  await page.getByRole('button', { name: 'Regierungsarbeit beginnen' }).click();
  await chooseLevel(page, 'Fortgeschritten');
  // Fifty months: the calendar turns without animation, as it does for players who ask for reduced motion.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.getByRole('region', { name: 'Lagevortrag' })).toContainText('Deine Ziele');
  const endMonth = async () => {
    await page.getByRole('banner').getByRole('button', { name: 'Monat beenden' }).click();
    const report = page.getByRole('dialog', { name: /^Monatsbilanz / });
    if (await report.count()) await report.getByRole('button', { name: /^Weiter in den / }).click();
  };

  await test.step('The contract unlocks a reform; an introduced reform stays in its procedure', async () => {
    // The default mandate leaves the Environment Ministry to the Union: the climate fund stays locked.
    await openActions(page);
    await expect(page.getByRole('button', { name: 'Sozialer Klimafonds: gesperrt' })).toBeDisabled();
    await expect(page.getByRole('listitem', { name: 'Aktion: Sozialer Klimafonds' })).toContainText('Benötigt das Ministerium Umwelt in deiner Hand');
    await page.getByRole('button', { name: 'Bildungschancen-Gesetz spielen' }).click();
    expect((await savedGame(page)).discardedActionIds).toContain('reform-education');
    // One confirmation: the played card names the bill it introduced and whether it carries (audit, December 15; month
    // walk, December 23).
    await expect(page.getByRole('status', { name: 'Gespielt' })).toContainText('Bildungschancen');
    await expect(page.getByRole('status', { name: 'Gespielt' })).toContainText('Nach heutigem Stand');
    await expect(page.getByRole('status', { name: 'Eingebracht' })).toHaveCount(0);
    // With the month's card played, the menu folds away; it can be opened to plan ahead.
    await expect(page.getByRole('listitem', { name: 'Aktion: Bildungschancen-Gesetz' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Für den nächsten Monat ansehen' }).click();
    await expect(page.getByRole('listitem', { name: 'Aktion: Bildungschancen-Gesetz' })).toContainText('Im Verfahren');
    await expect(page.getByRole('button', { name: 'Bildungschancen-Gesetz spielen' })).toHaveCount(0);
  });

  // Playing a card does not end the month; the player ends March, then April without a card.
  await endMonth();
  expect((await savedGame(page)).round.number).toBe(3);
  await endMonth();
  let state = await savedGame(page);
  expect(state.round.number).toBe(4);
  // A decision waits: the month cannot end and no action can be played until it is taken; the month's button leads to it.
  await expect(page.getByRole('banner').getByRole('button', { name: 'Monat beenden' })).toHaveCount(0);
  await page.getByRole('tab', { name: 'Vorhaben' }).click();
  await page.getByRole('banner').getByRole('button', { name: 'Zur Entscheidung' }).click();
  await expect(page.getByRole('heading', { name: 'Die ersten 100 Tage: Profil oder Kompromiss?' })).toBeInViewport();
  await expect(page.getByRole('heading', { name: 'Alle Aktionen' })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Die ersten 100 Tage: Profil oder Kompromiss?' })).toBeVisible();
  expect((await savedGame(page)).campaign.pendingDilemma).toEqual(state.campaign.pendingDilemma);
  await page.screenshot({ path: testInfo.outputPath('dilemma.png'), fullPage: true, animations: 'disabled' });
  await page.getByRole('button', { name: 'Wählen: Mitgliederforen im ganzen Land starten', exact: true }).click();
  await page.getByRole('tab', { name: 'Vorhaben' }).click();
  await expect(page.getByRole('region', { name: 'Gesetzgebung' })).toContainText('Bildungschancen-Gesetz');
  // Spring 2025: no budget law yet, so the provisional budget applies until the coalition passes one.
  await page.getByRole('tab', { name: 'Analyse' }).click();
  await page.getByRole('tab', { name: 'Haushalt', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Haushalt des Bundes' })).toContainText('Vorläufige Haushaltsführung');
  await page.getByRole('tab', { name: 'Haushalte', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Wer gewinnt, wer verliert' })).toContainText('pro Haushalt und Monat');
  // The ECB's policy sits with the economy: one rate for the whole euro area.
  await page.getByRole('tab', { name: 'Wirtschaft', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Geldpolitik der EZB' })).toContainText('Einlagesatz');
  const chosen = await savedGame(page);
  expect(chosen.world!.actors.jusos.memory.at(-1)).toMatchObject({ kind: 'consultation', from: 'SPD' });
  await page.reload();
  await page.getByRole('tab', { name: 'Vorhaben' }).click();
  await expect(page.getByRole('region', { name: 'Gesetzgebung' })).toContainText('Bildungschancen-Gesetz');
  expect((await savedGame(page)).campaign).toEqual(chosen.campaign);
  expect((await savedGame(page)).world).toEqual(chosen.world);
  // The Länder and the Bundesrat on the Atlas.
  await page.getByRole('tab', { name: 'Analyse' }).click();
  await page.getByRole('tab', { name: 'Atlas', exact: true }).click();
  await expect(page.getByRole('img', { name: /^Karte: / })).toBeVisible();
  await expect(page.getByTestId('atlas-map').locator('path[data-region="nw"]')).toBeVisible();
  await page.getByRole('tab', { name: 'Lage', exact: true }).click();

  const labels: Record<ActionDeckId, string> = { government: 'Regierungsgeschäfte', party: 'Parteiinternes', media: 'Medien & Öffentlichkeit', economy: 'Wirtschaftspolitik' };
  // A cooperative strategy, chosen from the visible/saved game through real controls only. It answers the wave of cheap
  // goods from China with an open market ('open'): both other answers table a bill the CDU/CSU blocks, and with that
  // quarrel on top of the others it refuses the 2029 budget too (measured December 24, 2026).
  const prefer = ['agreement', 'build', 'retraining', 'open', 'network', 'retrofit', 'pact', 'training', 'investment', 'unity', 'record', 'competence', 'mediate', 'deliver', 'soften'];
  let freed: string | null = null;
  for (let turns = 0; turns < 60; turns++) {
    state = await savedGame(page);
    if (state.campaign.result || state.world?.meta.formationPending) break;
    const pending = state.campaign.pendingDilemma;
    if (pending) {
      const options = dilemmaFor(pending, state.world)!.choices;
      const choice = options.find(option => prefer.includes(option.id)) ?? options[0];
      await page.getByRole('button', { name: `Wählen: ${choice.title}`, exact: true }).click();
      state = await savedGame(page);
    }
    // Once, the manager lets the group vote freely on an opposition motion (M3, third slice).
    const motions = page.getByRole('region', { name: 'Anträge der Opposition' }).getByRole('article').filter({ has: page.getByRole('button', { name: 'Abstimmung freigeben' }) });
    if (!freed && !state.campaign.pendingDilemma && await motions.count()) {
      const motion = motions.first();
      freed = await motion.getAttribute('aria-label');
      await motion.getByRole('button', { name: 'Abstimmung freigeben' }).click();
      // A line once set is shown as set, not asked again (persona run 10).
      await expect(page.getByRole('list', { name: 'Linien der SPD, schon entschieden' }).getByRole('listitem').filter({ hasText: freed! })).toContainText('Deine Linie: Abstimmung freigeben.');
      state = await savedGame(page);
    }
    const decks: ActionDeckId[] = state.memberApproval < 45 ? ['party', 'government', 'economy', 'media']
      : state.coalition!.stability < 45 ? ['economy', 'party', 'government', 'media']
      : ['economy', 'government', 'media', 'party'];
    // A cooperative government does not open a fight over the ECB's treaty mandate.
    const next = decks.map(deck => ({ deck, card: getAvailableCards(state, deck).filter(card => !card.id.startsWith('economy-ecb-'))[0] })).find(entry => entry.card?.execution.kind === 'immediate');
    if (next?.card) {
      await openActions(page);
      await page.getByRole('tab', { name: new RegExp(labels[next.deck]) }).click();
      await page.getByRole('button', { name: `${next.card.name} spielen`, exact: true }).click();
    }
    await endMonth();
  }
  // The election is a milestone, not the end (vision Section 8): the world held it, a government is to be formed.
  const elected = await savedGame(page);
  expect(elected.round).toEqual({ number: 50, month: 3, year: 2029 });
  expect(elected.campaign.result).toBeNull();
  expect(elected.world!.meta.formationPending).toBe(true);
  expect(elected.campaign.terms).toHaveLength(1);
  await expect(page.getByText('Bundestagswahl 2029 · Wahlabend · Ende der 1. Legislatur')).toBeVisible();
  await expect(page.getByRole('list', { name: 'Die Lage am Wahlabend' })).toContainText('stärkste Kraft', { timeout: 15_000 });
  // The countdown runs into the first numbers by itself.
  await expect(page.getByRole('heading', { level: 1, name: /Prozent\.$/ })).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: 'Überspringen' }).click();
  await page.getByRole('button', { name: 'Zur Bilanz der Legislatur' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Deine Regierungsbilanz' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Bilanz deiner Ziele' })).toContainText('Die Koalition hält bis zur Wahl.');
  await expect(page.getByRole('button', { name: /Wer regiert jetzt\?/ })).toBeVisible();
  // The player stops here; the night is not told again.
  await page.getByRole('button', { name: 'Das Spiel hier beenden' }).click();
  const ended = await savedGame(page);
  expect(ended.round).toEqual({ number: 50, month: 3, year: 2029 });
  expect(ended.campaign.result?.reason).toBe('election');
  expect(ended.campaign.decisions.length).toBeGreaterThan(12);
  expect(ended.campaign.decisions.some(decision => decision.dilemmaId.startsWith('initiative:'))).toBe(true);
  // The free vote was cast by wings in the Bundestag.
  const free = ended.world!.proposals!.find(proposal => proposal.lines?.SPD === 'free')!;
  expect(free.title).toBe(freed);
  expect(Object.keys(free.record.find(entry => entry.kind === 'bundestag')!.votes!.byActor).some(actor => actor.startsWith('free:SPD:'))).toBe(true);
  // The era in scenes first (December 14, 2026): its verdict, then the full balance behind „Alle Details“.
  await expect(page.getByText('Urteil', { exact: true })).toBeVisible();
  await expect(page.getByText(/Nach der Wahl hast du abgegeben\./)).toBeVisible();
  for (const next of ['Was sich verändert hat', 'Für wen', 'Zu welchem Preis', 'Was davon bleibt', 'Die Zeitungen', 'Dein Vermächtnis']) await page.getByRole('button', { name: next }).click();
  await page.getByRole('region', { name: 'Teilen' }).getByRole('button', { name: 'Alle Details' }).click();
  // The balance of the game: the world's election as seats under the law in force.
  await expect(page.getByRole('heading', { name: 'Simuliertes Wahlergebnis' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Simulierte Stimmenverteilung' })).toContainText('Sperrklausel 5 %');
  await expect(page.getByRole('region', { name: 'Simulierte Stimmenverteilung' })).toContainText('Sitze');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Bilanz der Legislatur');
  expect(ended.campaign.result!.goals).toHaveLength(2);
  expect(ended.campaign.result!.goals[1].met).toBe(true);
  await expect(page.getByRole('region', { name: 'Bilanz deiner Ziele' })).toContainText('Die Koalition hält bis zur Wahl.');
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
  await expect(page.getByRole('button', { name: 'Monat beenden' })).toHaveCount(0);
  await page.reload();
  // After a reload the era opens again; the balance is one skip and a tap away.
  await expect(page.getByText('Urteil', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Überspringen' }).click();
  await page.getByRole('region', { name: 'Teilen' }).getByRole('button', { name: 'Alle Details' }).click();
  await expect(page.getByRole('heading', { name: 'Simuliertes Wahlergebnis' })).toBeVisible();
  expect((await savedGame(page)).campaign.result).toEqual(ended.campaign.result);
  await page.screenshot({ path: testInfo.outputPath('campaign-finale.png'), fullPage: true, animations: 'disabled' });
  await page.getByRole('button', { name: 'Neue Kampagne starten' }).click();
  await expect(page.getByRole('button', { name: 'Als SPD beginnen' })).toBeVisible();
  expect((await savedGame(page)).campaign.result).toBeNull();
  expect(errors).toEqual([]);
  expect(requests).toEqual([]);
  expect(modelCalls).toEqual([]);
});
