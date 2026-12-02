export const brazilianStates = [
  'AC',
  'AL',
  'AP',
  'AM',
  'BA',
  'CE',
  'DF',
  'ES',
  'GO',
  'MA',
  'MT',
  'MS',
  'MG',
  'PA',
  'PB',
  'PR',
  'PE',
  'PI',
  'RJ',
  'RN',
  'RS',
  'RO',
  'RR',
  'SC',
  'SP',
  'SE',
  'TO',
]

export function onlyDigits(value: string): string {
  return value.replace(/\D/g, '')
}

export function formatCpf(value: string): string {
  const digits = onlyDigits(value).slice(0, 11)

  return digits
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d{1,2})$/, '$1-$2')
}

export function formatDocument(value: string): string {
  const digits = onlyDigits(value).slice(0, 14)

  if (digits.length <= 11) {
    return formatCpf(digits)
  }

  return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(
    5,
    8,
  )}/${digits.slice(8, 12)}-${digits.slice(12, 14)}`
}

export function formatCep(value: string): string {
  const digits = onlyDigits(value).slice(0, 8)
  return digits.replace(/(\d{5})(\d)/, '$1-$2')
}

export function formatPhone(value: string): string {
  const digits = onlyDigits(value).slice(0, 11)

  if (digits.length <= 10) {
    return digits
      .replace(/(\d{2})(\d)/, '($1) $2')
      .replace(/(\d{4})(\d)/, '$1-$2')
  }

  return digits
    .replace(/(\d{2})(\d)/, '($1) $2')
    .replace(/(\d{5})(\d)/, '$1-$2')
}

export function isValidCpf(value: string): boolean {
  const digits = onlyDigits(value)

  if (digits.length !== 11 || /^(\d)\1+$/.test(digits)) {
    return false
  }

  let sum = 0
  for (let index = 0; index < 9; index += 1) {
    sum += Number(digits[index]) * (10 - index)
  }

  let firstDigit = (sum * 10) % 11
  if (firstDigit === 10) {
    firstDigit = 0
  }

  if (firstDigit !== Number(digits[9])) {
    return false
  }

  sum = 0
  for (let index = 0; index < 10; index += 1) {
    sum += Number(digits[index]) * (11 - index)
  }

  let secondDigit = (sum * 10) % 11
  if (secondDigit === 10) {
    secondDigit = 0
  }

  return secondDigit === Number(digits[10])
}

export function isValidCnpj(value: string): boolean {
  const digits = onlyDigits(value)

  if (digits.length !== 14 || /^(\d)\1+$/.test(digits)) {
    return false
  }

  const calculateDigit = (length: number, weights: number[]): number => {
    const sum = digits
      .slice(0, length)
      .split('')
      .reduce((total, digit, index) => total + Number(digit) * weights[index], 0)
    const remainder = sum % 11

    return remainder < 2 ? 0 : 11 - remainder
  }

  const first = calculateDigit(
    12,
    [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2],
  )

  if (first !== Number(digits[12])) {
    return false
  }

  const second = calculateDigit(
    13,
    [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2],
  )

  return second === Number(digits[13])
}

export function isValidDocument(value: string): boolean {
  const digits = onlyDigits(value)

  if (digits.length === 11) {
    return isValidCpf(digits)
  }

  if (digits.length === 14) {
    return isValidCnpj(digits)
  }

  return false
}

export function isValidCep(value: string): boolean {
  return onlyDigits(value).length === 8
}

export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
}

export function isValidPhone(value: string): boolean {
  const digits = onlyDigits(value)

  if (digits.length !== 10 && digits.length !== 11) {
    return false
  }

  const ddd = Number(digits.slice(0, 2))
  return ddd >= 11 && ddd <= 99
}
