/*
 * Captures the README's screenshots and demo GIF from the running app:
 *   docs/media/demo.gif        the landing page's playable hand, desktop
 *   docs/media/landing.png     the landing page, desktop, dark
 *   docs/media/learn.png       the course map, phone, light
 *   docs/media/lesson.png      a call-or-fold question, phone, light
 *   docs/media/push-fold.png   the push/fold charts, desktop, dark
 * Needs ffmpeg on the PATH for the GIF. Uses the installed Chrome; set
 * PLAYWRIGHT_CHROMIUM=1 to use Playwright's own Chromium.
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { chromium, type Browser, type BrowserContextOptions, type Page } from '@playwright/test'
import { createServer } from 'vite'

const PORT = 5198
const BASE = `http://localhost:${PORT}`
const OUT = 'docs/media'
const DESKTOP = { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 }
const PHONE = {
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
}

mkdirSync(OUT, { recursive: true })
const server = await createServer({ server: { port: PORT, strictPort: true }, logLevel: 'error' })
await server.listen()
const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM ? {} : { channel: 'chrome' })

async function open(b: Browser, options: BrowserContextOptions, theme: 'dark' | 'light') {
  const context = await b.newContext({ ...options, colorScheme: theme })
  await context.addInitScript((t) => localStorage.setItem('outsmart:theme', t), theme)
  return { context, page: await context.newPage() }
}

const settle = (page: Page, ms = 600) => page.waitForTimeout(ms)

/** Taps every out in the landing page's demo hand, one at a time. */
async function playDemo(page: Page, delay: number) {
  const deck = page.getByRole('group', { name: 'Deck' })
  for (const suit of ['spades', 'hearts', 'diamonds', 'clubs']) {
    const group = deck.getByRole('group', { name: suit })
    if ((await group.getByLabel(/on the table/).count()) !== 4) continue
    for (const card of await group.getByRole('button').all()) {
      if ((await card.getAttribute('aria-label'))?.includes('on the table')) continue
      await card.click()
      await page.waitForTimeout(delay)
    }
  }
  await page.getByRole('button', { name: 'Check' }).click()
}

try {
  // Landing page, still and animated.
  {
    const { context, page } = await open(browser, DESKTOP, 'dark')
    await page.goto(`${BASE}/`)
    await page.evaluate('document.fonts.ready')
    await settle(page, 1200)
    await page.screenshot({ path: `${OUT}/landing.png` })
    await context.close()
  }
  {
    const videoDir = mkdtempSync(path.join(tmpdir(), 'outsmart-video-'))
    const { context, page } = await open(
      browser,
      { ...DESKTOP, recordVideo: { dir: videoDir, size: DESKTOP.viewport } },
      'dark',
    )
    await page.goto(`${BASE}/`)
    await page.evaluate('document.fonts.ready')
    await settle(page, 1500)
    await playDemo(page, 260)
    await settle(page, 2600)
    await page.getByRole('button', { name: 'Deal another' }).click()
    await settle(page, 1600)
    await context.close()
    const video = path.join(videoDir, readdirSync(videoDir)[0]!)
    // Crop to the hero, 12 fps, a shared 128-colour palette: small enough for a README.
    execFileSync('ffmpeg', [
      '-y',
      '-loglevel',
      'error',
      '-i',
      video,
      '-vf',
      'crop=1280:720:0:40,fps=12,scale=960:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle',
      '-loop',
      '0',
      `${OUT}/demo.gif`,
    ])
    rmSync(videoDir, { recursive: true, force: true })
  }

  // Phone: onboard as someone who knows pot odds, then the course map and a lesson.
  {
    const { context, page } = await open(browser, PHONE, 'light')
    await page.goto(`${BASE}/welcome`)
    await page.getByRole('button', { name: /I know pot odds/ }).click()
    await page.getByRole('button', { name: 'Continue' }).click()
    await page.getByRole('button', { name: 'Start learning' }).click()
    await page.waitForURL(/\/learn$/)
    await page.evaluate('document.fonts.ready')
    // Centre the map on where this learner picks up.
    await page
      .getByText('Up next')
      .evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }))
    await settle(page, 1000)
    await page.screenshot({ path: `${OUT}/learn.png` })

    await page.goto(`${BASE}/lesson/call-fold-draws`)
    await page.getByRole('button', { name: 'Leave lesson' }).waitFor()
    await settle(page, 600)
    for (let i = 0; i < 6; i++) {
      const next = page.getByRole('button', { name: /^(Continue|Start practice)/ })
      if (!(await next.isVisible())) break
      await next.click()
      await settle(page, 500)
    }
    await settle(page, 1000)
    await page.screenshot({ path: `${OUT}/lesson.png` })
    await context.close()
  }

  // Desktop tool.
  {
    const { context, page } = await open(browser, DESKTOP, 'dark')
    await page.goto(`${BASE}/tools/push-fold`)
    await page.evaluate('document.fonts.ready')
    await settle(page, 800)
    await page.screenshot({ path: `${OUT}/push-fold.png` })
    await context.close()
  }
  console.log(`Wrote ${readdirSync(OUT).join(', ')} to ${OUT}/`)
} finally {
  await browser.close()
  await server.close()
}
