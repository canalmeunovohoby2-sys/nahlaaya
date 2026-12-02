import { HttpError } from './http.ts'
import { getServiceClient } from './supabase.ts'

export type ServiceClient = ReturnType<typeof getServiceClient>

export function isStockUnavailableError(
  error: { message?: string } | null | undefined,
): boolean {
  return Boolean(
    error?.message && /estoque insuficiente/i.test(error.message),
  )
}

export async function recordStockUnavailableReconciliation(
  client: ServiceClient,
  orderId: number,
  paymentId: string,
  amountCents: number,
): Promise<void> {
  const { error: eventError } = await client.from('order_payment_events').upsert(
    {
      order_id: orderId,
      provider: 'mercadopago',
      provider_event_id: `mercadopago:reconciliation:${paymentId}`,
      status: 'approved_reconciliation_required',
      amount_cents: amountCents,
    },
    { onConflict: 'provider_event_id' },
  )

  if (eventError) {
    throw new HttpError(503, 'Não foi possível registrar a reconciliação.')
  }

  const { error: orderError } = await client
    .from('orders')
    .update({
      payment_reconciliation_status: 'stock_unavailable',
      payment_reconciliation_updated_at: new Date().toISOString(),
    })
    .eq('id', orderId)

  if (orderError) {
    throw new HttpError(503, 'Não foi possível sinalizar o pedido para análise.')
  }
}
