import assert from 'node:assert/strict'
import test from 'node:test'
import {
  getProductsByCategory,
  setCatalogProducts,
} from '../src/lib/catalog.ts'
import { normalizeProductCategories, type Product } from '../src/types/product.ts'

function product(
  id: string,
  categories: Product['categories'],
): Product {
  return {
    id,
    slug: id,
    name: id,
    brand: 'Nahla Aya',
    volumeMl: 100,
    concentration: 'EDP',
    pixPrice: 100,
    debitPrice: 110,
    installmentTotal: 120,
    stock: 1,
    category: categories[0] ?? null,
    categories,
    images: [],
  }
}

test('normaliza categorias múltiplas e converte unissex legado', () => {
  assert.deepEqual(
    normalizeProductCategories([
      'masculino',
      'compartilhavel',
      'unissex',
      'invalida',
    ]),
    ['masculino', 'compartilhavel'],
  )
  assert.deepEqual(normalizeProductCategories([]), [])
})

test('filtro da vitrine inclui perfume em todas as categorias marcadas', () => {
  setCatalogProducts([
    product('compartilhavel', ['compartilhavel']),
    product('multiplo', ['masculino', 'compartilhavel']),
    product('feminino', ['feminino']),
  ])

  assert.deepEqual(
    getProductsByCategory('compartilhavel').map((item) => item.id),
    ['compartilhavel', 'multiplo'],
  )
  assert.deepEqual(
    getProductsByCategory('masculino').map((item) => item.id),
    ['multiplo'],
  )
  assert.deepEqual(
    getProductsByCategory('feminino').map((item) => item.id),
    ['feminino'],
  )
})
