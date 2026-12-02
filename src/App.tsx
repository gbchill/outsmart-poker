import { MotionConfig } from 'motion/react'
import { lazy, Suspense, useEffect, type ReactNode } from 'react'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router'
import { AppShell } from './app/AppShell.tsx'
import { PwaToasts } from './app/PwaToasts.tsx'
import { RouteTitle } from './app/RouteTitle.tsx'
import { Toaster } from './components/Toaster.tsx'
import './state/install.ts'
import { applyTheme, useSettings } from './state/settings.ts'

// Each page is its own chunk, so the first load only ships what it shows.
const LandingPage = lazy(() =>
  import('./features/landing/LandingPage.tsx').then((m) => ({ default: m.LandingPage })),
)
const LearnPage = lazy(() =>
  import('./features/learn/LearnPage.tsx').then((m) => ({ default: m.LearnPage })),
)
const LessonPage = lazy(() =>
  import('./features/lesson/LessonPage.tsx').then((m) => ({ default: m.LessonPage })),
)
const WelcomePage = lazy(() =>
  import('./features/onboarding/WelcomePage.tsx').then((m) => ({ default: m.WelcomePage })),
)
const PracticePage = lazy(() =>
  import('./features/practice/PracticePage.tsx').then((m) => ({ default: m.PracticePage })),
)
const ReviewPage = lazy(() =>
  import('./features/practice/ReviewPage.tsx').then((m) => ({ default: m.ReviewPage })),
)
const SprintPage = lazy(() =>
  import('./features/practice/SprintPage.tsx').then((m) => ({ default: m.SprintPage })),
)
const ToolsPage = lazy(() =>
  import('./features/tools/ToolsPage.tsx').then((m) => ({ default: m.ToolsPage })),
)
const HandRankingsPage = lazy(() =>
  import('./features/tools/HandRankingsPage.tsx').then((m) => ({ default: m.HandRankingsPage })),
)
const PotOddsTool = lazy(() =>
  import('./features/tools/PotOddsTool.tsx').then((m) => ({ default: m.PotOddsTool })),
)
const EquityTool = lazy(() =>
  import('./features/tools/EquityTool.tsx').then((m) => ({ default: m.EquityTool })),
)
const OutsTool = lazy(() =>
  import('./features/tools/OutsTool.tsx').then((m) => ({ default: m.OutsTool })),
)
const RangesTool = lazy(() =>
  import('./features/tools/RangesTool.tsx').then((m) => ({ default: m.RangesTool })),
)
const SettingsPage = lazy(() =>
  import('./features/profile/SettingsPage.tsx').then((m) => ({ default: m.SettingsPage })),
)
const OpeningRangesTool = lazy(() =>
  import('./features/tools/OpeningRangesTool.tsx').then((m) => ({ default: m.OpeningRangesTool })),
)
const PushFoldTool = lazy(() =>
  import('./features/tools/PushFoldTool.tsx').then((m) => ({ default: m.PushFoldTool })),
)
const ProfilePage = lazy(() =>
  import('./features/profile/ProfilePage.tsx').then((m) => ({ default: m.ProfilePage })),
)
const Styleguide = lazy(() => import('./features/styleguide/Styleguide.tsx'))
const OgCard = lazy(() => import('./features/og/OgCard.tsx'))

const basename = import.meta.env.BASE_URL.replace(/\/$/, '') || '/'

/** Quiet placeholder while a page chunk loads (usually a few milliseconds). */
function PageLoader() {
  return (
    <div className="grid min-h-[50dvh] place-items-center" aria-busy="true" aria-label="Loading">
      <span className="size-6 animate-spin rounded-full border-2 border-line border-t-brand" />
    </div>
  )
}

const page = (node: ReactNode) => <Suspense fallback={<PageLoader />}>{node}</Suspense>

const router = createBrowserRouter(
  [
    {
      element: <RouteTitle />,
      children: [
        { index: true, element: page(<LandingPage />) },
        {
          element: <AppShell />,
          children: [
            { path: 'learn', element: page(<LearnPage />) },
            { path: 'practice', element: page(<PracticePage />) },
            { path: 'tools', element: page(<ToolsPage />) },
            { path: 'tools/hand-rankings', element: page(<HandRankingsPage />) },
            { path: 'tools/pot-odds', element: page(<PotOddsTool />) },
            { path: 'tools/equity', element: page(<EquityTool />) },
            { path: 'tools/outs', element: page(<OutsTool />) },
            { path: 'tools/ranges', element: page(<RangesTool />) },
            { path: 'tools/opening', element: page(<OpeningRangesTool />) },
            { path: 'tools/push-fold', element: page(<PushFoldTool />) },
            { path: 'profile', element: page(<ProfilePage />) },
            { path: 'profile/settings', element: page(<SettingsPage />) },
          ],
        },
        { path: 'lesson/:skillId', element: page(<LessonPage />) },
        { path: 'practice/review', element: page(<ReviewPage />) },
        { path: 'practice/sprint', element: page(<SprintPage />) },
        { path: 'welcome', element: page(<WelcomePage />) },
        ...(import.meta.env.DEV
          ? [
              { path: 'styleguide', element: page(<Styleguide />) },
              { path: 'og-card', element: page(<OgCard />) },
            ]
          : []),
        { path: '*', element: <Navigate to="/" replace /> },
      ],
    },
  ],
  { basename },
)

function ThemeSync() {
  const theme = useSettings((s) => s.theme)
  useEffect(() => {
    applyTheme(theme)
    if (theme !== 'system') return
    const media = window.matchMedia('(prefers-color-scheme: light)')
    const onChange = () => applyTheme('system')
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [theme])
  return null
}

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeSync />
      <RouterProvider router={router} />
      <Toaster />
      <PwaToasts />
    </MotionConfig>
  )
}
