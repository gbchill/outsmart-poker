// @vitest-environment jsdom
// @vitest-environment-options {"url": "https://gbchill.github.io/outsmart-poker/tools/equity"}
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const counterScripts = () => document.querySelectorAll('script[data-goatcounter]')

describe('anonymous visit counts', () => {
  beforeEach(() => {
    vi.resetModules()
    document.head.innerHTML = ''
    delete window.goatcounter
  })
  afterEach(() => vi.unstubAllEnvs())

  it('sends nothing outside a production build', async () => {
    vi.stubEnv('PROD', false)
    const { countPage } = await import('./analytics.ts')
    countPage('/tools/equity', 'Equity')
    expect(counterScripts()).toHaveLength(0)
  })

  it('on the published site, loads the counter once and sends what was queued', async () => {
    vi.stubEnv('PROD', true)
    const { countEvent, countPage } = await import('./analytics.ts')
    countPage('/tools/equity/', 'Equity')
    countEvent('lesson-completed/count-outs', 'Lesson completed')
    const scripts = counterScripts()
    expect(scripts).toHaveLength(1)
    const script = scripts[0] as HTMLScriptElement
    expect(script.dataset.goatcounter).toBe('https://outsmart-poker.goatcounter.com/count')
    expect(JSON.parse(script.dataset.goatcounterSettings!)).toEqual({ no_onload: true })

    const count = vi.fn()
    window.goatcounter = { count }
    script.onload!(new Event('load'))
    expect(count).toHaveBeenNthCalledWith(1, { path: '/tools/equity', title: 'Equity' })
    expect(count).toHaveBeenNthCalledWith(2, {
      path: 'lesson-completed/count-outs',
      title: 'Lesson completed',
      event: true,
    })

    countPage('/practice', 'Practice')
    expect(count).toHaveBeenLastCalledWith({ path: '/practice', title: 'Practice' })
    expect(counterScripts()).toHaveLength(1)
  })
})
