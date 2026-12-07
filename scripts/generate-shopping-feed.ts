import fs from 'node:fs'
import path from 'node:path'
import dotenv from 'dotenv'
import { products as fallbackProducts } from '../src/data/products'
import {
  buildShoppingFeed,
  type ShoppingFeedProduct,
} from '../src/lib/shopping-feed'

dotenv.config({ path: '.env.local' })
dotenv.config()

interface ProductRow {
  id: string
  sku: string | null
  slug: string
  name: string
  brand: string
  volume_ml: number
  concentration: string
  description: string | null
  pix_price_cents: number
  stock: number
  images: string[] | null
}

function mapRow(row: ProductRow): ShoppingFeedProduct {
  return {
    sku: row.sku ?? row.id,
    name: row.name,
    brand: row.brand,
    concentration: row.concentration,
    volumeMl: row.volume_ml,
    description: row.description ?? '',
    slug: row.slug,
    image: Array.isArray(row.images) ? (row.images[0] ?? '') : '',
    pixPriceCents: row.pix_price_cents,
    stock: row.stock,
  }
}

async function loadProducts(): Promise<ShoppingFeedProduct[]> {
  const supabaseUrl = process.env.VITE_SUPABASE_URL?.trim()
  const anonKey = process.env.VITE_SUPABASE_ANON_KEY?.trim()

  if (supabaseUrl && anonKey) {
    try {
      const response = await fetch(
        `${supabaseUrl.replace(/\/+$/, '')}/rest/v1/products?select=id,sku,slug,name,brand,volume_ml,concentration,description,pix_price_cents,stock,images&active=eq.true&order=name`,
        {
          headers: {
            apikey: anonKey,
            Authorization: `Bearer ${anonKey}`,
          },
        },
      )

      if (response.ok) {
        const rows = (await response.json()) as ProductRow[]

        if (rows.length > 0) {
          return rows.map(mapRow)
        }
      }
    } catch {
      // Usa o catálogo estático como fallback.
    }
  }

  return fallbackProducts.map((product) => ({
    sku: product.sku ?? product.id,
    name: product.name,
    brand: product.brand,
    concentration: product.concentration,
    volumeMl: product.volumeMl,
    description: product.description ?? '',
    slug: product.slug,
    image: product.images[0] ?? '',
    pixPriceCents: Math.round(product.pixPrice * 100),
    stock: product.stock,
  }))
}

async function main() {
  const products = await loadProducts()
  const output = path.resolve('public/google-shopping.xml')

  fs.writeFileSync(output, buildShoppingFeed(products), 'utf8')
  console.log(`[shopping] feed gerado com ${products.length} produtos`)
}

void main().catch((error) => {
  console.error('[shopping] erro ao gerar feed:', error)
  process.exitCode = 1
})
