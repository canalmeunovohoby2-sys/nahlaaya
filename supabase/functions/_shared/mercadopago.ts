import { HttpError } from './http.ts'

export interface MercadoPagoConfig {
  accessToken: string
  publicKey: string | null
  webhookSecret: string
}

export interface MercadoPagoOrderInput {
  id: number
  orderNumber: string
  paymentMethod: 'pix' | 'credit' | 'debit'
  totalCents: number
  buyerEmail: string
  buyerCpf: string
  description: string
}

export interface MercadoPagoCardInput {
  token: string
  installments?: number
  paymentMethodId?: string
}

export interface MercadoPagoPaymentPayload {
  transaction_amount: number
  description: string
  external_reference: string
  notification_url: string
  metadata: {
    order_id: number
    order_number: string
  }
  payer: {
    email: string
    identification: {
      type: 'CPF'
      number: string
    }
  }
  payment_method_id?: string
  token?: string
  installments?: number
}

export type PreferencePaymentMethod = 'pix' | 'cash_card' | 'credit_3x'

export interface MercadoPagoPreferenceItemInput {
  id: string
  title: string
  quantity: number
  unitPriceCents: number
}

export interface MercadoPagoPreferenceInput {
  orderId: number
  orderNumber: string
  paymentMethod: PreferencePaymentMethod | 'debit' | 'credit'
  items: MercadoPagoPreferenceItemInput[]
  shippingCents: number
  payerName: string
  payerEmail: string
  backUrls: {
    success: string
    failure: string
    pending: string
  }
  notificationUrl: string
  expiresAt: string | null
}

export interface MercadoPagoPreferencePayload {
  items: Array<{
    id: string
    title: string
    quantity: number
    unit_price: number
    currency_id: 'BRL'
  }>
  shipments: {
    cost: number
    mode: 'not_specified'
  }
  payer: {
    name: string
    surname?: string
    email: string
  }
  back_urls: {
    success: string
    failure: string
    pending: string
  }
  auto_return: 'approved'
  external_reference: string
  notification_url: string
  statement_descriptor: string
  metadata: {
    order_id: number
    order_number: string
  }
  expires?: boolean
  expiration_date_to?: string
  payment_methods: {
    installments?: number
    excluded_payment_types: Array<{ id: string }>
    excluded_payment_methods: Array<{ id: string }>
  }
}

export interface PixPaymentData {
  qrCode: string | null
  qrCodeBase64: string | null
  ticketUrl: string | null
}

export interface PublicPaymentResponse extends PixPaymentData {
  provider: 'mercadopago'
  paymentId: string
  status: string
  statusDetail: string | null
  orderNumber: string
  orderStatus: string
  paymentReconciliationStatus: string | null
}

export function extractPixPaymentData(
  payment: Record<string, unknown>,
): PixPaymentData {
  const point = payment.point_of_interaction
  const transaction =
    point && typeof point === 'object'
      ? (point as Record<string, unknown>).transaction_data
      : null
  const data =
    transaction && typeof transaction === 'object'
      ? (transaction as Record<string, unknown>)
      : null

  const stringField = (key: string): string | null => {
    const value = data?.[key]
    return typeof value === 'string' && value.trim() ? value : null
  }

  return {
    qrCode: stringField('qr_code'),
    qrCodeBase64: stringField('qr_code_base64'),
    ticketUrl: stringField('ticket_url'),
  }
}

export function buildPublicPaymentResponse(
  payment: Record<string, unknown>,
  paymentId: string,
  orderNumber: string,
  orderStatus = 'pending',
  paymentReconciliationStatus: string | null = null,
): PublicPaymentResponse {
  return {
    provider: 'mercadopago',
    paymentId,
    status: typeof payment.status === 'string' ? payment.status : 'pending',
    statusDetail:
      typeof payment.status_detail === 'string' ? payment.status_detail : null,
    orderNumber,
    orderStatus,
    paymentReconciliationStatus,
    ...extractPixPaymentData(payment),
  }
}

export type MercadoPagoPaymentState =
  | 'paid'
  | 'pending'
  | 'failed'
  | 'cancelled'
  | 'refunded'
  | 'chargeback'

