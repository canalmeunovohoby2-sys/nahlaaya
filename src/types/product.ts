export type ProductCategory =
  | 'feminino'
  | 'masculino'
  | 'compartilhavel'
  | 'ofertas'

export const PRODUCT_CATEGORY_VALUES: ProductCategory[] = [
  'masculino',
  'feminino',
  'compartilhavel',
  'ofertas',
]

export function normalizeProductCategories(
  values: unknown,
  fallback?: unknown,
): ProductCategory[] {
  const source = Array.isArray(values)
    ? values
    : typeof fallback === 'string' && fallback.trim()
      ? [fallback]
      : []
  const normalized = source
    .map((value) => (typeof value === 'string' ? value.trim() : ''))
    .map((value) => (value === 'unissex' ? 'compartilhavel' : value))
    .filter((value): value is ProductCategory =>
      PRODUCT_CATEGORY_VALUES.includes(value as ProductCategory),
    )

  return [...new Set(normalized)]
}

export function productCategoriesOf(product: Product): ProductCategory[] {
  return product.categories ?? normalizeProductCategories(null, product.category)
}

export interface Product {
  id: string
  sku?: string
  slug: string
  name: string
  brand: string
  volumeMl: number
  concentration: string
  description?: string
  pixPrice: number
  debitPrice: number
  installmentTotal: number
  stock: number
  category: ProductCategory | null
  categories: ProductCategory[]
  images: string[]
  isOffer?: boolean
  isFeatured?: boolean
  isNew?: boolean
  isBestSeller?: boolean
}
