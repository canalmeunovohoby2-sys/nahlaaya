import { useLocation } from 'react-router-dom'
import {
  getCatalogProducts,
  getOfferProducts,
  getProductBySlug,
  getProductsByCategory,
} from '../../lib/catalog'
import { useCatalog } from '../../context/CatalogContext'
import { businessInfo } from '../../data/business-info'
import { legalLinks } from '../../data/legal'
import { buildProductMetaDescription } from '../../lib/product-description'
import { SEOHead } from './SEOHead'
import type { Product, ProductCategory } from '../../types/product'

const SITE_URL = 'https://nahlaaya.com.br'
const HOME_IMAGE = '/images/bannerhero1.png'

interface CategoryPage {
  title: string
  description: string
  image: string
  category?: ProductCategory
  offersOnly?: boolean
}

const categoryPages: Record<string, CategoryPage> = {
  '/perfumes': {
    title: 'Todos os Perfumes | Nahla Aya',
    description:
      'Explore a coleção completa de perfumes árabes e importados da Nahla Aya. Encontre sua próxima fragrância com curadoria e atendimento próximo.',
    image: '/images/bannerhero1.png',
  },
  '/femininos': {
    title: 'Perfumes Femininos | Nahla Aya',
    description:
      'Perfumes femininos selecionados pela Nahla Aya para acompanhar cada momento, do dia a dia às ocasiões especiais.',
    image: '/images/bannerhero2.png',
    category: 'feminino',
  },
  '/masculinos': {
    title: 'Perfumes Masculinos | Nahla Aya',
    description:
      'Fragrâncias masculinas marcantes e sofisticadas, selecionadas para diferentes estilos e ocasiões.',
    image: '/images/bannerhero1.png',
    category: 'masculino',
  },
  '/compartilhaveis': {
    title: 'Perfumes Compartilháveis | Nahla Aya',
    description:
      'Perfumes versáteis para compartilhar: fragrâncias que funcionam bem em diferentes estilos e momentos.',
    image: '/images/bannerhero2.png',
    category: 'compartilhavel',
  },
  '/ofertas': {
    title: 'Ofertas de Perfumes | Nahla Aya',
    description:
      'Confira as condições especiais da Nahla Aya em uma seleção de perfumes árabes e importados.',
    image: '/images/bannerhero1.png',
    offersOnly: true,
  },
}

const legalDescriptions: Record<string, string> = Object.fromEntries(
  legalLinks.map((link) => [link.to, link.description]),
)

function absolute(path: string): string {
  if (path.startsWith('http://') || path.startsWith('https://')) {
    return path
  }

  return new URL(path, SITE_URL).href
}

function cleanPath(pathname: string): string {
  if (pathname === '/') {
    return '/'
  }

  return pathname.replace(/\/+$/, '')
}

function productDescription(product: Product): string {
  const description = product.description?.trim() ?? ''

  if (description) {
    return description
  }

  return `${product.name} da ${product.brand}, ${product.concentration} ${product.volumeMl} ml. Perfume selecionado pela Nahla Aya, com pagamento via Pix, cartão à vista ou crédito em até 3x.`
}

function productImage(product: Product): string {
  return absolute(product.images[0] ?? '/logosite.png')
}

function breadcrumbSchema(items: { name: string; url: string }[]): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  }
}

function productSchema(product: Product, canonical: string): Record<string, unknown> {
  const availability =
    product.stock > 0
      ? 'https://schema.org/InStock'
      : 'https://schema.org/OutOfStock'

  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    image: product.images.map(absolute),
    description: productDescription(product),
    sku: product.sku ?? product.id,
    brand: {
      '@type': 'Brand',
      name: product.brand,
    },
    offers: {
      '@type': 'Offer',
      url: canonical,
      priceCurrency: 'BRL',
      price: product.pixPrice.toFixed(2),
      availability,
      itemCondition: 'https://schema.org/NewCondition',
    },
  }
}

function categorySchema(
  title: string,
  products: Product[],
  canonical: string,
): Record<string, unknown>[] {
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: title,
      url: canonical,
      numberOfItems: products.length,
      itemListElement: products.map((product, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        url: `${SITE_URL}/produto/${encodeURIComponent(product.slug)}`,
        name: product.name,
      })),
    },
    breadcrumbSchema([
      { name: 'Início', url: `${SITE_URL}/` },
      { name: title.replace(' | Nahla Aya', ''), url: canonical },
    ]),
  ]
}

