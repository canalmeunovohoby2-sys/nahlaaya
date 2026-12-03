import type { TrackedOrder } from '../types/order-tracking'
import {
  supabaseAnonKey,
  supabaseUrl,
} from './supabase/client'

interface TrackOrderResponse {
  message?: string
}

function requireConfig(): { baseUrl: string; anonKey: string } {
  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error('Consulta de pedidos indisponível no momento.')
  }

  return {
    baseUrl: supabaseUrl.replace(/\/+$/, ''),
    anonKey: supabaseAnonKey,
  }
}

async function readError(response: Response): Promise<string> {
  const payload = (await response.json().catch(() => null)) as
    | TrackOrderResponse
    | null

  return payload?.message || 'Pedido não encontrado ou dados não conferem.'
}

export async function lookupOrder(input: {
  orderNumber: string
  document?: string
  token?: string
}): Promise<TrackedOrder> {
  const { baseUrl, anonKey } = requireConfig()
  const response = await fetch(
    `${baseUrl}/functions/v1/order-status-lookup`,
    {
      method: 'POST',
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(input),
    },
  )

  if (!response.ok) {
    throw new Error(await readError(response))
  }

  const order = (await response.json().catch(() => null)) as
    | TrackedOrder
    | null

  if (!order?.orderNumber) {
    throw new Error('Resposta inválida ao consultar o pedido.')
  }

  return order
}
