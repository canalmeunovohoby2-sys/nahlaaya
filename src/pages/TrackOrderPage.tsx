import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { PageHeader } from '../components/ui/PageHeader'
import { usePageTitle } from '../hooks/usePageTitle'
import { formatCurrency } from '../lib/format'
import {
  readOrderAccess,
  readSavedOrderAccesses,
  saveOrderAccess,
} from '../lib/order-status'
import { buildWhatsAppUrl } from '../lib/whatsapp'
import { lookupOrder } from '../services/order-tracking'
import type { TrackedOrder } from '../types/order-tracking'

const paymentStatusLabels: Record<string, string> = {
  pending: 'Aguardando pagamento',
  paid: 'Pagamento confirmado',
  cancelled: 'Pedido cancelado',
  failed: 'Falha no pagamento',
}

const deliveryStatusLabels: Record<string, string> = {
  pending: 'Aguardando separação',
  preparing: 'Em separação',
  shipped: 'Enviado',
  delivered: 'Entregue',
  cancelled: 'Cancelado',
}

function paymentTone(status: string): string {
  if (status === 'paid') {
    return 'is-done'
  }

  if (status === 'cancelled' || status === 'failed') {
    return 'is-error'
  }

  return 'is-current'
}

function deliveryIsDone(order: TrackedOrder): boolean {
  return (
    Boolean(order.trackingCode) ||
    ['preparing', 'shipped', 'delivered'].includes(order.deliveryStatus)
  )
}

