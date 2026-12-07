import { businessInfo } from '../data/business-info'

const digitsOnly = (value: string) => value.replace(/\D/g, '')

export const WHATSAPP_NUMBER =
  digitsOnly(businessInfo.whatsappNumber) ||
  digitsOnly(businessInfo.supportPhone)
export const WHATSAPP_DISPLAY =
  businessInfo.supportPhone || businessInfo.whatsappNumber
export const WHATSAPP_HEADER_MESSAGE =
  'Olá! Conheci a Nahla Aya pela loja virtual e gostaria de obter mais informações.'

export function buildWhatsAppUrl(message: string): string {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`
}

export function buildProductWhatsAppMessage(
  productName: string,
): string {
  return `Olá! Estou interessado(a) no perfume ${productName} da Nahla Aya e gostaria de tirar algumas dúvidas. Poderiam me ajudar?`
}

export function buildProductWhatsAppUrl(productName: string): string {
  return buildWhatsAppUrl(buildProductWhatsAppMessage(productName))
}