export function RouteSEO() {
  useCatalog()
  const { pathname } = useLocation()
  const path = cleanPath(pathname)
  const canonicalPath = `${SITE_URL}${path === '/' ? '/' : path}`

  if (path === '/sobre' || path === '/contato') {
    return null
  }

  if (path === '/') {
    return (
      <SEOHead
        title="Nahla Aya — Perfumaria árabe e importada"
        description="Descubra perfumes árabes e importados selecionados pela Nahla Aya. Uma curadoria de fragrâncias para acompanhar cada momento."
        canonicalPath={SITE_URL + '/'}
        image={absolute(HOME_IMAGE)}
        jsonLd={[
          {
            '@context': 'https://schema.org',
            '@type': 'Organization',
            name: businessInfo.legalName || 'Nahla Aya',
            url: SITE_URL,
            logo: absolute('/logosite.png'),
            ...(businessInfo.supportEmail
              ? { email: businessInfo.supportEmail }
              : {}),
            ...(businessInfo.whatsappNumber
              ? { telephone: `+${businessInfo.whatsappNumber}` }
              : {}),
            ...(businessInfo.instagramUrl
              ? { sameAs: [businessInfo.instagramUrl] }
              : {}),
            ...(businessInfo.commercialAddress
              ? {
                  address: {
                    '@type': 'PostalAddress',
                    streetAddress: businessInfo.commercialAddress,
                  },
                }
              : {}),
            ...(businessInfo.cnpj ? { taxID: businessInfo.cnpj } : {}),
          },
          {
            '@context': 'https://schema.org',
            '@type': 'WebSite',
            name: 'Nahla Aya',
            url: SITE_URL,
            potentialAction: {
              '@type': 'SearchAction',
              target: `${SITE_URL}/perfumes?busca={search_term_string}`,
              'query-input': 'required name=search_term_string',
            },
          },
        ]}
      />
    )
  }

  const productMatch = path.match(/^\/produto\/([^/]+)$/)

  if (productMatch) {
    let slug = productMatch[1]

    try {
      slug = decodeURIComponent(slug)
    } catch {
      // Mantém o valor bruto se a URL estiver malformada.
    }

    const product = getProductBySlug(slug)

    if (!product) {
      return (
        <SEOHead
          title="Página não encontrada | Nahla Aya"
          description="A página que você procura não existe ou foi movida."
          canonicalPath={canonicalPath}
          image={absolute(HOME_IMAGE)}
          noindex
        />
      )
    }

    const canonical = `${SITE_URL}/produto/${encodeURIComponent(product.slug)}`
    const title = `${product.name} ${product.brand} (${product.concentration} ${product.volumeMl} ml) | Nahla Aya`

    return (
      <SEOHead
        title={title}
        description={buildProductMetaDescription(
          product.description?.trim() ?? '',
          productDescription(product),
        )}
        canonicalPath={canonical}
        image={productImage(product)}
        type="product"
        jsonLd={[
          productSchema(product, canonical),
          breadcrumbSchema([
            { name: 'Início', url: `${SITE_URL}/` },
            { name: 'Perfumes', url: `${SITE_URL}/perfumes` },
            { name: product.name, url: canonical },
          ]),
        ]}
      />
    )
  }

  const categoryPage = categoryPages[path]

  if (categoryPage) {
    const products = categoryPage.offersOnly
      ? getOfferProducts()
      : categoryPage.category
        ? getProductsByCategory(categoryPage.category)
        : getCatalogProducts()
    const image = products[0]?.images[0] ?? categoryPage.image
    const title = categoryPage.title.replace(' | Nahla Aya', '')

    return (
      <SEOHead
        title={categoryPage.title}
        description={categoryPage.description}
        canonicalPath={canonicalPath}
        image={absolute(image)}
        jsonLd={categorySchema(title, products, canonicalPath)}
      />
    )
  }

  if (path === '/marcas') {
    return (
      <SEOHead
        title="Marcas de Perfumes | Nahla Aya"
        description="Conheça as marcas de perfumes árabes e importados disponíveis na curadoria da Nahla Aya."
        canonicalPath={canonicalPath}
        image={absolute(HOME_IMAGE)}
      />
    )
  }

  if (legalDescriptions[path]) {
    const legal = legalLinks.find((link) => link.to === path)
    const title = legal?.label ?? 'Informações | Nahla Aya'

    return (
      <SEOHead
        title={`${title} | Nahla Aya`}
        description={legalDescriptions[path]}
        canonicalPath={canonicalPath}
        image={absolute(HOME_IMAGE)}
        jsonLd={[
          breadcrumbSchema([
            { name: 'Início', url: `${SITE_URL}/` },
            { name: title, url: canonicalPath },
          ]),
        ]}
      />
    )
  }

  if (
    path.startsWith('/admin') ||
    path === '/carrinho' ||
    path === '/checkout' ||
    path.startsWith('/pedido/') ||
    path === '/acompanhar-pedido'
  ) {
    const title = path.startsWith('/admin')
      ? 'Área administrativa | Nahla Aya'
      : path === '/carrinho'
        ? 'Carrinho | Nahla Aya'
        : path === '/checkout'
          ? 'Finalizar compra | Nahla Aya'
          : path === '/acompanhar-pedido'
            ? 'Acompanhar pedido | Nahla Aya'
            : 'Status do pedido | Nahla Aya'

    return (
      <SEOHead
        title={title}
        description="Loja virtual Nahla Aya."
        canonicalPath={canonicalPath}
        image={absolute(HOME_IMAGE)}
        noindex
      />
    )
  }

  return (
    <SEOHead
      title="Página não encontrada | Nahla Aya"
      description="A página que você procura não existe ou foi movida."
      canonicalPath={canonicalPath}
      image={absolute(HOME_IMAGE)}
      noindex
    />
  )
}
