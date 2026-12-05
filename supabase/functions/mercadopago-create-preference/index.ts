import {
  buildMercadoPagoPreferencePayload,
  createMercadoPagoPreference,
  readMercadoPagoPreferenceCheckoutUrl,
  readMercadoPagoPreferenceId,
} from '../_shared/mercadopago.ts'
import { requireMercadoPagoConfig } from '../_shared/mercadopago-credentials.ts'
import {
  assertAllowedOrigin,
  getPrimaryAppOrigin,
} from '../_shared/app-origin.ts'
import {
  corsHeaders,
  handleOptions,
  HttpError,
  jsonResponse,
} from '../_shared/http.ts'
import { verifyOrderAccessToken } from '../_shared/order-access.ts'
import { enforceRateLimit } from '../_shared/rate-limit.ts'
import { getServiceClient } from '../_shared/supabase.ts'

type PaymentMethod = 'pix' | 'debit' | 'credit'

interface OrderRow {
  id: number
  order_number: string
  payment_method: PaymentMethod
  total_cents: number
  selected_total_cents: number
  shipping_total_cents: number | null
  payment_status: string
  reservation_expires_at: string | null
  customer_id: number
  payment_preference_id: string | null
  payment_preference_init_point: string | null
}

interface CustomerRow {
  full_name: string
  email: string
}

interface OrderItemRow {
  product_id: string
  product_name: string
  quantity: number
  unit_pix_cents: number
  unit_debit_cents: number
  unit_installment_cents: number
}

function resolveWebhookUrl(): string {
  const configured = Deno.env.get('MERCADO_PAGO_WEBHOOK_URL')?.trim()
  const supabaseUrl = Deno.env.get('SUPABASE_URL')?.replace(/\/+$/, '')
  const url = configured || `${supabaseUrl}/functions/v1/mercadopago-webhook`

  if (!url.startsWith('https://')) {
    throw new HttpError(503, 'URL do webhook do Mercado Pago nÃ£o configurada.')
  }

  return url
}

