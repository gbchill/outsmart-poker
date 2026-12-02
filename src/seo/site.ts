/*
 * Where Outsmart is published, and what each public page is called. The
 * build turns this into per-page HTML files with their own <title>,
 * description and canonical URL (see scripts/seo-plugin.ts); the app reads
 * the same table to title the tab as you move around.
 */

/** Absolute URLs (canonical, share image, sitemap) start here. Change it if you fork. */
export const SITE_URL = 'https://gbchill.github.io/outsmart-poker/'
export const REPO_URL = 'https://github.com/gbchill/outsmart-poker'
export const SITE_NAME = 'Outsmart'

export interface PageMeta {
  /** Route path, without the deploy base: "/" or "/tools/equity". */
  path: string
  title: string
  description: string
}

export const HOME: PageMeta = {
  path: '/',
  title: 'Outsmart · Learn the math of poker',
  description:
    'Free, gamified lessons on the math of No-Limit Hold’em: outs, pot odds, equity, EV, combinatorics and push/fold. Every answer is worked out by a real poker engine. No account needed.',
}

/** Public pages worth indexing. Each one gets its own HTML file at build time. */
export const PAGES: readonly PageMeta[] = [
  HOME,
  {
    path: '/practice',
    title: 'Practice · Outsmart',
    description:
      'Review the questions you missed on a spaced schedule, or race a 60-second pot-odds sprint.',
  },
  {
    path: '/tools',
    title: 'Poker calculators · Outsmart',
    description:
      'Free poker math calculators: pot odds and EV, exact equity, outs, range combos, 6-max opening ranges and heads-up push/fold charts.',
  },
  {
    path: '/tools/hand-rankings',
    title: 'Poker hand rankings chart · Outsmart',
    description:
      'Every poker hand from straight flush to high card, strongest first: the rule in a sentence, an example of each, and how often five cards make it.',
  },
  {
    path: '/tools/pot-odds',
    title: 'Pot odds and EV calculator · Outsmart',
    description:
      'Enter the pot and the bet to see the equity a call needs, how often you must defend against it, and what calling is worth.',
  },
  {
    path: '/tools/equity',
    title: 'Poker equity calculator · Outsmart',
    description:
      'Texas Hold’em equity for two or more players on any board: exact over every runout for known hands, sampled when a player holds a range.',
  },
  {
    path: '/tools/outs',
    title: 'Outs calculator · Outsmart',
    description:
      'Pick your hand and a flop or turn to see every card that improves it, with the rule of 2 and 4 next to the exact odds.',
  },
  {
    path: '/tools/ranges',
    title: 'Range and combo builder · Outsmart',
    description:
      'Paint a range on the 13 × 13 grid or type it in standard notation, and count its combos, with the cards on the board taken out.',
  },
  {
    path: '/tools/opening',
    title: '6-max opening ranges by seat · Outsmart',
    description:
      'Which hands to raise first in from each seat at a 6-max table with 100bb stacks, as a grid and in range notation.',
  },
  {
    path: '/tools/push-fold',
    title: 'Heads-up push/fold charts (Nash) · Outsmart',
    description:
      'Nash equilibrium shoving and calling ranges for heads-up play from 1 to 25 big blinds, solved by Outsmart’s own engine.',
  },
]

/** Tab titles for pages that aren't indexed (they are personal or mid-session). */
const PRIVATE_TITLES: readonly [prefix: string, title: string][] = [
  // The course map sends visitors without progress (crawlers too) to onboarding.
  ['/learn', 'Course · Outsmart'],
  ['/lesson/', 'Lesson · Outsmart'],
  ['/practice/review', 'Review · Outsmart'],
  ['/practice/sprint', 'Sprint · Outsmart'],
  ['/profile/settings', 'Settings · Outsmart'],
  ['/profile', 'Profile · Outsmart'],
  ['/welcome', 'Welcome · Outsmart'],
]

const trim = (path: string) => (path.length > 1 ? path.replace(/\/+$/, '') : path)

/** The title for a route path (without the deploy base). */
export function titleFor(path: string): string {
  const p = trim(path)
  const page = PAGES.find((pg) => pg.path === p)
  if (page) return page.title
  return PRIVATE_TITLES.find(([prefix]) => p.startsWith(prefix))?.[1] ?? HOME.title
}

/** The canonical URL of a page: "/tools/equity" → ".../outsmart-poker/tools/equity/". */
export function canonicalUrl(page: PageMeta): string {
  return page.path === '/' ? SITE_URL : `${SITE_URL}${page.path.slice(1)}/`
}
