import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createVisitSessionId,
  getOrCreateVisitSession,
  hasVisitBeenRecorded,
  markVisitRecorded,
  VISIT_RECORDED_STORAGE_KEY,
  VISIT_SESSION_STORAGE_KEY,
} from '../src/lib/visit-session.ts'
import { enforceVisitRateLimit } from '../supabase/functions/_shared/rate-limit.ts'
import {
  isBotUserAgent,
  isHumanInteraction,
} from '../supabase/functions/_shared/visit-bot.ts'
import { isHumanVisitEnvironment } from '../src/lib/visit-human.ts'
import type { VisitSessionStorage } from '../src/lib/visit-session.ts'

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function createStorage(initial: Record<string, string> = {}): VisitSessionStorage {
  const values = new Map(Object.entries(initial))

  return {
    getItem(key) {
      return values.get(key) ?? null
    },
    setItem(key, value) {
      values.set(key, value)
    },
    removeItem(key) {
      values.delete(key)
    },
  }
}

test('cria um identificador de sessão em formato UUID v4', () => {
  assert.match(createVisitSessionId(), uuidPattern)
})

test('reutiliza a sessão depois de atualizar a página', () => {
  const storage = createStorage()
  const first = getOrCreateVisitSession(storage)
  const afterReload = getOrCreateVisitSession(storage)

  assert.ok(first)
  assert.equal(afterReload, first)
  assert.equal(hasVisitBeenRecorded(storage), false)
})

test('marca a visita apenas uma vez na mesma sessão', () => {
  const storage = createStorage()
  const session = getOrCreateVisitSession(storage)

  assert.ok(session)
  markVisitRecorded(storage)
  assert.equal(hasVisitBeenRecorded(storage), true)
  assert.equal(getOrCreateVisitSession(storage), session)
})

test('uma nova sessão recebe outro identificador e pode registrar outra visita', () => {
  const firstStorage = createStorage()
  const first = getOrCreateVisitSession(firstStorage)
  assert.ok(first)
  markVisitRecorded(firstStorage)

  const secondStorage = createStorage()
  const second = getOrCreateVisitSession(secondStorage)

  assert.ok(second)
  assert.notEqual(second, first)
  assert.equal(hasVisitBeenRecorded(secondStorage), false)
})

test('descarta identificador inválido e libera o marcador de registro', () => {
  const storage = createStorage({
    [VISIT_SESSION_STORAGE_KEY]: 'sessao-invalida',
    [VISIT_RECORDED_STORAGE_KEY]: '1',
  })
  const session = getOrCreateVisitSession(storage)

  assert.ok(session)
  assert.match(session, uuidPattern)
  assert.equal(hasVisitBeenRecorded(storage), false)
})

test('não registra sem um armazenamento de sessão disponível', () => {
  assert.equal(getOrCreateVisitSession(null), null)
  assert.equal(hasVisitBeenRecorded(null), false)
})

test('bloqueia User-Agents de bots, previews e automação', () => {
  const blocked = [
    'WhatsApp/2.23',
    'Mozilla/5.0 (compatible; Googlebot/2.1)',
    'facebookexternalhit/1.1',
    'Mozilla/5.0 HeadlessChrome/120.0',
    'Mozilla/5.0 (compatible; Bingbot/2.0)',
    'python-requests/2.31',
  ]

  for (const userAgent of blocked) {
    assert.equal(isBotUserAgent(userAgent), true, userAgent)
  }

  assert.equal(
    isBotUserAgent(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36',
    ),
    false,
  )
})

test('exige ambiente humano visível e com idioma', () => {
  const human = {
    webdriver: false,
    languages: ['pt-BR'],
    userAgent:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36',
    visibilityState: 'visible',
  }

  assert.equal(isHumanVisitEnvironment(human), true)
  assert.equal(isHumanVisitEnvironment({ ...human, webdriver: true }), false)
  assert.equal(isHumanVisitEnvironment({ ...human, languages: [] }), false)
  assert.equal(
    isHumanVisitEnvironment({ ...human, visibilityState: 'hidden' }),
    false,
  )
  assert.equal(
    isHumanVisitEnvironment({ ...human, userAgent: 'Googlebot/2.1' }),
    false,
  )
})

test('aceita somente sinais de interação conhecidos', () => {
  assert.equal(isHumanInteraction('pointer'), true)
  assert.equal(isHumanInteraction('scroll'), true)
  assert.equal(isHumanInteraction('touch'), true)
  assert.equal(isHumanInteraction('mousemove'), true)
  assert.equal(isHumanInteraction('keydown'), true)
  assert.equal(isHumanInteraction('automation'), false)
  assert.equal(isHumanInteraction(undefined), false)
})

test('limita requisições repetidas para o mesmo endereço de rede', async () => {
  const request = new Request('http://localhost/register-visit', {
    headers: { 'x-forwarded-for': '203.0.113.10' },
  })

  await enforceVisitRateLimit(request, 2, 60_000)
  await enforceVisitRateLimit(request, 2, 60_000)
  await assert.rejects(
    () => enforceVisitRateLimit(request, 2, 60_000),
    /Muitas tentativas/,
  )
})
