const ORDER_ACCESS_STORAGE_KEY = 'nahla-aya.order-access.v1'

export interface StoredOrderAccess {
  orderNumber: string
  orderId?: number
  token: string
}

function getStorage(kind: 'session' | 'local'): Storage | null {
  if (typeof window === 'undefined') {
    return null
  }

  try {
    return kind === 'session' ? window.sessionStorage : window.localStorage
  } catch {
    return null
  }
}

function readAll(storage: Storage | null): StoredOrderAccess[] {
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

function writeAll(storage: Storage | null, entries: StoredOrderAccess[]): void {
  if (!storage) {
    return
  }

  try {
    storage.setItem(
      ORDER_ACCESS_STORAGE_KEY,
      JSON.stringify(entries.slice(-20)),
    )
  } catch {
    // Storage pode estar indisponível em contextos restritos.
  }
}

export function saveOrderAccess(
  orderNumber: string,
  token: string,
  orderId?: number,
): void {
  const normalizedOrder = orderNumber.trim()
  const normalizedToken = token.trim()

  if (!normalizedOrder || !normalizedToken) {
    return
  }

  const entry: StoredOrderAccess = {
    orderNumber: normalizedOrder,
    token: normalizedToken,
    ...(Number.isSafeInteger(orderId) && Number(orderId) > 0
      ? { orderId: Number(orderId) }
      : {}),
  }

  for (const storage of [getStorage('session'), getStorage('local')]) {
    const current = readAll(storage).filter(
      (item) => item.orderNumber !== normalizedOrder,
    )

    writeAll(storage, [...current, entry])
  }
}

export function readOrderAccess(orderNumber: string): string | null {
  const normalizedOrder = orderNumber.trim()

  if (!normalizedOrder) {
    return null
  }

  for (const storage of [getStorage('session'), getStorage('local')]) {
    const token = readAll(storage).find(
      (entry) => entry.orderNumber === normalizedOrder,
    )?.token

    if (token) {
      return token
    }
  }

  return null
}

export function readSavedOrderAccesses(): StoredOrderAccess[] {
  const entries = new Map<string, StoredOrderAccess>()

  for (const storage of [getStorage('session'), getStorage('local')]) {
    for (const entry of readAll(storage)) {
      entries.set(entry.orderNumber, entry)
    }
  }

  return [...entries.values()].slice(-10).reverse()
}
