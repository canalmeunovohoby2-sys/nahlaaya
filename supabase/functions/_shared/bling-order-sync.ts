import { getBlingAccessToken, type ServiceClient } from './bling.ts'
import { HttpError } from './http.ts'
import { isValidDocument } from './validation.ts'

const BLING_API_BASE = 'https://api.bling.com.br/Api/v3'

interface BlingOrderItem {
  product_id: string
  product_name: string
  quantity: number
  unit_pix_cents: number
  unit_debit_cents: number
  unit_installment_cents: number
  products: { sku?: string | null } | null
}

interface BlingOrderCustomer {
  full_name: string
  cpf: string | null
  email: string
  phone: string
}

interface BlingOrderAddress {
  cep: string
  street: string
  number: string
  complement: string
  neighborhood: string
  city: string
  state: string
}

interface BlingOrderRow {
  id: number
  order_number: string
  payment_status: string
  payment_method: 'pix' | 'debit' | 'credit'
  total_cents: number
  shipping_total_cents: number | null
  shipping_estimated_days: number | null
  shipping_volumes: Array<{ weight?: number }> | null
  shipping_quote_snapshot: {
    packages?: Array<{ weightGrams?: number }>
  } | null
  bling_order_id: string | null
  bling_nfe_id: string | null
  bling_nfe_number: string | null
  customers: BlingOrderCustomer | null
  addresses: BlingOrderAddress | null
  order_items: BlingOrderItem[] | null
}

export interface BlingSyncResult {
  ok: boolean
  orderId: number
  blingOrderId?: string | null
  blingNfeId?: string | null
  blingNfeNumber?: string | null
  error?: string
  alreadySynced?: boolean
}

function digits(value: string | null | undefined): string {
  return (value ?? '').replace(/\D/g, '')
}

function today(): string {
  return new Date().toISOString().slice(0, 10)
}

function money(cents: number | null | undefined): number {
  return Number(((cents ?? 0) / 100).toFixed(2))
}

function unwrap(value: unknown): unknown {
  if (value && typeof value === 'object' && 'data' in value) {
    return (value as Record<string, unknown>).data
  }

  return value
}

function errorDetail(data: unknown, raw: string): string {
  if (data && typeof data === 'object') {
    const value = data as Record<string, unknown>
    const parts: string[] = []
    const error = value.error

    if (error && typeof error === 'object') {
      const errorValue = error as Record<string, unknown>
      for (const key of ['description', 'message']) {
        if (typeof errorValue[key] === 'string') {
          parts.push(String(errorValue[key]))
        }
      }

      appendErrorFields(parts, errorValue.fields)

      try {
        parts.push(`error: ${JSON.stringify(error)}`)
      } catch {
        // Ignora falha de serialização do erro da API.
      }
    }

    if (typeof value.message === 'string') {
      parts.push(value.message)
    }

    appendErrorFields(parts, value.fields)

    if (Array.isArray(value.cause)) {
      for (const cause of value.cause) {
        if (cause && typeof cause === 'object') {
          const item = cause as Record<string, unknown>
          if (typeof item.description === 'string') {
            parts.push(item.description)
          }
        }
      }
    }

    if (parts.length > 0) {
      return [...new Set(parts)].join(' | ').slice(0, 4000)
    }
  }

  return raw.replace(/\s+/g, ' ').trim().slice(0, 4000) || 'sem detalhes'
}

function appendErrorFields(parts: string[], fields: unknown): void {
  if (!fields) {
    return
  }

  if (Array.isArray(fields)) {
    for (const entry of fields) {
      if (!entry || typeof entry !== 'object') {
        continue
      }

      const item = entry as Record<string, unknown>
      const field = [item.field, item.campo, item.name, item.element]
        .find((value): value is string => typeof value === 'string')
      const message = [item.message, item.msg, item.description, item.error]
        .find((value): value is string => typeof value === 'string')

      if (field || message) {
        parts.push([field, message].filter(Boolean).join(': '))
      }
    }

    return
  }

  if (typeof fields === 'object') {
    for (const [field, message] of Object.entries(
      fields as Record<string, unknown>,
    )) {
      if (typeof message === 'string') {
        parts.push(`${field}: ${message}`)
      }
    }
  }
}

