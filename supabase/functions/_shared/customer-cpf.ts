import type { ServiceClient } from './supabase.ts'
import { isValidDocument, onlyDigits } from './validation.ts'

export function extractPaymentDocument(
  payment: Record<string, unknown>,
): string | null {
  const payer = payment.payer

  if (!payer || typeof payer !== 'object') {
    return null
  }

  const identification = (payer as Record<string, unknown>).identification

  if (!identification || typeof identification !== 'object') {
    return null
  }

  const number = (identification as Record<string, unknown>).number

  if (typeof number !== 'string' && typeof number !== 'number') {
    return null
  }

  const digits = onlyDigits(String(number))

  return isValidDocument(digits) ? digits : null
}

export async function ensureCustomerDocument(
  client: ServiceClient,
  orderId: number,
  customerId: number | null | undefined,
  payment: Record<string, unknown>,
): Promise<void> {
  const document = extractPaymentDocument(payment)

  if (!document) {
    return
  }

  let targetCustomerId = customerId ?? null

  if (!targetCustomerId) {
    const { data, error } = await client
      .from('orders')
      .select('customer_id')
      .eq('id', orderId)
      .maybeSingle()

    if (error || !data) {
      console.error('[costumer-cpf] não foi possível localizar o cliente', {
        orderId,
        message: error?.message,
      })
      return
    }

    targetCustomerId = Number(data.customer_id)
  }

  if (!Number.isSafeInteger(targetCustomerId) || targetCustomerId <= 0) {
    return
  }

  const { data: customer, error: customerError } = await client
    .from('customers')
    .select('cpf')
    .eq('id', targetCustomerId)
    .maybeSingle()

  if (customerError) {
    console.error('[customer-cpf] não foi possível consultar o cliente', {
      orderId,
      message: customerError.message,
    })
    return
  }

  if (customer?.cpf && onlyDigits(String(customer.cpf)).length > 0) {
    return
  }

  const { error: updateError } = await client
    .from('customers')
    .update({ cpf: document })
    .eq('id', targetCustomerId)

  if (updateError) {
    console.error('[customer-cpf] não foi possível salvar o documento', {
      orderId,
      message: updateError.message,
    })
  }
}
