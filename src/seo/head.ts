import { UNITS } from '../curriculum/units.ts'
import { HOME, REPO_URL, SITE_NAME, SITE_URL, canonicalUrl, type PageMeta } from './site.ts'

/** The share image: 1200 × 630, rendered from real components by `npm run og`. */
export const OG_IMAGE = {
  file: 'og-image.png',
  width: 1200,
  height: 630,
  alt: 'Outsmart: the math behind every call. A drawing hand on a poker table, with its outs counted and the equity a call needs.',
}

const esc = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** Marks the generated block in index.html so the build can swap it per page. */
export const SEO_START = '<!-- seo -->'
export const SEO_END = '<!-- /seo -->'

/** Structured data for the home page: the site, the app and its source code. */
export function structuredData(): object {
  const app = `${SITE_URL}#app`
  const image = SITE_URL + OG_IMAGE.file
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}#website`,
        url: SITE_URL,
        name: SITE_NAME,
        description: HOME.description,
        inLanguage: 'en',
      },
      {
        '@type': ['WebApplication', 'LearningResource'],
        '@id': app,
        name: SITE_NAME,
        url: SITE_URL,
        description: HOME.description,
        image,
        applicationCategory: 'EducationalApplication',
        operatingSystem: 'Any. Runs in a web browser and installs as a progressive web app.',
        browserRequirements: 'Requires JavaScript.',
        isAccessibleForFree: true,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        inLanguage: 'en',
        learningResourceType: 'Interactive lessons and calculators',
        educationalLevel: 'Beginner to intermediate',
        teaches: UNITS.map((u) => u.title),
        license: 'https://opensource.org/licenses/MIT',
        isPartOf: { '@id': `${SITE_URL}#website` },
      },
      {
        '@type': 'SoftwareSourceCode',
        '@id': `${REPO_URL}#code`,
        name: 'outsmart-poker',
        codeRepository: REPO_URL,
        programmingLanguage: 'TypeScript',
        runtimePlatform: 'Web browser',
        license: 'https://opensource.org/licenses/MIT',
        targetProduct: { '@id': app },
      },
    ],
  }
}

/** Everything a page needs in <head> for search and link previews. */
export function headTags(page: PageMeta): string {
  const url = canonicalUrl(page)
  const image = SITE_URL + OG_IMAGE.file
  const lines = [
    `<title>${esc(page.title)}</title>`,
    `<meta name="description" content="${esc(page.description)}" />`,
    `<link rel="canonical" href="${url}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${SITE_NAME}" />`,
    `<meta property="og:locale" content="en_US" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:title" content="${esc(page.title)}" />`,
    `<meta property="og:description" content="${esc(page.description)}" />`,
    `<meta property="og:image" content="${image}" />`,
    `<meta property="og:image:width" content="${OG_IMAGE.width}" />`,
    `<meta property="og:image:height" content="${OG_IMAGE.height}" />`,
    `<meta property="og:image:alt" content="${esc(OG_IMAGE.alt)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${esc(page.title)}" />`,
    `<meta name="twitter:description" content="${esc(page.description)}" />`,
    `<meta name="twitter:image" content="${image}" />`,
    `<meta name="twitter:image:alt" content="${esc(OG_IMAGE.alt)}" />`,
  ]
  if (page.path === HOME.path) {
    // `<` can't appear raw inside a script element, so escape it in the JSON.
    const json = JSON.stringify(structuredData()).replace(/</g, '\\u003c')
    lines.push(`<script type="application/ld+json">${json}</script>`)
  }
  return [SEO_START, ...lines, SEO_END].join('\n    ')
}

/** sitemap.xml for the public pages. */
export function sitemap(pages: readonly PageMeta[]): string {
  const urls = pages.map((p) => `  <url><loc>${canonicalUrl(p)}</loc></url>`).join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`
}
