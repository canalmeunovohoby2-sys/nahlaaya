import assert from 'node:assert/strict'
import test from 'node:test'
import { corsHeaders } from '../supabase/functions/_shared/http.ts'

test('CORS usa a origem permitida da requisição e não concatena domínios', () => {
  const globalWithDeno = globalThis as typeof globalThis & {
    Deno?: { env: { get: (key: string) => string | undefined } }
  }
  const previousDeno = globalWithDeno.Deno

  globalWithDeno.Deno = {
    env: {
      get: (key) =>
        key === 'APP_ORIGIN'
          ? 'https://nahlaaya.com.br,https://www.nahlaaya.com.br,https://nahlaaya.vercel.app'
          : undefined,
    },
  }

  try {
    const secondOrigin = corsHeaders(
      new Request('https://api.example.com', {
        headers: { Origin: 'https://nahlaaya.com.br' },
      }),
    )
    const withoutOrigin = corsHeaders(
      new Request('https://api.example.com'),
    )
    const blockedOrigin = corsHeaders(
      new Request('https://api.example.com', {
        headers: { Origin: 'https://evil.example.com' },
      }),
    )

    assert.equal(
      secondOrigin['Access-Control-Allow-Origin'],
      'https://nahlaaya.com.br',
    )
    assert.equal(secondOrigin.Vary, 'Origin')
    assert.equal(
      withoutOrigin['Access-Control-Allow-Origin'],
      'https://nahlaaya.com.br',
    )
    assert.equal(
      blockedOrigin['Access-Control-Allow-Origin'],
      'https://nahlaaya.com.br',
    )
    assert.equal(
      blockedOrigin['Access-Control-Allow-Origin'].includes(','),
      false,
    )
  } finally {
    if (previousDeno) {
      globalWithDeno.Deno = previousDeno
    } else {
      delete globalWithDeno.Deno
    }
  }
})
