import assert from 'node:assert/strict'
import test from 'node:test'
import { products } from '../src/data/products'
import {
  buildShoppingFeed,
  type ShoppingFeedProduct,
} from '../src/lib/shopping-feed'

function feedProduct(product: (typeof products)[number]): ShoppingFeedProduct {
  return {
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
  }
}

test('o feed gera RSS 2.0 com namespace do Google', () => {
  const xml = buildShoppingFeed(products.map(feedProduct))

  assert.match(xml, /^<\?xml version="1\.0" encoding="UTF-8"\?>/)
  assert.match(xml, /<rss version="2\.0" xmlns:g="http:\/\/base\.google\.com\/ns\/1\.0">/)
  assert.equal((xml.match(/<item>/g) ?? []).length, 35)
})

test('cada item contém os campos obrigatórios do Merchant Center', () => {
  const xml = buildShoppingFeed(products.map(feedProduct))
  const requiredTags = [
    'g:id',
    'g:title',
    'g:description',
    'g:link',
    'g:image_link',
    'g:availability',
    'g:price',
    'g:brand',
    'g:condition',
    'g:google_product_category',
    'g:identifier_exists',
  ]

  for (const tag of requiredTags) {
    assert.equal((xml.match(new RegExp(`<${tag}>`, 'g')) ?? []).length, 35, tag)
  }
})

test('os valores seguem o formato esperado pelo Google', () => {
  const afaq = products.find((product) => product.id === 'afaq')
  assert.ok(afaq)

  const xml = buildShoppingFeed([feedProduct(afaq)])

  assert.match(xml, /<g:id>afaq<\/g:id>/)
  assert.match(xml, /<g:title>AFAQ Lattafa - EDP 100 ml<\/g:title>/)
  assert.match(xml, /<g:link>https:\/\/nahlaaya\.com\.br\/produto\/afaq<\/g:link>/)
  assert.match(xml, /<g:price>387\.36 BRL<\/g:price>/)
  assert.match(xml, /<g:availability>in_stock<\/g:availability>/)
  assert.match(xml, /<g:condition>new<\/g:condition>/)
  assert.match(xml, /<g:identifier_exists>no<\/g:identifier_exists>/)
  assert.match(
    xml,
    /<g:google_product_category>Health &amp; Beauty &gt; Personal Care &gt; Cosmetics &gt; Perfume &amp; Cologne<\/g:google_product_category>/,
  )
})

test('a descrição remove HTML e caracteres inválidos de XML', () => {
  const product: ShoppingFeedProduct = {
    sku: 'teste',
    name: 'Teste',
    brand: 'Marca',
    concentration: 'EDP',
    volumeMl: 100,
    description: '<p>Nota &amp; fragrância</p><br><strong>Topo:</strong> cítrico',
    slug: 'teste',
    image: '/images/teste.jpeg',
    pixPriceCents: 10000,
    stock: 0,
  }

  const xml = buildShoppingFeed([product])

  assert.match(xml, /<g:description>Nota &amp; fragrância Topo: cítrico<\/g:description>/)
  assert.doesNotMatch(xml, /<p>|<strong>|<br>/)
  assert.match(xml, /<g:availability>out_of_stock<\/g:availability>/)
  assert.match(xml, /<g:image_link>https:\/\/nahlaaya\.com\.br\/images\/teste\.jpeg<\/g:image_link>/)
})
