import { useEffect } from 'react'

export interface SEOHeadProps {
  title: string
  description: string
  canonicalPath: string
  image: string
  type?: 'website' | 'product' | 'article'
  noindex?: boolean
  jsonLd?: Record<string, unknown>[]
}

const MANAGED_ATTRIBUTE = 'data-nahla-seo'
const JSON_LD_ATTRIBUTE = 'data-nahla-seo-jsonld'

function upsertMeta(
  attribute: 'name' | 'property',
  key: string,
  content: string,
): void {
  let element = document.head.querySelector<HTMLMetaElement>(
    `meta[${attribute}="${key}"]`,
  )

  if (!element) {
    element = document.createElement('meta')
    element.setAttribute(attribute, key)
    element.setAttribute(MANAGED_ATTRIBUTE, '')
    document.head.appendChild(element)
  }

  element.setAttribute('content', content)
}

function upsertLink(rel: string, href: string): void {
  let element = document.head.querySelector<HTMLLinkElement>(
    `link[rel="${rel}"]`,
  )

  if (!element) {
    element = document.createElement('link')
    element.setAttribute('rel', rel)
    element.setAttribute(MANAGED_ATTRIBUTE, '')
    document.head.appendChild(element)
  }

  element.setAttribute('href', href)
}

export function SEOHead({
  title,
  description,
  canonicalPath,
  image,
  type = 'website',
  noindex = false,
  jsonLd = [],
}: SEOHeadProps) {
  useEffect(() => {
    document.title = title
    upsertMeta('name', 'description', description)
    upsertMeta('name', 'robots', noindex ? 'noindex,nofollow' : 'index,follow')
    upsertMeta('property', 'og:type', type)
    upsertMeta('property', 'og:site_name', 'Nahla Aya')
    upsertMeta('property', 'og:title', title)
    upsertMeta('property', 'og:description', description)
    upsertMeta('property', 'og:url', canonicalPath)
    upsertMeta('property', 'og:image', image)
    upsertMeta('name', 'twitter:card', 'summary_large_image')
    upsertMeta('name', 'twitter:title', title)
    upsertMeta('name', 'twitter:description', description)
    upsertMeta('name', 'twitter:image', image)
    upsertLink('canonical', canonicalPath)

    for (const script of document.head.querySelectorAll(
      `script[${JSON_LD_ATTRIBUTE}]`,
    )) {
      script.remove()
    }

    for (const schema of jsonLd) {
      const script = document.createElement('script')
      script.type = 'application/ld+json'
      script.setAttribute(JSON_LD_ATTRIBUTE, '')
      script.textContent = JSON.stringify(schema)
      document.head.appendChild(script)
    }
  }, [canonicalPath, description, image, jsonLd, noindex, title, type])

  return null
}
