// Screenshot tour: the scenes a player sees first, on a phone and a laptop.
// Usage: node playtest/tour.mjs [baseUrl] [outDir]   (a production server must run)
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const base = process.argv[2] ?? 'http://127.0.0.1:3100';
const out = process.argv[3] ?? 'playtest-output/tour';
mkdirSync(out, { recursive: true });
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined;
const browser = await chromium.launch(executablePath ? { executablePath } : {});
const shots = [];
async function shot(page, name) { const path = `${out}/${name}.png`; await page.screenshot({ path, fullPage: false }); shots.push(path); }
async function click(page, name) { await page.getByRole('button', { name, exact: true }).first().click({ timeout: 15000 }); await page.waitForTimeout(900); }

for (const [label, viewport] of [['phone', { width: 390, height: 844 }], ['laptop', { width: 1440, height: 900 }]]) {
  const page = await browser.newPage({ viewport, locale: 'de-DE', timezoneId: 'Europe/Berlin', deviceScaleFactor: 1 });
  try {
    await page.goto(`${base}/de?seed=42`); await page.waitForTimeout(2500);
    await shot(page, `${label}-01-landing`);
    await page.mouse.wheel(0, 900); await page.waitForTimeout(800); await shot(page, `${label}-02-landing-scroll`);
    await page.mouse.wheel(0, -2000);
    await click(page, 'Als SPD beginnen'); await shot(page, `${label}-03-election-night`);
    await click(page, 'Zu den Zahlen'); await shot(page, `${label}-04-numbers`);
    await click(page, 'Sitze zeigen'); await click(page, 'Das Land zeigen'); await shot(page, `${label}-05-country`);
    await click(page, 'Zum Telefon'); await click(page, 'Rangehen'); await shot(page, `${label}-06-phone-call`);
    await click(page, 'Weiter zur Einladung'); await shot(page, `${label}-07-invitation-and-mandate`);
    await click(page, 'Delegation schicken'); await page.waitForTimeout(7000); await shot(page, `${label}-08-agreement`);
  } catch (error) { console.error(label, error.message.split('\n')[0]); await shot(page, `${label}-zz-stuck`); }
  await page.close();
}
await browser.close();
console.log(shots.join('\n'));
