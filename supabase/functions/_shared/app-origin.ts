import { HttpError } from './http.ts'

const FALLBACK_ORIGIN = 'https://nahlaaya.vercel.app'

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

  return [...new Set(configured.length > 0 ? configured : [FALLBACK_ORIGIN])]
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
