import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useCart } from '../hooks/useCart'
import { usePageTitle } from '../hooks/usePageTitle'
import { getMercadoPagoStatusLabel } from '../lib/mercadopago'
import { readOrderAccess, saveOrderAccess } from '../lib/order-status'
import { buildWhatsAppUrl } from '../lib/whatsapp'
import { getMercadoPagoPaymentStatus } from '../services/mercadopago'
import type { MercadoPagoPayment } from '../types/checkout'

export type OrderStatusKind = 'success' | 'failure' | 'pending'

interface OrderStatusPageProps {
  kind: OrderStatusKind
}

const POLL_INTERVAL_MS = 5_000

function isApproved(status: string | null): boolean {
  return status?.toLowerCase() === 'approved'
}

function isFailure(status: string | null): boolean {
  return (
    status?.toLowerCase() === 'rejected' ||
    status?.toLowerCase() === 'cancelled' ||
    status?.toLowerCase() === 'failed' ||
    status?.toLowerCase() === 'charged_back'
  )
}

function isOrderTerminal(payment: MercadoPagoPayment): boolean {
  return (
    payment.orderStatus === 'paid' ||
    payment.orderStatus === 'cancelled' ||
    payment.orderStatus === 'failed' ||
    payment.paymentReconciliationStatus === 'stock_unavailable' ||
    isFailure(payment.status)
  )
}

