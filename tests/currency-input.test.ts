import assert from 'node:assert/strict'
import test from 'node:test'
import {
  formatCurrencyInputFromCents,
  formatCurrencyInputOnBlur,
  parseCurrencyInput,
  sanitizeCurrencyInput,
} from '../src/lib/currency-input.ts'

test('digitação em pt-BR preserva vírgula e limita duas casas', () => {
  assert.equal(sanitizeCurrencyInput('307,80'), '307,80')
  assert.equal(sanitizeCurrencyInput('307.80'), '307,80')
  assert.equal(sanitizeCurrencyInput('307'), '307')
  assert.equal(sanitizeCurrencyInput('307,'), '307,')
  assert.equal(sanitizeCurrencyInput('307,8'), '307,8')
  assert.equal(sanitizeCurrencyInput('307,899'), '307,89')
})

test('parser converte os formatos aceitos para centavos', () => {
  assert.equal(parseCurrencyInput('307,80'), 30780)
  assert.equal(parseCurrencyInput('307.80'), 30780)
  assert.equal(parseCurrencyInput('307,8'), 30780)
  assert.equal(parseCurrencyInput('307'), 30700)
  assert.equal(parseCurrencyInput('30780'), 30780)
})

test('formatação ao sair do campo usa duas casas sem milhar durante edição', () => {
  assert.equal(formatCurrencyInputOnBlur('307'), '307,00')
  assert.equal(formatCurrencyInputOnBlur('307,8'), '307,80')
  assert.equal(formatCurrencyInputOnBlur('30780'), '307,80')
  assert.equal(formatCurrencyInputFromCents(30780), '307,80')
})
