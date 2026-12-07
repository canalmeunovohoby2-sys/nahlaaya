import assert from 'node:assert/strict'
import test from 'node:test'
import { products } from '../src/data/products'
import { productContent } from '../src/data/product-content'
import {
  buildProductMetaDescription,
  firstDescriptionParagraph,
  parseProductDescription,
} from '../src/lib/product-description'

const categories = new Set(['feminino', 'masculino', 'compartilhavel'])

test('o catálogo editorial cobre os 35 SKUs com categoria válida', () => {
  assert.equal(Object.keys(productContent).length, 35)
  assert.equal(products.length, 35)

  for (const product of products) {
    const content = productContent[product.id]

    assert.ok(content, `conteúdo ausente para ${product.id}`)
    assert.ok(categories.has(content.category))
    assert.equal(product.category, content.category)
    assert.ok(product.categories.includes(content.category))
  }
})

test('cada descrição contém pirâmide olfativa e ocasiões de uso', () => {
  for (const content of Object.values(productContent)) {
    assert.match(content.description, /Pirâmide Olfativa:/)
    assert.match(content.description, /Notas de Topo:/)
    assert.match(content.description, /Notas de Coração:/)
    assert.match(content.description, /Notas de Fundo:/)
    assert.match(content.description, /Ocasiões de Uso:/)
  }
})

test('a descrição é convertida em parágrafos e lista para a página', () => {
  const blocks = parseProductDescription(productContent.afaq.description)

  assert.equal(blocks.length, 3)
  assert.equal(blocks[0].type, 'paragraph')
  assert.deepEqual(blocks[1], {
    type: 'list',
    title: 'Pirâmide Olfativa',
    items: [
      'Notas de Topo: Pera e Cassis (Groselha Preta).',
      'Notas de Coração: Tuberosa e Jasmim.',
      'Notas de Fundo: Cashmeran e Sândalo.',
    ],
  })
  assert.deepEqual(blocks[2], {
    type: 'paragraph',
    label: 'Ocasiões de Uso',
    text: 'Ideal para eventos especiais, jantares, encontros e momentos em que você deseja transmitir elegância e presença. Excelente fixação e projeção equilibrada.',
  })
})

test('a meta description usa a introdução e respeita o limite de busca', () => {
  const description = productContent.afaq.description
  const intro = firstDescriptionParagraph(description)
  const meta = buildProductMetaDescription(description, 'fallback')

  const prefix = meta.replace(/…$/, '')

  assert.ok(meta.length <= 156)
  assert.ok(intro.startsWith(prefix))
  assert.doesNotMatch(meta, /Pirâmide Olfativa/)
  assert.doesNotMatch(meta, /\n/)
  assert.ok(meta.endsWith('…') || meta.length < 156)
})