export function TrackOrderPage() {
  usePageTitle('Acompanhar pedido')
  const [searchParams] = useSearchParams()
  const orderFromUrl = searchParams.get('pedido')?.trim() ?? ''
  const tokenFromUrl = searchParams.get('token')?.trim() ?? ''
  const [orderNumber, setOrderNumber] = useState(orderFromUrl)
  const [document, setDocument] = useState('')
  const [order, setOrder] = useState<TrackedOrder | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null)
  const [savedOrders] = useState(() => readSavedOrderAccesses())

  async function loadWithToken(
    nextOrderNumber: string,
    token: string,
  ): Promise<void> {
    setLoading(true)
    setError(null)

    try {
      const result = await lookupOrder({
        orderNumber: nextOrderNumber,
        token,
      })
      setOrder(result)
      setOrderNumber(result.orderNumber)
      saveOrderAccess(result.orderNumber, token)
    } catch (lookupError) {
      setError(
        lookupError instanceof Error
          ? lookupError.message
          : 'Não foi possível consultar o pedido.',
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!orderFromUrl) {
      return
    }

    const token = tokenFromUrl || readOrderAccess(orderFromUrl)

    if (!token) {
      return
    }

    if (tokenFromUrl) {
      saveOrderAccess(orderFromUrl, tokenFromUrl)
      const url = new URL(window.location.href)
      url.searchParams.delete('token')
      window.history.replaceState(
        {},
        '',
        `${url.pathname}${url.search}${url.hash}`,
      )
    }

    const timer = window.setTimeout(() => {
      void loadWithToken(orderFromUrl, token)
    }, 0)

    return () => window.clearTimeout(timer)
  }, [orderFromUrl, tokenFromUrl])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const normalizedOrder = orderNumber.trim().toUpperCase()
    const normalizedDocument = document.trim()

    if (!/^NA-\d{8}-\d{6}$/.test(normalizedOrder)) {
      setError('Informe o número do pedido no formato NA-00000000-000000.')
      return
    }

    if (!normalizedDocument) {
      setError('Informe o CPF ou e-mail usado na compra.')
      return
    }

    setLoading(true)
    setError(null)
    setCopyFeedback(null)

    try {
      const result = await lookupOrder({
        orderNumber: normalizedOrder,
        document: normalizedDocument,
      })
      setOrder(result)
      setOrderNumber(result.orderNumber)
    } catch (lookupError) {
      setOrder(null)
      setError(
        lookupError instanceof Error
          ? lookupError.message
          : 'Pedido não encontrado ou dados não conferem.',
      )
    } finally {
      setLoading(false)
    }
  }

  async function handleCopyTracking() {
    if (!order?.trackingCode) {
      return
    }

    try {
      await navigator.clipboard.writeText(order.trackingCode)
      setCopyFeedback('Código copiado.')
    } catch {
      setCopyFeedback('Não foi possível copiar o código.')
    }
  }

  const paymentDone = order?.paymentStatus === 'paid'
  const paymentError =
    order?.paymentStatus === 'cancelled' || order?.paymentStatus === 'failed'
  const shippingDone = order ? deliveryIsDone(order) : false

  return (
    <div className="track-order-page">
      <PageHeader
        eyebrow="Pós-compra"
        title="Acompanhar pedido"
        description="Consulte o andamento da sua compra com o número do pedido e o CPF ou e-mail usado no checkout."
        crumbs={[
          { label: 'Início', to: '/' },
          { label: 'Acompanhar pedido' },
        ]}
      />

      <section className="track-order-section">
        <div className="container track-order-layout">
          <div className="track-order-form-card">
            <h2>Consultar pedido</h2>
            <p>
              Use o número que aparece na confirmação da compra. Por segurança,
              também pedimos o CPF ou e-mail do comprador.
            </p>

            <form className="track-order-form" onSubmit={handleSubmit}>
              <label htmlFor="track-order-number">Número do pedido</label>
              <input
                id="track-order-number"
                value={orderNumber}
                onChange={(event) => setOrderNumber(event.target.value)}
                placeholder="NA-20261203-000001"
                autoComplete="off"
              />

              <label htmlFor="track-order-document">CPF ou e-mail</label>
              <input
                id="track-order-document"
                value={document}
                onChange={(event) => setDocument(event.target.value)}
                placeholder="000.000.000-00 ou seu@email.com"
                autoComplete="email"
              />

              <button
                type="submit"
                className="btn btn--primary btn--block"
                disabled={loading}
              >
                {loading ? 'Consultando...' : 'Consultar pedido'}
              </button>
            </form>

            {error ? (
              <p className="track-order-form__error" role="alert">
                {error}
              </p>
            ) : null}

            {savedOrders.length > 0 ? (
              <div className="track-order-saved">
                <h3>Pedidos salvos neste navegador</h3>
                <p>Selecione um pedido para consultar sem digitar os dados.</p>
                <div className="track-order-saved__list">
                  {savedOrders.map((saved) => (
                    <button
                      key={saved.orderNumber}
                      type="button"
                      onClick={() =>
                        void loadWithToken(saved.orderNumber, saved.token)
                      }
                      disabled={loading}
                    >
                      {saved.orderNumber}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </div>

          <div className="track-order-result">
            {!order && !loading ? (
              <div className="track-order-empty">
                <p className="admin-eyebrow">Tudo em um só lugar</p>
                <h2>Acompanhe cada etapa</h2>
                <p>
                  Pedido realizado, pagamento confirmado e envio. Se você comprou
                  neste navegador, seus pedidos recentes também aparecem ao lado.
                </p>
              </div>
            ) : null}

            {loading ? (
              <div className="track-order-empty">Consultando seu pedido...</div>
            ) : null}

            {order ? (
              <div className="track-order-detail">
                <div className="track-order-detail__head">
                  <div>
                    <p className="admin-eyebrow">Pedido</p>
                    <h2>{order.orderNumber}</h2>
                    {order.customerFirstName ? (
                      <p>Olá, {order.customerFirstName}.</p>
                    ) : null}
                  </div>
                  <span className="track-order-detail__total">
                    {formatCurrency(order.totalCents / 100)}
                  </span>
                </div>

                <ol className="track-order-timeline">
                  <li className="is-done">
                    <span className="track-order-timeline__dot" />
                    <div>
                      <strong>Pedido realizado</strong>
                      <small>Recebemos seu pedido.</small>
                    </div>
                  </li>
                  <li className={paymentTone(order.paymentStatus)}>
                    <span className="track-order-timeline__dot" />
                    <div>
                      <strong>Pagamento confirmado</strong>
                      <small>
                        {paymentStatusLabels[order.paymentStatus] ??
                          order.paymentStatus}
                      </small>
                    </div>
                  </li>
                  <li
                    className={
                      shippingDone
                        ? 'is-done'
                        : paymentDone
                          ? 'is-current'
                          : paymentError
                            ? 'is-error'
                            : ''
                    }
                  >
                    <span className="track-order-timeline__dot" />
                    <div>
                      <strong>Em separação / Enviado</strong>
                      <small>
                        {deliveryStatusLabels[order.deliveryStatus] ??
                          order.deliveryStatus}
                      </small>
                    </div>
                  </li>
                </ol>

                {order.trackingCode ? (
                  <div className="track-order-tracking">
                    <p>Código de rastreio</p>
                    <strong>{order.trackingCode}</strong>
                    <div className="track-order-tracking__actions">
                      <button
                        type="button"
                        className="btn btn--outline btn--sm"
                        onClick={() => void handleCopyTracking()}
                      >
                        Copiar código
                      </button>
                      <a
                        className="btn btn--primary btn--sm"
                        href={`https://www.melhorrastreio.com.br/rastreio/${encodeURIComponent(
                          order.trackingCode,
                        )}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Rastrear pacote
                      </a>
                    </div>
                    {copyFeedback ? <small>{copyFeedback}</small> : null}
                  </div>
                ) : null}

                <div className="track-order-detail__grid">
                  <div>
                    <h3>Perfumes</h3>
                    <ul className="track-order-items">
                      {order.items.map((item, index) => (
                        <li key={`${item.name}-${index}`}>
                          <div>
                            <strong>{item.name}</strong>
                            <span>{item.brand}</span>
                          </div>
                          <span>
                            {item.quantity}{' '}
                            {item.quantity === 1 ? 'unidade' : 'unidades'} ·{' '}
                            {formatCurrency(item.totalCents / 100)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h3>Entrega</h3>
                    <p>
                      {order.city && order.state
                        ? `${order.city} — ${order.state}`
                        : 'Endereço confirmado no pedido.'}
                    </p>
                    <p>
                      {order.shippingTotalCents
                        ? `Frete: ${formatCurrency(order.shippingTotalCents / 100)}`
                        : 'Frete gratuito'}
                    </p>
                    <p>
                      Pagamento:{' '}
                      {order.paymentMethod === 'pix'
                        ? 'Pix'
                        : order.paymentMethod === 'debit'
                          ? 'Cartão à vista'
                          : 'Crédito'}
                    </p>
                  </div>
                </div>

                <div className="track-order-help">
                  <p>
                    Precisa de ajuda com este pedido? Fale com a Nahla Aya pelo
                    WhatsApp.
                  </p>
                  <a
                    className="btn btn--outline btn--sm"
                    href={buildWhatsAppUrl(
                      `Olá! Preciso de ajuda com o pedido ${order.orderNumber}.`,
                    )}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Falar no WhatsApp
                  </a>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </section>

      <p className="track-order-privacy">
        Por segurança, não exibimos CPF, e-mail ou endereço completo nesta página.
      </p>

      <Link to="/" className="track-order-back">
        Voltar para a loja
      </Link>
    </div>
  )
}
