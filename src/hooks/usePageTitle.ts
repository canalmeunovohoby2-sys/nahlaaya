import { useEffect } from 'react'
import { siteConfig } from '../config/site'

export function usePageTitle(title?: string) {
  useEffect(() => {
    const isAdminRoute = window.location.pathname.startsWith('/admin')
    const hasManagedSeo = Boolean(
      document.querySelector('link[rel="canonical"][data-nahla-seo]'),
    )

    if (!isAdminRoute && hasManagedSeo) {
      return
    }

    document.title = title
      ? `${title} | ${siteConfig.name}`
      : `${siteConfig.name} — ${siteConfig.tagline}`
  }, [title])
}
