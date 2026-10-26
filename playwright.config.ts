import { defineConfig, devices } from '@playwright/test';

/*
 * PLAYWRIGHT_CHROMIUM_EXECUTABLE: a Chromium already on the machine, for
 * environments whose preinstalled browser is not the build this Playwright
 * version expects (cloud sessions: /opt/pw-browsers/chromium).
 * E2E_SKIP_BUILD=1: start the existing production build instead of building.
 */
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?.trim();
const start = 'npm run start -- --hostname 127.0.0.1 --port 3100';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://127.0.0.1:3100',
    locale: 'de-DE',
    timezoneId: 'Europe/Berlin',
    actionTimeout: 10_000,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    serviceWorkers: 'block',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 1000 }, ...(executablePath ? { launchOptions: { executablePath } } : {}) } },
  ],
  webServer: {
    command: process.env.E2E_SKIP_BUILD === '1' ? start : `npm run build && ${start}`,
    url: 'http://127.0.0.1:3100/de',
    reuseExistingServer: false,
    timeout: 180_000,
    env: { NEXT_TELEMETRY_DISABLED: '1', OPENAI_API_KEY: '' },
  },
});
