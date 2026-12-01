import { defineConfig, devices } from '@playwright/test'
export default defineConfig({
  testDir: './tests/e2e', fullyParallel: false,
  use: { trace: 'retain-on-failure' },
  webServer: {
    command: 'npm run dev', env: { BROWSER: 'none' },
    wait: { stdout: /Local:\s+(?<fitness_test_url>http:\/\/localhost:\d+\/)/ },
    reuseExistingServer: false
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }, { name: 'mobile', use: { ...devices['Pixel 7'] } }]
})
