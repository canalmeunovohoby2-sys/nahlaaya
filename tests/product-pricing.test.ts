import assert from 'node:assert/strict'
import test from 'node:test'
import { pricingFromPixCents } from '../src/lib/product-pricing.ts'

test('preço Pix 307,80 gera 3x de 342,00 e débito de 310,91', () => {
  const pricing = pricingFromPixCents(30780)

  assert.equal(pricing.pixCents, 30780)
  assert.equal(pricing.installmentCents, 34200)
  assert.equal(pricing.debitCents, 31091)
  assert.equal(Math.round(pricing.installmentCents / 3), 11400)
})

test('preço Pix permanece idêntico após o cálculo reverso do 3x', () => {
  const pixCents = 12345
  const pricing = pricingFromPixCents(pixCents)

  assert.equal(Math.round(pricing.installmentCents * 0.9), pixCents)
})
