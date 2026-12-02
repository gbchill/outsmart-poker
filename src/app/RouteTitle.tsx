import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router'
import { titleFor } from '../seo/site.ts'

/** Root layout: keeps the tab title in step with the page (same titles the build writes). */
export function RouteTitle() {
  const { pathname } = useLocation()
  useEffect(() => {
    document.title = titleFor(pathname)
  }, [pathname])
  return <Outlet />
}
