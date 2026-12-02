import { HttpError } from './http.ts'
import { getServiceClient } from './supabase.ts'

export type ServiceClient = ReturnType<typeof getServiceClient>

export interface BlingTokenResult {
  accessToken: string
  refreshToken: string
  expiresAt: string
}

export interface BlingConnectionStatus {
  connected: boolean
  expiresAt: string | null
  updatedAt: string | null
  redirectUri: string
  clientConfigured: boolean
  authorizationUrl: string | null
}

const STATE_TTL_MS = 10 * 60 * 1000
const REFRESH_WINDOW_MS = 5 * 60 * 1000
const DEFAULT_TOKEN_URL = 'https://bling.com.br/Api/v3/oauth/token'

function getClientId(): string | null {
  return Deno.env.get('BLING_CLIENT_ID')?.trim() || null
}

function getClientSecret(): string | null {
  return Deno.env.get('BLING_CLIENT_SECRET')?.trim() || null
}

function getTokenUrl(): string {
  return Deno.env.get('BLING_TOKEN_URL')?.trim() || DEFAULT_TOKEN_URL
}

export function getBlingRedirectUri(): string {
  const configured = Deno.env.get('BLING_REDIRECT_URI')?.trim()

  if (configured) {
    return configured
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')?.replace(/\/+$/, '')

  if (!supabaseUrl) {
    throw new HttpError(503, 'URL do Supabase não configurada.')
  }

  return `${supabaseUrl}/functions/v1/bling-oauth-callback`
}

function requireBlingCredentials(): {
  clientId: string
  clientSecret: string
} {
  const clientId = getClientId()
  const clientSecret = getClientSecret()

  if (!clientId || !clientSecret) {
    throw new HttpError(
      503,
      'Bling não configurado. Cadastre BLING_CLIENT_ID e BLING_CLIENT_SECRET.',
    )
  }

  return { clientId, clientSecret }
}

function encodeBase64Url(value: Uint8Array): string {
  let binary = ''

  for (const byte of value) {
    binary += String.fromCharCode(byte)
  }

  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}

function decodeBase64Url(value: string): Uint8Array {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/')
  const padded = normalized.padEnd(
    normalized.length + ((4 - (normalized.length % 4)) % 4),
    '=',
  )
  const binary = atob(padded)
  const bytes = new Uint8Array(binary.length)

  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index)
  }

  return bytes
}

async function signState(payload: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const signature = await crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(payload),
  )

  return encodeBase64Url(new Uint8Array(signature))
}

function stateSecret(): string {
  const configured = Deno.env.get('BLING_STATE_SECRET')?.trim()

  if (configured) {
    return configured
  }

  const clientSecret = getClientSecret()

  if (!clientSecret) {
    throw new HttpError(
      503,
      'Segredo de estado do Bling não configurado.',
    )
  }

  return clientSecret
}

export async function createBlingOAuthState(): Promise<string> {
  const payload = `${Date.now()}.${crypto.randomUUID()}`
  const signature = await signState(payload, stateSecret())

  return `${encodeBase64Url(new TextEncoder().encode(payload))}.${signature}`
}

export async function verifyBlingOAuthState(state: string): Promise<boolean> {
  const [encodedPayload, signature] = state.split('.')

  if (!encodedPayload || !signature) {
    return false
  }

  let payload: string

  try {
    payload = new TextDecoder().decode(decodeBase64Url(encodedPayload))
  } catch {
    return false
  }

  const expected = await signState(payload, stateSecret())

  if (signature !== expected) {
    return false
  }

  const [timestamp] = payload.split('.')
  const issuedAt = Number(timestamp)

  return (
    Number.isFinite(issuedAt) &&
    issuedAt <= Date.now() + 60_000 &&
    Date.now() - issuedAt <= STATE_TTL_MS
  )
}

export function getBlingClientId(): string | null {
  return getClientId()
}

export function isBlingConfigured(): boolean {
  return Boolean(getClientId() && getClientSecret())
}

export async function createBlingAuthorizationUrl(): Promise<string> {
  const { clientId } = requireBlingCredentials()
  const state = await createBlingOAuthState()
  const url = new URL('https://www.bling.com.br/Api/v3/oauth/authorize')

  url.searchParams.set('response_type', 'code')
  url.searchParams.set('client_id', clientId)
  url.searchParams.set('state', state)

  return url.toString()
}

