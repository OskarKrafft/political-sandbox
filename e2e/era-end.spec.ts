import { expect, test } from '@playwright/test';

/*
 * The end of a game as an era (December 14, 2026): the cockpit shows the
 * legacy and the closest milestones; the player can step down at any time and
 * sees the era in scenes — the verdict, what changed, for whom, the price, the
 * papers and the legacy — and the start page keeps it in the collection.
 */

test('steps down in opposition and sees the era, then the collection', async ({ page }) => {
  await page.route('**/api/game-master**', route => route.request().method() === 'GET'
    ? route.fulfill({ json: { available: false } })
    : route.fulfill({ status: 503, json: { error: 'no_model' } }));
  await page.route('**/api/goals', route => route.fulfill({ status: 503, json: { error: 'no_model' } }));
  await page.goto('/de?seed=42');
  await expect(page.getByRole('region', { name: 'Deine Sammlung' })).toContainText('Meilensteine');
  await page.getByRole('radiogroup', { name: 'Deine Partei' }).getByRole('radio', { name: /Grüne/ }).click();
  await page.getByRole('button', { name: 'In die Opposition: mit dem Wahlabend beginnen' }).first().click();
  const toNumbers = page.getByRole('button', { name: 'Zu den Zahlen', exact: true });
  if (await toNumbers.isVisible().catch(() => false)) await toNumbers.click();
  const skip = page.getByRole('button', { name: 'Überspringen', exact: true });
  if (await skip.isVisible().catch(() => false)) await skip.click();
  await page.getByRole('button', { name: 'Wer regiert jetzt?' }).click();
  await page.getByRole('button', { name: 'In die Opposition gehen' }).click();
  await page.getByRole('button', { name: /beginnen$/ }).first().click();
  const welcome = page.getByRole('dialog');
  if (await welcome.isVisible().catch(() => false)) await welcome.getByRole('button').first().click();
  const tour = page.getByRole('button', { name: 'Überspringen' });
  if (await tour.isVisible().catch(() => false)) await tour.click();

  // The legacy in the cockpit: a rank, the points and the next milestones.
  const legacy = page.getByRole('region', { name: 'Dein Vermächtnis' });
  await expect(legacy).toContainText('Eine Fußnote');
  await expect(legacy.getByRole('list', { name: 'Nächste Meilensteine' }).getByRole('listitem')).toHaveCount(3);
  await legacy.getByRole('button', { name: 'Alle Meilensteine' }).click();
  const dialog = page.getByRole('dialog', { name: 'Meilensteine' });
  await expect(dialog.getByRole('region', { name: 'Opposition' })).toContainText('Die Regierung gestürzt');
  await dialog.getByRole('button', { name: 'Abtreten und Bilanz ziehen' }).click();
  await dialog.getByRole('button', { name: 'Ja, abtreten' }).click();

  // The era in scenes.
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Die Jahre auf der Oppositionsbank');
  await expect(page.getByText('Urteil', { exact: true })).toBeVisible();
  for (const next of ['Was sich verändert hat', 'Für wen', 'Zu welchem Preis', 'Die Zeitungen', 'Dein Vermächtnis']) {
    await page.getByRole('button', { name: next }).click();
  }
  await expect(page.getByRole('region', { name: 'Meilensteine', exact: true })).toContainText('Dein erstes Gesetz');
  await expect(page.getByRole('region', { name: 'Teilen' })).toContainText('Mehrheiten · Meine Ära');
  await page.getByRole('region', { name: 'Teilen' }).getByRole('button', { name: 'Alle Details' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Du trittst ab');
  // Back from the details, the era opens on its legacy.
  await page.getByRole('button', { name: 'Zurück zu deiner Ära' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Meilensteinen.');
  await page.getByRole('button', { name: 'Neues Spiel' }).click();
  // The start page keeps the era in the collection.
  await expect(page.getByRole('region', { name: 'Deine Sammlung' })).toContainText('Beste Ära: „Die Jahre auf der Oppositionsbank“');
});