async function blingRequest(
  accessToken: string,
  path: string,
  init: RequestInit = {},
): Promise<unknown> {
  const headers = new Headers(init.headers)
  headers.set('Authorization', `Bearer ${accessToken}`)
  headers.set('Accept', 'application/json')
  headers.set('enable-jwt', '1')

  if (init.body) {
    headers.set('Content-Type', 'application/json')
  }

  const response = await fetch(`${BLING_API_BASE}${path}`, {
    ...init,
    headers,
  })
  const raw = await response.text()
  let data: unknown = null

  try {
    data = raw ? JSON.parse(raw) : null
  } catch {
    data = null
  }

  if (!response.ok) {
    throw new HttpError(
      502,
      `Bling recusou a operação (HTTP ${response.status}): ${errorDetail(
        data,
        raw,
      )}`,
    )
  }

  return unwrap(data)
}

async function findContactId(
  accessToken: string,
  document: string,
): Promise<number | null> {
  const query = new URLSearchParams({
    numeroDocumento: document,
    pagina: '1',
    limite: '50',
  })
  const data = await blingRequest(
    accessToken,
    `/contatos?${query.toString()}`,
  )

  if (!Array.isArray(data)) {
    return null
  }

  for (const item of data) {
    if (!item || typeof item !== 'object') {
      continue
    }

    const contact = item as Record<string, unknown>
    const itemDocument = digits(
      typeof contact.numeroDocumento === 'string'
        ? contact.numeroDocumento
        : '',
    )
    const id = Number(contact.id)

    if (
      Number.isSafeInteger(id) &&
      id > 0 &&
      (!itemDocument || itemDocument === document)
    ) {
      return id
    }
  }

  return null
}

async function findProductId(
  accessToken: string,
  sku: string,
): Promise<number | null> {
  const query = new URLSearchParams({
    pagina: '1',
    limite: '50',
    criterio: '5',
    tipo: 'T',
  })
  query.append('codigos[]', sku)
  const data = await blingRequest(
    accessToken,
    `/produtos?${query.toString()}`,
  )

  if (!Array.isArray(data)) {
    return null
  }

  for (const item of data) {
    if (!item || typeof item !== 'object') {
      continue
    }

    const product = item as Record<string, unknown>
    const id = Number(product.id)
    const code =
      typeof product.codigo === 'string'
        ? product.codigo
        : String(product.codigo ?? '')

    if (Number.isSafeInteger(id) && id > 0 && code === sku) {
      return id
    }
  }

  return null
}

function normalizePhone(value: string): {
  celular?: string
  telefone?: string
} {
  let phone = digits(value)

  if ((phone.length === 12 || phone.length === 13) && phone.startsWith('55')) {
    phone = phone.slice(2)
  }

  if (phone.length === 11 && phone[2] === '9') {
    return { celular: phone }
  }

  if (phone.length === 10) {
    return { telefone: phone }
  }

  return {}
}

async function resolveAddressForBling(
  address: BlingOrderAddress,
): Promise<BlingOrderAddress> {
  const cep = digits(address.cep)

  if (cep.length !== 8) {
    return address
  }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 5_000)

  try {
    const response = await fetch(`https://viacep.com.br/ws/${cep}/json/`, {
      signal: controller.signal,
    })

    if (!response.ok) {
      return address
    }

    const data = (await response.json().catch(() => null)) as Record<
      string,
      unknown
    > | null

    if (!data || data.erro) {
      return address
    }

    return {
      ...address,
      street:
        typeof data.logradouro === 'string' && data.logradouro.trim()
          ? data.logradouro.trim()
          : address.street,
      neighborhood:
        typeof data.bairro === 'string' && data.bairro.trim()
          ? data.bairro.trim()
          : address.neighborhood,
      city:
        typeof data.localidade === 'string' && data.localidade.trim()
          ? data.localidade.trim()
          : address.city,
      state:
        typeof data.uf === 'string' && data.uf.trim()
          ? data.uf.trim().toUpperCase()
          : address.state,
    }
  } catch {
    return address
  } finally {
    clearTimeout(timeout)
  }
}