export function buildMercadoPagoPaymentPayload(
  order: MercadoPagoOrderInput,
  notificationUrl: string,
  card?: MercadoPagoCardInput,
): MercadoPagoPaymentPayload {
  if (!Number.isSafeInteger(order.id) || order.id <= 0) {
    throw new HttpError(400, 'Pedido inválido.')
  }

  if (!Number.isSafeInteger(order.totalCents) || order.totalCents <= 0) {
    throw new HttpError(422, 'Valor do pedido inválido.')
  }

  if (!order.buyerEmail.trim()) {
    throw new HttpError(422, 'E-mail do comprador não informado.')
  }

  const cpf = order.buyerCpf.replace(/\D/g, '')

  if (cpf.length !== 11) {
    throw new HttpError(422, 'CPF do comprador inválido.')
  }

  if (!notificationUrl.startsWith('https://')) {
    throw new HttpError(422, 'URL de webhook inválida.')
  }

  const payload: MercadoPagoPaymentPayload = {
    transaction_amount: Number((order.totalCents / 100).toFixed(2)),
    description: order.description,
    external_reference: String(order.id),
    notification_url: notificationUrl,
    metadata: {
      order_id: order.id,
      order_number: order.orderNumber,
    },
    payer: {
      email: order.buyerEmail.trim(),
      identification: {
        type: 'CPF',
        number: cpf,
      },
    },
  }

  if (order.paymentMethod === 'pix') {
    payload.payment_method_id = 'pix'
    return payload
  }

  if (!card || !card.token.trim()) {
    throw new HttpError(
      422,
      'Cartão exige tokenização segura no frontend antes da criação do pagamento.',
    )
  }

  const installments =
    order.paymentMethod === 'credit'
      ? (card.installments ?? 1)
      : 1

  if (
    !Number.isSafeInteger(installments) ||
    installments < 1 ||
    installments > 3
  ) {
    throw new HttpError(422, 'Parcelamento inválido.')
  }

  payload.token = card.token
  payload.installments = installments

  if (card.paymentMethodId?.trim()) {
    payload.payment_method_id = card.paymentMethodId.trim()
  } else if (order.paymentMethod === 'debit') {
    throw new HttpError(422, 'Modalidade do cartão de débito não informada.')
  }

  return payload
}

function normalizePreferencePaymentMethod(
  value: MercadoPagoPreferenceInput['paymentMethod'],
): PreferencePaymentMethod {
  if (value === 'pix' || value === 'cash_card' || value === 'credit_3x') {
    return value
  }

  if (value === 'debit') {
    return 'cash_card'
  }

  if (value === 'credit') {
    return 'credit_3x'
  }

  throw new HttpError(400, 'Forma de pagamento inválida.')
}

