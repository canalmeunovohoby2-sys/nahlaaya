export interface TrackedOrderItem {
  name: string
  brand: string
  quantity: number
  totalCents: number
}

export interface TrackedOrder {
  orderNumber: string
  customerFirstName: string
  paymentStatus: string
  deliveryStatus: string
  paymentMethod: 'pix' | 'debit' | 'credit'
  totalCents: number
  shippingTotalCents: number | null
  trackingCode: string | null
  createdAt: string
  paidAt: string | null
  city: string | null
  state: string | null
  items: TrackedOrderItem[]
}