export function OrderStatusPage({ kind }: OrderStatusPageProps) {
  const [searchParams] = useSearchParams()
  const { clearCart } = useCart()
  const orderNumber =
    searchParams.get('order')?.trim() ||
    searchParams.get('external_reference')?.trim() ||
    ''
  const paymentId =
    searchParams.get('payment_id')?.trim() ||
    searchParams.get('collection_id')?.trim() ||
    ''
  const queryStatus =
    searchParams.get('status')?.trim() ||
    searchParams.get('collection_status')?.trim() ||
    ''
  const [payment, setPayment] = useState<MercadoPagoPayment | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const tokenFromUrl = searchParams.get('token')?.trim() ?? ''
  const orderAccessToken = tokenFromUrl || readOrderAccess(orderNumber)

  useEffect(() => {
    if (!tokenFromUrl || !orderNumber) {
      return
    }

    saveOrderAccess(orderNumber, tokenFromUrl)

    const url = new URL(window.location.href)
    url.searchParams.delete('token')
    window.history.replaceState(
      {},
      '',
      `${url.pathname}${url.search}${url.hash}`,
    )
  }, [orderNumber, tokenFromUrl])

  usePageTitle(
    kind === 'success'
      ? 'Pagamento'
      : kind === 'failure'
        ? 'Pagamento não concluído'
        : 'Pagamento pendente',
  )

  useEffect(() => {
    if (!orderAccessToken) {
      return
    }

    let active = true
    let timer: number | undefined

    async function load() {
      try {
        const next = await getMercadoPagoPaymentStatus(
          orderAccessToken as string,
          paymentId || undefined,
        )

        if (!active) {
          return
        }

        setPayment(next)
        setLoadError(null)

        if (isOrderTerminal(next) && timer) {
          window.clearInterval(timer)
          timer = undefined
        }
      } catch (error) {
        if (active) {
          setLoadError(
            error instanceof Error
              ? error.message
              : 'Não foi possível consultar o pagamento.',
          )
        }
      }
    }

    void load()

    timer = window.setInterval(() => {
      void load()
    }, POLL_INTERVAL_MS)

    return () => {
      active = false
      if (timer) {
        window.clearInterval(timer)
      }
    }
  }, [orderAccessToken, paymentId])

  const orderConfirmed = payment?.orderStatus === 'paid'
  const stockUnavailable =
    payment?.paymentReconciliationStatus === 'stock_unavailable'

  useEffect(() => {
    if (orderConfirmed) {
      clearCart()
    }
  }, [clearCart, orderConfirmed])

  const status = payment?.status ?? queryStatus
  const approved = isApproved(status)
  const failed = isFailure(status)

  const content = useMemo(() => {
    if (stockUnavailable) {
      return {
        eyebrow: 'Pagamento recebido',
        title: 'Pagamento recebido, mas o item esgotou',
        description:
          'Recebemos seu pagamento, mas o último item esgotou antes da confirmação do pedido. Nossa equipe entrará em contato para estorno ou reposição.',
        tone: 'pending',
      }
    }

    if (orderConfirmed) {
      return {
        eyebrow: 'Pagamento confirmado',
        title: 'Pagamento aprovado',
        description:
          'Recebemos a confirmação do Mercado Pago. Seu pedido seguirá para separação e envio.',
        tone: 'success',
      }
    }

    if (approved) {
      return {
        eyebrow: 'Pagamento recebido',
        title: 'Pagamento recebido; pedido em análise',
        description:
          'O Mercado Pago aprovou o pagamento, mas o pedido ainda não foi confirmado. Nossa equipe está verificando os dados para concluir a compra.',
        tone: 'pending',
      }
    }

    if (failed || kind === 'failure') {
      return {
        eyebrow: 'Pagamento não concluído',
        title: 'Não foi possível concluir o pagamento',
        description:
          'O Mercado Pago não confirmou o pagamento. Se o valor foi debitado, fale com a loja antes de tentar novamente.',
        tone: 'error',
      }
    }

    if (kind === 'pending') {
      return {
        eyebrow: 'Pagamento em análise',
        title: 'Estamos aguardando o Mercado Pago',
        description:
          'O pagamento ainda está sendo processado. A confirmação definitiva é registrada pelo webhook e pode levar alguns instantes.',
        tone: 'pending',
      }
    }

    return {
      eyebrow: 'Pagamento',
      title: 'Processando seu pagamento',
      description:
        'A confirmação definitiva é registrada pelo webhook do Mercado Pago. Esta página será atualizada quando o status estiver disponível.',
      tone: 'pending',
    }
  }, [approved, failed, kind, orderConfirmed, stockUnavailable])

  return (
    <section className="order-status-section">
      <div className="container">
        <div className={`order-status-card order-status-card--${content.tone}`}>
          <p className="checkout-eyebrow">{content.eyebrow}</p>
          <h1>{content.title}</h1>
          <p className="order-status-card__description">{content.description}</p>

          {orderNumber ? (
            <p className="order-status-card__order">
              Pedido <strong>{orderNumber}</strong>
            </p>
          ) : null}

          {payment ? (
            <div className="order-status-card__status" role="status">
              <strong>{getMercadoPagoStatusLabel(payment.status)}</strong>
              <span>
                {stockUnavailable
                  ? 'Pagamento recebido. Pedido aguardando análise de estoque.'
                  : 'Status consultado diretamente no Mercado Pago.'}
              </span>
            </div>
          ) : null}

          {loadError && !payment ? (
            <p className="order-status-card__hint">
              Não foi possível consultar o status agora. A confirmação continua
              sendo processada pelo webhook.
            </p>
          ) : null}

          <div className="order-status-card__actions">
            <Link to="/perfumes" className="btn btn--primary">
              Continuar comprando
            </Link>
            <a
              className="btn btn--outline"
              href={buildWhatsAppUrl(
                orderNumber
                  ? `Olá! Preciso de ajuda com o pedido ${orderNumber}.`
                  : 'Olá! Preciso de ajuda com meu pagamento na Nahla Aya.',
              )}
              target="_blank"
              rel="noreferrer"
            >
              Falar no WhatsApp
            </a>
          </div>

          {kind === 'failure' ? (
            <Link to="/carrinho" className="order-status-card__back">
              Voltar à sacola
            </Link>
          ) : null}
        </div>
      </div>
    </section>
  )
}
