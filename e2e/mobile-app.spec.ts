import { expect, test } from '@playwright/test';

// The rest of the suite blocks service workers so its API fixtures stay isolated.
test.use({ viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true, serviceWorkers: 'allow', reducedMotion: 'reduce' });

test('installs a bilingual shell and reopens the same local campaign offline', async ({ context, page, request }) => {
  const errors: string[] = [];
  context.on('weberror', error => errors.push(error.error().message));
  await page.goto('/de?seed=42');
  const manifest = page.locator('link[rel="manifest"]');
  await expect(manifest).toHaveAttribute('href', '/manifest/de');
  const cdp = await context.newCDPSession(page);
  const detected = await cdp.send('Page.getAppManifest');
  expect(detected.errors).toEqual([]);
  expect(detected.url).toMatch(/\/manifest\/de$/);
  const metadata = await (await request.get('/manifest/de')).json();
  expect(metadata).toMatchObject({ name: 'Mehrheiten', start_url: '/de', scope: '/', display: 'standalone', lang: 'de' });
  for (const size of ['192x192', '512x512']) {
    const icon = metadata.icons.find((entry: { sizes: string }) => entry.sizes === size);
    expect((await request.get(icon.src)).headers()['content-type']).toContain('image/png');
  }

  await page.setViewportSize({ width: 320, height: 640 });
  await expect(page.getByRole('banner').getByRole('link')).toBeInViewport({ ratio: 1 });
  await page.getByRole('button', { name: 'App installieren' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Safari');
  await expect(dialog).toContainText('Android');
  await expect(dialog.getByRole('status')).toContainText('Offline bereit', { timeout: 25_000 });
  expect((await cdp.send('Page.getInstallabilityErrors')).installabilityErrors).toEqual([]);
  await page.keyboard.press('Escape');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.close();

  const english = await context.newPage();
  await english.goto('/en');
  await expect(english.getByRole('button', { name: 'Install app' })).toBeVisible();
  await expect(english.locator('link[rel="manifest"]')).toHaveAttribute('href', '/manifest/en');
  await english.close();

  const game = await context.newPage();
  await game.goto('/de?seed=42');
  await game.getByRole('radiogroup', { name: 'Deine Partei' }).getByRole('radio', { name: /Grüne/ }).click();
  await game.getByRole('button', { name: 'Als Grüne beginnen' }).click();
  await game.getByRole('button', { name: 'Überspringen', exact: true }).click();
  await game.getByRole('button', { name: 'Wer regiert jetzt?' }).click();
  await game.getByRole('button', { name: 'In die Opposition gehen' }).click();
  await expect(game.getByRole('region', { name: 'Deine Ziele' })).toBeVisible();
  const campaign = () => JSON.parse(localStorage.getItem('political-sandbox-v5')!).state.state.gameId;
  const id = await game.evaluate(campaign);
  expect(id).toBeTruthy();
  await game.close();

  const resumed = await context.newPage();
  await resumed.goto(metadata.start_url);
  await expect(resumed.getByRole('region', { name: 'Deine Ziele' })).toContainText('Die Grünen werden bei der Wahl 2029 deutlich stärker.');
  await resumed.getByRole('button', { name: /beginnen$/ }).first().click();
  await expect(resumed.getByRole('main')).toContainText('in der Opposition');
  expect(await resumed.evaluate(campaign)).toEqual(id);
  // On a phone every choice is in view and one is unfolded: look at it, then take it.
  await resumed.getByRole('button', { name: 'Ansehen: Ablehnen', exact: true }).click();
  await resumed.getByRole('button', { name: 'Wählen: Ablehnen', exact: true }).click();
  await resumed.getByRole('tab', { name: 'Analyse' }).click();
  await resumed.getByRole('tab', { name: 'Atlas', exact: true }).click();
  await resumed.getByRole('button', { name: /Ruhrgebiet · Duisburg/ }).click();
  const ruhr = resumed.getByRole('region', { name: 'Duisburg', exact: true });
  await expect(ruhr).toContainText('Nordrhein-Westfalen');
  await expect(ruhr.getByRole('img')).toHaveAccessibleName(/Heute · Kein Bauauftrag · 0 %/);
  await ruhr.getByRole('slider').fill('12');
  await ruhr.getByRole('button', { name: '+6 Mon.' }).click();
  await expect(ruhr.getByRole('img')).toHaveAccessibleName(/Mit Entwurf · Im Bau/);
  await ruhr.getByRole('button', { name: 'Ohne Entwurf', exact: true }).click();
  await expect(ruhr.getByRole('img')).toHaveAccessibleName(/Ohne Entwurf · Kein Bauauftrag · 0 %/);
  await ruhr.getByRole('combobox', { name: /Anteil an den Baukosten/ }).selectOption('40');
  await expect(ruhr.getByRole('img')).toHaveAccessibleName(/Mit Entwurf · Betreiber lehnt ab/);
  // Both renderers read the same projected offer, even offline. CI may
  // have no GPU, in which case the controls and 2D scene must survive.
  const webgl = await resumed.evaluate(() => !!document.createElement('canvas').getContext('webgl2'));
  await ruhr.getByRole('button', { name: '3D', exact: true }).click();
  if (webgl) {
    await expect(ruhr.getByText('3D-Ansicht wird geladen …')).toHaveCount(0);
    await ruhr.getByRole('button', { name: 'Nach links drehen' }).click();
    await expect(ruhr.locator('canvas')).toHaveAccessibleName(/Betreiber lehnt ab/);
    await ruhr.locator('canvas').click();
  } else {
    await expect(ruhr.getByRole('status')).toContainText('3D ist gerade nicht verfügbar');
  }
  await ruhr.getByRole('button', { name: /Mindestförderung von 71 %/ }).click();
  await expect(ruhr.getByRole('img')).toHaveAccessibleName(/Mit Entwurf · Im Bau/);
  if (webgl) {
    await ruhr.locator('canvas').dispatchEvent('webglcontextlost');
    await expect(ruhr.getByText(/3D ist gerade nicht verfügbar/)).toBeVisible();
  }
  await expect(ruhr.locator('svg[role=img]')).toHaveAccessibleName(/Mit Entwurf · Im Bau/);
  await expect(ruhr.getByRole('combobox', { name: /Anteil an den Baukosten/ })).toHaveValue('71');
  await ruhr.getByRole('combobox', { name: /Anteil an den Baukosten/ }).selectOption('85');
  await ruhr.getByRole('combobox', { name: /Verteilung der Projektmittel/ }).selectOption('25');
  await resumed.getByRole('button', { name: 'Leipzig', exact: true }).click();
  const leipzig = resumed.getByRole('region', { name: 'Leipzig (Stadt)' });
  await expect(leipzig.getByRole('slider')).toHaveValue('12');
  await expect(leipzig.getByRole('combobox', { name: /Verteilung der Projektmittel/ })).toHaveValue('25');
  await leipzig.getByRole('button', { name: '+24 Mon.' }).click();
  await expect(leipzig.getByRole('img')).toHaveAccessibleName(/In Betrieb · 100 %/);
  await leipzig.getByRole('button', { name: 'Heute', exact: true }).click();
  await expect(leipzig.getByRole('img')).toHaveAccessibleName(/Heute · Kein Bauauftrag · 0 %/);
  expect(await resumed.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await leipzig.getByRole('button', { name: 'Entwurf bearbeiten' }).click();
  const workshop = resumed.getByRole('dialog', { name: 'Gesetzeswerkstatt' });
  await expect(workshop).toContainText('Förderung für Hafenbahn und Güterhof');
  await expect(workshop.getByRole('table', { name: 'Baufortschritt in 12 Monaten' })).toBeVisible();
  await expect(resumed.getByRole('dialog', { name: 'Gesetzeswerkstatt' })).toContainText('Sondervermögen Infrastruktur');
  expect(await resumed.evaluate(async () => {
    const saved = await Promise.all((await caches.keys()).map(async key => (await caches.open(key)).keys()));
    return saved.flat().map(entry => entry.url).filter(url => url.includes('/api/') || url.includes('seed='));
  })).toEqual([]);
  expect(errors).toEqual([]);
});
