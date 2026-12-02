import { MotionConfig } from 'motion/react'
import { lazy, Suspense, useEffect } from 'react'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router'
import { AppShell } from './app/AppShell.tsx'
import { LearnPage } from './features/learn/LearnPage.tsx'
import { PracticePage } from './features/practice/PracticePage.tsx'
import { ProfilePage } from './features/profile/ProfilePage.tsx'
import { ToolsPage } from './features/tools/ToolsPage.tsx'
import { applyTheme, useSettings } from './state/settings.ts'

const Styleguide = lazy(() => import('./features/styleguide/Styleguide.tsx'))

const basename = import.meta.env.BASE_URL.replace(/\/$/, '') || '/'

const router = createBrowserRouter(
  [
    {
      element: <AppShell />,
      children: [
        { index: true, element: <Navigate to="/learn" replace /> },
        { path: 'learn', element: <LearnPage /> },
        { path: 'practice', element: <PracticePage /> },
        { path: 'tools', element: <ToolsPage /> },
        { path: 'profile', element: <ProfilePage /> },
      ],
    },
    ...(import.meta.env.DEV
      ? [
          {
            path: 'styleguide',
            element: (
              <Suspense>
                <Styleguide />
              </Suspense>
            ),
          },
        ]
      : []),
    { path: '*', element: <Navigate to="/learn" replace /> },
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
    </MotionConfig>
  )
}
