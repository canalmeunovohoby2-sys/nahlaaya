import { useEffect, useMemo, useState } from 'react'
import { AdminConfirmDialog } from '../components/admin/AdminConfirmDialog'
import { AdminOrderDrawer } from '../components/admin/AdminOrderDrawer'
import { useAdminAuth } from '../admin/admin-auth-context'
import { deleteOrders, getOrder, getOrders } from '../admin/api'
import {
  formatCents,
  formatDateTime,
  paymentMethodLabels,
  paymentStatusLabels,
  statusTone,
} from '../admin/format'
import { usePageTitle } from '../hooks/usePageTitle'
import type {
  AdminOrderDetail,
  AdminOrderListItem,
} from '../types/admin'

type OrderFilter = 'all' | 'pending' | 'paid' | 'cancelled'

interface DeleteRequest {
  ids: number[]
  pendingOnly: boolean
  title: string
  message: string
}

const filterLabels: Record<OrderFilter, string> = {
  all: 'Todos',
  pending: 'Pendentes',
  paid: 'Pagos',
  cancelled: 'Cancelados',
}

function matchesFilter(order: AdminOrderListItem, filter: OrderFilter): boolean {
  if (filter === 'all') {
    return true
  }

  if (filter === 'cancelled') {
    return (
      order.payment_status === 'cancelled' ||
      order.payment_status === 'failed'
    )
  }

  return order.payment_status === filter
}

function deleteMessage(ids: number[], orders: AdminOrderListItem[]): string {
  const numbers = orders
    .filter((order) => ids.includes(order.id))
    .map((order) => order.order_number)

  if (numbers.length === 1) {
    return `Tem certeza que deseja excluir o pedido ${numbers[0]}? Esta ação não pode ser desfeita.`
  }

  return `Tem certeza que deseja excluir ${numbers.length} pedidos? Esta ação não pode ser desfeita.`
}