export function buildMercadoPagoPreferencePayload(
  input: MercadoPagoPreferenceInput,
): MercadoPagoPreferencePayload {
  if (!Number.isSafeInteger(input.orderId) || input.orderId <= 0) {
    throw new HttpError(400, 'Pedido inválido.')
  }

  if (!input.orderNumber.trim()) {
    throw new HttpError(422, 'Número do pedido não informado.')
  }

  if (!Array.isArray(input.items) || input.items.length === 0) {
    throw new HttpError(422, 'Pedido sem itens para pagamento.')
  }

  const items = input.items.map((item) => {
    if (!item.id.trim() || !item.title.trim()) {
      throw new HttpError(422, 'Item do pedido inválido.')
    }

    if (!Number.isSafeInteger(item.quantity) || item.quantity <= 0) {
      throw new HttpError(422, 'Quantidade do item inválida.')
    }

    if (!Number.isSafeInteger(item.unitPriceCents) || item.unitPriceCents <= 0) {
      throw new HttpError(422, 'Valor do item inválido.')
    }

    return {
      id: item.id.trim(),
      title: item.title.trim(),
      quantity: item.quantity,
      unit_price: Number((item.unitPriceCents / 100).toFixed(2)),
      currency_id: 'BRL' as const,
    }
  })

  if (!Number.isSafeInteger(input.shippingCents) || input.shippingCents < 0) {
    throw new HttpError(422, 'Valor do frete inválido.')
  }

  const itemsTotalCents = input.items.reduce(
    (total, item) => total + item.unitPriceCents * item.quantity,
    0,
  )

  if (itemsTotalCents + input.shippingCents <= 0) {
    throw new HttpError(422, 'Valor total do pedido inválido.')
  }

  const email = input.payerEmail.trim().toLowerCase()

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new HttpError(422, 'E-mail do comprador inválido.')
  }

  const fullPayerName = input.payerName.trim().replace(/\s+/g, ' ')

  if (!fullPayerName) {
    throw new HttpError(422, 'Nome do comprador não informado.')
  }

  const [payerFirstName, ...payerSurnameParts] = fullPayerName.split(' ')
  const payerSurname = payerSurnameParts.join(' ')

  const urls = [
    input.backUrls.success,
    input.backUrls.failure,
    input.backUrls.pending,
    input.notificationUrl,
  ]

  if (urls.some((url) => !url.startsWith('https://'))) {
    throw new HttpError(422, 'URL de retorno ou webhook inválida.')
  }

  const paymentMethod = normalizePreferencePaymentMethod(input.paymentMethod)
  const paymentConfig: Record<
    PreferencePaymentMethod,
    { excluded: string[]; installments: number | null }
  > = {
    pix: {
      excluded: ['credit_card', 'debit_card', 'ticket', 'prepaid_card', 'atm'],
      installments: null,
    },
    cash_card: {
      excluded: ['ticket', 'atm', 'bank_transfer', 'prepaid_card'],
      installments: 1,
    },
    credit_3x: {
      excluded: ['debit_card', 'bank_transfer', 'ticket', 'prepaid_card', 'atm'],
      installments: 3,
    },
  }
  const config = paymentConfig[paymentMethod]

  const payload: MercadoPagoPreferencePayload = {
    items,
    shipments: {
      cost: Number((input.shippingCents / 100).toFixed(2)),
      mode: 'not_specified',
    },
    payer: {
      name: payerFirstName,
      ...(payerSurname ? { surname: payerSurname } : {}),
      email,
    },
    back_urls: {
      success: input.backUrls.success,
      failure: input.backUrls.failure,
      pending: input.backUrls.pending,
    },
    auto_return: 'approved',
    external_reference: String(input.orderId),
    notification_url: input.notificationUrl,
    statement_descriptor: 'NAHLA AYA',
    metadata: {
      order_id: input.orderId,
      order_number: input.orderNumber.trim(),
    },
    payment_methods: {
      ...(config.installments !== null
        ? { installments: config.installments }
        : {}),
      excluded_payment_types: config.excluded.map((id) => ({ id })),
      excluded_payment_methods: [{ id: 'bolbradesco' }, { id: 'pec' }],
    },
  }

  if (input.expiresAt) {
    const expiresAt = new Date(input.expiresAt)

    if (!Number.isNaN(expiresAt.getTime()) && expiresAt.getTime() > Date.now()) {
      payload.expires = true
      payload.expiration_date_to = expiresAt.toISOString()
    }
  }

  return payload
}

export function mapMercadoPagoPaymentState(
  status: string,
): MercadoPagoPaymentState {
  switch (status.toLowerCase()) {
    case 'approved':
      return 'paid'
    case 'pending':
    case 'in_process':
    case 'in_mediation':
    case 'authorized':
      return 'pending'
    case 'cancelled':
      return 'cancelled'
    case 'refunded':
      return 'refunded'
    case 'charged_back':
      return 'chargeback'
    case 'rejected':
      return 'failed'
    default:
      return 'pending'
  }
}

export interface MercadoPagoRefund {
  id: string
  amountCents: number
  status: string | null
}

export function buildPaymentEventDedupeKey(
  paymentId: string,
  state: MercadoPagoPaymentState,
  refunds: readonly MercadoPagoRefund[] = [],
): string {
  const refundState =
    state === 'refunded'
      ? refunds
          .map((refund) => `${refund.id}:${refund.status ?? 'unknown'}`)
          .sort()
          .join(',')
      : 'no-refunds'

  return `payment:${paymentId}:${state}:${refundState}`
}

