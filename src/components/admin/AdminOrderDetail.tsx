import { useState } from 'react'
import { AdminWhatsAppLink } from './AdminWhatsAppLink'
import {
  AdminApiError,
  syncBlingOrder,
  updateDeliveryStatus,
  updateOrderCpf,
  updatePaymentStatus,
  updateTrackingCode,
} from '../../admin/api'
import {
  formatCep,
  formatDocument,
  isValidDocument,
} from '../../lib/checkout-validation'
import { normalizeBrazilianWhatsAppNumber } from '../../admin/whatsapp'
import {
  deliveryStatusLabels,
  formatCents,
  formatDateTime,
  paymentMethodLabels,
  paymentStatusLabels,
  statusTone,
} from '../../admin/format'
import type {
  AdminOrderDetail,
  DeliveryStatus,
  PaymentStatus,
} from '../../types/admin'

interface AdminOrderDetailPanelProps {
  order: AdminOrderDetail
  csrfToken: string | null
  onUpdated: (order: AdminOrderDetail) => void
}

const paymentOptions: PaymentStatus[] = ['pending', 'paid', 'cancelled']
const deliveryOptions: DeliveryStatus[] = [
  'pending',
  'preparing',
  'shipped',
  'delivered',
  'cancelled',
]

interface ShippingMeasurement {
  length: number
  width: number
  height: number
  weightKg: number
}

function shippingMeasurements(order: AdminOrderDetail): ShippingMeasurement[] {
  if (Array.isArray(order.shipping_volumes) && order.shipping_volumes.length > 0) {
    return order.shipping_volumes.map((volume) => ({
      length: volume.length,
      width: volume.width,
      height: volume.height,
      weightKg: volume.weight,
    }))
  }

  const packages = order.shipping_quote_snapshot?.packages

  if (!Array.isArray(packages)) {
    return []
  }

  return packages.map((item) => ({
    length: item.lengthCm,
    width: item.widthCm,
    height: item.heightCm,
    weightKg: item.weightGrams / 1000,
  }))
}

function formatWeightKg(value: number): string {
  return `${value.toLocaleString('pt-BR', {
    maximumFractionDigits: 3,
  })} kg`
}

async function copyText(value: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(value)
    return
  }

  const textarea = document.createElement('textarea')
  textarea.value = value
  textarea.setAttribute('readonly', '')
  textarea.style.position = 'fixed'
  textarea.style.opacity = '0'
  document.body.appendChild(textarea)
  textarea.select()

  const copied = document.execCommand('copy')
  textarea.remove()

  if (!copied) {
    throw new Error('Não foi possível copiar os dados.')
  }
}

