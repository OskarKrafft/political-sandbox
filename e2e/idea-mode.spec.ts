import { expect, test } from '@playwright/test';
import type { GameState } from '../lib/types/game-state';

test('a question on a phone waits for confirmation before the usual majority builder', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.route('**/api/game-master', route => route.fulfill({ json: { available: false } }));
  await page.goto('/de?seed=42');
  const question = 'Warum führen die nicht einfach eine Vermögensteuer ein?';
  await page.getByLabel('Deine Idee').fill(question);
  await page.getByRole('button', { name: 'Durchspielen' }).click();
  await expect(page.getByLabel('Deine Worte')).toHaveValue(question);
  const check = page.getByRole('button', { name: 'Vorschlag prüfen' });
  await expect(check).toHaveAccessibleDescription('Eine Vermögensteuer einführen');
  await expect(check).toBeInViewport({ ratio: 1 });
  await check.click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Eine Vermögensteuer einführen', { timeout: 30_000 });
  await expect(page.getByRole('region', { name: 'Dein Paket' })).toBeVisible();
});

// The idea mode in the browser (vision Section 10): one idea through the full world, then the full game in that world.
test('an idea is played through the world, debriefed, and the full game continues in its world', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/de?seed=42');
  // The idea is the main entrance (owner, December 3, 2026). The start page puts it to the vote: what is missing leads into the game.
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Jede Idee braucht eine Mehrheit.');
  await expect(page.getByLabel('Deine Idee')).toHaveValue('Eine Vermögensteuer einführen');
  await page.getByRole('button', { name: 'Abstimmen lassen' }).click();
  await expect(page.getByText('Es fehlen 46 Stimmen.')).toBeVisible();
  await page.getByRole('button', { name: 'Hol sie dir' }).click();
  // The majority builder (December 13): the path of the bill as gates, the concessions the naysayers want.
  const path = page.getByRole('region', { name: /^Der Weg: Zustimmungsgesetz/ });
  await expect(path).toContainText('Koalitionsausschuss', { timeout: 30_000 });
  await expect(page.getByText('Scheitert im Koalitionsausschuss')).toBeVisible();
  await expect(page.getByRole('button', { name: /Preis der CDU\/CSU/ }).first()).toBeVisible();

  // As drafted, over the Union's red line: the bar's button sets the package the office finds, and bringing the idea in as
  // it is stays a quiet second tap (persona quick check, December 23, 2026). No talk moves the Union, so nothing is asked
  // before the committee votes (persona run, December 22, 2026: "let it vote" was clicked out of duty).
  const bar = page.getByRole('region', { name: 'Dein Paket' });
  await expect(bar.getByRole('button', { name: 'Übernehmen' })).toBeEnabled({ timeout: 30_000 });
  await bar.getByRole('button', { name: 'Trotzdem einbringen' }).click();
  await expect(page.getByRole('region', { name: 'Was geschieht' }).getByRole('heading', { level: 2 })).toHaveText(/^Was geschieht · \S+ 20\d\d$/);

  // The defeat: the votes as cards, then a new start: a ready route, or the player's own package in the builder.
  const failed = page.getByRole('group', { name: 'Gescheitert im Koalitionsausschuss' });
  await expect(failed).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('group', { name: /: dein Entwurf würde heute scheitern$/ })).toHaveCount(0);
  await expect(page.getByRole('img', { name: /^Abstimmung: Koalitionsausschuss/ })).toBeVisible();
  await expect(failed.getByRole('button', { name: /^Neu ansetzen: Tauschgeschäft/ }).first()).toBeVisible();
  await failed.getByRole('button', { name: /^Selbst ein Paket schnüren/ }).click();

  // Back in the builder, on the world after the defeat: it says why the draft failed, and the gate names what carries it.
  await expect(page.getByText('Neuer Anlauf')).toBeVisible();
  await expect(page.getByText(/^Gescheitert im Koalitionsausschuss: CDU\/CSU sagt Nein/)).toBeVisible();
  await page.getByRole('region', { name: /^Der Weg: Zustimmungsgesetz/ }).getByRole('button', { name: 'Übernehmen' }).click();
  await expect(page.getByText(/^Trägt heute/)).toBeVisible();
  await bar.getByRole('button', { name: 'Einbringen', exact: true }).click();

  // The autopilot plays on to the end. Where the preview, which counts the voices and campaigns the bill will draw, says a
  // stage would still fail today, it stops before that stage; let it vote (the partner judges on the day, a month later).
  const debrief = page.getByRole('heading', { level: 1, name: /^(Beschlossen|Gescheitert|Noch nicht entschieden)/ });
  const stillFails = page.getByRole('group', { name: /: dein Entwurf würde heute scheitern$/ });
  for (let step = 0; step < 6; step++) {
    await expect(debrief.or(stillFails)).toBeVisible({ timeout: 120_000 });
    if (await debrief.isVisible()) break;
    await stillFails.getByRole('button', { name: /^Abstimmen lassen/ }).click();
    await expect(stillFails).toBeHidden({ timeout: 30_000 });
  }

  // The debrief, with and without the idea.
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^(Beschlossen|Gescheitert|Noch nicht entschieden)/, { timeout: 120_000 });
  await expect(page.getByRole('region', { name: 'Mit deiner Idee und ohne' })).toContainText('SPD in den Umfragen');
  await expect(page.getByRole('region', { name: 'Deine Entscheidungen' })).toContainText('Selbst ein Paket schnüren');
  // The score is the package the player built in the second attempt, the bill the story ended with.
  await expect(page.getByRole('region', { name: 'Deine Punkte' })).toContainText('Deine Mehrheit');
  // The next idea is one tap away, and the result can be shared.
  await expect(page.getByRole('region', { name: 'Noch eine Idee?' }).getByRole('button', { name: 'Mindestlohn auf 15 Euro' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ergebnis teilen' })).toBeVisible();

  // The full game takes over the same world: the goals come next, and the idea's bills are in the log.
  await page.getByRole('button', { name: 'In dieser Welt weiterregieren' }).click();
  await expect(page.getByRole('heading', { name: /Ziele/ }).first()).toBeVisible();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('political-sandbox-v5')!).state.state as GameState);
  expect(saved.world!.proposals!.some(proposal => proposal.title.startsWith('Gesetz zur Änderung: Vermögensteuer'))).toBe(true);
  expect(errors).toEqual([]);
});

