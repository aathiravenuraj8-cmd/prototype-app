import { defineConfig } from '@playwright/test';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// E2E runs on its own ports with a fresh temp-file database, so it never touches dev data.
const WEB = 5180;
const API = 8010;

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${WEB}`,
    // Uses the Chrome already installed on the machine (no browser download). Set PW_CHANNEL=msedge for Edge;
    // on one test machine Edge's process crashed after PDF downloads, so Chrome is the default.
    channel: process.env.PW_CHANNEL ?? 'chrome',
    trace: 'retain-on-failure',
    acceptDownloads: true,
  },
  projects: [
    { name: 'mobile', use: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true } },
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
  ],
  webServer: [
    {
      command: `node scripts/run-api.mjs --port ${API}`,
      url: `http://127.0.0.1:${API}/health`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        FINSHELD_DB_URL: `sqlite:///${join(tmpdir(), `finshield-e2e-${Date.now()}.db`).replace(/\\/g, '/')}`,
        FINSHELD_CORS_ORIGINS: `http://localhost:${WEB},http://127.0.0.1:${WEB}`,
        FINSHELD_RATE_LIMIT: '1000/minute',
      },
    },
    {
      command: `npx vite --port ${WEB} --strictPort`,
      url: `http://localhost:${WEB}`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: { VITE_API_URL: `http://127.0.0.1:${API}` },
    },
  ],
});
