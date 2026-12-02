import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { getBlingStatus } from '../../services/supabase/admin'
import type { BlingStatus } from '../../types/admin'

function formatDate(value: string | null): string {
  if (!value) {
    return 'Não informado'
  }

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return 'Não informado'
  }

  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(date)
}

export function BlingIntegrationCard() {
  const [searchParams] = useSearchParams()
  const [status, setStatus] = useState<BlingStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const callbackStatus = searchParams.get('bling')
  const callbackMessage = searchParams.get('message')

  useEffect(() => {
    let active = true

    async function load() {
      try {
        const next = await getBlingStatus()

        if (active) {
          setStatus(next)
          setError(null)
        }
      } catch (loadError) {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : 'Não foi possível consultar a integração com o Bling.',
          )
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

  function handleConnect() {
    if (!status?.authorizationUrl) {
      setError(
        'Configure BLING_CLIENT_ID e BLING_CLIENT_SECRET no Supabase antes de conectar.',
      )
      return
    }

    setStarting(true)
    setError(null)
    window.location.assign(status.authorizationUrl)
  }

  return (
    <section className="admin-card admin-integration-card">
      <div className="admin-card__head">
        <div>
          <p className="admin-eyebrow">ERP / Fiscal</p>
          <h2>Integração Bling</h2>
          <p className="admin-card__hint">
            Conecte a conta para preparar a sincronização de pedidos e a emissão
            de NF-e. O pagamento continua sendo processado pelo Mercado Pago.
          </p>
        </div>
        <span
          className={`admin-integration-status ${
            status?.connected ? 'admin-integration-status--connected' : ''
          }`}
        >
          {loading
            ? 'Consultando'
            : status?.connected
              ? 'Conectado'
              : 'Desconectado'}
        </span>
      </div>

      {callbackStatus === 'connected' ? (
        <div className="admin-state admin-integration-feedback">
          Conta Bling conectada com sucesso.
        </div>
      ) : null}

      {callbackStatus === 'error' ? (
        <div className="admin-state admin-state--error admin-integration-feedback">
          Não foi possível conectar o Bling
          {callbackMessage ? `: ${callbackMessage}` : '.'}
        </div>
      ) : null}

      {error ? (
        <div className="admin-state admin-state--error">{error}</div>
      ) : null}

      {loading ? (
        <div className="admin-state">Consultando conexão com o Bling...</div>
      ) : null}

      {!loading && status ? (
        <div className="admin-integration-details">
          <dl>
            <div>
              <dt>Redirecionamento no Bling</dt>
              <dd>
                <code className="admin-integration-redirect">
                  {status.redirectUri}
                </code>
              </dd>
            </div>
            <div>
              <dt>Última atualização</dt>
              <dd>{formatDate(status.updatedAt)}</dd>
            </div>
            <div>
              <dt>Token válido até</dt>
              <dd>{formatDate(status.expiresAt)}</dd>
            </div>
            <div>
              <dt>Credenciais</dt>
              <dd>
                {status.clientConfigured
                  ? 'Configuradas'
                  : 'BLING_CLIENT_ID/SECRET pendentes'}
              </dd>
            </div>
          </dl>

          <div className="admin-integration-actions">
            <button
              type="button"
              className="btn btn--gold btn--sm"
              onClick={handleConnect}
              disabled={starting || !status.clientConfigured}
            >
              {starting ? 'Abrindo Bling...' : 'Conectar conta Bling'}
            </button>
          </div>
        </div>
      ) : null}
    </section>
  )
}
