import {
  decryptToken,
  encryptToken,
  MELHOR_ENVIO_PROVIDER,
  refreshMelhorEnvioToken,
} from './melhor-envio.ts'
import { HttpError } from './http.ts'
import { getServiceClient } from './supabase.ts'

const REFRESH_WINDOW_MS = 5 * 60 * 1000
const REFRESH_LEASE_SECONDS = 60

type ServiceClient = ReturnType<typeof getServiceClient>

interface ConnectionRow {
  access_token_encrypted: string
  refresh_token_encrypted: string | null
  token_expires_at: string
  needs_reconnect: boolean
  scope: string | null
}

async function readConnection(
  client: ServiceClient,
): Promise<ConnectionRow | null> {
  const { data, error } = await client
    .from('integration_connections')
    .select(
      'access_token_encrypted,refresh_token_encrypted,token_expires_at,needs_reconnect,scope',
    )
    .eq('provider', MELHOR_ENVIO_PROVIDER)
    .maybeSingle()

  if (error) {
    throw new HttpError(503, 'Não foi possível consultar o Melhor Envio.')
  }

  return (data as ConnectionRow | null) ?? null
}

function isFresh(connection: ConnectionRow): boolean {
  return new Date(connection.token_expires_at).getTime() > Date.now() + REFRESH_WINDOW_MS
}

async function waitForRefreshedToken(
  client: ServiceClient,
): Promise<string | null> {
  for (let attempt = 0; attempt < 6; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 300))
    const current = await readConnection(client)

    if (!current) {
      return null
    }

    if (current.needs_reconnect) {
      throw new HttpError(409, 'Reconecte a conta do Melhor Envio.')
    }

    if (isFresh(current)) {
      return decryptToken(current.access_token_encrypted)
    }
  }

  return null
}

async function markNeedsReconnect(client: ServiceClient): Promise<void> {
  await client
    .from('integration_connections')
    .update({ needs_reconnect: true })
    .eq('provider', MELHOR_ENVIO_PROVIDER)
}

export async function getValidMelhorEnvioAccessToken(
  client: ServiceClient = getServiceClient(),
): Promise<string | null> {
  const initial = await readConnection(client)

  if (!initial) {
    return null
  }

  if (initial.needs_reconnect) {
    throw new HttpError(409, 'Reconecte a conta do Melhor Envio.')
  }

  if (isFresh(initial)) {
    return decryptToken(initial.access_token_encrypted)
  }

  if (!initial.refresh_token_encrypted) {
    await markNeedsReconnect(client)
    throw new HttpError(409, 'Reconecte a conta do Melhor Envio.')
  }

  const lockToken = crypto.randomUUID()
  const { data: claimed, error: claimError } = await client.rpc(
    'claim_melhor_envio_refresh',
    {
      p_token: lockToken,
      p_lease_seconds: REFRESH_LEASE_SECONDS,
    },
  )

  if (claimError) {
    throw new HttpError(503, 'Não foi possível travar a renovação do Melhor Envio.')
  }

  if (!claimed) {
    const refreshedToken = await waitForRefreshedToken(client)

    if (refreshedToken) {
      return refreshedToken
    }

    throw new HttpError(
      409,
      'A renovação do token do Melhor Envio já está em andamento. Tente novamente.',
    )
  }

  try {
    const current = await readConnection(client)

    if (!current) {
      return null
    }

    if (current.needs_reconnect) {
      throw new HttpError(409, 'Reconecte a conta do Melhor Envio.')
    }

    if (isFresh(current)) {
      return decryptToken(current.access_token_encrypted)
    }

    if (!current.refresh_token_encrypted) {
      await markNeedsReconnect(client)
      throw new HttpError(409, 'Reconecte a conta do Melhor Envio.')
    }

    const refreshToken = await decryptToken(current.refresh_token_encrypted)
    const refreshed = await refreshMelhorEnvioToken(refreshToken)
    const accessTokenEncrypted = await encryptToken(refreshed.accessToken)
    const refreshTokenEncrypted = await encryptToken(
      refreshed.refreshToken ?? refreshToken,
    )

    const { error: updateError } = await client
      .from('integration_connections')
      .update({
        access_token_encrypted: accessTokenEncrypted,
        refresh_token_encrypted: refreshTokenEncrypted,
        token_expires_at: refreshed.expiresAt,
        scope: refreshed.scope ?? current.scope,
        needs_reconnect: false,
      })
      .eq('provider', MELHOR_ENVIO_PROVIDER)

    if (updateError) {
      throw new HttpError(503, 'Não foi possível salvar o token do Melhor Envio.')
    }

    return refreshed.accessToken
  } catch (error) {
    await markNeedsReconnect(client)
    throw error instanceof HttpError
      ? error
      : new HttpError(409, 'Reconecte a conta do Melhor Envio.')
  } finally {
    const { error: releaseError } = await client.rpc(
      'release_melhor_envio_refresh',
      { p_token: lockToken },
    )

    if (releaseError) {
      console.error('[melhor-envio] falha ao liberar trava de refresh', {
        message: releaseError.message,
      })
    }
  }
}
