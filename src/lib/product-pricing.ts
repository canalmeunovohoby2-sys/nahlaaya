export interface ProductPricing {
  pixCents: number
  debitCents: number
  installmentCents: number
}

export function pricingFromPixCents(pixCents: number): ProductPricing {
  const installmentCents = Math.round(pixCents / 0.9)
  const debitCents = Math.round(installmentCents / 1.1)

  return {
    pixCents,
    debitCents,
    installmentCents,
  }
}