function unitPriceFor(
  item: OrderItemRow,
  paymentMethod: PaymentMethod,
): number {
  if (paymentMethod === 'debit') {
    return item.unit_debit_cents
  }

  if (paymentMethod === 'credit') {
    return item.unit_installment_cents
  }

  return item.unit_pix_cents
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') {
    return handleOptions(request)
  }

  const headers = corsHeaders(request)

  if (request.method !== 'POST') {
    return jsonResponse({ message: 'MÃ©todo nÃ£o permitido.' }, 405, headers)
  }

  try {
    assertAllowedOrigin(request)
    await enforceRateLimit(request, 10, 10 * 60 * 1000)

    if (!request.headers.get('Content-Type')?.includes('application/json')) {
      throw new HttpError(415, 'Formato de requisiÃ§Ã£o invÃ¡lido.')
    }

    const raw = await request.text()

    if (raw.length > 8_192) {
      throw new HttpError(413, 'RequisiÃ§Ã£o muito grande.')
    }

    let body: Record<string, unknown>

    try {
      body = JSON.parse(raw) as Record<string, unknown>
    } catch {
      throw new HttpError(400, 'Dados invÃ¡lidos.')
    }

    if (typeof body !== 'object' || body === null || Array.isArray(body)) {
      throw new HttpError(400, 'Dados invÃ¡lidos.')
    }

    const orderAccessToken =
      typeof body.orderAccessToken === 'string'
        ? body.orderAccessToken.trim()
        : ''

    if (!orderAccessToken) {
      throw new HttpError(401, 'Acesso ao pedido nÃ£o autorizado.')
    }

    const orderAccess = await verifyOrderAccessToken(orderAccessToken)
    const client = getServiceClient()
    const config = await requireMercadoPagoConfig(client)

    const { data: orderData, error: orderError } = await client
      .from('orders')
      .select(
        'id,order_number,payment_method,total_cents,selected_total_cents,shipping_total_cents,payment_status,reservation_expires_at,customer_id,payment_preference_id,payment_preference_init_point',
      )
      .eq('id', orderAccess.orderId)
      .eq('order_number', orderAccess.orderNumber)
      .maybeSingle()

    if (orderError) {
      throw new HttpError(503, 'NÃ£o foi possÃ­vel consultar o pedido.')
    }

    if (!orderData) {
      throw new HttpError(404, 'Pedido nÃ£o encontrado.')
    }

    const order = orderData as OrderRow

    if (order.payment_status !== 'pending') {
      throw new HttpError(409, 'O pedido nÃ£o estÃ¡ pendente de pagamento.')
    }

    if (
      !order.reservation_expires_at ||
      new Date(order.reservation_expires_at).getTime() <= Date.now() + 60_000
    ) {
      throw new HttpError(
        409,
        'O prazo de pagamento do pedido expirou. RefaÃ§a o checkout.',
      )
    }

    const { data: customerData, error: customerError } = await client
      .from('customers')
      .select('full_name,email')
      .eq('id', order.customer_id)
      .maybeSingle()

    if (customerError || !customerData) {
      throw new HttpError(503, 'NÃ£o foi possÃ­vel consultar o comprador.')
    }

    const customer = customerData as CustomerRow

    const { data: itemData, error: itemError } = await client
      .from('order_items')
      .select(
        'product_id,product_name,quantity,unit_pix_cents,unit_debit_cents,unit_installment_cents',
      )
      .eq('order_id', order.id)
      .order('id', { ascending: true })

    if (itemError) {
      throw new HttpError(503, 'NÃ£o foi possÃ­vel consultar os itens do pedido.')
    }

    const itemRows = (itemData ?? []) as OrderItemRow[]

    if (itemRows.length === 0) {
      throw new HttpError(409, 'O pedido nÃ£o possui itens para pagamento.')
    }

    const items = itemRows.map((item) => ({
      id: item.product_id,
      title: item.product_name,
      quantity: item.quantity,
      unitPriceCents: unitPriceFor(item, order.payment_method),
    }))

    const itemsTotalCents = items.reduce(
      (total, item) => total + item.unitPriceCents * item.quantity,
      0,
    )
    const shippingCents =
      order.shipping_total_cents ??
      Math.max(0, order.total_cents - order.selected_total_cents)

    if (shippingCents <= 0) {
      throw new HttpError(
        409,
        'Frete invÃ¡lido para pagamento. Recalcule o frete e tente novamente.',
      )
    }

    if (itemsTotalCents + shippingCents !== order.total_cents) {
      throw new HttpError(
        409,
        'Os valores do pedido nÃ£o conferem. RefaÃ§a o checkout.',
      )
    }

    const appOrigin = getPrimaryAppOrigin()
    const orderQuery = encodeURIComponent(order.order_number)
    const tokenQuery = encodeURIComponent(orderAccessToken)
    const preferencePayload = buildMercadoPagoPreferencePayload({
      orderId: order.id,
      orderNumber: order.order_number,
      paymentMethod: order.payment_method,
      items,
      shippingCents,
      payerName: customer.full_name,
      payerEmail: customer.email,
      backUrls: {
        success: `${appOrigin}/pedido/sucesso?order=${orderQuery}&token=${tokenQuery}`,
        failure: `${appOrigin}/pedido/falha?order=${orderQuery}&token=${tokenQuery}`,
        pending: `${appOrigin}/pedido/pendente?order=${orderQuery}&token=${tokenQuery}`,
      },
      notificationUrl: resolveWebhookUrl(),
      expiresAt: order.reservation_expires_at,
    })

    const preference = await createMercadoPagoPreference(
      config,
      preferencePayload,
      `nahla-aya-order-${order.id}-preference-${order.payment_method}-${crypto.randomUUID()}`,
    )
    const preferenceId = readMercadoPagoPreferenceId(preference)
    const initPoint = readMercadoPagoPreferenceCheckoutUrl(preference)

    if (!preferenceId || !initPoint) {
      throw new HttpError(502, 'Resposta invÃ¡lida do Mercado Pago.')
    }

    const { error: updateError } = await client
      .from('orders')
      .update({
        payment_preference_id: preferenceId,
        payment_preference_init_point: initPoint,
        payment_preference_created_at: new Date().toISOString(),
      })
      .eq('id', order.id)
      .eq('payment_status', 'pending')

    if (updateError) {
      throw new HttpError(503, 'NÃ£o foi possÃ­vel salvar a preferÃªncia de pagamento.')
    }

    return jsonResponse(
      {
        provider: 'mercadopago',
        preferenceId,
        initPoint,
        orderNumber: order.order_number,
      },
      201,
      headers,
    )
  } catch (error) {
    const status = error instanceof HttpError ? error.status : 500
    const message =
      error instanceof Error
        ? error.message
        : 'NÃ£o foi possÃ­vel criar a preferÃªncia de pagamento.'

    return jsonResponse({ message }, status, headers)
  }
})
