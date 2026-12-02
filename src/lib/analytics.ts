import { SITE_URL } from '../seo/site.ts'

/*
 * Anonymous visit counts with GoatCounter: no cookies and nothing that
 * identifies anyone. It counts pages as you move around, plus a few events
 * (a lesson finished, setup finished, the app installed). Only the published
 * site counts, so local builds, tests, previews and forks send nothing.
 *
 * Open the site once with #toggle-goatcounter at the end of the URL to stop
 * (or restart) counting your own visits in that browser.
 */
const ENDPOINT = 'https://outsmart-poker.goatcounter.com/count'
const SCRIPT = 'https://gc.zgo.at/count.js'
const MAX_QUEUE = 20

interface Hit {
  path: string
  title?: string
  event?: boolean
}

declare global {
  interface Window {
    goatcounter?: { count?: (hit: Hit) => void }
  }
}

const queue: Hit[] = []
let state: 'idle' | 'loading' | 'ready' = 'idle'

function enabled(): boolean {
  return (
    import.meta.env.PROD &&
    typeof window !== 'undefined' &&
    window.location.hostname === new URL(SITE_URL).hostname
  )
}

function flush() {
  const count = window.goatcounter?.count
  if (!count) return
  while (queue.length) count(queue.shift()!)
}

function load() {
  state = 'loading'
  const script = document.createElement('script')
  script.async = true
  script.src = SCRIPT
  script.dataset.goatcounter = ENDPOINT
  // The app counts its own page changes, so the script mustn't count on load.
  script.dataset.goatcounterSettings = JSON.stringify({ no_onload: true })
  script.onload = () => {
    state = 'ready'
    flush()
  }
  // Blocked or offline: nothing is counted, and nothing else changes.
  script.onerror = () => {
    queue.length = 0
  }
  document.head.appendChild(script)
}

function send(hit: Hit) {
  if (!enabled()) return
  if (queue.length < MAX_QUEUE) queue.push(hit)
  if (state === 'idle') load()
  else if (state === 'ready') flush()
}

/** A page view: the route path without the deploy base, e.g. "/tools/equity". */
export function countPage(path: string, title: string) {
  const clean = path.length > 1 ? path.replace(/\/+$/, '') : path
  send({ path: clean, title })
}

/** A named event, e.g. "lesson-completed/count-outs". */
export function countEvent(name: string, title = name) {
  send({ path: name, title, event: true })
}
