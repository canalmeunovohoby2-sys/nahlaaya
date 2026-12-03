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
import {
  getShippingSettings,
  updateShippingSettings,
} from '../services/supabase/admin'
import { backendMode } from '../services/supabase/client'
import type { AdminProduct } from '../types/admin'

type ProductFilter =
  | 'all'
  | 'active'
  | 'inactive'
  | 'low'
  | 'out'
  | 'uncategorized'

type ToastTone = 'success' | 'error'

interface ToastState {
  message: string
  tone: ToastTone
}

function priceInputValue(cents: number): string {
  return (cents / 100).toFixed(2).replace('.', ',')
}

function parsePriceCents(value: string): number {
  const normalized = value.trim().replace(/^R\$\s*/i, '')

  if (!normalized) {
    return Number.NaN
  }

  const parsed = normalized.includes(',')
    ? normalized.replace(/\./g, '').replace(',', '.')
    : normalized

  return Math.round(Number(parsed) * 100)
}

function categoryValue(value: string | null): '' | 'masculino' | 'feminino' {
  return value === 'masculino' || value === 'feminino' ? value : ''
}

interface ProductRowProps {
  product: AdminProduct
  csrfToken: string | null
  onUpdated: (product: AdminProduct) => void
  onEdit: (product: AdminProduct) => void
  onDelete: (product: AdminProduct) => void
  onToast: (message: string, tone: ToastTone) => void
}