export async function getMercadoPagoRefunds(
  config: MercadoPagoConfig,
  paymentId: string,
  fetchImpl: typeof fetch = fetch,
): Promise<MercadoPagoRefund[]> {
  const response = await fetchImpl(
    `https://api.mercadopago.com/v1/payments/${encodeURIComponent(paymentId)}/refunds`,
    {
      headers: {
        Authorization: `Bearer ${config.accessToken}`,
        Accept: 'application/json',
      },
    },
  )

  if (!response.ok) {
    throw new HttpError(502, 'Não foi possível consultar os reembolsos.')
  }

  const payload = (await response.json().catch(() => null)) as unknown
  const entries = Array.isArray(payload)
    ? payload
    : payload && typeof payload === 'object'
      ? [payload]
      : []

  return entries.flatMap((entry) => {
    if (!entry || typeof entry !== 'object') return []

    const value = entry as Record<string, unknown>
    const id =
      typeof value.id === 'string' || typeof value.id === 'number'
        ? String(value.id)
        : ''
    const amount = Number(value.amount)

    if (!id || !Number.isFinite(amount) || amount < 0) {
      return []
    }

    return [
      {
        id,
        amountCents: Math.round(amount * 100),
        status: typeof value.status === 'string' ? value.status : null,
      },
    ]
  })
}

export function buildRefundEventReference(
  paymentId: string,
  refundId: string,
  status: string | null,
): string {
  return `mercadopago:refund:${paymentId}:${refundId}:${status ?? 'unknown'}`
}

export function approvedRefundTotalCents(
  refunds: readonly MercadoPagoRefund[],
): number {
  return refunds
    .filter((refund) => refund.status === 'approved')
    .reduce((sum, refund) => sum + refund.amountCents, 0)
}

export function readMercadoPagoNotificationId(
  body: Record<string, unknown>,
): string {
  const value = body.id

  if (typeof value !== 'string' && typeof value !== 'number') {
    throw new HttpError(400, 'ID da notificação não informado.')
  }

  const normalized = String(value).trim()

  if (!normalized) {
    throw new HttpError(400, 'ID da notificação não informado.')
  }

  return normalized
}

export function readMercadoPagoPaymentId(url: URL): string {
  const value = url.searchParams.get('data.id')?.trim()

  if (!value) {
    throw new HttpError(400, 'Pagamento não informado na notificação.')
  }

  return value.toLowerCase()
}

function toHex(bytes: Uint8Array): string {
  return [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

export function constantTimeEqualHex(left: string, right: string): boolean {
  if (left.length !== right.length) {
    return false
  }

  let difference = 0
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index)
  }

  return difference === 0
}

export type PaymentConfirmationOutcome =
  | 'paid'
  | 'reservation_expired'
  | 'order_cancelled'
  | 'not_confirmed'

export type PaymentConfirmationDecision =
  | { kind: 'paid' }
  | { kind: 'reconciliation'; reason: PaymentConfirmationOutcome }
  | { kind: 'error'; message: string }

export function decidePaymentConfirmation(
  error: { message?: string } | null,
  result: unknown,
): PaymentConfirmationDecision {
  if (error) {
    return {
      kind: 'error',
      message: error.message || 'Falha ao confirmar o pagamento.',
    }
  }

  const outcome = classifyPaymentConfirmation(result)

  if (outcome === 'paid') {
    return { kind: 'paid' }
  }

  return { kind: 'reconciliation', reason: outcome }
}

export function classifyPaymentConfirmation(
  result: unknown,
): PaymentConfirmationOutcome {
  if (!result || typeof result !== 'object') {
    return 'not_confirmed'
  }

  const value = result as Record<string, unknown>

  if (value.reservationExpired === true) {
    return 'reservation_expired'
  }

  if (value.payment_status === 'paid') {
    return 'paid'
  }

  if (value.payment_status === 'cancelled') {
    return 'order_cancelled'
  }

  return 'not_confirmed'
}

