/*
 * Renders the share image (public/og-image.png, 1200 × 630) from the
 * dev-only /og-card route, so it is drawn with the app's real components.
 * Uses the installed Chrome locally; set PLAYWRIGHT_CHROMIUM=1 to use
 * Playwright's own Chromium instead.
 */
import { chromium } from '@playwright/test'
import { createServer } from 'vite'

const PORT = 5199
const server = await createServer({ server: { port: PORT, strictPort: true }, logLevel: 'error' })
await server.listen()
const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM ? {} : { channel: 'chrome' })
try {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 630 },
    deviceScaleFactor: 1,
    colorScheme: 'dark',
    reducedMotion: 'reduce',
  })
  await page.goto(`http://localhost:${PORT}/og-card`)
  await page.waitForSelector('[data-og-ready]')
  await page.evaluate('document.fonts.ready')
  await page.screenshot({ path: 'public/og-image.png' })
  console.log('Wrote public/og-image.png')
} finally {
  await browser.close()
  await server.close()
}
