import { expect, test } from '@playwright/test';

/*
 * Level 5 (owner, October 27: "Yes, all Bundestag parties"): a player who
 * leads the Greens starts on election day 2025, sees the formation the world
 * computes (the Union and the SPD, without the Greens), goes into opposition
 * and plays the first month as the Greens.
 */

test('plays the Greens from election night into opposition', async ({ page }) => {
  await page.route('**/api/game-master**', route => route.request().method() === 'GET'
    ? route.fulfill({ json: { available: false } })
    : route.fulfill({ status: 503, json: { error: 'no_model' } }));
  await page.route('**/api/goals', route => route.fulfill({ status: 503, json: { error: 'no_model' } }));
  await page.goto('/de?seed=42');
  await page.getByRole('radiogroup', { name: 'Deine Partei' }).getByRole('radio', { name: /Grüne/ }).click();
  await expect(page.getByText(/wie du Opposition machst/)).toBeVisible();
  await page.getByRole('button', { name: 'Als Grüne beginnen' }).click();
  // With reduced motion the night opens on its result; otherwise skip to it.
  const toNumbers = page.getByRole('button', { name: 'Zu den Zahlen', exact: true });
  if (await toNumbers.isVisible().catch(() => false)) await toNumbers.click();
  const skip = page.getByRole('button', { name: 'Überspringen', exact: true });
  if (await skip.isVisible().catch(() => false)) await skip.click();
  await page.getByRole('button', { name: 'Wer regiert jetzt?' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Es geht ohne dich');
  await expect(page.getByText(/Für die Grünen beginnt die Zeit in der Opposition/)).toBeVisible();
  await page.getByRole('button', { name: 'In die Opposition gehen' }).click();
  // In opposition the first suggestion is taken already (December 7); take this one if it is not.
  const goal = page.getByRole('button', { name: /^Vorschlag übernehmen: Die Grünen werden bei der Wahl 2029 deutlich stärker\./ });
  if (await goal.isVisible().catch(() => false)) await goal.click();
  await expect(page.getByRole('region', { name: 'Deine Ziele' })).toContainText('Die Grünen werden bei der Wahl 2029 deutlich stärker.');
  await page.getByRole('button', { name: /beginnen$/ }).first().click();
  const welcome = page.getByRole('dialog');
  if (await welcome.isVisible().catch(() => false)) await welcome.getByRole('button').first().click();
  await expect(page.getByRole('main')).toContainText('Grüne in Umfragen');
  await expect(page.getByRole('main')).toContainText('in der Opposition');
  // The opposition's own moves are open from the first month (persona run 10): a wedge motion, computed from the world.
  const tour = page.getByRole('button', { name: 'Überspringen' });
  if (await tour.isVisible().catch(() => false)) await tour.click();
  // The first situation waits first (another party's motion: not the coalition partner's initiative).
  await expect(page.getByRole('region', { name: 'Auf deinem Tisch' }).getByRole('button', { name: /Jetzt entscheiden/ })).toHaveAttribute('aria-expanded', 'true');
  await page.getByRole('button', { name: 'Wählen: Ablehnen', exact: true }).click();
  // Then the moves wait as aims under „Was möchtest du erreichen?“, with the government's state in words (a new player
  // starts at „Einfach“; owner's playtest, December 27, 2026).
  const pressure = page.getByRole('region', { name: 'Was möchtest du erreichen?' });
  await expect(pressure.getByRole('group', { name: 'Wie die Regierung dasteht' })).toContainText('Steigt die SPD aus, wird neu gewählt.');
  // The wedge card opens the wedge builder (December 14): two talks with the SPD's group, then the motion goes in.
  await pressure.getByRole('button', { name: /^Einen Antrag stellen, den auch die SPD will/ }).click();
  await expect(pressure).toContainText('Was du gewinnen kannst');
  await pressure.getByRole('button', { name: 'Antrag auswählen' }).click();
  const builder = page.getByRole('dialog', { name: 'Antrag auswählen' });
  await expect(builder.getByRole('heading', { level: 1 })).toHaveText('Ein Antrag, den auch die SPD will');
  const talks = builder.getByRole('button', { name: /Gespräch mit der SPD-Fraktion/ });
  await talks.nth(0).click();
  await talks.nth(1).click();
  await builder.getByRole('button', { name: 'Antrag stellen' }).click();
  await expect(builder).toBeHidden();
  await expect(page.getByRole('status', { name: 'Gespielt' })).toContainText('Antrag gestellt:');
  // Right after the move: what it sets off in the coalition (quick checks 9–13).
  await expect(page.getByRole('list', { name: 'Was dein Zug auslöst' })).toContainText('Koalitionszwang');
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  // Persona quick check, December 23, 2026: on a phone the Greens' player scrolled twice before the first decision,
  // once for „Als Grüne beginnen“ under the ballot and once for „In die Opposition gehen“ under the chamber.
  test('keeps the one way on in reach, from the ballot to the opposition', async ({ page }) => {
    await page.route('**/api/game-master**', route => route.request().method() === 'GET'
      ? route.fulfill({ json: { available: false } })
      : route.fulfill({ status: 503, json: { error: 'no_model' } }));
    await page.route('**/api/goals', route => route.fulfill({ status: 503, json: { error: 'no_model' } }));
    await page.goto('/de?seed=42');
    const ballot = page.getByRole('radiogroup', { name: 'Deine Partei' });
    // A player who has scrolled until the ballot shows halfway down the screen.
    await ballot.evaluate(element => window.scrollBy(0, element.getBoundingClientRect().top - 400));
    await ballot.getByRole('radio', { name: /Grüne/ }).click();
    await expect(page.getByText(/wie du Opposition machst/)).toBeVisible();
    const start = page.getByRole('button', { name: 'Als Grüne beginnen' });
    await expect(start).toBeInViewport({ ratio: 1 });
    await start.click();
    const toNumbers = page.getByRole('button', { name: 'Zu den Zahlen', exact: true });
    if (await toNumbers.isVisible().catch(() => false)) await toNumbers.click();
    const skip = page.getByRole('button', { name: 'Überspringen', exact: true });
    if (await skip.isVisible().catch(() => false)) await skip.click();
    await page.getByRole('button', { name: 'Wer regiert jetzt?' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Es geht ohne dich');
    await expect(page.getByRole('button', { name: 'In die Opposition gehen' })).toBeInViewport({ ratio: 1 });
  });

  // The same walk for the Union (December 23): the leading party's first coalition stood below the chamber.
  test('puts the leading party\'s first coalition in view before the chamber', async ({ page }) => {
    await page.route('**/api/game-master**', route => route.request().method() === 'GET'
      ? route.fulfill({ json: { available: false } })
      : route.fulfill({ status: 503, json: { error: 'no_model' } }));
    await page.goto('/de?seed=42');
    await page.getByRole('radiogroup', { name: 'Deine Partei' }).getByRole('radio', { name: /CDU\/CSU/ }).click();
    await page.getByRole('button', { name: 'Als Union beginnen' }).click();
    const toNumbers = page.getByRole('button', { name: 'Zu den Zahlen', exact: true });
    if (await toNumbers.isVisible().catch(() => false)) await toNumbers.click();
    const skip = page.getByRole('button', { name: 'Überspringen', exact: true });
    if (await skip.isVisible().catch(() => false)) await skip.click();
    await page.getByRole('button', { name: 'Wer regiert jetzt?' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Du hast den Auftrag');
    await expect(page.getByRole('button', { name: /^Mit der SPD sondieren$/ })).toBeInViewport({ ratio: 1 });
  });
});
