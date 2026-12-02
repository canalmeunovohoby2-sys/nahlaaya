import {
  corsHeaders,
  handleOptions,
  HttpError,
  jsonResponse,
} from '../_shared/http.ts'
import { syncOrderToBling } from '../_shared/bling-order-sync.ts'
import { getServiceClient, requireAdmin } from '../_shared/supabase.ts'

async function authorize(request: Request): Promise<void> {
  const authorization = request.headers.get('Authorization')

  if (!authorization?.startsWith('Bearer ')) {
    throw new HttpError(401, 'Autenticação obrigatória.')
  }

  const token = authorization.slice('Bearer '.length)
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')?.trim()

  if (serviceRoleKey && token === serviceRoleKey) {
    return
  }

  await requireAdmin(request)
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') {
    return handleOptions(request)
  }

  const headers = corsHeaders(request)

  if (request.method !== 'POST') {
    return jsonResponse({ message: 'Método não permitido.' }, 405, headers)
  }

  try {
    await authorize(request)
    const body = (await request.json().catch(() => ({}))) as Record<
      string,
      unknown
    >
    const rawOrderId = body.order_id ?? body.orderId
    const orderId = Number(rawOrderId)

    if (!Number.isSafeInteger(orderId) || orderId <= 0) {
      throw new HttpError(400, 'Pedido inválido.')
    }

    const client = getServiceClient()
    const result = await syncOrderToBling(client, orderId)

    return jsonResponse(result, 200, headers)
  } catch (error) {
    const status = error instanceof HttpError ? error.status : 500
    const message =
      error instanceof Error
        ? error.message
        : 'Não foi possível sincronizar o pedido com o Bling.'

    return jsonResponse({ message }, status, headers)
  }
})