export function paymentMatchesOrder(
  payment: Record<string, unknown>,
  orderId: number,
  totalCents: number,
): boolean {
  const reference = String(payment.external_reference ?? '')
  const amount = Number(payment.transaction_amount)

  if (
    reference !== String(orderId) ||
    payment.currency_id !== 'BRL' ||
    !Number.isFinite(amount)
  ) {
    return false
  }

  const amountCents = Math.round(amount * 100)

  // Tarifas/juros podem elevar o valor pago. Nunca aceitamos abaixo do total.
  return amountCents >= totalCents
}

function parseSignatureHeader(
  signature: string,
): { ts: string; v1: string } | null {
  const values = new Map<string, string[]>()

  for (const part of signature.split(',')) {
    const separator = part.indexOf('=')

    if (separator <= 0) {
      continue
    }

    const key = part.slice(0, separator).trim()
    const value = part.slice(separator + 1).trim()

    if (key && value) {
      values.set(key, [...(values.get(key) ?? []), value])
    }
  }

  const timestamps = values.get('ts') ?? []
  const signatures = values.get('v1') ?? []

  if (
    timestamps.length !== 1 ||
    signatures.length !== 1 ||
    !/^[0-9]+$/.test(timestamps[0]) ||
    !/^[a-f0-9]{64}$/i.test(signatures[0])
  ) {
    return null
  }

  return { ts: timestamps[0], v1: signatures[0].toLowerCase() }
}

export async function verifyMercadoPagoWebhookSignature(
  secret: string,
  dataId: string,
  requestId: string | null,
  signature: string | null,
): Promise<boolean> {
  if (!secret || !signature) {
    return false
  }

  const parsed = parseSignatureHeader(signature)

  if (!parsed) {
    return false
  }

  const normalizedDataId = dataId.trim().toLowerCase()
  const normalizedRequestId = requestId?.trim() ?? ''
  const parts: string[] = []

  if (normalizedDataId) {
    parts.push(`id:${normalizedDataId}`)
  }

  if (normalizedRequestId) {
    parts.push(`request-id:${normalizedRequestId}`)
  }

  parts.push(`ts:${parsed.ts}`)

  const manifest = parts.join(';') + ';'
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const digest = await crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(manifest),
  )
  const computed = toHex(new Uint8Array(digest))

  // Não aplicamos janela curta de tempo: o Mercado Pago pode reenviar
  // notificações legítimas. A idempotência do pedido/evento cobre reenvios.
  return constantTimeEqualHex(computed, parsed.v1)
}

export function readMercadoPagoPreferenceId(
  preference: Record<string, unknown>,
): string | null {
  const value = preference.id

  if (typeof value !== 'string' && typeof value !== 'number') {
    return null
  }

  const normalized = String(value).trim()
  return normalized || null
}

export function readMercadoPagoPreferenceCheckoutUrl(
  preference: Record<string, unknown>,
): string | null {
  const initPoint =
    typeof preference.init_point === 'string' ? preference.init_point.trim() : ''
  const sandboxInitPoint =
    typeof preference.sandbox_init_point === 'string'
      ? preference.sandbox_init_point.trim()
      : ''
  const url = initPoint || sandboxInitPoint

  return url.startsWith('https://') ? url : null
}

