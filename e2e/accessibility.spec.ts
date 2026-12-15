import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';

/*
 * Accessibility on the newcomer's path (vision 9.1 and 11.5, criterion 5):
 * axe-core on every screen from the landing page to the first month at two
 * detail levels and the cockpit's areas, in the light and the dark theme. Any
 * violation fails; what axe cannot judge (whether a screen reader user can
 * follow a negotiation, keyboard flow through a whole term) stays for
 * observed tests.
 */

const axe = readFileSync(path.join(process.cwd(), 'node_modules', 'axe-core', 'axe.min.js'), 'utf8');

async function violations(page: Page): Promise<string[]> {
  await page.waitForTimeout(500);
  await page.addScriptTag({ content: axe });
  return page.evaluate(async () => {
    const result = await (window as unknown as { axe: { run: (context: Document, options: object) => Promise<{ violations: { id: string; impact: string; nodes: { target: string[] }[] }[] }> } })
      .axe.run(document, { resultTypes: ['violations'] });
    return result.violations.map(violation => `${violation.impact} ${violation.id}: ${violation.nodes.slice(0, 3).map(node => node.target.join(' ')).join(' | ')}`);
  });
}

const click = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).first().click();
/** With reduced motion the night opens on its result (no countdown). */
async function clickIfShown(page: Page, name: string) {
  const button = page.getByRole('button', { name, exact: true }).first();
  if (await button.isVisible().catch(() => false)) await button.click();
}

for (const scheme of ['light', 'dark'] as const) {
  test(`the newcomer's path has no accessibility violations (${scheme})`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await page.route('**/api/game-master**', route => route.request().method() === 'GET' ? route.fulfill({ json: { available: false } }) : route.fulfill({ status: 503, json: { error: 'no_model' } }));
    await page.route('**/api/goals', route => route.fulfill({ status: 503, json: { error: 'no_model' } }));
    const found: Record<string, string[]> = {};
    const check = async (name: string) => { const list = await violations(page); if (list.length) found[name] = list; };

    await page.goto('/de?seed=42');
    await check('landing');
    await click(page, 'Regierung bilden');
    await check('election night');
    await clickIfShown(page, 'Zu den Zahlen'); await click(page, 'Sitze zeigen'); await click(page, 'Das Land zeigen'); await click(page, 'Zum Telefon'); await click(page, 'Rangehen');
    await click(page, 'Weiter zur Einladung');
    await check('invitation');
    await click(page, 'Einladung annehmen');
    await check('mandate');
    await click(page, 'Verhandlungen starten');
    await page.getByRole('button', { name: /Simulation \(Schnell\)/ }).click();
    await page.getByRole('heading', { name: 'Koalitionsvertrag unterzeichnet' }).waitFor({ timeout: 15_000 });
    await check('agreement');
    await click(page, 'Kabinett bilden');
    await check('team');
    await click(page, 'Team vorschlagen'); await click(page, 'Regierung vereidigen');
    await check('goals');
    await page.getByRole('button', { name: /^Vorschlag übernehmen/ }).first().click();
    await click(page, 'Regierungsarbeit beginnen');
    await page.getByRole('dialog').getByRole('button').first().click().catch(() => {});
    // The cockpit tour opens on the first month: checked with it, then skipped.
    await page.getByRole('dialog', { name: 'Deine Anzeigen' }).waitFor({ timeout: 5_000 }).catch(() => {});
    await check('month 1, Einfach, tour');
    await page.getByRole('dialog', { name: 'Deine Anzeigen' }).getByRole('button', { name: 'Überspringen' }).click().catch(() => {});
    await check('month 1, Einfach');
    await page.getByRole('button', { name: 'Einstellungen' }).click();
    await page.getByRole('radiogroup', { name: 'Detailstufe' }).first().getByRole('radio', { name: 'Fortgeschritten' }).click();
    await check('Einstellungen');
    await page.getByRole('tab', { name: 'Lage', exact: true }).click();
    await check('month 1, Fortgeschritten');
    for (const area of ['Kalender', 'Vorhaben', 'Analyse', 'Team', 'Presse']) {
      await page.getByRole('tab', { name: new RegExp(area) }).first().click();
      await check(area);
    }
    for (const view of ['Haushalt', 'Atlas', 'Akteure']) {
      await page.getByRole('tab', { name: 'Analyse' }).click();
      await page.getByRole('tab', { name: view, exact: true }).click();
      await check(`Analyse: ${view}`);
    }
    expect(found).toEqual({});
  });
}
