import { Link } from 'react-router-dom'
import { PageHeader } from '../components/ui/PageHeader'
import { SEOHead } from '../components/seo/SEOHead'
import {
  ArrowUpRightIcon,
  ChatIcon,
  WhatsAppIcon,
} from '../components/icons/Icons'
import { businessInfo } from '../data/business-info'
import {
  buildWhatsAppUrl,
  WHATSAPP_DISPLAY,
  WHATSAPP_HEADER_MESSAGE,
} from '../lib/whatsapp'

const SITE_URL = 'https://nahlaaya.com.br'
const PAGE_URL = `${SITE_URL}/contato`
const PAGE_IMAGE = `${SITE_URL}/logosite.png`

const breadcrumbSchema = {
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: [
    {
      '@type': 'ListItem',
      position: 1,
      name: 'Início',
      item: `${SITE_URL}/`,
    },
    {
      '@type': 'ListItem',
      position: 2,
      name: 'Contato',
      item: PAGE_URL,
    },
  ],
}

export function ContactPage() {
  const hasSecondaryChannels = Boolean(
    businessInfo.supportEmail ||
      businessInfo.instagramUrl ||
      businessInfo.supportHours,
  )

  return (
    <>
      <SEOHead
        title="Contato | Nahla Aya"
        description="Fale com a Nahla Aya pelo WhatsApp. Atendimento próximo para dúvidas sobre perfumes, pedidos, trocas e privacidade."
        canonicalPath={PAGE_URL}
        image={PAGE_IMAGE}
        jsonLd={[breadcrumbSchema]}
      />

      <PageHeader
        eyebrow="Atendimento"
        title="Fale com a Nahla Aya"
        description="Estamos por aqui para ajudar você a escolher o perfume certo e acompanhar cada etapa do seu pedido."
        crumbs={[{ label: 'Início', to: '/' }, { label: 'Contato' }]}
        meta={<span className="page-hero__count">Canais oficiais</span>}
      />

      <section className="contact-section">
        <div className="container">
          <div className="contact-layout">
            <article className="contact-primary">
              <p className="eyebrow">WhatsApp</p>
              <h2>Conversa direta com a loja</h2>
              <p>
                Tire dúvidas sobre fragrâncias, consulte a disponibilidade de um
                perfume ou receba ajuda com o seu pedido. O atendimento é feito
                de forma próxima e pessoal.
              </p>
              <a
                className="btn btn--primary"
                href={buildWhatsAppUrl(WHATSAPP_HEADER_MESSAGE)}
                target="_blank"
                rel="noreferrer"
              >
                <WhatsAppIcon width={19} height={19} />
                Conversar no WhatsApp
              </a>
              <p className="contact-primary__number">{WHATSAPP_DISPLAY}</p>
            </article>

            <aside className="contact-side">
              {hasSecondaryChannels ? (
                <div className="contact-card">
                  <p className="eyebrow">Outros canais</p>
                  <h2>Também estamos aqui</h2>
                  <div className="contact-channels">
                    {businessInfo.supportEmail ? (
                      <a
                        className="contact-channel"
                        href={`mailto:${businessInfo.supportEmail}`}
                      >
                        <span>
                          <span className="contact-channel__label">E-mail</span>
                          <span className="contact-channel__value">
                            {businessInfo.supportEmail}
                          </span>
                        </span>
                        <ArrowUpRightIcon width={18} height={18} />
                      </a>
                    ) : null}

                    {businessInfo.instagramUrl ? (
                      <a
                        className="contact-channel"
                        href={businessInfo.instagramUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <span>
                          <span className="contact-channel__label">
                            Instagram
                          </span>
                          <span className="contact-channel__value">
                            {businessInfo.instagramHandle || 'Nahla Aya'}
                          </span>
                        </span>
                        <ArrowUpRightIcon width={18} height={18} />
                      </a>
                    ) : null}

                    {businessInfo.supportHours ? (
                      <div className="contact-channel contact-channel--static">
                        <span>
                          <span className="contact-channel__label">
                            Horário de atendimento
                          </span>
                          <span className="contact-channel__value">
                            {businessInfo.supportHours}
                          </span>
                        </span>
                      </div>
                    ) : null}
                  </div>
                </div>
              ) : null}

              <div className="contact-card contact-card--soft">
                <p className="eyebrow">Ajuda rápida</p>
                <h2>Links úteis</h2>
                <div className="contact-help-links">
                  <Link to="/acompanhar-pedido">
                    <ChatIcon width={18} height={18} />
                    Acompanhar pedido
                  </Link>
                  <Link to="/trocas-e-devolucoes">
                    <ArrowUpRightIcon width={18} height={18} />
                    Trocas e devoluções
                  </Link>
                  <Link to="/politica-de-privacidade">
                    <ArrowUpRightIcon width={18} height={18} />
                    Privacidade
                  </Link>
                </div>
              </div>
            </aside>
          </div>

          <p className="contact-note">
            {businessInfo.privacyContactChannel
              ? `Para assuntos de privacidade e solicitações de troca, o canal oficial é o ${businessInfo.privacyContactChannel}.`
              : 'Para assuntos de privacidade e solicitações de troca, utilize um dos canais oficiais acima.'}
          </p>
        </div>
      </section>
    </>
  )
}
