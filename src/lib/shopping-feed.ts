export const SHOPPING_FEED_SITE_URL = 'https://nahlaaya.com.br'

export interface ShoppingFeedProduct {
  sku: string
  name: string
  brand: string
  concentration: string
  volumeMl: number
  description: string
  slug: string
  image: string
  pixPriceCents: number
  stock: number
}

const GOOGLE_PRODUCT_CATEGORY =
  'Health & Beauty > Personal Care > Cosmetics > Perfume & Cologne'

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function removeInvalidXmlCharacters(value: string): string {
  return [...value]
    .filter((character) => {
      const code = character.codePointAt(0) ?? 0

      return code === 9 || code === 10 || code === 13 || code >= 32
    })
    .join('')
}

function cleanText(value: string): string {
  const text = value
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")

  return removeInvalidXmlCharacters(text).replace(/\s+/g, ' ').trim()
}

function absoluteImage(image: string): string {
  if (!image) {
    return ''
  }

  if (/^https?:\/\//i.test(image)) {
    return image
  }

  return new URL(image, SHOPPING_FEED_SITE_URL).href
}

function productTitle(product: ShoppingFeedProduct): string {
  return `${product.name} ${product.brand} - ${product.concentration} ${product.volumeMl} ml`
}

function productLink(product: ShoppingFeedProduct): string {
  return `${SHOPPING_FEED_SITE_URL}/produto/${encodeURIComponent(product.slug)}`
}

function productPrice(product: ShoppingFeedProduct): string {
  return `${(product.pixPriceCents / 100).toFixed(2)} BRL`
}

export function buildShoppingFeed(products: ShoppingFeedProduct[]): string {
  const items = products.map((product) => {
    const title = cleanText(productTitle(product))
    const description =
      cleanText(product.description) || `${title}. Disponível na Nahla Aya.`
    const image = absoluteImage(product.image)
    const link = productLink(product)

    return [
      '    <item>',
      `      <g:id>${escapeXml(product.sku)}</g:id>`,
      `      <g:title>${escapeXml(title)}</g:title>`,
      `      <g:description>${escapeXml(description)}</g:description>`,
      `      <g:link>${escapeXml(link)}</g:link>`,
      `      <g:image_link>${escapeXml(image)}</g:image_link>`,
      `      <g:availability>${
        product.stock > 0 ? 'in_stock' : 'out_of_stock'
      }</g:availability>`,
      `      <g:price>${escapeXml(productPrice(product))}</g:price>`,
      `      <g:brand>${escapeXml(cleanText(product.brand))}</g:brand>`,
      '      <g:condition>new</g:condition>',
      `      <g:google_product_category>${escapeXml(
        GOOGLE_PRODUCT_CATEGORY,
      )}</g:google_product_category>`,
      '      <g:identifier_exists>no</g:identifier_exists>',
      '    </item>',
    ].join('\n')
  })

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">',
    '  <channel>',
    '    <title>Nahla Aya</title>',
    `    <link>${SHOPPING_FEED_SITE_URL}/</link>`,
    '    <description>Perfumes árabes e importados selecionados pela Nahla Aya.</description>',
    ...items,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n')
}
