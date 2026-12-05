import { HttpError } from './http.ts'

const PRIMARY_ORIGIN = 'https://nahlaaya.com.br'
const SECONDARY_ORIGINS = [
  'https://www.nahlaaya.com.br',
  'https://nahlaaya.vercel.app',
]

function normalizeOrigin(value: string): string {
  return value.trim().replace(/\/+$/, '')
}

export function getAllowedAppOrigins(): string[] {
  const configured = [
    Deno.env.get('APP_ORIGIN'),
    Deno.env.get('PUBLIC_APP_ORIGIN'),
  ]
    .filter((value): value is string => Boolean(value?.trim()))
    .flatMap((value) => value.split(','))
    .map(normalizeOrigin)
    .filter((value) => value.length > 0)

  return [
    ...new Set([
      PRIMARY_ORIGIN,
      ...configured,
      ...SECONDARY_ORIGINS,
    ]),
  ]
}

export function assertAllowedOrigin(request: Request): void {
  const requestOrigin = request.headers.get('Origin')

  if (!requestOrigin) {
    return
  }

  const allowedOrigins = getAllowedAppOrigins()

  if (!allowedOrigins.includes(normalizeOrigin(requestOrigin))) {
    throw new HttpError(403, 'Origem não permitida.')
  }
}

export function getPrimaryAppOrigin(): string {
  return getAllowedAppOrigins()[0] ?? PRIMARY_ORIGIN
}

export function resolveAppOrigin(request: Request): string {
  const requestOrigin = request.headers.get('Origin')

  if (requestOrigin) {
    const normalized = normalizeOrigin(requestOrigin)

    if (getAllowedAppOrigins().includes(normalized)) {
      return normalized
    }
  }

  return getAllowedAppOrigins()[0] ?? FALLBACK_ORIGIN
}
