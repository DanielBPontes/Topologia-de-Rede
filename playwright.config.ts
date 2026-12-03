import { defineConfig, devices } from '@playwright/test'

const url = process.env.NETWORK_STUDIO_TEST_URL ?? 'http://127.0.0.1:5176'

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  workers: 3,
  use: {
    ...devices['Desktop Chrome'],
    viewport: { width: 1440, height: 900 },
    baseURL: url,
    launchOptions: { executablePath: process.env.NETWORK_STUDIO_CHROMIUM },
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm exec vite -- --host 127.0.0.1 --port 5176 --strictPort',
    url,
    reuseExistingServer: true,
  },
})