function AdminProductRow({
  product,
  csrfToken,
  onUpdated,
  onEdit,
  onDelete,
  onToast,
}: ProductRowProps) {
  const [priceInput, setPriceInput] = useState(
    priceInputValue(product.installmentTotalCents),
  )
  const [stock, setStock] = useState(String(product.stock))
  const [active, setActive] = useState(product.active)
  const [category, setCategory] = useState(categoryValue(product.category))
  const [saving, setSaving] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const priceCents = parsePriceCents(priceInput)
  const priceValid =
    Number.isSafeInteger(priceCents) && priceCents >= 100
  const parsedStock = Number(stock)
  const stockValid =
    Number.isSafeInteger(parsedStock) && parsedStock >= 0
  const dirty =
    priceInput !== priceInputValue(product.installmentTotalCents) ||
    stock !== String(product.stock) ||
    active !== product.active ||
    category !== categoryValue(product.category)
  const currentStock = stockValid ? parsedStock : product.stock
  const lowStock = currentStock > 0 && currentStock <= 3
  const emptyStock = currentStock === 0
  const previewPix = priceValid ? Math.round(priceCents * 0.9) : null
  const previewDebit = priceValid ? Math.round(priceCents / 1.1) : null

  async function handleCopySku() {
    try {
      await navigator.clipboard.writeText(product.sku ?? product.id)
      onToast('SKU copiado.', 'success')
    } catch {
      onToast('Não foi possível copiar o SKU.', 'error')
    }
  }

  function adjustStock(delta: number) {
    const current = Number(stock)
    const base = Number.isFinite(current) ? current : 0
    setStock(String(Math.max(0, Math.trunc(base + delta))))
  }

  async function handleSave() {
    if (!csrfToken) {
      onToast('Sessão inválida. Recarregue o painel.', 'error')
      return
    }

    if (!priceValid) {
      onToast('Informe um preço base válido a partir de R$ 1,00.', 'error')
      return
    }

    if (!stockValid) {
      onToast('Informe um estoque inteiro maior ou igual a zero.', 'error')
      return
    }

    setSaving(true)

    try {
      const updated = await updateProduct(
        product.id,
        {
          stock: parsedStock,
          active,
          priceCents,
          category: category || null,
        },
        csrfToken,
      )

      onUpdated(updated)
      setPriceInput(priceInputValue(updated.installmentTotalCents))
      setStock(String(updated.stock))
      setActive(updated.active)
      setCategory(categoryValue(updated.category))
      onToast('Produto atualizado com sucesso.', 'success')
    } catch (error) {
      onToast(
        error instanceof AdminApiError
          ? error.message
          : 'Não foi possível salvar o produto.',
        'error',
      )
    } finally {
      setSaving(false)
    }
  }

  function handleDeleteClick() {
    if (!confirmDelete) {
      setConfirmDelete(true)
      return
    }

    setConfirmDelete(false)
    onDelete(product)
  }

  return (
    <tr
      className={[
        dirty ? 'is-dirty' : '',
        emptyStock ? 'is-empty-stock' : lowStock ? 'is-low-stock' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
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
            </span>
            <select
              className="admin-category-select"
              value={category}
              onChange={(event) =>
                setCategory(categoryValue(event.target.value))
              }
              aria-label={`Categoria de ${product.name}`}
            >
              <option value="">Sem categoria</option>
              <option value="feminino">Feminino</option>
              <option value="masculino">Masculino</option>
            </select>
          </div>
        </div>
      </td>
      <td className="admin-preview-price">
        {previewPix !== null ? formatCents(previewPix) : '—'}
      </td>
      <td className="admin-preview-price">
        {previewDebit !== null ? formatCents(previewDebit) : '—'}
      </td>
      <td>
        <label className="admin-price-input">
          <span>R$</span>
          <input
            value={priceInput}
            inputMode="decimal"
            onChange={(event) => setPriceInput(event.target.value)}
            aria-label={`Preço base 3x de ${product.name}`}
            aria-invalid={!priceValid}
          />
        </label>
      </td>
      <td>
        <div className="admin-stock-control">
          <button
            type="button"
            className="admin-stock-button"
            onClick={() => adjustStock(-1)}
            disabled={Number(stock) <= 0}
            aria-label={`Diminuir estoque de ${product.name}`}
          >
            −
          </button>
          <input
            className="admin-stock-input"
            type="number"
            min="0"
            step="1"
            value={stock}
            onChange={(event) => setStock(event.target.value)}
            aria-label={`Estoque de ${product.name}`}
            aria-invalid={!stockValid}
          />
          <button
            type="button"
            className="admin-stock-button"
            onClick={() => adjustStock(1)}
            aria-label={`Aumentar estoque de ${product.name}`}
          >
            +
          </button>
        </div>
        {emptyStock ? (
          <span className="admin-stock-badge admin-stock-badge--empty">
            Esgotado
          </span>
        ) : lowStock ? (
          <span className="admin-stock-badge admin-stock-badge--low">
            Estoque baixo
          </span>
        ) : null}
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
            className="btn btn--gold btn--sm"
            onClick={() => void handleSave()}
            disabled={saving || !dirty}
          >
            {saving ? 'Salvando...' : 'Salvar'}
          </button>
          <button
            type="button"
            className="btn btn--outline btn--sm"
            onClick={() => onEdit(product)}
          >
            Editar
          </button>
          {backendMode === 'supabase' ? (
            confirmDelete ? (
              <span className="admin-delete-confirm">
                <button
                  type="button"
                  className="admin-delete-confirm__yes"
                  onClick={handleDeleteClick}
                >
                  Confirmar
                </button>
                <button
                  type="button"
                  className="admin-delete-confirm__no"
                  onClick={() => setConfirmDelete(false)}
                  aria-label="Cancelar exclusão"
                >
                  ×
                </button>
              </span>
            ) : (
              <button
                type="button"
                className="admin-icon-button admin-icon-button--danger"
                onClick={handleDeleteClick}
                aria-label={`Excluir ${product.name}`}
                title="Excluir produto"
              >
                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path
                    d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2m-8 0 1 12a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1l1-12M10 11v5M14 11v5"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            )
          ) : null}
        </div>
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
  const [filter, setFilter] = useState<ProductFilter>('all')
  const [toast, setToast] = useState<ToastState | null>(null)
  const [editor, setEditor] = useState<AdminProduct | 'new' | null>(null)
  const [testFreeShipping, setTestFreeShipping] = useState(false)
  const [loadingFreeShipping, setLoadingFreeShipping] = useState(
    backendMode === 'supabase',
  )
  const [savingFreeShipping, setSavingFreeShipping] = useState(false)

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

  useEffect(() => {
    if (backendMode !== 'supabase') {
      return
    }

    let active = true

    async function loadFreeShipping() {
      try {
        const settings = await getShippingSettings()

        if (active) {
          setTestFreeShipping(settings.testFreeShipping)
        }
      } catch {
        if (active) {
          showToast('Não foi possível consultar o modo de frete grátis.', 'error')
        }
      } finally {
        if (active) {
          setLoadingFreeShipping(false)
        }
      }
    }

    void loadFreeShipping()

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!toast) {
      return
    }

    const timer = window.setTimeout(() => setToast(null), 3500)
    return () => window.clearTimeout(timer)
  }, [toast])

  function showToast(message: string, tone: ToastTone) {
    setToast({ message, tone })
  }

  async function handleFreeShippingToggle() {
    const next = !testFreeShipping
    setSavingFreeShipping(true)

    try {
      const settings = await updateShippingSettings({
        testFreeShipping: next,
      })
      setTestFreeShipping(settings.testFreeShipping)
      showToast(
        settings.testFreeShipping
          ? 'Frete Grátis (Teste) ativado.'
          : 'Frete Grátis (Teste) desativado.',
        'success',
      )
    } catch (toggleError) {
      showToast(
        toggleError instanceof AdminApiError
          ? toggleError.message
          : 'Não foi possível alterar o modo de frete grátis.',
        'error',
      )
    } finally {
      setSavingFreeShipping(false)
    }
  }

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
    showToast('Produto salvo com sucesso.', 'success')
  }

  async function handleDelete(product: AdminProduct) {
    try {
      await deleteProduct(product.id)
      setProducts((current) =>
        current.filter((item) => item.id !== product.id),
      )
      if (typeof editor === 'object' && editor?.id === product.id) {
        setEditor(null)
      }
      showToast('Produto excluído.', 'success')
    } catch (deleteError) {
      showToast(
        deleteError instanceof AdminApiError
          ? deleteError.message
          : 'Não foi possível excluir o produto.',
        'error',
      )
    }
  }

  const counts = {
    all: products.length,
    active: products.filter((product) => product.active).length,
    inactive: products.filter((product) => !product.active).length,
    low: products.filter(
      (product) => product.stock > 0 && product.stock <= 3,
    ).length,
    out: products.filter((product) => product.stock === 0).length,
    uncategorized: products.filter((product) => !product.category).length,
  }

  const filterOptions: { value: ProductFilter; label: string; count: number }[] =
    [
      { value: 'all', label: 'Todos', count: counts.all },
      { value: 'active', label: 'Ativos', count: counts.active },
      { value: 'inactive', label: 'Inativos', count: counts.inactive },
      { value: 'low', label: 'Estoque baixo (≤ 3)', count: counts.low },
      { value: 'out', label: 'Esgotados (0)', count: counts.out },
      {
        value: 'uncategorized',
        label: 'Sem categoria',
        count: counts.uncategorized,
      },
    ]

  const normalizedQuery = query.trim().toLowerCase()
  const filteredProducts = products.filter((product) => {
    const matchesFilter =
      filter === 'all'
        ? true
        : filter === 'active'
          ? product.active
          : filter === 'inactive'
            ? !product.active
            : filter === 'low'
              ? product.stock > 0 && product.stock <= 3
              : filter === 'out'
                ? product.stock === 0
                : !product.category

    if (!matchesFilter) {
      return false
    }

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
            {products.length} produtos cadastrados. Atualize preços, estoque,
            categoria e disponibilidade.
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

      {backendMode === 'supabase' ? (
        <section
          className={`admin-test-free-shipping${
            testFreeShipping ? ' is-active' : ''
          }`}
        >
          <div>
            <p className="admin-eyebrow">Modo temporário de teste</p>
            <strong>Frete Grátis (Teste)</strong>
            <span>
              Exibe uma opção de frete a R$ 0,00 no checkout. Desative após os
              testes.
            </span>
          </div>
          <button
            type="button"
            className={`admin-switch${
              testFreeShipping ? ' is-active' : ''
            }`}
            onClick={() => void handleFreeShippingToggle()}
            disabled={loadingFreeShipping || savingFreeShipping}
            aria-pressed={testFreeShipping}
            aria-label="Alternar Frete Grátis de teste"
          >
            <span />
          </button>
        </section>
      ) : null}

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
                Edite o preço base, o estoque e a categoria direto na tabela.
                Pix e débito são recalculados automaticamente.
              </p>
            </div>
          </div>

          <div
            className="admin-product-filters"
            role="group"
            aria-label="Filtrar produtos"
          >
            {filterOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                className={`admin-filter-chip${
                  filter === option.value ? ' is-active' : ''
                }`}
                onClick={() => setFilter(option.value)}
                aria-pressed={filter === option.value}
              >
                {option.label}{' '}
                <span className="admin-filter-chip__count">
                  ({option.count})
                </span>
              </button>
            ))}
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
                  <th>3X (base)</th>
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
                        Nenhum produto encontrado para a busca ou filtro.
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
                      onToast={showToast}
                    />
                  ))
                )}
              </tbody>
            </table>
          </div>

          <p className="admin-products-count">
            {filteredProducts.length}{' '}
            {filteredProducts.length === 1
              ? 'produto exibido'
              : 'produtos exibidos'}{' '}
            de {products.length}
          </p>
        </section>
      ) : null}

      {toast ? (
        <div
          className={`admin-toast admin-toast--${toast.tone}`}
          role="status"
        >
          {toast.message}
        </div>
      ) : null}
    </div>
  )
}
