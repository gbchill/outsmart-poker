import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router'
import { countPage } from '../lib/analytics.ts'
import { titleFor } from '../seo/site.ts'

/**
 * Root layout: keeps the tab title in step with the page (same titles the build
 * writes), and counts the page view (anonymously, on the published site only).
 */
export function RouteTitle() {
  const { pathname } = useLocation()
  useEffect(() => {
    const title = titleFor(pathname)
    document.title = title
    countPage(pathname, title)
  }, [pathname])
  return <Outlet />
}
