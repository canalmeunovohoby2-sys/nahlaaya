/**
 * Informações comerciais e de atendimento da Nahla Aya.
 *
 * Campos sem informação confirmada no projeto permanecem como string vazia e
 * não são renderizados nas páginas públicas.
 */
export interface BusinessInfo {
  legalName: string
  cnpj: string
  commercialAddress: string
  supportEmail: string
  supportPhone: string
  supportHours: string
  privacyContactChannel: string
  returnsContactChannel: string
  instagramHandle: string
  instagramUrl: string
  whatsappNumber: string
  defaultCarrier: string
  shippingQuoteProvider: string
  postingDeadline: string
  deliveryEstimate: string
}

export const businessInfo: BusinessInfo = {
  legalName: 'Nahla Aya',
  cnpj: '',
  commercialAddress: '',
  supportEmail: '',
  supportPhone: '21 99084-5544',
  supportHours: '',
  privacyContactChannel: 'WhatsApp',
  returnsContactChannel: 'WhatsApp',
  instagramHandle: '',
  instagramUrl: '',
  whatsappNumber: '5521990845544',
  defaultCarrier: '',
  shippingQuoteProvider: '',
  postingDeadline: '',
  deliveryEstimate: '',
}

export const pendingBusinessInfo = Object.entries(businessInfo)
  .filter(([, value]) => !value)
  .map(([key]) => key as keyof BusinessInfo)
