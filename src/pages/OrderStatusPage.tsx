import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useCart } from '../hooks/useCart'
import { usePageTitle } from '../hooks/usePageTitle'
import { getMercadoPagoStatusLabel, isFinalMercadoPagoStatus } from '../lib/mercadopago'
import { readOrderAccess } from '../lib/order-status'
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
  const orderAccessToken = readOrderAccess(orderNumber)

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

        if (isFinalMercadoPagoStatus(next.status) && timer) {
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

    if (paymentId) {
      timer = window.setInterval(() => {
        void load()
      }, POLL_INTERVAL_MS)
    }

    return () => {
      active = false
      if (timer) {
        window.clearInterval(timer)
      }
    }
  }, [orderAccessToken, paymentId])

  useEffect(() => {
    if (payment && isApproved(payment.status)) {
      clearCart()
    }
  }, [clearCart, payment])

  const status = payment?.status ?? queryStatus
  const approved = isApproved(status)
  const failed = isFailure(status)

  const content = useMemo(() => {
    if (approved) {
      return {
        eyebrow: 'Pagamento confirmado',
        title: 'Pagamento aprovado',
        description:
          'Recebemos a confirmação do Mercado Pago. Seu pedido seguirá para separação e envio.',
        tone: 'success',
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
  }, [approved, failed, kind])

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
              <span>Status consultado diretamente no Mercado Pago.</span>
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
