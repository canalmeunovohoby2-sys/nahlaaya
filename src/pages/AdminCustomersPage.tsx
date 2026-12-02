import { useEffect, useState } from 'react'
import { AdminConfirmDialog } from '../components/admin/AdminConfirmDialog'
import { deleteCustomer, getCustomers } from '../admin/api'
import {
  formatCents,
  formatCpfDisplay,
  formatDateTime,
  formatPhoneDisplay,
} from '../admin/format'
import { usePageTitle } from '../hooks/usePageTitle'
import type { AdminCustomer } from '../types/admin'

export function AdminCustomersPage() {
  usePageTitle('Clientes')
  const [customers, setCustomers] = useState<AdminCustomer[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<AdminCustomer | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  useEffect(() => {
    let active = true

    async function load() {
      try {
        const data = await getCustomers()
        if (active) {
          setCustomers(data)
          setError(null)
        }
      } catch {
        if (active) {
          setError('Não foi possível carregar os clientes.')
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

  function requestDelete(customer: AdminCustomer) {
    setDeleteError(null)
    setDeleteTarget(customer)
  }

  function cancelDelete() {
    if (deleting) {
      return
    }

    setDeleteTarget(null)
    setDeleteError(null)
  }

  async function confirmDelete() {
    if (!deleteTarget || deleting) {
      return
    }

    setDeleting(true)
    setDeleteError(null)

    try {
      await deleteCustomer(deleteTarget.id)
      setCustomers((current) =>
        current.filter((customer) => customer.id !== deleteTarget.id),
      )
      setFeedback('Cliente excluído com sucesso.')
      setDeleteTarget(null)
    } catch (deleteFailure) {
      setDeleteError(
        deleteFailure instanceof Error
          ? deleteFailure.message
          : 'Não foi possível excluir o cliente.',
      )
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="admin-page">
      <div className="admin-page__head">
        <div>
          <p className="admin-eyebrow">Relacionamento</p>
          <h1>Clientes</h1>
          <p className="admin-page__lead">
            Dados de contato e histórico de compras dos clientes da loja.
          </p>
        </div>
      </div>

      {feedback ? (
        <div className="admin-state admin-state--success">{feedback}</div>
      ) : null}

      {loading ? <div className="admin-state">Carregando clientes...</div> : null}
      {error ? <div className="admin-state admin-state--error">{error}</div> : null}

      {!loading && !error && customers.length === 0 ? (
        <div className="admin-empty">Nenhum cliente cadastrado ainda.</div>
      ) : null}

      {!loading && !error && customers.length > 0 ? (
        <section className="admin-card">
          <div className="admin-table-wrap">
            <table className="admin-table admin-customers-table">
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th>Contato</th>
                  <th>CPF</th>
                  <th>Pedidos</th>
                  <th>Total pago</th>
                  <th>Cadastro</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((customer) => (
                  <tr key={customer.id}>
                    <td>
                      <strong>{customer.full_name}</strong>
                    </td>
                    <td>
                      {customer.email}
                      <span className="admin-table__sub">
                        {formatPhoneDisplay(customer.phone)}
                      </span>
                    </td>
                    <td>{formatCpfDisplay(customer.cpf)}</td>
                    <td>{customer.order_count}</td>
                    <td>{formatCents(customer.paid_total_cents)}</td>
                    <td>{formatDateTime(customer.created_at)}</td>
                    <td>
                      <button
                        type="button"
                        className="admin-icon-button admin-icon-button--danger"
                        onClick={() => requestDelete(customer)}
                        aria-label={`Excluir cliente ${customer.full_name}`}
                        title="Excluir cliente"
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
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      <AdminConfirmDialog
        open={Boolean(deleteTarget)}
        title="Excluir cliente"
        message={
          deleteTarget
            ? `Tem certeza que deseja excluir o cliente ${deleteTarget.full_name}? Esta ação não pode ser desfeita.${
                deleteTarget.order_count > 0
                  ? ` Este cliente possui ${deleteTarget.order_count} pedido(s). Exclua os pedidos antes de removê-lo.`
                  : ''
              }`
            : ''
        }
        busy={deleting}
        error={deleteError}
        onCancel={cancelDelete}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  )
}
