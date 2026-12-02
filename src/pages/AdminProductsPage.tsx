import { useEffect, useState } from 'react'
import { useAdminAuth } from '../admin/admin-auth-context'
import {
  AdminApiError,
  deleteProduct,
  getProducts,
  updateProduct,
} from '../admin/api'
import { AdminProductEditor } from '../components/admin/AdminProductEditor'
import { ProductImage } from '../components/ui/ProductImage'
import { formatCents } from '../admin/format'
import { usePageTitle } from '../hooks/usePageTitle'
import { backendMode } from '../services/supabase/client'
import type { AdminProduct } from '../types/admin'

interface ProductRowProps {
  product: AdminProduct
  csrfToken: string | null
  onUpdated: (product: AdminProduct) => void
  onEdit: (product: AdminProduct) => void
  onDelete: (product: AdminProduct) => void
}

function AdminProductRow({
  product,
  csrfToken,
  onUpdated,
  onEdit,
  onDelete,
}: ProductRowProps) {
  const [stock, setStock] = useState(String(product.stock))
  const [active, setActive] = useState(product.active)
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)

  async function handleCopySku() {
    try {
      await navigator.clipboard.writeText(product.sku ?? product.id)
      setFeedback('SKU copiado')
    } catch {
      setFeedback('Não foi possível copiar o SKU')
    }
  }

  async function handleSave() {
    if (!csrfToken) {
      setFeedback('Sessão inválida. Recarregue o painel.')
      return
    }

    const parsedStock = Number(stock)

    if (!Number.isInteger(parsedStock) || parsedStock < 0) {
      setFeedback('Estoque inválido.')
      return
    }

    setSaving(true)
    setFeedback(null)

    try {
      const updated = await updateProduct(
        product.id,
        { stock: parsedStock, active },
        csrfToken,
      )
      onUpdated(updated)
      setStock(String(updated.stock))
      setActive(updated.active)
      setFeedback('Salvo')
    } catch (error) {
      setFeedback(
        error instanceof AdminApiError
          ? error.message
          : 'Não foi possível salvar.',
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <tr>
      <td>
        <div className="admin-product-cell">
          <ProductImage
            src={product.images[0]}
            alt={product.name}
            className="admin-product-thumb"
          />
          <div>
            <strong>{product.name}</strong>
            <span className="admin-product-sku">
              <code>{product.sku ?? product.id}</code>
              <button
                type="button"
                className="admin-product-sku__copy"
                onClick={() => void handleCopySku()}
                aria-label={`Copiar SKU de ${product.name}`}
                title="Copiar SKU"
              >
                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <rect
                    x="9"
                    y="9"
                    width="10"
                    height="11"
                    rx="1.5"
                    stroke="currentColor"
                    strokeWidth="1.5"
                  />
                  <path
                    d="M15 9V6.5A1.5 1.5 0 0 0 13.5 5h-8A1.5 1.5 0 0 0 4 6.5v9A1.5 1.5 0 0 0 5.5 17H9"
                    stroke="currentColor"
                    strokeWidth="1.5"
                  />
                </svg>
              </button>
            </span>
            <span className="admin-table__sub">
              {product.brand} · {product.volumeMl} ml · {product.concentration}
              {product.category === 'masculino'
                ? ' · Masculino'
                : product.category === 'feminino'
                  ? ' · Feminino'
                  : ' · Sem categoria'}
            </span>
            {product.description ? (
              <span className="admin-table__sub admin-product-description">
                {product.description}
              </span>
            ) : null}
          </div>
        </div>
      </td>
      <td>{formatCents(product.pixPriceCents)}</td>
      <td>{formatCents(product.debitPriceCents)}</td>
      <td>{formatCents(product.installmentTotalCents)}</td>
      <td>
        <input
          className="admin-stock-input"
          type="number"
          min="0"
          step="1"
          value={stock}
          onChange={(event) => setStock(event.target.value)}
          aria-label={`Estoque de ${product.name}`}
        />
      </td>
      <td>
        <label className="admin-checkbox">
          <input
            type="checkbox"
            checked={active}
            onChange={(event) => setActive(event.target.checked)}
          />
          <span>{active ? 'Ativo' : 'Inativo'}</span>
        </label>
      </td>
      <td>
        <div className="admin-product-actions">
          <button
            type="button"
            className="btn btn--outline btn--sm"
            onClick={handleSave}
            disabled={saving}
          >
            {saving ? 'Salvando...' : 'Salvar'}
          </button>
          {backendMode === 'supabase' ? (
            <>
              <button
                type="button"
                className="btn btn--outline btn--sm"
                onClick={() => onEdit(product)}
              >
                Editar
              </button>
              <button
                type="button"
                className="btn btn--outline btn--sm admin-product-delete"
                onClick={() => onDelete(product)}
              >
                Excluir
              </button>
            </>
          ) : null}
        </div>
        {feedback ? <span className="admin-row-feedback">{feedback}</span> : null}
      </td>
    </tr>
  )
}

export function AdminProductsPage() {
  usePageTitle('Produtos e estoque')
  const { csrfToken } = useAdminAuth()
  const [products, setProducts] = useState<AdminProduct[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [editor, setEditor] = useState<AdminProduct | 'new' | null>(null)

  useEffect(() => {
    let active = true

    async function load() {
      try {
        const data = await getProducts()
        if (active) {
          setProducts(data)
          setError(null)
        }
      } catch {
        if (active) {
          setError('Não foi possível carregar os produtos.')
        }
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    void load()

    return () => {
      active = false
    }
  }, [])

  function replaceProduct(updated: AdminProduct) {
    setProducts((current) =>
      current.map((product) => (product.id === updated.id ? updated : product)),
    )
  }

  function handleSaved(saved: AdminProduct) {
    setProducts((current) => {
      const exists = current.some((product) => product.id === saved.id)

      if (!exists) {
        return [...current, saved].sort((a, b) =>
          a.name.localeCompare(b.name, 'pt-BR'),
        )
      }

      return current.map((product) =>
        product.id === saved.id ? saved : product,
      )
    })
    setEditor(null)
  }

  async function handleDelete(product: AdminProduct) {
    if (
      !window.confirm(
        `Excluir "${product.name}"? Essa ação não pode ser desfeita.`,
      )
    ) {
      return
    }

    try {
      await deleteProduct(product.id)
      setProducts((current) =>
        current.filter((item) => item.id !== product.id),
      )
      if (typeof editor === 'object' && editor?.id === product.id) {
        setEditor(null)
      }
    } catch (deleteError) {
      setError(
        deleteError instanceof AdminApiError
          ? deleteError.message
          : 'Não foi possível excluir o produto.',
      )
    }
  }

  const normalizedQuery = query.trim().toLowerCase()
  const filteredProducts = products.filter((product) => {
    if (!normalizedQuery) {
      return true
    }

    return (
      product.name.toLowerCase().includes(normalizedQuery) ||
      product.brand.toLowerCase().includes(normalizedQuery) ||
      (product.sku ?? product.id).toLowerCase().includes(normalizedQuery)
    )
  })

  return (
    <div className="admin-page">
      <div className="admin-page__head">
        <div>
          <p className="admin-eyebrow">Catálogo</p>
          <h1>Produtos e estoque</h1>
          <p className="admin-page__lead">
            {products.length} produtos cadastrados. Atualize disponibilidade,
            estoque e informações do catálogo.
          </p>
        </div>
        {backendMode === 'supabase' ? (
          <button
            type="button"
            className="btn btn--gold btn--sm"
            onClick={() => setEditor('new')}
          >
            Cadastrar produto
          </button>
        ) : null}
      </div>

      {editor ? (
        <AdminProductEditor
          key={editor === 'new' ? 'new' : editor.id}
          product={editor === 'new' ? undefined : editor}
          onCancel={() => setEditor(null)}
          onSaved={handleSaved}
        />
      ) : null}

      {loading ? <div className="admin-state">Carregando produtos...</div> : null}
      {error ? <div className="admin-state admin-state--error">{error}</div> : null}

      {!loading && !error ? (
        <section className="admin-card">
          <div className="admin-card__head">
            <div>
              <h2>Catálogo</h2>
              <p className="admin-card__hint">
                Preços são calculados no servidor. Alterações de imagem são
                enviadas para o armazenamento seguro do Supabase.
              </p>
            </div>
          </div>

          <label className="admin-orders-search admin-products-search">
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle
                cx="11"
                cy="11"
                r="6"
                stroke="currentColor"
                strokeWidth="1.6"
              />
              <path
                d="m16 16 4 4"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar por nome, marca ou SKU"
              aria-label="Buscar produtos"
            />
          </label>

          <div className="admin-table-wrap">
            <table className="admin-table admin-table--products">
              <thead>
                <tr>
                  <th>Produto</th>
                  <th>Pix</th>
                  <th>Débito</th>
                  <th>3x</th>
                  <th>Estoque</th>
                  <th>Disponibilidade</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {filteredProducts.length === 0 ? (
                  <tr>
                    <td colSpan={7}>
                      <div className="admin-empty">
                        Nenhum produto encontrado para a busca.
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredProducts.map((product) => (
                    <AdminProductRow
                      key={product.id}
                      product={product}
                      csrfToken={csrfToken}
                      onUpdated={replaceProduct}
                      onEdit={setEditor}
                      onDelete={handleDelete}
                    />
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  )
}
