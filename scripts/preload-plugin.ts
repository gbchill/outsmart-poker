import type { OutputBundle, OutputChunk } from 'rolldown'
import type { Plugin, ResolvedConfig } from 'vite'

/** The three font files every page paints with (Latin subsets only). */
const FONTS =
  /\/(geist-latin-wght-normal|geist-mono-latin-wght-normal|instrument-serif-latin-400-normal)-[\w-]+\.woff2$/

export const HOME_PRELOAD_START = '<!-- home-preload -->'
export const HOME_PRELOAD_END = '<!-- /home-preload -->'

/**
 * Cuts the request waterfall on first load:
 * - preloads the fonts, which the browser would otherwise find only after the CSS
 *   is applied and the first text needs them
 * - on the home page, modulepreloads the landing page's chunk and everything it
 *   imports, so they download alongside the entry instead of after it runs.
 *   The block is marked so other pages' HTML (scripts/seo-plugin.ts) drops it.
 */
export function preloadPlugin(): Plugin {
  let config: ResolvedConfig
  return {
    name: 'outsmart-preload',
    apply: 'build',
    configResolved(resolved) {
      config = resolved
    },
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        const bundle = ctx.bundle as OutputBundle | undefined
        if (!bundle) return html
        const href = (file: string) => config.base + file
        const files = Object.values(bundle)
        const fonts = files
          .filter((f) => f.type === 'asset' && FONTS.test(`/${f.fileName}`))
          .map(
            (f) =>
              `<link rel="preload" href="${href(f.fileName)}" as="font" type="font/woff2" crossorigin />`,
          )

        const chunks = files.filter((f): f is OutputChunk => f.type === 'chunk')
        const entry = chunks.find((c) => c.isEntry)
        const landing = chunks.find((c) => c.facadeModuleId?.endsWith('/LandingPage.tsx'))
        const modules: string[] = []
        if (entry && landing) {
          const skip = new Set([entry.fileName, ...entry.imports])
          const seen = new Set<string>()
          const visit = (file: string) => {
            if (seen.has(file) || skip.has(file)) return
            seen.add(file)
            const chunk = bundle[file]
            if (chunk?.type === 'chunk') chunk.imports.forEach(visit)
            modules.push(`<link rel="modulepreload" crossorigin href="${href(file)}" />`)
          }
          visit(landing.fileName)
        }

        const head = [...fonts, HOME_PRELOAD_START, ...modules, HOME_PRELOAD_END].join('\n    ')
        return html.replace('</head>', `    ${head}\n  </head>`)
      },
    },
  }
}