// The day's challenge (December 13): one tap from the start page, the builder, the play without a model, the score and the share card.
test('the daily challenge is built, played and scored, and the start page remembers it', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.clock.setFixedTime(new Date('2026-12-13T10:00:00+01:00'));
  await page.goto('/de');
  await page.getByRole('button', { name: /Mehrheit des Tages · Nr\. 1/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Mindestlohn auf 15 Euro');
  await expect(page.getByText('Scheitert im Koalitionsausschuss')).toBeVisible();
  // One concession the Union wants carries it today; the gates turn and the score shows what it cost.
  await page.getByRole('button', { name: /Preis der CDU\/CSU.*Asyl/ }).click();
  await expect(page.getByText(/Trägt heute/)).toBeVisible();
  await page.getByRole('region', { name: 'Dein Paket' }).getByRole('button', { name: 'Einbringen', exact: true }).click();
  const score = page.getByRole('region', { name: 'Deine Punkte' });
  for (let step = 0; step < 30 && !(await score.isVisible()); step++) {
    const vote = page.getByRole('button', { name: /^Abstimmen lassen/ });
    const next = page.getByRole('button', { name: 'Bis zur nächsten Entscheidung' });
    if (await vote.isVisible()) await vote.click();
    else if (await next.isVisible() && await next.isEnabled()) await next.click();
    await page.waitForTimeout(300);
  }
  await expect(score).toContainText('Mehrheit des Tages · Nr. 1');
  await expect(score).toContainText('100 % deiner Idee sind Gesetz');
  await expect(score.getByRole('button', { name: 'Ergebnis teilen' })).toBeVisible();
  await page.getByRole('button', { name: 'Startseite' }).click();
  await expect(page.getByRole('button', { name: /Mehrheit des Tages · Nr\. 1/ })).toContainText('Gespielt:');
  expect(errors).toEqual([]);
});

test('the Antrag des Tages: the opposition tables one motion, two talks split the coalition, the vote is scored and the world goes on', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.clock.setFixedTime(new Date('2026-12-14T10:00:00+01:00'));
  await page.goto('/de');
  await page.getByRole('button', { name: /Antrag des Tages · Nr\. 1/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Gewinn die SPD für deinen Antrag');
  await expect(page.getByRole('radio', { name: /Gesetzlicher Mindestlohn/ })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByText('Koalitionszwang').first()).toBeVisible();
  // Two talks with the SPD's group bring it over the edge.
  const talks = page.getByRole('button', { name: /Gespräch mit der SPD-Fraktion/ });
  await talks.nth(0).click();
  await talks.nth(1).click();
  await expect(page.getByText('Wechselnde Mehrheit').first()).toBeVisible();
  await page.getByRole('button', { name: 'Antrag stellen' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Wechselnde Mehrheit: Die SPD stimmt mit den Grünen');
  const score = page.getByRole('region', { name: 'Deine Punkte' });
  await expect(score.getByRole('button', { name: 'Ergebnis teilen' })).toBeVisible();
  await page.getByRole('button', { name: 'Startseite' }).click();
  await expect(page.getByRole('button', { name: /Antrag des Tages · Nr\. 1/ })).toContainText('Gespielt: 49 Punkte');
  expect(errors).toEqual([]);
});