export async function createMercadoPagoPreference(
  config: MercadoPagoConfig,
  payload: MercadoPagoPreferencePayload,
  idempotencyKey: string,
  fetchImpl: typeof fetch = fetch,
): Promise<Record<string, unknown>> {
  if (!config.accessToken || !idempotencyKey.trim()) {
    throw new HttpError(503, 'Mercado Pago não configurado.')
  }

  const response = await fetchImpl(
    'https://api.mercadopago.com/checkout/preferences',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.accessToken}`,
        'Content-Type': 'application/json',
        'X-Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify(payload),
    },
  )

  const rawBody = await response.text()
  let data: Record<string, unknown> | null = null

  try {
    const parsed: unknown = JSON.parse(rawBody)
    data =
      parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : null
  } catch {
    data = null
  }

  if (!response.ok) {
    const detail = summarizeMercadoPagoError(data, rawBody)
    console.error('[mercadopago] preferência recusada', {
      status: response.status,
      detail,
    })

    throw new HttpError(
      502,
      `Mercado Pago recusou a preferência (HTTP ${response.status}): ${detail}`,
    )
  }

  if (!data) {
    throw new HttpError(
      502,
      'Mercado Pago retornou uma resposta inválida ao criar a preferência.',
    )
  }

  return data
}

function summarizeMercadoPagoError(
  data: Record<string, unknown> | null,
  rawBody: string,
): string {
  const parts: string[] = []

  if (data) {
    for (const key of ['error', 'message', 'status']) {
      const value = data[key]

      if (typeof value === 'string' && value.trim()) {
        parts.push(value.trim())
      }
    }

    if (Array.isArray(data.cause)) {
      for (const cause of data.cause) {
        if (!cause || typeof cause !== 'object') {
          continue
        }

        const item = cause as Record<string, unknown>
        const detail = [item.code, item.description, item.message]
          .filter(
            (value): value is string =>
              typeof value === 'string' && value.trim().length > 0,
          )
          .map((value) => value.trim())
          .join(': ')

        if (detail) {
          parts.push(detail)
        }
      }
    }
  }

  const fallback = rawBody.replace(/\s+/g, ' ').trim()
  const message = [...new Set(parts)].join(' | ') || fallback

  return (message || 'sem detalhes retornados').slice(0, 800)
}

export async function getMercadoPagoPreference(
  config: MercadoPagoConfig,
  preferenceId: string,
  fetchImpl: typeof fetch = fetch,
): Promise<Record<string, unknown>> {
  if (!config.accessToken || !preferenceId.trim()) {
    throw new HttpError(503, 'Mercado Pago não configurado.')
  }

  const response = await fetchImpl(
    `https://api.mercadopago.com/checkout/preferences/${encodeURIComponent(preferenceId)}`,
    {
      headers: {
        Authorization: `Bearer ${config.accessToken}`,
      },
    },
  )

  const data = (await response.json().catch(() => null)) as
    | Record<string, unknown>
    | null

  if (!response.ok || !data) {
    throw new HttpError(
      502,
      'Não foi possível consultar a preferência no Mercado Pago.',
    )
  }

  return data
}

export async function createMercadoPagoPayment(
  config: MercadoPagoConfig,
  payload: MercadoPagoPaymentPayload,
  idempotencyKey: string,
  fetchImpl: typeof fetch = fetch,
): Promise<Record<string, unknown>> {
  if (!config.accessToken || !idempotencyKey.trim()) {
    throw new HttpError(503, 'Mercado Pago não configurado.')
  }

  const response = await fetchImpl('https://api.mercadopago.com/v1/payments', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.accessToken}`,
      'Content-Type': 'application/json',
      'X-Idempotency-Key': idempotencyKey,
    },
    body: JSON.stringify(payload),
  })

  const data = (await response.json().catch(() => null)) as
    | Record<string, unknown>
    | null

  if (!response.ok || !data) {
    throw new HttpError(
      502,
      'Não foi possível criar o pagamento no Mercado Pago.',
    )
  }

  return data
}

export async function getMercadoPagoPayment(
  config: MercadoPagoConfig,
  paymentId: string,
  fetchImpl: typeof fetch = fetch,
): Promise<Record<string, unknown>> {
  if (!config.accessToken || !paymentId.trim()) {
    throw new HttpError(503, 'Mercado Pago não configurado.')
  }

  const response = await fetchImpl(
    `https://api.mercadopago.com/v1/payments/${encodeURIComponent(paymentId)}`,
    {
      headers: {
        Authorization: `Bearer ${config.accessToken}`,
      },
    },
  )

  const data = (await response.json().catch(() => null)) as
    | Record<string, unknown>
    | null

  if (!response.ok || !data) {
    throw new HttpError(
      502,
      'Não foi possível consultar o pagamento no Mercado Pago.',
    )
  }

  return data
}