function contactPayload(
  customer: BlingOrderCustomer,
  address: BlingOrderAddress,
  document: string,
): Record<string, unknown> {
  const type = document.length === 14 ? 'J' : 'F'
  const email = customer.email.trim().toLowerCase()
  const phone = normalizePhone(customer.phone)
  const clean = (value: string, fallback: string, max: number): string =>
    (value.trim().replace(/\s+/g, ' ') || fallback).slice(0, max)
  const ascii = (value: string): string =>
    value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Za-z0-9 .,/-]/g, '')
  const cepDigits = digits(address.cep)
  const payload: Record<string, unknown> = {
    nome: clean(customer.full_name, 'Cliente', 100),
    tipo: type,
    numeroDocumento: document,
    situacao: 'A',
    endereco: {
      geral: {
        endereco: clean(address.street, 'Não informado', 60),
        numero: clean(address.number, 'S/N', 10),
        complemento: address.complement.trim().replace(/\s+/g, ' ').slice(0, 60),
        bairro: clean(address.neighborhood, 'Centro', 60),
        municipio: ascii(clean(address.city, 'Não informado', 60)),
        uf: address.state.trim().toUpperCase().slice(0, 2),
        cep: cepDigits.length === 8 ? cepDigits : '00000000',
      },
    },
    ...phone,
  }

  const geral = (
    payload.endereco as { geral: Record<string, unknown> }
  ).geral

  if (!geral.complemento) {
    delete geral.complemento
  }

  if (type === 'F') {
    payload.indicadorIe = 9
  }

  if (email) {
    payload.email = email
  }

  return payload
}

async function createContact(
  accessToken: string,
  customer: BlingOrderCustomer,
  address: BlingOrderAddress,
  document: string,
): Promise<number> {
  const data = await blingRequest(accessToken, '/contatos', {
    method: 'POST',
    body: JSON.stringify(contactPayload(customer, address, document)),
  })

  if (!data || typeof data !== 'object') {
    throw new HttpError(502, 'Bling não retornou o contato criado.')
  }

  const id = Number((data as Record<string, unknown>).id)

  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new HttpError(502, 'Bling não retornou o ID do contato.')
  }

  return id
}

async function updateContact(
  accessToken: string,
  contactId: number,
  customer: BlingOrderCustomer,
  address: BlingOrderAddress,
  document: string,
): Promise<void> {
  await blingRequest(accessToken, `/contatos/${contactId}`, {
    method: 'PUT',
    body: JSON.stringify(contactPayload(customer, address, document)),
  })
}

async function findSaleId(
  accessToken: string,
  orderNumber: string,
): Promise<number | null> {
  const query = new URLSearchParams({ pagina: '1', limite: '50' })
  query.append('numerosLojas[]', orderNumber)
  const data = await blingRequest(
    accessToken,
    `/pedidos/vendas?${query.toString()}`,
  )

  if (!Array.isArray(data)) {
    return null
  }

  for (const item of data) {
    if (!item || typeof item !== 'object') {
      continue
    }

    const sale = item as Record<string, unknown>
    const id = Number(sale.id)

    if (Number.isSafeInteger(id) && id > 0) {
      return id
    }
  }

  return null
}

