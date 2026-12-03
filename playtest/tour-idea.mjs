// Screenshot tour of the idea mode (wealth tax), phone and laptop.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const base = process.argv[2] ?? 'http://127.0.0.1:3100';
const out = process.argv[3] ?? 'playtest-output/tour';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE } : {});
for (const [label, viewport] of [['phone', { width: 390, height: 844 }], ['laptop', { width: 1440, height: 900 }]]) {
  const page = await browser.newPage({ viewport, locale: 'de-DE', timezoneId: 'Europe/Berlin' });
  const shot = async name => { await page.waitForTimeout(800); await page.screenshot({ path: `${out}/${label}-idea-${name}.png` }); };
  try {
    await page.goto(`${base}/de?seed=42`);
    await page.getByRole('button', { name: 'Eine Idee durchspielen' }).click(); await shot('01-ask');
    await page.getByRole('button', { name: 'Eine Vermögensteuer einführen' }).click();
    await page.getByRole('button', { name: 'Idee lesen lassen' }).click();
    const drafted = page.getByRole('article', { name: 'Wie gedacht' });
    await drafted.waitFor({ timeout: 60000 }); await shot('02-routes');
    await drafted.getByRole('button', { name: 'Durchspielen' }).click();
    const before = page.getByRole('group', { name: 'Koalitionsausschuss: Ihr Entwurf würde heute scheitern' });
    await before.waitFor({ timeout: 60000 }); await shot('03-fork');
    await before.getByRole('button', { name: /^Abstimmen lassen/ }).click();
    const failed = page.getByRole('group', { name: 'Gescheitert im Koalitionsausschuss' });
    await failed.waitFor({ timeout: 60000 }); await shot('04-defeat');
    await failed.getByRole('button', { name: /^Neu ansetzen – Tauschgeschäft/ }).first().click();
    await page.getByRole('button', { name: 'Bis zur nächsten Entscheidung' }).click();
    await page.getByRole('region', { name: 'Mit Ihrer Idee und ohne' }).waitFor({ timeout: 180000 }); await shot('05-debrief');
    await page.getByRole('button', { name: 'In dieser Welt weiterregieren' }).click(); await shot('06-goals');
  } catch (error) { console.error(label, error.message.split('\n')[0]); await shot('zz-stuck'); }
  await page.close();
}
await browser.close();
