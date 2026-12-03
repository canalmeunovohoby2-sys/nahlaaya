import { assertAllowedOrigin } from '../_shared/app-origin.ts'
import {
  corsHeaders,
  handleOptions,
  HttpError,
  jsonResponse,
} from '../_shared/http.ts'
import { verifyOrderAccessToken } from '../_shared/order-access.ts'
import { enforceRateLimit } from '../_shared/rate-limit.ts'
import { getServiceClient } from '../_shared/supabase.ts'
import { onlyDigits } from '../_shared/validation.ts'

type PaymentMethod = 'pix' | 'debit' | 'credit'

interface OrderRow {
  id: number
  order_number: string
  customer_id: number
  address_id: number
  payment_status: string
  delivery_status: string
  payment_method: PaymentMethod
  total_cents: number
  shipping_total_cents: number | null
  tracking_code: string | null
  created_at: string
  paid_at: string | null
}

interface CustomerRow {
  full_name: string
  email: string
  cpf: string | null
}

interface AddressRow {
  city: string
  state: string
}

interface ItemRow {
  product_name: string
  brand: string
  quantity: number
  line_pix_cents: number
  line_debit_cents: number
  line_installment_cents: number
}

function orderLineTotal(item: ItemRow, method: PaymentMethod): number {
  if (method === 'debit') {
    return item.line_debit_cents
  }

  if (method === 'credit') {
    return item.line_installment_cents
  }

  return item.line_pix_cents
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

    const body = (await request.json().catch(() => ({}))) as Record<
      string,
      unknown
    >
    const orderNumber =
      typeof body.orderNumber === 'string'
        ? body.orderNumber.trim().toUpperCase()
        : ''
    const token =
      typeof body.token === 'string' ? body.token.trim() : ''
    const document =
      typeof body.document === 'string' ? body.document.trim() : ''

    if (!/^NA-\d{8}-\d{6}$/.test(orderNumber)) {
      throw new HttpError(400, 'Informe um número de pedido válido.')
    }

    if (!token && !document) {
      throw new HttpError(400, 'Informe o CPF ou e-mail usado na compra.')
    }

    const client = getServiceClient()
    let authorizedByToken = false

    if (token) {
      try {
        const access = await verifyOrderAccessToken(token)
        authorizedByToken =
          access.orderNumber === orderNumber
      } catch {
        authorizedByToken = false
      }
    }

    if (!authorizedByToken && !document) {
      throw new HttpError(
        404,
        'Pedido não encontrado ou dados não conferem.',
      )
    }

    const { data: orderData, error: orderError } = await client
      .from('orders')
      .select(
        'id,order_number,customer_id,address_id,payment_status,delivery_status,payment_method,total_cents,shipping_total_cents,tracking_code,created_at,paid_at',
      )
      .eq('order_number', orderNumber)
      .maybeSingle()

    if (orderError) {
      throw new HttpError(503, 'Não foi possível consultar o pedido.')
    }

    if (!orderData) {
      throw new HttpError(
        404,
        'Pedido não encontrado ou dados não conferem.',
      )
    }

    const order = orderData as OrderRow

    if (!authorizedByToken) {
      const { data: customerData, error: customerError } = await client
        .from('customers')
        .select('full_name,email,cpf')
        .eq('id', order.customer_id)
        .maybeSingle()

      if (customerError) {
        throw new HttpError(503, 'Não foi possível validar o pedido.')
      }

      const customer = customerData as CustomerRow | null
      const normalizedDocument = document.includes('@')
        ? document.toLowerCase()
        : onlyDigits(document)
      const email = String(customer?.email ?? '').toLowerCase()
      const cpf = onlyDigits(String(customer?.cpf ?? ''))
      const matches = document.includes('@')
        ? normalizedDocument === email
        : normalizedDocument.length > 0 && normalizedDocument === cpf

      if (!customer || !matches) {
        throw new HttpError(
          404,
          'Pedido não encontrado ou dados não conferem.',
        )
      }
    }

    const [{ data: customerData }, { data: addressData }, { data: itemData }] =
      await Promise.all([
        client
          .from('customers')
          .select('full_name,email,cpf')
          .eq('id', order.customer_id)
          .maybeSingle(),
        client
          .from('addresses')
          .select('city,state')
          .eq('id', order.address_id)
          .maybeSingle(),
        client
          .from('order_items')
          .select(
            'product_name,brand,quantity,line_pix_cents,line_debit_cents,line_installment_cents',
          )
          .eq('order_id', order.id)
          .order('id', { ascending: true }),
      ])

    const customer = customerData as CustomerRow | null
    const address = addressData as AddressRow | null
    const items = (itemData ?? []) as ItemRow[]
    const firstName = String(customer?.full_name ?? '')
      .trim()
      .split(/\s+/)[0]

    return jsonResponse(
      {
        orderNumber: order.order_number,
        customerFirstName: firstName,
        paymentStatus: order.payment_status,
        deliveryStatus: order.delivery_status,
        paymentMethod: order.payment_method,
        totalCents: order.total_cents,
        shippingTotalCents: order.shipping_total_cents,
        trackingCode: order.tracking_code,
        createdAt: order.created_at,
        paidAt: order.paid_at,
        city: address?.city ?? null,
        state: address?.state ?? null,
        items: items.map((item) => ({
          name: item.product_name,
          brand: item.brand,
          quantity: item.quantity,
          totalCents: orderLineTotal(item, order.payment_method),
        })),
      },
      200,
      { ...headers, 'Cache-Control': 'no-store' },
    )
  } catch (error) {
    const status = error instanceof HttpError ? error.status : 500
    const message =
      error instanceof Error
        ? error.message
        : 'Não foi possível consultar o pedido.'

    return jsonResponse({ message }, status, headers)
  }
})