async function findPaymentMethodId(
  accessToken: string,
  paymentMethod: BlingOrderRow['payment_method'],
): Promise<number> {
  const query = new URLSearchParams({ pagina: '1', limite: '100' })
  const data = await blingRequest(
    accessToken,
    `/formas-pagamentos?${query.toString()}`,
  )
  const forms = Array.isArray(data)
    ? data.filter(
        (item): item is Record<string, unknown> =>
          Boolean(item) && typeof item === 'object',
      )
    : []
  const active = forms.filter((form) => Number(form.situacao) === 1)
  const allowedTypes =
    paymentMethod === 'pix'
      ? [17, 20]
      : paymentMethod === 'debit'
        ? [4]
        : [3]
  const form =
    active.find((item) => allowedTypes.includes(Number(item.tipoPagamento))) ??
    active.find((item) => Number(item.padrao) === 1) ??
    active[0]

  if (!form) {
    throw new HttpError(
      409,
      'Cadastre uma forma de pagamento ativa no Bling antes de sincronizar.',
    )
  }

  const id = Number(form.id)

  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new HttpError(502, 'Bling não retornou uma forma de pagamento válida.')
  }

  return id
}

function totalWeightKg(order: BlingOrderRow): number {
  const volumes = Array.isArray(order.shipping_volumes)
    ? order.shipping_volumes
    : []
  const volumeWeight = volumes.reduce(
    (total, volume) => total + (Number(volume.weight) || 0),
    0,
  )

  if (volumeWeight > 0) {
    return volumeWeight
  }

  const packages = order.shipping_quote_snapshot?.packages

  if (!Array.isArray(packages)) {
    return 0
  }

  return packages.reduce(
    (total, item) => total + (Number(item.weightGrams) || 0) / 1000,
    0,
  )
}

async function fetchNfeNumber(
  accessToken: string,
  nfeId: string,
): Promise<string | null> {
  const data = await blingRequest(accessToken, `/nfe/${encodeURIComponent(nfeId)}`)

  if (data && typeof data === 'object') {
    const value = (data as Record<string, unknown>).numero
    return typeof value === 'string' || typeof value === 'number'
      ? String(value)
      : null
  }

  return null
}

async function generateNfeDraft(
  client: ServiceClient,
  accessToken: string,
  order: BlingOrderRow,
  saleId: string,
): Promise<{ nfeId: string; nfeNumber: string | null }> {
  const data = await blingRequest(
    accessToken,
    `/pedidos/vendas/${encodeURIComponent(saleId)}/gerar-nfe`,
    { method: 'POST' },
  )

  if (!data || typeof data !== 'object') {
    throw new HttpError(502, 'Bling não retornou o ID da NF-e gerada.')
  }

  const nfeId = Number((data as Record<string, unknown>).idNotaFiscal)

  if (!Number.isSafeInteger(nfeId) || nfeId <= 0) {
    throw new HttpError(502, 'Bling não retornou o ID da NF-e gerada.')
  }

  const nfeNumber = await fetchNfeNumber(accessToken, String(nfeId)).catch(
    () => null,
  )

  const { error } = await client
    .from('orders')
    .update({
      bling_nfe_id: String(nfeId),
      bling_nfe_number: nfeNumber,
      bling_sync_error: null,
    })
    .eq('id', order.id)

  if (error) {
    throw new HttpError(503, 'Não foi possível salvar a NF-e do Bling.')
  }

  return { nfeId: String(nfeId), nfeNumber }
}

