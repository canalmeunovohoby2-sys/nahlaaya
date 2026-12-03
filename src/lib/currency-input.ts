export function sanitizeCurrencyInput(value: string): string {
  let cleaned = value.replace(/[^\d.,]/g, '')
  const firstComma = cleaned.indexOf(',')

  if (firstComma === -1) {
    const dots = cleaned.match(/\./g)?.length ?? 0

    if (dots === 1) {
      cleaned = cleaned.replace('.', ',')
    } else if (dots > 1) {
      cleaned = cleaned.replace(/\./g, '')
    }
  } else {
    const integerPart = cleaned.slice(0, firstComma).replace(/,/g, '')
    const decimalPart = cleaned
      .slice(firstComma + 1)
      .replace(/,/g, '')
      .replace(/\./g, '')
      .slice(0, 2)

    return `${integerPart},${decimalPart}`
  }

  const commaIndex = cleaned.indexOf(',')

  if (commaIndex >= 0) {
    const integerPart = cleaned.slice(0, commaIndex).replace(/,/g, '')
    const decimalPart = cleaned
      .slice(commaIndex + 1)
      .replace(/,/g, '')
      .replace(/\./g, '')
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

  const numeric = normalized.includes(',')
    ? normalized.replace(/\./g, '').replace(',', '.')
    : normalized

  const parsed = Number(numeric)

  if (!Number.isFinite(parsed)) {
    return Number.NaN
  }

  return Math.round(parsed * 100)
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