async function requestBlingToken(
  params: Record<string, string>,
): Promise<BlingTokenResult> {
  const { clientId, clientSecret } = requireBlingCredentials()
  const response = await fetch(getTokenUrl(), {
    method: 'POST',
    headers: {
      Authorization: `Basic ${btoa(`${clientId}:${clientSecret}`)}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      'enable-jwt': '1',
    },
    body: new URLSearchParams(params),
  })

  const raw = await response.text()
  let data: Record<string, unknown> | null = null

  try {
    const parsed: unknown = JSON.parse(raw)
    data =
      parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : null
  } catch {
    data = null
  }

  if (!response.ok || !data) {
    throw new HttpError(
      502,
      `Bling recusou a autenticação (HTTP ${response.status}).`,
    )
  }

  const accessToken =
    typeof data.access_token === 'string' ? data.access_token.trim() : ''
  const refreshToken =
    typeof data.refresh_token === 'string' ? data.refresh_token.trim() : ''
  const expiresIn = Number(data.expires_in)
  const expiresAt = new Date(
    Date.now() + (Number.isFinite(expiresIn) && expiresIn > 0 ? expiresIn : 21600) * 1000,
  ).toISOString()

  if (!accessToken || !refreshToken) {
    throw new HttpError(502, 'Bling retornou tokens inválidos.')
  }

  return { accessToken, refreshToken, expiresAt }
}

export async function exchangeBlingCode(code: string): Promise<BlingTokenResult> {
  if (!code.trim()) {
    throw new HttpError(400, 'Código de autorização do Bling não informado.')
  }

  return requestBlingToken({
    grant_type: 'authorization_code',
    code: code.trim(),
    redirect_uri: getBlingRedirectUri(),
  })
}

export async function refreshBlingTokens(
  refreshToken: string,
): Promise<BlingTokenResult> {
  if (!refreshToken.trim()) {
    throw new HttpError(400, 'Refresh token do Bling não informado.')
  }

  return requestBlingToken({
    grant_type: 'refresh_token',
    refresh_token: refreshToken.trim(),
  })
}

async function readBlingToken(client: ServiceClient): Promise<{
  accessToken: string
  refreshToken: string
  expiresAt: number
} | null> {
  const { data, error } = await client
    .from('bling_tokens')
    .select('access_token,refresh_token,expires_at')
    .eq('id', 'default')
    .maybeSingle()

  if (error) {
    throw new HttpError(503, 'Não foi possível consultar a conexão com o Bling.')
  }

  if (!data) {
    return null
  }

  return {
    accessToken: String(data.access_token),
    refreshToken: String(data.refresh_token),
    expiresAt: new Date(String(data.expires_at)).getTime(),
  }
}

async function waitForBlingRefresh(
  client: ServiceClient,
): Promise<string | null> {
  for (let attempt = 0; attempt < 6; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 300))
    const token = await readBlingToken(client)

    if (
      token &&
      Number.isFinite(token.expiresAt) &&
      token.expiresAt - Date.now() > REFRESH_WINDOW_MS
    ) {
      return token.accessToken
    }
  }

  return null
}

export async function saveBlingTokens(
  client: ServiceClient,
  tokens: BlingTokenResult,
): Promise<void> {
  let lastError: string | null = null

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const { error } = await client.from('bling_tokens').upsert(
      {
        id: 'default',
        access_token: tokens.accessToken,
        refresh_token: tokens.refreshToken,
        expires_at: tokens.expiresAt,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' },
    )

    if (!error) {
      return
    }

    lastError = error.message

    if (attempt < 2) {
      await new Promise((resolve) => setTimeout(resolve, 200))
    }
  }

  console.error('[bling] falha ao salvar tokens rotacionados', {
    message: lastError,
  })
  throw new HttpError(503, 'Não foi possível salvar os tokens do Bling.')
}

export async function getBlingAccessToken(
  client: ServiceClient,
): Promise<string> {
  const initial = await readBlingToken(client)

  if (!initial) {
    throw new HttpError(409, 'Bling não conectado.')
  }

  if (
    Number.isFinite(initial.expiresAt) &&
    initial.expiresAt - Date.now() > REFRESH_WINDOW_MS
  ) {
    return initial.accessToken
  }

  const lockToken = crypto.randomUUID()
  const { data: claimed, error: claimError } = await client.rpc(
    'claim_bling_refresh',
    {
      p_token: lockToken,
      p_lease_seconds: 60,
    },
  )

  if (claimError) {
    throw new HttpError(503, 'Não foi possível travar a renovação do Bling.')
  }

  if (!claimed) {
    const refreshedToken = await waitForBlingRefresh(client)

    if (refreshedToken) {
      return refreshedToken
    }

    throw new HttpError(
      409,
      'A renovação do token do Bling já está em andamento. Tente novamente.',
    )
  }

  try {
    const current = await readBlingToken(client)

    if (!current) {
      throw new HttpError(409, 'Bling não conectado.')
    }

    if (
      Number.isFinite(current.expiresAt) &&
      current.expiresAt - Date.now() > REFRESH_WINDOW_MS
    ) {
      return current.accessToken
    }

    const refreshed = await refreshBlingTokens(current.refreshToken)
    await saveBlingTokens(client, refreshed)

    return refreshed.accessToken
  } finally {
    const { error: releaseError } = await client.rpc('release_bling_refresh', {
      p_token: lockToken,
    })

    if (releaseError) {
      console.error('[bling] falha ao liberar trava de refresh', {
        message: releaseError.message,
      })
    }
  }
}

export async function getBlingConnectionStatus(
  client: ServiceClient,
): Promise<BlingConnectionStatus> {
  const [{ data, error }, redirectUri] = await Promise.all([
    client
      .from('bling_tokens')
      .select('expires_at,updated_at')
      .eq('id', 'default')
      .maybeSingle(),
    Promise.resolve(getBlingRedirectUri()),
  ])

  if (error) {
    throw new HttpError(503, 'Não foi possível consultar a conexão com o Bling.')
  }

  const clientConfigured = isBlingConfigured()
  let authorizationUrl: string | null = null

  if (clientConfigured) {
    authorizationUrl = await createBlingAuthorizationUrl()
  }

  return {
    connected: Boolean(data),
    expiresAt: data?.expires_at ? String(data.expires_at) : null,
    updatedAt: data?.updated_at ? String(data.updated_at) : null,
    redirectUri,
    clientConfigured,
    authorizationUrl,
  }
}
