import {
  corsHeaders,
  handleOptions,
  HttpError,
  jsonResponse,
} from '../_shared/http.ts'
import { calculateServerShippingQuote } from '../_shared/melhor-envio-quote.ts'
import { signOrderAccessToken } from '../_shared/order-access.ts'
import {
  buildOrderShippingPayload,
  selectQuoteOption,
} from '../_shared/shipping-quote.ts'
import { getServiceClient } from '../_shared/supabase.ts'
import { normalizeCheckoutPayload } from '../_shared/validation.ts'

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') {
    return handleOptions(request)
  }

  if (request.method !== 'POST') {
    return jsonResponse(
      { message: 'Método não permitido.' },
      405,
      corsHeaders(request),
    )
  }

  try {
    const raw = await request.json()
    const payload = normalizeCheckoutPayload(raw)
    const client = getServiceClient()

    if (!payload.shippingServiceId) {
      throw new HttpError(422, 'Selecione uma modalidade de envio válida.')
    }

    const { data: settings, error: settingsError } = await client
      .from('shipping_settings')
      .select('origin_cep,test_free_shipping')
      .eq('id', true)
      .maybeSingle()

    if (settingsError) {
      throw new HttpError(503, 'Não foi possível consultar o frete.')
    }

    let shippingPayload: Record<string, unknown>
    const isTestFreeShipping =
      payload.shippingServiceId === 'test-free-shipping'

    if (isTestFreeShipping) {
      if (settings?.test_free_shipping !== true) {
        throw new HttpError(
          409,
          'O Frete Grátis (Teste) não está ativado no painel.',
        )
      }

      const destinationCep = payload.address.cep.replace(/\D/g, '')
      const originCep =
        typeof settings.origin_cep === 'string'
          ? settings.origin_cep
          : destinationCep

      shippingPayload = {
        provider: 'melhor_envio',
        serviceId: 'test-free-shipping',
        serviceName: 'Frete Grátis (Teste)',
        originCep,
        destinationCep,
        priceCents: 0,
        estimatedDays: 0,
        snapshot: {
          provider: 'melhor_envio',
          originCep,
          destinationCep,
          generatedAt: new Date().toISOString(),
          options: [],
          packages: [],
        },
        volumes: [
          {
            width: 1,
            height: 1,
            length: 1,
            weight: 0.1,
            insurance: 0,
          },
        ],
      }
    } else {
      const quote = await calculateServerShippingQuote(
        client,
        payload.items,
        payload.address.cep,
      )
      const selectedShipping = selectQuoteOption(
        quote.options,
        payload.shippingServiceId,
      )

      shippingPayload = buildOrderShippingPayload(quote, selectedShipping)
    }

    const { error: releaseError } = await client.rpc(
      'release_expired_order_reservations',
    )

    if (releaseError) {
      throw new HttpError(
        503,
        'Não foi possível preparar os dados de envio. Tente novamente.',
      )
    }

    const { data, error } = await client.rpc('create_order', {
      p_payload: {
        ...payload,
        shipping: shippingPayload,
      },
    })

    if (error) {
      const status =
        error.code === 'P0001' || error.code === 'P0002' ? 409 : 400
      throw new HttpError(status, error.message)
    }

    return jsonResponse(
      {
        status: 'pending-payment',
        message:
          'Pedido recebido. O prazo de pagamento está ativo. O pagamento está pendente e nenhuma cobrança foi realizada.',
        order: data,
        orderAccessToken: await signOrderAccessToken(
          Number(data?.id),
          typeof data?.orderNumber === 'string' ? data.orderNumber : '',
        ),
      },
      201,
      corsHeaders(request),
    )
  } catch (error) {
    const status = error instanceof HttpError ? error.status : 400
    const message =
      error instanceof Error ? error.message : 'Não foi possível criar o pedido.'

    return jsonResponse({ message }, status, corsHeaders(request))
  }
})
