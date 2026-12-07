import { Link } from 'react-router-dom'
import { PageHeader } from '../components/ui/PageHeader'
import { SEOHead } from '../components/seo/SEOHead'
import {
  buildWhatsAppUrl,
  WHATSAPP_HEADER_MESSAGE,
} from '../lib/whatsapp'

const SITE_URL = 'https://nahlaaya.com.br'
const PAGE_URL = `${SITE_URL}/sobre`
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
      name: 'Sobre',
      item: PAGE_URL,
    },
  ],
}

export function AboutPage() {
  return (
    <>
      <SEOHead
        title="Sobre a Nahla Aya | Perfumaria árabe e importada"
        description="Conheça a história da Nahla Aya: uma curadoria de perfumaria árabe e importada original, com envio seguro para todo o Brasil e atendimento próximo."
        canonicalPath={PAGE_URL}
        image={PAGE_IMAGE}
        jsonLd={[breadcrumbSchema]}
      />

      <PageHeader
        eyebrow="Nossa história"
        title="Sobre a Nahla Aya"
        description="Uma curadoria de perfumaria árabe e importada original, feita para aproximar você de fragrâncias que combinam com a sua história."
        crumbs={[{ label: 'Início', to: '/' }, { label: 'Sobre' }]}
        meta={<span className="page-hero__count">Perfumaria selecionada</span>}
      />

      <section className="about-section">
        <div className="container">
          <div className="about-layout">
            <article className="about-story">
              <p className="about-story__lead">
                A Nahla Aya nasceu do desejo de tornar a perfumaria árabe e
                importada mais próxima, com uma seleção pensada para diferentes
                estilos, ocasiões e formas de se expressar.
              </p>

              <p>
                Mais do que reunir frascos, nossa proposta é apresentar
                fragrâncias com personalidade. Cada perfume da curadoria é
                escolhido para contar uma história: a do encontro entre notas
                marcantes, memórias afetivas e a sua própria identidade.
              </p>

              <h2>Curadoria com critério</h2>
              <p>
                Trabalhamos com uma seleção de perfumes árabes e importados
                originais, priorizando fragrâncias que entregam presença,
                qualidade e uma experiência olfativa completa. Do floral
                delicado ao âmbar intenso, a coleção é organizada para ajudar
                você a encontrar o perfume certo para cada momento.
              </p>

              <h2>Envio seguro para todo o Brasil</h2>
              <p>
                Cada pedido é preparado com cuidado para que o seu perfume
                chegue bem protegido. A Nahla Aya envia para todo o Brasil e
                acompanha o pedido até a entrega, mantendo você informado sobre
                cada etapa.
              </p>

              <h2>Atendimento próximo</h2>
              <p>
                Acreditamos que escolher um perfume é uma experiência pessoal.
                Por isso, o atendimento acontece de forma direta pelo WhatsApp,
                para tirar dúvidas, ajudar na escolha e acompanhar o seu pedido
                com atenção.
              </p>

              <div className="about-actions">
                <Link to="/perfumes" className="btn btn--primary">
                  Explorar perfumes
                </Link>
                <Link to="/contato" className="btn btn--outline">
                  Falar com a loja
                </Link>
              </div>
            </article>

            <aside className="about-aside" aria-label="Nossos compromissos">
              <div className="about-card">
                <p className="eyebrow">Nossos compromissos</p>
                <h2>Uma escolha feita com atenção</h2>
                <ul className="about-list">
                  <li>Curadoria de perfumaria árabe e importada original.</li>
                  <li>Envio seguro para todo o Brasil.</li>
                  <li>Atendimento próximo e humano pelo WhatsApp.</li>
                  <li>Informações claras sobre cada fragrância.</li>
                </ul>
              </div>

              <div className="about-card about-card--accent">
                <p className="eyebrow">Fale com a gente</p>
                <h2>Precisa de ajuda para escolher?</h2>
                <p>
                  Conte o que você busca e receba uma orientação próxima da
                  nossa curadoria.
                </p>
                <a
                  className="btn btn--gold btn--block"
                  href={buildWhatsAppUrl(WHATSAPP_HEADER_MESSAGE)}
                  target="_blank"
                  rel="noreferrer"
                >
                  Conversar no WhatsApp
                </a>
              </div>
            </aside>
          </div>
        </div>
      </section>
    </>
  )
}
