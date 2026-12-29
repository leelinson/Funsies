import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  use: { baseURL: 'http://localhost:3111', launchOptions: { executablePath: process.env.CH } },
  webServer: { command: 'npx next build && npx next start -p 3111', url: 'http://localhost:3111', timeout: 120_000 },
})
