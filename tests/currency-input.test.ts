import assert from 'node:assert/strict'
import test from 'node:test'
import {
  formatCurrencyInputFromCents,
  formatCurrencyInputOnBlur,
  parseCurrencyInput,
  sanitizeCurrencyInput,
} from '../src/lib/currency-input.ts'

test('digitação em pt-BR preserva o texto e limita duas casas decimais', () => {
  assert.equal(sanitizeCurrencyInput('307,80'), '307,80')
  assert.equal(sanitizeCurrencyInput('307.80'), '307.80')
  assert.equal(sanitizeCurrencyInput('307'), '307')
  assert.equal(sanitizeCurrencyInput('1.250,50'), '1.250,50')
  assert.equal(sanitizeCurrencyInput('307,899'), '307,89')
})

test('parser converte os formatos aceitos para centavos', () => {
  assert.equal(parseCurrencyInput('307,80'), 30780)
  assert.equal(parseCurrencyInput('307.80'), 30780)
  assert.equal(parseCurrencyInput('307.8'), 30780)
  assert.equal(parseCurrencyInput('307'), 30700)
  assert.equal(parseCurrencyInput('1.250'), 125000)
  assert.equal(parseCurrencyInput('1.250,50'), 125050)
})

test('formatação ao sair do campo usa duas casas e separador brasileiro', () => {
  assert.equal(formatCurrencyInputOnBlur('307'), '307,00')
  assert.equal(formatCurrencyInputOnBlur('307,8'), '307,80')
  assert.equal(formatCurrencyInputOnBlur('1.250,50'), '1.250,50')
  assert.equal(formatCurrencyInputFromCents(30780), '307,80')
})
