import {
  corsHeaders,
  handleOptions,
  HttpError,
  jsonResponse,
} from '../_shared/http.ts'
import {
  buildPublicPaymentResponse,
  decidePaymentConfirmation,
  getMercadoPagoPayment,
  paymentMatchesOrder,
} from '../_shared/mercadopago.ts'
import { requireMercadoPagoConfig } from '../_shared/mercadopago-credentials.ts'
import { scheduleBlingSync } from '../_shared/bling-order-sync.ts'
import { ensureCustomerDocument } from '../_shared/customer-cpf.ts'
import { verifyOrderAccessToken } from '../_shared/order-access.ts'
import {
  isStockUnavailableError,
  recordStockUnavailableReconciliation,
} from '../_shared/payment-reconciliation.ts'
import { enforceRateLimit } from '../_shared/rate-limit.ts'
import { getServiceClient } from '../_shared/supabase.ts'

function assertAllowedOrigin(request: Request): void {
  const allowedOrigin = Deno.env.get('APP_ORIGIN')?.trim()
  const requestOrigin = request.headers.get('Origin')

  if (allowedOrigin && requestOrigin && requestOrigin !== allowedOrigin) {
    throw new HttpError(403, 'Origem não permitida.')
  }
}

interface OrderRow {
  id: number
  order_number: string
  customer_id: number
  payment_status: string
  payment_reference: string | null
  payment_reconciliation_status: string | null
  total_cents: number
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
    assertAllowedOrigin(request)
    await enforceRateLimit(request, 20, 10 * 60 * 1000)

    if (!request.headers.get('Content-Type')?.includes('application/json')) {
      throw new HttpError(415, 'Formato de requisição inválido.')
    }

    const raw = await request.text()

    if (raw.length > 8_192) {
      throw new HttpError(413, 'Requisição muito grande.')
    }

    let body: Record<string, unknown>

    try {
      body = JSON.parse(raw) as Record<string, unknown>
    } catch {
      throw new HttpError(400, 'Dados inválidos.')
    }

    if (typeof body !== 'object' || body === null || Array.isArray(body)) {
      throw new HttpError(400, 'Dados inválidos.')
    }

    const accessToken =
      typeof body.orderAccessToken === 'string'
        ? body.orderAccessToken.trim()
        : ''

    if (!accessToken) {
      throw new HttpError(401, 'Acesso ao pedido não autorizado.')
    }

    const orderAccess = await verifyOrderAccessToken(accessToken)
    const requestedPaymentId =
      typeof body.paymentId === 'string' ? body.paymentId.trim() : ''

    const client = getServiceClient()
    const config = await requireMercadoPagoConfig(client)

    const { data: orderData, error: orderError } = await client
      .from('orders')
      .select(
        'id,order_number,customer_id,payment_status,payment_reference,payment_reconciliation_status,total_cents',
      )
      .eq('id', orderAccess.orderId)
      .eq('order_number', orderAccess.orderNumber)
      .maybeSingle()

    if (orderError) {
      throw new HttpError(503, 'Não foi possível consultar o pedido.')
    }

    if (!orderData) {
      throw new HttpError(404, 'Pedido não encontrado.')
    }

    const order = orderData as OrderRow
    const storedPaymentId =
      order.payment_reference?.replace(/^mercadopago:/, '') ?? ''

    if (
      requestedPaymentId &&
      storedPaymentId &&
      requestedPaymentId !== storedPaymentId
    ) {
      throw new HttpError(409, 'Pagamento não corresponde ao pedido.')
    }

    const paymentId = requestedPaymentId || storedPaymentId

    if (!paymentId) {
      throw new HttpError(404, 'Pagamento ainda não iniciado.')
    }

    const payment = await getMercadoPagoPayment(config, paymentId)

    if (!paymentMatchesOrder(payment, order.id, order.total_cents)) {
      throw new HttpError(409, 'Pagamento não corresponde ao pedido.')
    }

    if (payment.status === 'approved') {
      await ensureCustomerDocument(
        client,
        order.id,
        order.customer_id,
        payment,
      )
    }

    let orderStatus = order.payment_status
    let reconciliationStatus = order.payment_reconciliation_status

    // Fallback idempotente: se o webhook atrasar, a consulta de status também
    // confirma o pagamento e dispara a baixa de estoque uma única vez.
    if (order.payment_status === 'pending' && payment.status === 'approved') {
      const { data: confirmation, error: confirmationError } = await client.rpc(
        'confirm_order_payment',
        {
          p_order_id: order.id,
          p_provider: 'mercadopago',
          p_reference: `mercadopago:${paymentId}`,
        },
      )
      const decision = decidePaymentConfirmation(
        confirmationError,
        confirmation,
      )

      if (decision.kind === 'paid') {
        orderStatus = 'paid'
        scheduleBlingSync(client, order.id)
      } else if (decision.kind === 'error') {
        if (isStockUnavailableError(confirmationError)) {
          await recordStockUnavailableReconciliation(
            client,
            order.id,
            paymentId,
            order.total_cents,
          )
          orderStatus = 'pending'
          reconciliationStatus = 'stock_unavailable'
        } else {
          console.error('[mercadopago-payment-status] confirmação pendente', {
            orderId: order.id,
            message: decision.message,
          })
        }
      } else {
        if (decision.reason === 'reservation_expired') {
          orderStatus = 'cancelled'
        }

        console.error('[mercadopago-payment-status] confirmação pendente', {
          orderId: order.id,
          message: decision.reason,
        })
      }
    }

    return jsonResponse(
      buildPublicPaymentResponse(
        payment,
        paymentId,
        order.order_number,
        orderStatus,
        reconciliationStatus,
      ),
      200,
      { ...headers, 'Cache-Control': 'no-store' },
    )
  } catch (error) {
    const status = error instanceof HttpError ? error.status : 500
    const message =
      error instanceof Error ? error.message : 'Não foi possível consultar.'

    return jsonResponse({ message }, status, headers)
  }
})
