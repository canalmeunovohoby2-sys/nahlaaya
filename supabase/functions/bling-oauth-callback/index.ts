import { getAllowedAppOrigins } from '../_shared/app-origin.ts'
import {
  exchangeBlingCode,
  saveBlingTokens,
  verifyBlingOAuthState,
} from '../_shared/bling.ts'
import { HttpError } from '../_shared/http.ts'
import { getServiceClient } from '../_shared/supabase.ts'

function appOrigin(): string {
  return getAllowedAppOrigins()[0] ?? 'https://nahlaaya.com.br'
}

function redirectToAdmin(params: Record<string, string>): Response {
  const url = new URL(`${appOrigin()}/admin/integracoes`)

  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value)
  }

  return new Response(null, {
    status: 302,
    headers: {
      Location: url.toString(),
      'Cache-Control': 'no-store',
    },
  })
}

Deno.serve(async (request) => {
  const url = new URL(request.url)

  if (request.method !== 'GET') {
    return new Response('Método não permitido.', { status: 405 })
  }

  const oauthError = url.searchParams.get('error')

  if (oauthError) {
    return redirectToAdmin({
      bling: 'error',
      message:
        url.searchParams.get('error_description') ||
        'Autorização do Bling cancelada.',
    })
  }

  const code = url.searchParams.get('code')?.trim() ?? ''
  const state = url.searchParams.get('state')?.trim() ?? ''

  if (!code) {
    return redirectToAdmin({
      bling: 'error',
      message: 'Código de autorização do Bling não informado.',
    })
  }

  try {
    const validState = await verifyBlingOAuthState(state)

    if (!validState) {
      throw new HttpError(400, 'Estado OAuth do Bling inválido ou expirado.')
    }

    const tokens = await exchangeBlingCode(code)
    const client = getServiceClient()
    await saveBlingTokens(client, tokens)

    return redirectToAdmin({ bling: 'connected' })
  } catch (error) {
    const message =
      error instanceof HttpError
        ? error.message
        : 'Não foi possível concluir a conexão com o Bling.'

    return redirectToAdmin({ bling: 'error', message })
  }
})