export function AdminOrdersPage() {
  usePageTitle('Pedidos')
  const { csrfToken } = useAdminAuth()

  const [orders, setOrders] = useState<AdminOrderListItem[]>([])
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<OrderFilter>('all')
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)

  const [detailId, setDetailId] = useState<number | null>(null)
  const [detail, setDetail] = useState<AdminOrderDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState<string | null>(null)

  const [deleteRequest, setDeleteRequest] = useState<DeleteRequest | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  useEffect(() => {
    let active = true

    async function load() {
      try {
        const data = await getOrders()

        if (!active) {
          return
        }

        setOrders(data)
        setError(null)
      } catch {
        if (active) {
          setError('Não foi possível carregar os pedidos.')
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
    if (detailId === null) {
      return
    }

    let active = true

    async function loadDetail() {
      setDetailLoading(true)
      setDetailError(null)

      try {
        const next = await getOrder(detailId as number)

        if (active) {
          setDetail(next)
        }
      } catch {
        if (active) {
          setDetailError('Não foi possível carregar os detalhes do pedido.')
        }
      } finally {
        if (active) {
          setDetailLoading(false)
        }
      }
    }

    void loadDetail()

    return () => {
      active = false
    }
  }, [detailId])

  const stats = useMemo(() => {
    const paid = orders.filter((order) => order.payment_status === 'paid')
    const pending = orders.filter((order) => order.payment_status === 'pending')

    return {
      total: orders.length,
      paid: paid.length,
      pending: pending.length,
      approvedCents: paid.reduce(
        (total, order) => total + order.total_cents,
        0,
      ),
    }
  }, [orders])

  const filteredOrders = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()

    return orders.filter((order) => {
      if (!matchesFilter(order, filter)) {
        return false
      }

      if (!normalizedQuery) {
        return true
      }

      return (
        order.order_number.toLowerCase().includes(normalizedQuery) ||
        order.customer_name.toLowerCase().includes(normalizedQuery)
      )
    })
  }, [filter, orders, query])

  const allVisibleSelected =
    filteredOrders.length > 0 &&
    filteredOrders.every((order) => selectedIds.has(order.id))

  function openDetails(order: AdminOrderListItem) {
    setDetail(null)
    setDetailError(null)
    setDetailId(order.id)
  }

  function closeDetails() {
    setDetailId(null)
    setDetail(null)
    setDetailError(null)
  }

  function handleUpdated(updated: AdminOrderDetail) {
    setDetail(updated)
    setOrders((current) =>
      current.map((order) =>
        order.id === updated.id
          ? {
              ...order,
              payment_status: updated.payment_status,
              delivery_status: updated.delivery_status,
              total_cents: updated.total_cents,
            }
          : order,
      ),
    )
  }

  function toggleSelected(id: number) {
    setSelectedIds((current) => {
      const next = new Set(current)

      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }

      return next
    })
  }

  function toggleAllVisible() {
    setSelectedIds((current) => {
      const next = new Set(current)

      if (allVisibleSelected) {
        for (const order of filteredOrders) {
          next.delete(order.id)
        }
      } else {
        for (const order of filteredOrders) {
          next.add(order.id)
        }
      }

      return next
    })
  }

  function requestDelete(ids: number[]) {
    if (ids.length === 0) {
      return
    }

    setDeleteError(null)
    setDeleteRequest({
      ids,
      pendingOnly: false,
      title: ids.length === 1 ? 'Excluir pedido' : 'Excluir pedidos',
      message: deleteMessage(ids, orders),
    })
  }

  function requestPendingCleanup() {
    if (stats.pending === 0) {
      return
    }

    setDeleteError(null)
    setDeleteRequest({
      ids: [],
      pendingOnly: true,
      title: 'Limpar pedidos pendentes',
      message: `Tem certeza que deseja excluir todos os ${stats.pending} pedidos pendentes? Esta ação não pode ser desfeita. O estoque já descontado será devolvido.`,
    })
  }

  function cancelDelete() {
    if (deleting) {
      return
    }

    setDeleteRequest(null)
    setDeleteError(null)
  }

  async function confirmDelete() {
    if (!deleteRequest || deleting) {
      return
    }

    setDeleting(true)
    setDeleteError(null)

    try {
      const result = await deleteOrders(
        deleteRequest.pendingOnly
          ? { pendingOnly: true }
          : { ids: deleteRequest.ids },
      )
      const deletedIds = new Set(result.ids)

      setOrders((current) =>
        current.filter((order) => !deletedIds.has(order.id)),
      )
      setSelectedIds((current) => {
        const next = new Set(current)
        for (const id of deletedIds) {
          next.delete(id)
        }
        return next
      })

      if (detailId !== null && deletedIds.has(detailId)) {
        closeDetails()
      }

      setFeedback(
        result.deleted === 1
          ? 'Pedido excluído com sucesso.'
          : `${result.deleted} pedidos excluídos com sucesso.`,
      )
      setDeleteRequest(null)
    } catch (deleteFailure) {
      setDeleteError(
        deleteFailure instanceof Error
          ? deleteFailure.message
          : 'Não foi possível excluir os pedidos.',
      )
    } finally {
      setDeleting(false)
    }
  }

  function handleDeleteFromDrawer(order: AdminOrderDetail) {
    requestDelete([order.id])
  }

  return (
    <div className="admin-page">
      <div className="admin-page__head">
        <div>
          <p className="admin-eyebrow">Operação</p>
          <h1>Pedidos</h1>
          <p className="admin-page__lead">
            Acompanhe o histórico, consulte os detalhes e mantenha os pedidos
            de teste organizados.
          </p>
        </div>
      </div>

      <div className="admin-stats admin-orders-stats">
        <div className="admin-stat">
          <span>Total de pedidos</span>
          <strong>{stats.total}</strong>
          <small>Histórico completo</small>
        </div>
        <div className="admin-stat">
          <span>Pagos</span>
          <strong>{stats.paid}</strong>
          <small>Pagamentos confirmados</small>
        </div>
        <div className="admin-stat">
          <span>Pendentes</span>
          <strong>{stats.pending}</strong>
          <small>Aguardando confirmação</small>
        </div>
        <div className="admin-stat admin-stat--highlight">
          <span>Valor total aprovado</span>
          <strong>{formatCents(stats.approvedCents)}</strong>
          <small>Somente pedidos pagos</small>
        </div>
      </div>

      {feedback ? (
        <div className="admin-state admin-state--success">{feedback}</div>
      ) : null}

      {loading ? <div className="admin-state">Carregando pedidos...</div> : null}
      {error ? <div className="admin-state admin-state--error">{error}</div> : null}

      {!loading && !error ? (
        <section className="admin-card admin-orders-card">
          <div className="admin-orders-toolbar">
            <label className="admin-orders-search">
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
                onChange={(event) => {
                  setQuery(event.target.value)
                  setSelectedIds(new Set())
                }}
                placeholder="Buscar por número do pedido ou cliente"
                aria-label="Buscar pedidos"
              />
            </label>

            <div className="admin-orders-toolbar__actions">
              <button
                type="button"
                className="admin-danger-outline"
                onClick={requestPendingCleanup}
                disabled={stats.pending === 0}
              >
                Limpar pendentes/teste
              </button>
            </div>
          </div>

          <div className="admin-orders-filters" role="group" aria-label="Filtrar pedidos">
            {(Object.keys(filterLabels) as OrderFilter[]).map((value) => (
              <button
                key={value}
                type="button"
                className={`admin-filter-chip${
                  filter === value ? ' is-active' : ''
                }`}
                onClick={() => {
                  setFilter(value)
                  setSelectedIds(new Set())
                }}
                aria-pressed={filter === value}
              >
                {filterLabels[value]}
              </button>
            ))}
          </div>

          {selectedIds.size > 0 ? (
            <div className="admin-orders-bulk" role="status">
              <span>
                {selectedIds.size}{' '}
                {selectedIds.size === 1 ? 'pedido selecionado' : 'pedidos selecionados'}
              </span>
              <div>
                <button
                  type="button"
                  className="admin-danger-outline"
                  onClick={() => requestDelete([...selectedIds])}
                >
                  Excluir selecionados
                </button>
                <button
                  type="button"
                  className="admin-link-button"
                  onClick={() => setSelectedIds(new Set())}
                >
                  Limpar seleção
                </button>
              </div>
            </div>
          ) : null}

          <div className="admin-table-wrap">
            <table className="admin-table admin-orders-table">
              <thead>
                <tr>
                  <th className="admin-orders-check">
                    <input
                      type="checkbox"
                      checked={allVisibleSelected}
                      onChange={toggleAllVisible}
                      aria-label="Selecionar todos os pedidos visíveis"
                    />
                  </th>
                  <th>Pedido</th>
                  <th>Data/Hora</th>
                  <th>Cliente</th>
                  <th>Pagamento</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.length === 0 ? (
                  <tr>
                    <td colSpan={8}>
                      <div className="admin-empty">
                        Nenhum pedido encontrado com os filtros atuais.
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredOrders.map((order) => (
                    <tr
                      key={order.id}
                      className={selectedIds.has(order.id) ? 'is-selected' : ''}
                    >
                      <td className="admin-orders-check">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(order.id)}
                          onChange={() => toggleSelected(order.id)}
                          aria-label={`Selecionar pedido ${order.order_number}`}
                        />
                      </td>
                      <td>
                        <button
                          type="button"
                          className="admin-order-number"
                          onClick={() => openDetails(order)}
                        >
                          {order.order_number}
                        </button>
                      </td>
                      <td>{formatDateTime(order.created_at)}</td>
                      <td>
                        <strong>{order.customer_name}</strong>
                        <span className="admin-table__sub">
                          {order.customer_email}
                        </span>
                      </td>
                      <td>{paymentMethodLabels[order.payment_method]}</td>
                      <td className="admin-orders-total">
                        {formatCents(order.total_cents)}
                      </td>
                      <td>
                        <span className={statusTone(order.payment_status)}>
                          {paymentStatusLabels[order.payment_status]}
                        </span>
                        {order.payment_reconciliation_status ===
                        'stock_unavailable' ? (
                          <span className="admin-order-alert">
                            Estoque esgotado pós-pagamento
                          </span>
                        ) : null}
                      </td>
                      <td>
                        <div className="admin-orders-row-actions">
                          <button
                            type="button"
                            className="admin-orders-view"
                            onClick={() => openDetails(order)}
                          >
                            Ver detalhes
                          </button>
                          <button
                            type="button"
                            className="admin-icon-button admin-icon-button--danger"
                            onClick={() => requestDelete([order.id])}
                            aria-label={`Excluir pedido ${order.order_number}`}
                            title="Excluir pedido"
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
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <p className="admin-orders-count">
            {filteredOrders.length}{' '}
            {filteredOrders.length === 1 ? 'pedido exibido' : 'pedidos exibidos'}
          </p>
        </section>
      ) : null}

      {detailId !== null ? (
        <AdminOrderDrawer
          order={detail}
          loading={detailLoading}
          error={detailError}
          csrfToken={csrfToken}
          onClose={closeDetails}
          onUpdated={handleUpdated}
          onDelete={handleDeleteFromDrawer}
        />
      ) : null}

      <AdminConfirmDialog
        open={Boolean(deleteRequest)}
        title={deleteRequest?.title ?? 'Excluir pedidos'}
        message={deleteRequest?.message ?? ''}
        busy={deleting}
        error={deleteError}
        onCancel={cancelDelete}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  )
}
