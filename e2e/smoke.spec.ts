import { expect, test, type Page } from '@playwright/test'

/** Clicks through the concept cards at the start of a lesson, if there are any. */
async function skipConcepts(page: Page) {
  // The lesson is a lazy chunk: wait for it before checking for concept cards.
  await page.getByRole('button', { name: 'Leave lesson' }).waitFor()
  for (let i = 0; i < 6; i++) {
    const next = page.getByRole('button', { name: /^(Continue|Start practice)/ })
    if (!(await next.isVisible())) return
    await next.click()
  }
}

test('landing page: the demo hand can be played', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveTitle('Outsmart · Learn the math of poker')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('The math behind every call.')

  // The flush suit is the one with four cards already on the table; every other card of it is an out.
  const deck = page.getByRole('group', { name: 'Deck' })
  let suit = ''
  for (const s of ['spades', 'hearts', 'diamonds', 'clubs']) {
    const seen = await deck
      .getByRole('group', { name: s })
      .getByLabel(/on the table/)
      .count()
    if (seen === 4) suit = s
  }
  expect(suit).not.toBe('')
  const outs = deck.getByRole('group', { name: suit }).getByRole('button')
  for (const card of await outs.all()) {
    if (!(await card.getAttribute('aria-label'))?.includes('on the table')) await card.click()
  }
  await page.getByRole('button', { name: 'Check' }).click()
  await expect(page.getByText('Right: 9 outs.')).toBeVisible()
  await page.getByRole('button', { name: 'Deal another' }).click()
  await expect(page.getByRole('button', { name: 'Check' })).toBeDisabled()
})

test('lesson 1 starts straight from the landing page, no sign-up', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Start lesson 1' }).first().click()
  await expect(page).toHaveURL(/\/lesson\/hand-rankings$/)
  await skipConcepts(page)
  await expect(page.getByRole('button', { name: /^Check/ })).toBeVisible()
  await expect(page).toHaveTitle('Lesson · Outsmart')
})

test('onboarding leads to the course map', async ({ page }) => {
  await page.goto('/learn')
  await expect(page).toHaveURL(/\/welcome$/)
  await page.getByRole('button', { name: /I know pot odds/ }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('button', { name: 'Start learning' }).click()
  await expect(page).toHaveURL(/\/learn$/)
  await expect(page.getByText('Push or fold').first()).toBeVisible()
})

test('pot odds calculator', async ({ page }) => {
  await page.goto('/tools/pot-odds')
  await page.getByLabel('Pot before the bet').fill('100')
  await page.getByLabel('Villain’s bet').fill('50')
  await expect(page.getByText('Call $50 to win $150.')).toBeVisible()
  await expect(page.getByText('25%', { exact: true }).first()).toBeVisible()
})

test('equity calculator runs in its web worker', async ({ page }) => {
  await page.goto('/tools/equity')
  // Default matchup: aces against kings, preflop, about 82% to 18%.
  await expect(page.getByText(/^8[12]\.\d%$/).first()).toBeVisible({ timeout: 30_000 })
})

test('deep links serve their own page, with a trailing slash too', async ({ page }) => {
  await page.goto('/tools/push-fold/')
  await expect(page).toHaveTitle('Heads-up push/fold charts (Nash) · Outsmart')
  await expect(page.getByRole('heading', { name: 'Push/fold charts' })).toBeVisible()
  await expect(page.getByText('58.6%')).toBeVisible()
})

test.describe('offline', () => {
  test.use({ serviceWorkers: 'allow' })

  test('the app keeps working offline after one visit', async ({ page, context, isMobile }) => {
    test.skip(isMobile, 'One device is enough for the service worker')
    await page.goto('/')
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready
    })
    await page.reload()
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)

    await context.setOffline(true)
    await page.goto('/tools/push-fold')
    await expect(page.getByRole('heading', { name: 'Push/fold charts' })).toBeVisible()
    // The equity worker and its chunk come from the cache too.
    await page.goto('/tools/equity')
    await expect(page.getByText(/^8[12]\.\d%$/).first()).toBeVisible({ timeout: 30_000 })
  })
})
