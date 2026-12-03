import { getAllowedAppOrigins } from './app-origin.ts'

export class HttpError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export function jsonResponse(
  body: unknown,
  status = 200,
  headers: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...headers,
    },
  })
}

export function corsHeaders(request?: Request): Record<string, string> {
  const allowedOrigins = getAllowedAppOrigins()
  const primaryOrigin = allowedOrigins[0] ?? 'https://nahlaaya.vercel.app'
  const requestOrigin = request?.headers.get('Origin')?.trim()
  const allowedOrigin =
    requestOrigin && allowedOrigins.includes(requestOrigin)
      ? requestOrigin
      : primaryOrigin

  return {
    'Access-Control-Allow-Origin': allowedOrigin,
    'Access-Control-Allow-Headers':
      'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    Vary: 'Origin',
  }
}

export function handleOptions(request: Request): Response {
  return new Response('ok', { headers: corsHeaders(request) })
}