export function AdminOrderDetailPanel({
  order,
  csrfToken,
  onUpdated,
}: AdminOrderDetailPanelProps) {
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>(
    order.payment_status,
  )
  const [deliveryStatus, setDeliveryStatus] = useState<DeliveryStatus>(
    order.delivery_status,
  )
  const [savingPayment, setSavingPayment] = useState(false)
  const [savingDelivery, setSavingDelivery] = useState(false)
  const [trackingCode, setTrackingCode] = useState(order.tracking_code ?? '')
  const [savingTracking, setSavingTracking] = useState(false)
  const [customerCpf, setCustomerCpf] = useState(order.customer_cpf ?? '')
  const [savingCpf, setSavingCpf] = useState(false)
  const [syncingBling, setSyncingBling] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const measurements = shippingMeasurements(order)
  const totalWeightKg = measurements.reduce(
    (total, item) => total + item.weightKg,
    0,
  )
  const trackingWhatsAppNumber = normalizeBrazilianWhatsAppNumber(
    order.customer_phone,
  )
  const publicSiteOrigin =
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1'
      ? 'https://nahlaaya.com.br'
      : window.location.origin
  const trackingPageUrl = `${publicSiteOrigin}/acompanhar-pedido?pedido=${encodeURIComponent(order.order_number)}`
  const trackingWhatsAppUrl =
    order.tracking_code && trackingWhatsAppNumber
      ? `https://wa.me/${trackingWhatsAppNumber}?text=${encodeURIComponent(
          `Olá, ${order.customer_name}! Seu pedido ${order.order_number} foi enviado. O código de rastreio é ${order.tracking_code}. Acompanhe pelo link: ${trackingPageUrl}`,
        )}`
      : null

  async function handlePaymentUpdate() {
    if (!csrfToken) {
      setError('Sessão administrativa inválida. Recarregue o painel.')
      return
    }

    setSavingPayment(true)
    setError(null)
    setFeedback(null)

    try {
      const updated = await updatePaymentStatus(
        order.id,
        paymentStatus,
        csrfToken,
      )
      setPaymentStatus(updated.payment_status)
      setFeedback('Status de pagamento atualizado.')
      onUpdated(updated)
    } catch (updateError) {
      setError(
        updateError instanceof AdminApiError
          ? updateError.message
          : 'Não foi possível atualizar o pagamento.',
      )
    } finally {
      setSavingPayment(false)
    }
  }

  async function handleDeliveryUpdate() {
    if (!csrfToken) {
      setError('Sessão administrativa inválida. Recarregue o painel.')
      return
    }

    setSavingDelivery(true)
    setError(null)
    setFeedback(null)

    try {
      const updated = await updateDeliveryStatus(
        order.id,
        deliveryStatus,
        csrfToken,
      )
      setDeliveryStatus(updated.delivery_status)
      setFeedback('Status de entrega atualizado.')
      onUpdated(updated)
    } catch (updateError) {
      setError(
        updateError instanceof AdminApiError
          ? updateError.message
          : 'Não foi possível atualizar a entrega.',
      )
    } finally {
      setSavingDelivery(false)
    }
  }

  async function handleTrackingUpdate() {
    if (!csrfToken) {
      setError('Sessão administrativa inválida. Recarregue o painel.')
      return
    }

    setSavingTracking(true)
    setError(null)
    setFeedback(null)

    try {
      const updated = await updateTrackingCode(order.id, trackingCode)
      setTrackingCode(updated.tracking_code ?? '')
      setFeedback('Código de rastreio salvo.')
      onUpdated(updated)
    } catch (updateError) {
      setError(
        updateError instanceof AdminApiError
          ? updateError.message
          : 'Não foi possível salvar o código de rastreio.',
      )
    } finally {
      setSavingTracking(false)
    }
  }

  async function handleCpfUpdate() {
    if (!isValidDocument(customerCpf)) {
      setError('Informe um CPF/CNPJ válido.')
      return
    }

    setSavingCpf(true)
    setError(null)
    setFeedback(null)

    try {
      const updated = await updateOrderCpf(order.id, customerCpf)
      setCustomerCpf(updated.customer_cpf ?? '')
      setFeedback('CPF/CNPJ atualizado.')
      onUpdated(updated)
    } catch (updateError) {
      setError(
        updateError instanceof AdminApiError
          ? updateError.message
          : 'Não foi possível salvar o CPF/CNPJ.',
      )
    } finally {
      setSavingCpf(false)
    }
  }

  async function handleBlingSync() {
    setSyncingBling(true)
    setError(null)
    setFeedback(null)

    try {
      const updated = await syncBlingOrder(order.id)
      setFeedback(
        updated.bling_sync_error
          ? 'Sincronização concluída com pendências. Veja o erro abaixo.'
          : 'Pedido sincronizado com o Bling.',
      )
      onUpdated(updated)
    } catch (syncError) {
      setError(
        syncError instanceof AdminApiError
          ? syncError.message
          : 'Não foi possível sincronizar com o Bling.',
      )
    } finally {
      setSyncingBling(false)
    }
  }

  async function handleCopyShipping() {
    setError(null)
    setFeedback(null)

    const address = [
      `${order.street}, ${order.number}${
        order.complement ? ` - ${order.complement}` : ''
      }`,
      order.neighborhood,
      `${order.city} - ${order.state}`,
      `CEP: ${formatCep(order.cep)}`,
    ].join('\n')

    const text = [
      `Destinatário: ${order.customer_name}`,
      address,
      `Serviço: ${order.shipping_service_name ?? 'Não informado'}`,
    ].join('\n')

    try {
      await copyText(text)
      setFeedback('Dados de envio copiados.')
    } catch {
      setError('Não foi possível copiar os dados de envio.')
    }
  }

  return (
    <section className="admin-order-detail">
      <div className="admin-order-detail__head">
        <div>
          <p className="admin-eyebrow">Pedido</p>
          <h2>{order.order_number}</h2>
          <p className="admin-order-detail__date">
            {formatDateTime(order.created_at)}
          </p>
        </div>
        <div className="admin-order-detail__statuses">
          <span className={statusTone(order.payment_status)}>
            {paymentStatusLabels[order.payment_status]}
          </span>
          <span className={statusTone(order.delivery_status)}>
            {deliveryStatusLabels[order.delivery_status]}
          </span>
        </div>
      </div>

      {order.payment_reconciliation_status === 'stock_unavailable' ? (
        <div className="admin-order-alert admin-order-alert--detail" role="alert">
          <strong>Atenção: pagamento aprovado sem estoque</strong>
          <p>
            O Mercado Pago aprovou o pagamento, mas o estoque acabou antes da
            confirmação. Avalie reposição ou estorno manual.
          </p>
        </div>
      ) : null}

      <div className="admin-order-detail__grid">
        <div className="admin-detail-block">
          <h3>Cliente</h3>
          <p>{order.customer_name}</p>
          <p>{order.customer_email}</p>
          <div className="admin-order-cpf">
            <label htmlFor={`order-cpf-${order.id}`}>CPF/CNPJ</label>
            <div className="admin-order-cpf__row">
              <input
                id={`order-cpf-${order.id}`}
                value={customerCpf}
                onChange={(event) =>
                  setCustomerCpf(formatDocument(event.target.value))
                }
                inputMode="numeric"
                maxLength={18}
                placeholder="000.000.000-00"
              />
              <button
                type="button"
                className="btn btn--outline btn--sm"
                onClick={() => void handleCpfUpdate()}
                disabled={savingCpf}
              >
                {savingCpf ? 'Salvando...' : 'Salvar'}
              </button>
            </div>
          </div>
          <AdminWhatsAppLink
            customerName={order.customer_name}
            phone={order.customer_phone}
          />
        </div>
        <div className="admin-detail-block">
          <h3>Entrega</h3>
          <p>
            {order.street}, {order.number}
            {order.complement ? ` · ${order.complement}` : ''}
          </p>
          <p>{order.neighborhood}</p>
          <p>
            {order.city} — {order.state}
          </p>
          <p>CEP {order.cep}</p>
        </div>
        <div className="admin-detail-block">
          <h3>Frete</h3>
          <p>
            {order.shipping_service_name ??
              'Modalidade ainda não informada'}
          </p>
          <p>
            {order.shipping_provider === 'melhor_envio'
              ? 'Melhor Envio'
              : order.shipping_provider ?? 'Provedor não informado'}
          </p>
          <p>
            {order.shipping_total_cents !== null
              ? formatCents(order.shipping_total_cents)
              : 'Valor não informado'}
          </p>
          {order.shipping_estimated_days !== null ? (
            <p>
              Prazo estimado: {order.shipping_estimated_days}{' '}
              {order.shipping_estimated_days === 1 ? 'dia útil' : 'dias úteis'}
            </p>
          ) : null}

          {measurements.length > 0 ? (
            <div className="admin-shipping-measures">
              <p>
                <strong>{measurements.length}</strong>{' '}
                {measurements.length === 1 ? 'volume' : 'volumes'} · Peso total{' '}
                <strong>{formatWeightKg(totalWeightKg)}</strong>
              </p>
              <ul>
                {measurements.map((measurement, index) => (
                  <li key={`${order.id}-volume-${index}`}>
                    Volume {index + 1}: {measurement.length} ×{' '}
                    {measurement.width} × {measurement.height} cm ·{' '}
                    {formatWeightKg(measurement.weightKg)}
                  </li>
                ))}
              </ul>
              <p className="admin-shipping-measures__hint">
                Medidas de comprimento × largura × altura para gerar a etiqueta.
              </p>
            </div>
          ) : (
            <p className="admin-shipping-measures__empty">
              Dimensões e peso não disponíveis para este pedido.
            </p>
          )}

          <button
            type="button"
            className="admin-copy-button"
            onClick={() => void handleCopyShipping()}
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
            Copiar dados de envio
          </button>

          <div className="admin-tracking">
            <label htmlFor={`tracking-${order.id}`}>Código de rastreio</label>
            <div className="admin-tracking__row">
              <input
                id={`tracking-${order.id}`}
                value={trackingCode}
                onChange={(event) => setTrackingCode(event.target.value)}
                maxLength={120}
                placeholder="Ex.: AA123456789BR"
              />
              <button
                type="button"
                className="btn btn--outline btn--sm"
                onClick={() => void handleTrackingUpdate()}
                disabled={savingTracking}
              >
                {savingTracking ? 'Salvando...' : 'Salvar'}
              </button>
            </div>
            <p className="admin-tracking__hint">
              Informe o código após gerar a etiqueta no Melhor Envio.
            </p>
            <a
              className="admin-tracking__whatsapp"
              href={trackingWhatsAppUrl ?? undefined}
              target="_blank"
              rel="noreferrer"
              aria-disabled={!trackingWhatsAppUrl}
              onClick={(event) => {
                if (!trackingWhatsAppUrl) {
                  event.preventDefault()
                }
              }}
            >
              Enviar rastreio no WhatsApp
            </a>
          </div>
        </div>
        <div className="admin-detail-block">
          <h3>Pagamento</h3>
          <p>{paymentMethodLabels[order.payment_method]}</p>
          <p>
            {order.payment_provider === 'mercadopago' ||
            order.payment_reference?.startsWith('mercadopago:')
              ? 'ID Mercado Pago'
              : 'Referência do pagamento'}
            :{' '}
            {order.payment_reference
              ? order.payment_reference.replace(/^mercadopago:/, '')
              : 'não informado'}
          </p>
          <p>
            Pago em:{' '}
            {order.paid_at ? formatDateTime(order.paid_at) : 'não confirmado'}
          </p>
        </div>
        <div className="admin-detail-block">
          <h3>Bling</h3>
          <p>
            Pedido: {order.bling_order_id ?? 'não enviado'}
          </p>
          <p>
            NF-e:{' '}
            {order.bling_nfe_number ??
              order.bling_nfe_id ??
              'rascunho não gerado'}
          </p>
          {order.bling_sync_error ? (
            <p className="admin-form-error">{order.bling_sync_error}</p>
          ) : null}
          <button
            type="button"
            className="btn btn--outline btn--sm"
            onClick={() => void handleBlingSync()}
            disabled={syncingBling}
          >
            {syncingBling ? 'Sincronizando...' : 'Sincronizar com Bling'}
          </button>
        </div>
      </div>

      <div className="admin-table-wrap">
        <table className="admin-table admin-table--order-items">
          <thead>
            <tr>
              <th>Item</th>
              <th>Qtd.</th>
              <th>Pix un.</th>
              <th>3x un.</th>
              <th>Total Pix</th>
            </tr>
          </thead>
          <tbody>
            {order.items.map((item) => (
              <tr key={item.id}>
                <td>
                  <strong>{item.product_name}</strong>
                  <span className="admin-table__sub">{item.brand}</span>
                  <span className="admin-table__sub admin-order-item-sku">
                    SKU {item.sku || item.product_id}
                  </span>
                </td>
                <td>{item.quantity}</td>
                <td>{formatCents(item.unit_pix_cents)}</td>
                <td>{formatCents(item.unit_installment_cents)}</td>
                <td>{formatCents(item.line_pix_cents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="admin-order-totals">
        <div>
          <span>Pagamento selecionado</span>
          <strong>{paymentMethodLabels[order.payment_method]}</strong>
        </div>
        <div>
          <span>Subtotal Pix</span>
          <strong>{formatCents(order.subtotal_pix_cents)}</strong>
        </div>
        <div>
          <span>Subtotal débito</span>
          <strong>{formatCents(order.subtotal_debit_cents)}</strong>
        </div>
        <div>
          <span>Total em 3x</span>
          <strong>{formatCents(order.installment_total_cents)}</strong>
        </div>
        <div>
          <span>Frete</span>
          <strong>
            {order.shipping_total_cents !== null
              ? formatCents(order.shipping_total_cents)
              : 'A calcular'}
          </strong>
        </div>
        <div className="admin-order-totals__total">
          <span>Total registrado</span>
          <strong>{formatCents(order.total_cents)}</strong>
        </div>
      </div>

      <div className="admin-order-actions">
        <div className="admin-status-form">
          <label htmlFor={`payment-${order.id}`}>Pagamento</label>
          <select
            id={`payment-${order.id}`}
            value={paymentStatus}
            onChange={(event) =>
              setPaymentStatus(event.target.value as PaymentStatus)
            }
          >
            {paymentOptions.map((status) => (
              <option key={status} value={status}>
                {paymentStatusLabels[status]}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn btn--outline btn--sm"
            onClick={handlePaymentUpdate}
            disabled={savingPayment}
          >
            {savingPayment ? 'Atualizando...' : 'Atualizar pagamento'}
          </button>
        </div>

        <div className="admin-status-form">
          <label htmlFor={`delivery-${order.id}`}>Entrega</label>
          <select
            id={`delivery-${order.id}`}
            value={deliveryStatus}
            onChange={(event) =>
              setDeliveryStatus(event.target.value as DeliveryStatus)
            }
          >
            {deliveryOptions.map((status) => (
              <option key={status} value={status}>
                {deliveryStatusLabels[status]}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn btn--outline btn--sm"
            onClick={handleDeliveryUpdate}
            disabled={savingDelivery}
          >
            {savingDelivery ? 'Atualizando...' : 'Atualizar entrega'}
          </button>
        </div>
      </div>

      {feedback ? (
        <p className="admin-feedback" role="status">
          {feedback}
        </p>
      ) : null}
      {error ? (
        <p className="admin-form-error" role="alert">
          {error}
        </p>
      ) : null}
    </section>
  )
}
