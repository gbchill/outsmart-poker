import { describe, expect, it } from 'vitest'
import { UNITS } from '../curriculum/units.ts'
import { headTags, sitemap, structuredData } from './head.ts'
import { HOME, PAGES, SITE_URL, canonicalUrl, titleFor } from './site.ts'

describe('page metadata', () => {
  it('gives every public page a unique title and a description that fits a search result', () => {
    expect(new Set(PAGES.map((p) => p.title)).size).toBe(PAGES.length)
    for (const page of PAGES) {
      expect(page.description.length, page.path).toBeGreaterThan(70)
      expect(page.description.length, page.path).toBeLessThanOrEqual(200)
    }
  })

  it('titles routes with or without a trailing slash, and private pages too', () => {
    expect(titleFor('/')).toBe(HOME.title)
    expect(titleFor('/tools/equity/')).toBe('Poker equity calculator · Outsmart')
    expect(titleFor('/lesson/count-outs')).toBe('Lesson · Outsmart')
    expect(titleFor('/profile/settings')).toBe('Settings · Outsmart')
    expect(titleFor('/nowhere')).toBe(HOME.title)
  })

  it('builds canonical URLs under the site URL, with a trailing slash like Pages serves them', () => {
    expect(canonicalUrl(HOME)).toBe(SITE_URL)
    expect(canonicalUrl(PAGES.find((p) => p.path === '/tools/push-fold')!)).toBe(
      `${SITE_URL}tools/push-fold/`,
    )
  })
})

describe('head tags', () => {
  it('escapes text and only puts structured data on the home page', () => {
    const page = { path: '/x', title: 'A "quoted" <title>', description: 'Pot & odds' }
    const tags = headTags(page)
    expect(tags).toContain('<title>A &quot;quoted&quot; &lt;title&gt;</title>')
    expect(tags).toContain('content="Pot &amp; odds"')
    expect(tags).not.toContain('application/ld+json')
    expect(headTags(HOME)).toContain('application/ld+json')
  })

  it('describes the app with the real course outline', () => {
    const graph = (structuredData() as { '@graph': Record<string, unknown>[] })['@graph']
    const app = graph.find((n) => (n['@type'] as string[]).includes?.('WebApplication'))!
    expect(app.teaches).toEqual(UNITS.map((u) => u.title))
    expect(app.isAccessibleForFree).toBe(true)
  })

  it('lists every public page in the sitemap', () => {
    const xml = sitemap(PAGES)
    for (const page of PAGES) expect(xml).toContain(`<loc>${canonicalUrl(page)}</loc>`)
  })
})
