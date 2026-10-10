import { expect, test, type Page } from '@playwright/test';
import type { GameState } from '../lib/types/game-state';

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

async function prepareNegotiations(page: Page) {
  await page.goto('/de');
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
    await page.getByRole('button', { name: '+ Finanzen', exact: true }).click();
    // Keyboard activation also checks that the priority controls are accessible.
    const moveFinanceUp = page.getByRole('button', { name: 'Finanzen höher priorisieren', exact: true });
    for (let move = 0; move < 3; move++) {
      await moveFinanceUp.focus();
      await moveFinanceUp.press('Enter');
    }
    await expect(moveFinanceUp).toBeDisabled();
    const economicPolicy = page.getByRole('slider', { name: 'Wirtschaft, Arbeit & Finanzen', exact: true });
    await economicPolicy.focus();
    await economicPolicy.press('ArrowLeft');
    await expect(economicPolicy).toHaveValue('60');
    await page.getByRole('button', { name: 'Verhandlungen starten' }).click();
    await expect(page.getByRole('button', { name: /KI-Verhandlung.*Experimentell/ })).toBeVisible();
    await page.getByRole('button', { name: /Simulation \(Schnell\)/ }).click();
    await expect(page.getByRole('heading', { name: 'Koalitionsvertrag unterzeichnet' })).toBeVisible();
    await expect(page.getByText('Finanzen', { exact: true })).toBeVisible();
  });

  await test.step('Fill every ministry with a distinct politician', async () => {
    await page.getByRole('button', { name: 'Kabinett bilden' }).click();
    const swearIn = page.getByRole('button', { name: 'Regierung vereidigen' });
    await expect(swearIn).toBeDisabled();
    const ministries = ['Finanzen', 'Arbeit & Soziales', 'Gesundheit', 'Umwelt', 'Verteidigung', 'Justiz', 'Entwicklung'];
    const politicians = ['Lars Klingbeil', 'Saskia Esken', 'Olaf Scholz', 'Hubertus Heil', 'Kevin Kühnert', 'Boris Pistorius', 'Klara Geywitz'];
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
    await expect(page.getByRole('heading', { name: 'Die ersten 100 Tage' })).toBeVisible();
  });

  const government = await savedGame(page);
  expect(government.round).toEqual({ number: 2, month: 3, year: 2025 });
  expect(government.coalition).toMatchObject({ isActive: true, partners: ['CDU', 'SPD'], playerRole: 'vice-chancellor' });
  expect(government.agreement?.ministryAllocation.Finanzen).toBe('SPD');
  expect(government.agreement?.policyPriorities.wirtschaft_arbeit_finanzen.level).toBe('high');
  expect(government.cabinet).toHaveLength(7);
  expect(new Set(government.cabinet.map(member => member.politicianId)).size).toBe(7);
  expect(government.cabinet.find(member => member.ministry === 'Finanzen')?.politicianId).toBe('spd-klingbeil');

  await test.step('Play a card and see its political effects', async () => {
    await page.getByRole('button', { name: /Regierungsgeschäfte/ }).click();
    await page.getByRole('button', { name: /Mindestlohn-Paket einbringen/ }).click();
    await expect(page.getByRole('heading', { name: 'SPD legt Mindestlohn-Paket vor' })).toBeVisible();
    await expect(page.getByRole('complementary')).toContainText('April 2025');
    await expect(page.getByRole('complementary')).toContainText('19.8%');
    await expect(page.getByRole('button', { name: /Mindestlohn-Paket einbringen/ })).toHaveCount(0);
    const afterAction = await savedGame(page);
    expect(afterAction.round.number).toBe(3);
    expect(afterAction.publicApproval).toBe(government.publicApproval + 2);
    expect(afterAction.memberApproval).toBe(government.memberApproval + 3);
    expect(afterAction.coalition?.stability).toBe(government.coalition!.stability - 2);
    expect(afterAction.polls.SPD).toBeCloseTo(government.polls.SPD + 0.8);
    expect(afterAction.discardedActionIds).toEqual(['gov-minimum-wage']);
    expect(afterAction.events).toHaveLength(1);
    expect(afterAction.events[0]).toMatchObject({ sourceActionId: 'gov-minimum-wage', round: 2 });
    expect(afterAction.pollHistory).toHaveLength(3);
    expect(afterAction.pollHistory[2].results).toEqual(afterAction.polls);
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
  await page.getByRole('button', { name: 'Umwelt entfernen', exact: true }).focus();
  await page.getByRole('button', { name: 'Umwelt entfernen', exact: true }).press('Enter');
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
