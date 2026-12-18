import { defineConfig } from '@playwright/test'
const live = process.env.PLAYWRIGHT_BASE_URL
const baseURL = live || 'http://127.0.0.1:4173/breachradar-au/'
export default defineConfig({
  testDir: 'tests',
  testMatch: '*.spec.ts',
  timeout: 45000,
  expect: { timeout: 6000 },
  retries: process.env.CI ? 1 : 0,
  use: { baseURL, actionTimeout: 6000, browserName: 'chromium', reducedMotion: 'reduce' },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 960 } } },
    { name: 'tablet', use: { viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true } },
    { name: 'mobile', use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
  webServer: live
    ? undefined
    : {
        command: 'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',
        url: baseURL,
        reuseExistingServer: !process.env.CI,
      },
})
