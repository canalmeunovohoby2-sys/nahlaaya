import fs from 'node:fs'
import path from 'node:path'
import dotenv from 'dotenv'
import { products as fallbackProducts } from '../src/data/products.ts'

dotenv.config({ path: '.env.local' })
dotenv.config()

const SITE_URL = 'https://nahlaaya.com.br'

const staticPaths = [
  '/',
  '/perfumes',
  '/femininos',
  '/masculinos',
  '/compartilhaveis',
  '/marcas',
  '/ofertas',
  '/sobre',
  '/contato',
  '/politica-de-privacidade',
  '/trocas-e-devolucoes',
  '/politica-de-entrega',
  '/termos-e-condicoes',
]

interface ProductSitemapRow {
  slug: string
  updated_at?: string
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

async function loadProducts(): Promise<ProductSitemapRow[]> {
  const supabaseUrl = process.env.VITE_SUPABASE_URL?.trim()
  const anonKey = process.env.VITE_SUPABASE_ANON_KEY?.trim()

  if (supabaseUrl && anonKey) {
    try {
      const response = await fetch(
        `${supabaseUrl.replace(/\/+$/, '')}/rest/v1/products?select=slug,updated_at&active=eq.true&order=slug`,
        {
          headers: {
            apikey: anonKey,
            Authorization: `Bearer ${anonKey}`,
          },
        },
      )

      if (response.ok) {
        return (await response.json()) as ProductSitemapRow[]
      }
    } catch {
      // Usa o catálogo estático como fallback.
    }
  }

  return fallbackProducts.map((product) => ({ slug: product.slug }))
}

function urlEntry(
  url: string,
  priority: string,
  lastmod: string,
): string {
  return [
    '  <url>',
    `    <loc>${escapeXml(url)}</loc>`,
    `    <lastmod>${lastmod}</lastmod>`,
    `    <priority>${priority}</priority>`,
    '  </url>',
  ].join('\n')
}

async function main() {
  const products = await loadProducts()
  const today = new Date().toISOString().slice(0, 10)
  const entries = staticPaths.map((route) =>
    urlEntry(
      route === '/' ? `${SITE_URL}/` : `${SITE_URL}${route}`,
      route === '/' ? '1.0' : route === '/perfumes' ? '0.9' : '0.8',
      today,
    ),
  )

  for (const product of products) {
    entries.push(
      urlEntry(
        `${SITE_URL}/produto/${encodeURIComponent(product.slug)}`,
        '0.9',
        product.updated_at?.slice(0, 10) || today,
      ),
    )
  }

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries,
    '</urlset>',
    '',
  ].join('\n')

  const output = path.resolve('public/sitemap.xml')
  fs.writeFileSync(output, xml, 'utf8')
  console.log(`[seo] sitemap gerado com ${products.length} produtos`)
}

void main()
