import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import type { Plugin, ResolvedConfig } from 'vite'
import { SEO_END, SEO_START, headTags, sitemap } from '../src/seo/head.ts'
import { HOME, PAGES } from '../src/seo/site.ts'

const BLOCK = new RegExp(`${SEO_START}[\\s\\S]*?${SEO_END}`)

/**
 * Search and link-preview support for a single-page app on GitHub Pages:
 * - fills the <!-- seo --> block in index.html with the home page's tags
 * - writes a copy of index.html for every public page (tools/equity/index.html
 *   and so on), each with its own title, description and canonical URL, so
 *   those URLs answer 200 instead of going through the 404 fallback
 * - writes 404.html, which Pages serves for any other path (the router takes
 *   it from there), and sitemap.xml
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
      return html.replace(BLOCK, headTags(HOME))
    },
    generateBundle() {
      if (config.command !== 'build') return
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap(PAGES) })
    },
    async writeBundle() {
      const outDir = path.resolve(config.root, config.build.outDir)
      const html = await readFile(path.join(outDir, 'index.html'), 'utf8')
      await writeFile(path.join(outDir, '404.html'), html)
      for (const page of PAGES) {
        if (page.path === HOME.path) continue
        const dir = path.join(outDir, ...page.path.split('/').filter(Boolean))
        await mkdir(dir, { recursive: true })
        await writeFile(path.join(dir, 'index.html'), html.replace(BLOCK, headTags(page)))
      }
    },
  }
}
