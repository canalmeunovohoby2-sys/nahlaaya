import { CatalogPage } from './CatalogPage'

export function CompartilhaveisPage() {
  return (
    <CatalogPage
      eyebrow="Coleção"
      title="Compartilháveis"
      description="Fragrâncias versáteis para dividir com quem você ama."
      crumbs={[
        { label: 'Início', to: '/' },
        { label: 'Compartilháveis' },
      ]}
      category="compartilhavel"
      emptyTitle="Compartilháveis em preparação"
      emptyDescription="Ainda não há perfumes marcados como compartilháveis. Volte em breve."
    />
  )
}
