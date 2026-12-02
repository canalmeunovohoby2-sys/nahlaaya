const ORDER_ACCESS_STORAGE_KEY = 'nahla-aya.order-access.v1'

interface StoredOrderAccess {
  orderNumber: string
  token: string
}

function readStorage(): Storage | null {
  if (typeof window === 'undefined') {
    return null
  }

  try {
    return window.sessionStorage
  } catch {
    return null
  }
}

function readAll(): StoredOrderAccess[] {
  const storage = readStorage()

  if (!storage) {
    return []
  }

  try {
    const raw = storage.getItem(ORDER_ACCESS_STORAGE_KEY)

    if (!raw) {
      return []
    }

    const parsed: unknown = JSON.parse(raw)

    if (!Array.isArray(parsed)) {
      return []
    }

    return parsed.filter(
      (entry): entry is StoredOrderAccess =>
        typeof entry === 'object' &&
        entry !== null &&
        'orderNumber' in entry &&
        'token' in entry &&
        typeof entry.orderNumber === 'string' &&
        typeof entry.token === 'string' &&
        entry.orderNumber.length > 0 &&
        entry.token.length > 0,
    )
  } catch {
    return []
  }
}

function writeAll(entries: StoredOrderAccess[]): void {
  const storage = readStorage()

  if (!storage) {
    return
  }

  try {
    storage.setItem(
      ORDER_ACCESS_STORAGE_KEY,
      JSON.stringify(entries.slice(-10)),
    )
  } catch {
    // sessionStorage pode estar indisponível.
  }
}

export function saveOrderAccess(orderNumber: string, token: string): void {
  const normalizedOrder = orderNumber.trim()
  const normalizedToken = token.trim()

  if (!normalizedOrder || !normalizedToken) {
    return
  }

  const current = readAll().filter(
    (entry) => entry.orderNumber !== normalizedOrder,
  )

  writeAll([
    ...current,
    { orderNumber: normalizedOrder, token: normalizedToken },
  ])
}

export function readOrderAccess(orderNumber: string): string | null {
  const normalizedOrder = orderNumber.trim()

  if (!normalizedOrder) {
    return null
  }

  return (
    readAll().find((entry) => entry.orderNumber === normalizedOrder)?.token ??
    null
  )
}
