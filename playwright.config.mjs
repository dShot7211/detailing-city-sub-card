import { defineConfig, devices } from '@playwright/test';

const { API_URL, API_PORT, PORTAL_TEST_WEB_URL, PORTAL_TEST_PROJECT, PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } = process.env;
if (!PORTAL_TEST_PROJECT || !API_URL || !PORTAL_TEST_WEB_URL) {
  throw new Error('Run npm test, npm run test:api, or npm run test:web to start the isolated test environment.');
}

const webPort = new URL(PORTAL_TEST_WEB_URL).port;

export default defineConfig({
  testDir: './tests',
  reporter: 'list',
  forbidOnly: Boolean(process.env.CI),
  use: { trace: 'retain-on-failure' },
  webServer: [
    {
      command: 'node apps/api/server.js',
      port: Number(API_PORT),
      reuseExistingServer: false,
    },
    ...(PORTAL_TEST_PROJECT === 'api' ? [] : [{
      command: 'node node_modules/next/dist/bin/next start apps/web --hostname 127.0.0.1 -p ' + webPort,
      url: PORTAL_TEST_WEB_URL,
      reuseExistingServer: false,
    }]),
  ],
  projects: [
    { name: 'api', testMatch: '**/api/*.spec.mjs', use: { baseURL: API_URL } },
    {
      name: 'web',
      testMatch: '**/web/*.spec.mjs',
      use: {
        ...devices['Desktop Chrome'],
        baseURL: PORTAL_TEST_WEB_URL,
        launchOptions: { executablePath: PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH },
      },
    },
  ],
});
