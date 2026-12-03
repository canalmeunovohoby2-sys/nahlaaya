export const MAX_PRODUCT_PRICE_CENTS = 1_000_000

export function sanitizeCurrencyInput(value: string): string {
  let cleaned = value.replace(/[^\d.,]/g, '')
  const firstComma = cleaned.indexOf(',')

  if (firstComma >= 0) {
    const integerPart = cleaned.slice(0, firstComma).replace(/,/g, '')
    const decimalPart = cleaned
      .slice(firstComma + 1)
      .replace(/[.,]/g, '')
      .slice(0, 2)

    return `${integerPart},${decimalPart}`
  }

  return cleaned
}

export function parseCurrencyInput(value: string): number {
  const normalized = value
    .trim()
    .replace(/^R\$\s*/i, '')
    .replace(/\s/g, '')

  if (!normalized) {
    return Number.NaN
  }

  const commaIndex = normalized.indexOf(',')

  if (commaIndex >= 0) {
    const integerDigits = normalized
      .slice(0, commaIndex)
      .replace(/\D/g, '')
    const decimalDigits = normalized
      .slice(commaIndex + 1)
      .replace(/\D/g, '')
      .slice(0, 2)

    const parsed = Number(
      `${integerDigits || '0'}.${decimalDigits || '0'}`,
    )

    return Number.isFinite(parsed) ? Math.round(parsed * 100) : Number.NaN
  }

  const dots = normalized.match(/\./g)?.length ?? 0

  if (dots === 1) {
    const [integerPart, decimalPart = ''] = normalized.split('.')
    const integerDigits = integerPart.replace(/\D/g, '')
    const decimalDigits = decimalPart.replace(/\D/g, '')

    if (decimalDigits.length === 1 || decimalDigits.length === 2) {
      const parsed = Number(
        `${integerDigits || '0'}.${decimalDigits}`,
      )

      return Number.isFinite(parsed)
        ? Math.round(parsed * 100)
        : Number.NaN
    }

    if (decimalDigits.length === 3) {
      const parsed = Number(integerDigits + decimalDigits)

      return Number.isFinite(parsed) ? parsed * 100 : Number.NaN
    }
  }

  const digits = normalized.replace(/\D/g, '')

  if (!digits) {
    return Number.NaN
  }

  return Number(digits) * 100
}

export function formatCurrencyInputFromCents(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

export function formatCurrencyInputOnBlur(value: string): string {
  const cents = parseCurrencyInput(value)

  return Number.isFinite(cents)
    ? formatCurrencyInputFromCents(cents)
    : value.trim()
}
