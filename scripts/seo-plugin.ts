import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import type { Plugin, ResolvedConfig } from 'vite'
import { SEO_END, SEO_START, headTags, sitemap } from '../src/seo/head.ts'
import { HOME, PAGES, SITE_URL } from '../src/seo/site.ts'
import { HOME_PRELOAD_END, HOME_PRELOAD_START } from './preload-plugin.ts'

const BLOCK = new RegExp(`${SEO_START}[\\s\\S]*?${SEO_END}`)
const HOME_ONLY = new RegExp(`\\s*${HOME_PRELOAD_START}[\\s\\S]*?${HOME_PRELOAD_END}`)

/**
 * Search and link-preview support for a single-page app on GitHub Pages:
 * - fills the <!-- seo --> block in index.html with the home page's tags
 * - writes a copy of index.html for every public page (tools/equity/index.html
 *   and so on), each with its own title, description and canonical URL, so
 *   those URLs answer 200 instead of going through the 404 fallback
 * - writes 404.html, which Pages serves for any other path (the router takes
 *   it from there), sitemap.xml and robots.txt
 */
export function seoPages(): Plugin {
  let config: ResolvedConfig
  return {
    name: 'outsmart-seo',
    configResolved(resolved) {
      config = resolved
    },
    transformIndexHtml(html) {
      if (!BLOCK.test(html)) throw new Error('index.html is missing the <!-- seo --> block')
      return html.replace(BLOCK, () => headTags(HOME))
    },
    generateBundle() {
      if (config.command !== 'build') return
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap(PAGES) })
      // Crawlers only read robots.txt at the host root, so on a project page this one is
      // informational; it keeps local audits honest and points at the sitemap.
      this.emitFile({
        type: 'asset',
        fileName: 'robots.txt',
        source: `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}sitemap.xml\n`,
      })
    },
    async writeBundle() {
      const outDir = path.resolve(config.root, config.build.outDir)
      const home = await readFile(path.join(outDir, 'index.html'), 'utf8')
      // Other pages don't need the landing page's modules preloaded.
      const html = home.replace(HOME_ONLY, () => '')
      await writeFile(path.join(outDir, '404.html'), html)
      for (const page of PAGES) {
        if (page.path === HOME.path) continue
        const dir = path.join(outDir, ...page.path.split('/').filter(Boolean))
        await mkdir(dir, { recursive: true })
        await writeFile(
          path.join(dir, 'index.html'),
          html.replace(BLOCK, () => headTags(page)),
        )
      }
    },
  }
}
