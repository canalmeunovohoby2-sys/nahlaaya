import type { ProductCategory } from '../types/product'

export interface NavItem {
  label: string
  to: string
  end?: boolean
  index: string
}

export interface CategoryInfo {
  id: ProductCategory
  label: string
  singular: string
  path: string
}

export const navigation: NavItem[] = [
  { label: 'Início', to: '/', end: true, index: '01' },
  { label: 'Todos os perfumes', to: '/perfumes', index: '02' },
  { label: 'Femininos', to: '/femininos', index: '03' },
  { label: 'Masculinos', to: '/masculinos', index: '04' },
  { label: 'Compartilháveis', to: '/compartilhaveis', index: '05' },
  { label: 'Ofertas', to: '/ofertas', index: '06' },
]

export const categories: CategoryInfo[] = [
  {
    id: 'feminino',
    label: 'Femininos',
    singular: 'Feminino',
    path: '/femininos',
  },
  {
    id: 'masculino',
    label: 'Masculinos',
    singular: 'Masculino',
    path: '/masculinos',
  },
  {
    id: 'compartilhavel',
    label: 'Compartilháveis',
    singular: 'Compartilhável',
    path: '/compartilhaveis',
  },
  {
    id: 'ofertas',
    label: 'Ofertas',
    singular: 'Oferta',
    path: '/ofertas',
  },
]

export const categoryLabels: Record<ProductCategory, string> = {
  feminino: 'Feminino',
  masculino: 'Masculino',
  compartilhavel: 'Compartilhável',
  ofertas: 'Oferta',
}

export const productCategoryOptions: {
  value: ProductCategory
  label: string
}[] = [
  { value: 'masculino', label: 'Masculinos' },
  { value: 'feminino', label: 'Femininos' },
  { value: 'compartilhavel', label: 'Compartilháveis' },
  { value: 'ofertas', label: 'Ofertas' },
]
