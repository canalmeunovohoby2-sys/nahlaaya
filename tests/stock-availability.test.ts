import assert from 'node:assert/strict'
import test from 'node:test'
import { addProductToCart } from '../src/lib/cart.ts'
import type { Product } from '../src/types/product.ts'

const baseProduct: Product = {
  id: 'produto-teste',
  slug: 'produto-teste',
  name: 'Produto Teste',
  brand: 'Nahla Aya',
  volumeMl: 100,
  concentration: 'EDP',
  pixPrice: 90,
  debitPrice: 99,
  installmentTotal: 100,
  stock: 1,
  category: null,
  images: [],
}

test('produto com 1 unidade permanece disponível na sacola', () => {
  const lines = addProductToCart([], baseProduct, 1)

  assert.deepEqual(lines, [{ productId: baseProduct.id, quantity: 1 }])
})

test('produto com estoque zero não entra na sacola', () => {
  const lines = addProductToCart([], { ...baseProduct, stock: 0 }, 1)

  assert.deepEqual(lines, [])
})
