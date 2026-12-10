// @ts-check
const { defineConfig, devices } = require('@playwright/test');

// Ensure local test server traffic never routes through an environment HTTP proxy
const bypassHosts = ['127.0.0.1', 'localhost'];
const currentNoProxy = process.env.NO_PROXY || process.env.no_proxy || '';
const mergedNoProxy = [...new Set([...currentNoProxy.split(',').filter(Boolean), ...bypassHosts])].join(',');
process.env.NO_PROXY = mergedNoProxy;
process.env.no_proxy = mergedNoProxy;

module.exports = defineConfig({
  testDir: './tests',
  timeout: 60 * 1000,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : 3,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    viewport: { width: 1280, height: 720 },
  },
  projects: [
    {
      name: 'desktop-chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'mobile-chromium',
      use: { ...devices['Pixel 5'] },
    },
  ],
  webServer: {
    command: 'node tests/static-server.cjs',
    port: 4173,
    reuseExistingServer: !process.env.CI,
    timeout: 30 * 1000,
  },
});