export async function syncOrderToBling(
  client: ServiceClient,
  orderId: number,
): Promise<BlingSyncResult> {
  const { data, error } = await client
    .from('orders')
    .select(
      'id,order_number,payment_status,payment_method,total_cents,shipping_total_cents,shipping_estimated_days,shipping_volumes,shipping_quote_snapshot,bling_order_id,bling_nfe_id,bling_nfe_number,customers(*),addresses(*),order_items(*,products(sku))',
    )
    .eq('id', orderId)
    .maybeSingle()

  if (error) {
    throw new HttpError(503, 'Não foi possível consultar o pedido para o Bling.')
  }

  if (!data) {
    throw new HttpError(404, 'Pedido não encontrado.')
  }

  const order = data as unknown as BlingOrderRow

  if (order.payment_status !== 'paid') {
    throw new HttpError(409, 'Somente pedidos pagos podem ser enviados ao Bling.')
  }

  const lockToken = crypto.randomUUID()
  const { data: claimed, error: claimError } = await client.rpc(
    'claim_bling_sync',
    {
      p_order_id: order.id,
      p_token: lockToken,
      p_lease_seconds: 300,
    },
  )

  if (claimError) {
    throw new HttpError(503, 'Não foi possível travar a sincronização do pedido.')
  }

  if (!claimed) {
    return {
      ok: false,
      orderId: order.id,
      error:
        'A sincronização deste pedido já está em andamento. Aguarde a conclusão.',
    }
  }

  try {
    const accessToken = await getBlingAccessToken(client)

    if (order.bling_order_id && order.bling_nfe_id) {
      return {
        ok: true,
        orderId: order.id,
        blingOrderId: order.bling_order_id,
        blingNfeId: order.bling_nfe_id,
        blingNfeNumber: order.bling_nfe_number,
        alreadySynced: true,
      }
    }

    if (order.bling_order_id) {
      const nfe = await generateNfeDraft(
        client,
        accessToken,
        order,
        order.bling_order_id,
      )

      return {
        ok: true,
        orderId: order.id,
        blingOrderId: order.bling_order_id,
        blingNfeId: nfe.nfeId,
        blingNfeNumber: nfe.nfeNumber,
      }
    }

    const customer = order.customers
    const address = order.addresses

    if (!customer || !address) {
      throw new HttpError(
        409,
        'Dados do cliente ou endereço não encontrados para o Bling.',
      )
    }

    const document = digits(customer.cpf)

    if (!document) {
      throw new HttpError(
        409,
        'CPF/CNPJ do cliente não informado. Não foi possível sincronizar com o Bling.',
      )
    }

    if (!isValidDocument(document)) {
      throw new HttpError(
        409,
        'CPF inválido recusado pelo Bling. Verifique o CPF/CNPJ do comprador.',
      )
    }

    const resolvedAddress = await resolveAddressForBling(address)
    let contactId = await findContactId(accessToken, document)

    if (contactId) {
      try {
        await updateContact(
          accessToken,
          contactId,
          customer,
          resolvedAddress,
          document,
        )
      } catch (updateError) {
        console.warn('[bling-sync-order] atualização do contato ignorada', {
          contactId,
          message:
            updateError instanceof Error
              ? updateError.message
              : 'erro desconhecido',
        })
      }
    } else {
      try {
        contactId = await createContact(
          accessToken,
          customer,
          resolvedAddress,
          document,
        )
      } catch (createError) {
        const detail =
          createError instanceof Error
            ? createError.message
            : 'erro desconhecido'

        if (/cpf|cnpj|documento|numerodocumento/i.test(detail)) {
          throw new HttpError(
            409,
            `CPF inválido recusado pelo Bling. ${detail}`,
          )
        }

        throw createError
      }
    }

    let saleId = await findSaleId(accessToken, order.order_number)

    if (!saleId) {
      const paymentMethodId = await findPaymentMethodId(
        accessToken,
        order.payment_method,
      )
      const items = Array.isArray(order.order_items) ? order.order_items : []

      if (items.length === 0) {
        throw new HttpError(409, 'Pedido sem itens para enviar ao Bling.')
      }

      const productsBySku = new Map<string, number>()

      for (const item of items) {
        const sku = String(
          item.products?.sku || item.product_id,
        ).trim()

        if (!sku) {
          throw new HttpError(
            409,
            'Um item do pedido está sem SKU para sincronizar com o Bling.',
          )
        }

        if (!productsBySku.has(sku)) {
          const productId = await findProductId(accessToken, sku)

          if (!productId) {
            throw new HttpError(
              409,
              `SKU ${sku} não encontrado no Bling. Cadastre o produto com este código antes de sincronizar.`,
            )
          }

          productsBySku.set(sku, productId)
        }
      }

      const payload = {
        numeroLoja: order.order_number,
        data: today(),
        dataSaida: today(),
        dataPrevista: today(),
        contato: { id: contactId },
        itens: items.map((item) => {
          const sku = String(
            item.products?.sku || item.product_id,
          ).trim()
          const unitCents =
            order.payment_method === 'debit'
              ? item.unit_debit_cents
              : order.payment_method === 'credit'
                ? item.unit_installment_cents
                : item.unit_pix_cents

          return {
            produto: { id: productsBySku.get(sku) },
            codigo: sku,
            descricao: item.product_name,
            quantidade: item.quantity,
            valor: money(unitCents),
            valorLista: money(unitCents),
            unidade: 'UN',
          }
        }),
        parcelas: [
          {
            dataVencimento: today(),
            valor: money(order.total_cents),
            formaPagamento: { id: paymentMethodId },
          },
        ],
        transporte: {
          fretePorConta: 0,
          frete: money(order.shipping_total_cents),
          quantidadeVolumes: Math.max(
            1,
            Array.isArray(order.shipping_volumes)
              ? order.shipping_volumes.length
              : 1,
          ),
          pesoBruto: Number(totalWeightKg(order).toFixed(3)),
          prazoEntrega: order.shipping_estimated_days ?? 0,
        },
        observacoes: `Pedido ${order.order_number} - ${order.payment_method}`,
      }

      const sale = await blingRequest(accessToken, '/pedidos/vendas', {
        method: 'POST',
        body: JSON.stringify(payload),
      })

      if (!sale || typeof sale !== 'object') {
        throw new HttpError(502, 'Bling não retornou o pedido de venda criado.')
      }

      saleId = Number((sale as Record<string, unknown>).id)
    }

    if (!Number.isSafeInteger(saleId) || saleId <= 0) {
      throw new HttpError(502, 'Bling não retornou um ID de pedido válido.')
    }

    const { error: updateError } = await client
      .from('orders')
      .update({
        bling_order_id: String(saleId),
        bling_sync_error: null,
      })
      .eq('id', order.id)

    if (updateError) {
      throw new HttpError(503, 'Não foi possível salvar o pedido do Bling.')
    }

    const nfe = await generateNfeDraft(
      client,
      accessToken,
      order,
      String(saleId),
    )

    return {
      ok: true,
      orderId: order.id,
      blingOrderId: String(saleId),
      blingNfeId: nfe.nfeId,
      blingNfeNumber: nfe.nfeNumber,
    }
  } catch (syncError) {
    const message =
      syncError instanceof HttpError
        ? syncError.message
        : 'Não foi possível sincronizar o pedido com o Bling.'

    const { error: saveError } = await client
      .from('orders')
      .update({ bling_sync_error: message })
      .eq('id', order.id)

    if (saveError) {
      console.error('[bling-sync-order] não foi possível salvar o erro', {
        orderId: order.id,
        message: saveError.message,
      })
    }

    return {
      ok: false,
      orderId: order.id,
      blingOrderId: order.bling_order_id,
      blingNfeId: order.bling_nfe_id,
      blingNfeNumber: order.bling_nfe_number,
      error: message,
    }
  } finally {
    const { error: releaseError } = await client.rpc('release_bling_sync', {
      p_order_id: order.id,
      p_token: lockToken,
    })

    if (releaseError) {
      console.error('[bling-sync-order] falha ao liberar trava', {
        orderId: order.id,
        message: releaseError.message,
      })
    }
  }
}

export function scheduleBlingSync(
  client: ServiceClient,
  orderId: number,
): void {
  const task = syncOrderToBling(client, orderId).catch((error: unknown) => {
    console.error('[bling-sync-order] falha inesperada', {
      orderId,
      message: error instanceof Error ? error.message : 'erro desconhecido',
    })
  })
  const runtime = (
    globalThis as {
      EdgeRuntime?: { waitUntil?: (promise: Promise<unknown>) => void }
    }
  ).EdgeRuntime

  if (runtime?.waitUntil) {
    runtime.waitUntil(task)
    return
  }

  void task
}
