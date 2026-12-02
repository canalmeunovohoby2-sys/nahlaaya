import { useEffect } from 'react'
import { AdminOrderDetailPanel } from './AdminOrderDetail'
import type { AdminOrderDetail } from '../../types/admin'

interface AdminOrderDrawerProps {
  order: AdminOrderDetail | null
  loading: boolean
  error: string | null
  csrfToken: string | null
  onClose: () => void
  onUpdated: (order: AdminOrderDetail) => void
  onDelete: (order: AdminOrderDetail) => void
}

export function AdminOrderDrawer({
  order,
  loading,
  error,
  csrfToken,
  onClose,
  onUpdated,
  onDelete,
}: AdminOrderDrawerProps) {
  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose()
      }
    }

    window.addEventListener('keydown', handleKeyDown)

    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [onClose])

  return (
    <div
      className="admin-drawer-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose()
        }
      }}
    >
      <aside
        className="admin-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-order-drawer-title"
      >
        <header className="admin-drawer__bar">
          <div>
            <p className="admin-eyebrow">Pedido</p>
            <h2 id="admin-order-drawer-title">
              {order?.order_number ?? 'Detalhes do pedido'}
            </h2>
          </div>

          <div className="admin-drawer__bar-actions">
            {order ? (
              <button
                type="button"
                className="admin-icon-button admin-icon-button--danger"
                onClick={() => onDelete(order)}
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
            ) : null}

            <button
              type="button"
              className="admin-icon-button"
              onClick={onClose}
              aria-label="Fechar detalhes"
              title="Fechar"
              autoFocus
            >
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="m6 6 12 12M18 6 6 18"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </div>
        </header>

        <div className="admin-drawer__body">
          {loading ? (
            <div className="admin-state">Carregando detalhes do pedido...</div>
          ) : null}

          {!loading && error ? (
            <div className="admin-state admin-state--error">{error}</div>
          ) : null}

          {!loading && !error && order ? (
            <AdminOrderDetailPanel
              key={order.id}
              order={order}
              csrfToken={csrfToken}
              onUpdated={onUpdated}
            />
          ) : null}
        </div>
      </aside>
    </div>
  )
}
