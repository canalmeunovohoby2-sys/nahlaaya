export const MAX_PRODUCT_PRICE_CENTS = 1_000_000

export function sanitizeCurrencyInput(value: string): string {
  const commaNormalized = value.replace(/\./g, ',')
  const cleaned = commaNormalized.replace(/[^0-9,]/g, '')
  const firstComma = cleaned.indexOf(',')

  if (firstComma === -1) {
    return cleaned
  }

  const integerPart = cleaned.slice(0, firstComma).replace(/,/g, '')
  const decimalPart = cleaned
    .slice(firstComma + 1)
    .replace(/,/g, '')
    .slice(0, 2)

  return `${integerPart},${decimalPart}`
}

export function parseCurrencyInput(value: string): number {
  const normalized = value.trim().replace(',', '.')

  if (!normalized) {
    return Number.NaN
  }

  if (/^\d+$/.test(normalized)) {
    // Sem separador, entradas longas são lidas como centavos:
    // 30780 => R$ 307,80. Entradas curtas continuam em reais: 307 => R$ 307,00.
    return normalized.length > 3
      ? Number(normalized)
      : Number(normalized) * 100
  }

  const parsed = Number.parseFloat(normalized)

  return Number.isFinite(parsed) ? Math.round(parsed * 100) : Number.NaN
}

export function formatCurrencyInputFromCents(cents: number): string {
  return (cents / 100).toFixed(2).replace('.', ',')
}

export function formatCurrencyInputOnBlur(value: string): string {
  const cents = parseCurrencyInput(value)

  return Number.isFinite(cents) && cents > 0
    ? formatCurrencyInputFromCents(cents)
    : value.trim()
}
