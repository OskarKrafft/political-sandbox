import { expect, test } from '@playwright/test';
import type { GameState } from '../lib/types/game-state';

// The idea mode in the browser (vision Section 10): one idea through the full world, then the full game in that world.
test('an idea is played through the world, debriefed, and the full game continues in its world', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/de?seed=42');
  await page.getByRole('button', { name: 'Eine Idee durchspielen' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Was soll die SPD durchsetzen?');

  await page.getByRole('button', { name: 'Eine Vermögensteuer einführen' }).click();
  await page.getByRole('button', { name: 'Durchspielen', exact: true }).click();
  const drafted = page.getByRole('article', { name: 'Wie gedacht' });
  await expect(drafted).toContainText('Scheitert nach heutigem Stand im Koalitionsausschuss', { timeout: 30_000 });
  await expect(page.getByRole('article', { name: 'Tauschgeschäft' })).toContainText('Der Preis für die Zustimmung der CDU/CSU');

  // As drafted: the autopilot stops before the coalition committee; let it vote.
  await drafted.getByRole('button', { name: 'Durchspielen' }).click();
  const before = page.getByRole('group', { name: 'Koalitionsausschuss: Ihr Entwurf würde heute scheitern' });
  await expect(before).toBeVisible({ timeout: 30_000 });
  await before.getByRole('button', { name: /^Abstimmen lassen/ }).click();

  // The defeat: the votes as cards, then a new start with the bargain.
  const failed = page.getByRole('group', { name: 'Gescheitert im Koalitionsausschuss' });
  await expect(failed).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('img', { name: /^Abstimmung: Koalitionsausschuss/ })).toBeVisible();
  await failed.getByRole('button', { name: /^Neu ansetzen – Tauschgeschäft/ }).first().click();
  await page.getByRole('button', { name: 'Bis zur nächsten Entscheidung' }).click();

  // The debrief, with and without the idea.
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^(Beschlossen|Gescheitert|Noch nicht entschieden)/, { timeout: 120_000 });
  await expect(page.getByRole('region', { name: 'Mit Ihrer Idee und ohne' })).toContainText('SPD in den Umfragen');
  await expect(page.getByRole('region', { name: 'Ihre Entscheidungen' })).toContainText('Abstimmen lassen');

  // The full game takes over the same world: the goals come next, and the idea's bills are in the log.
  await page.getByRole('button', { name: 'In dieser Welt weiterregieren' }).click();
  await expect(page.getByRole('heading', { name: /Ziele/ }).first()).toBeVisible();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('political-sandbox-v5')!).state.state as GameState);
  expect(saved.world!.proposals!.some(proposal => proposal.title.startsWith('Gesetz zur Änderung: Vermögensteuer'))).toBe(true);
  expect(errors).toEqual([]);
});
