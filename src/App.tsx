import { lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AdminAuthProvider } from './admin/AdminAuthContext'
import { StoreLayout } from './components/layout/StoreLayout'
import { RouteSEO } from './components/seo/RouteSEO'
import { CartProvider } from './context/CartProvider'
import { CatalogProvider } from './context/CatalogProvider'
import { HomePage } from './pages/HomePage'

const AdminGuard = lazy(() =>
  import('./admin/AdminGuard').then((module) => ({
    default: module.AdminGuard,
  })),
)
const AdminLayout = lazy(() =>
  import('./components/admin/AdminLayout').then((module) => ({
    default: module.AdminLayout,
  })),
)
const AboutPage = lazy(() =>
  import('./pages/AboutPage').then((module) => ({
    default: module.AboutPage,
  })),
)
const AdminCustomersPage = lazy(() =>
  import('./pages/AdminCustomersPage').then((module) => ({
    default: module.AdminCustomersPage,
  })),
)
const AdminIntegrationsPage = lazy(() =>
  import('./pages/AdminIntegrationsPage').then((module) => ({
    default: module.AdminIntegrationsPage,
  })),
)
const AdminDashboardPage = lazy(() =>
  import('./pages/AdminDashboardPage').then((module) => ({
    default: module.AdminDashboardPage,
  })),
)
const AdminLoginPage = lazy(() =>
  import('./pages/AdminLoginPage').then((module) => ({
    default: module.AdminLoginPage,
  })),
)
const AdminOrdersPage = lazy(() =>
  import('./pages/AdminOrdersPage').then((module) => ({
    default: module.AdminOrdersPage,
  })),
)
const AdminProductsPage = lazy(() =>
  import('./pages/AdminProductsPage').then((module) => ({
    default: module.AdminProductsPage,
  })),
)
const CartPage = lazy(() =>
  import('./pages/CartPage').then((module) => ({
    default: module.CartPage,
  })),
)
const CheckoutPage = lazy(() =>
  import('./pages/CheckoutPage').then((module) => ({
    default: module.CheckoutPage,
  })),
)
const CompartilhaveisPage = lazy(() =>
  import('./pages/CompartilhaveisPage').then((module) => ({
    default: module.CompartilhaveisPage,
  })),
)
const ContactPage = lazy(() =>
  import('./pages/ContactPage').then((module) => ({
    default: module.ContactPage,
  })),
)
const ExchangesPage = lazy(() =>
  import('./pages/ExchangesPage').then((module) => ({
    default: module.ExchangesPage,
  })),
)
const FemininosPage = lazy(() =>
  import('./pages/FemininosPage').then((module) => ({
    default: module.FemininosPage,
  })),
)
const MarcasPage = lazy(() =>
  import('./pages/MarcasPage').then((module) => ({
    default: module.MarcasPage,
  })),
)
const MasculinosPage = lazy(() =>
  import('./pages/MasculinosPage').then((module) => ({
    default: module.MasculinosPage,
  })),
)
const NotFoundPage = lazy(() =>
  import('./pages/NotFoundPage').then((module) => ({
    default: module.NotFoundPage,
  })),
)
const OfertasPage = lazy(() =>
  import('./pages/OfertasPage').then((module) => ({
    default: module.OfertasPage,
  })),
)
const OrderStatusPage = lazy(() =>
  import('./pages/OrderStatusPage').then((module) => ({
    default: module.OrderStatusPage,
  })),
)
const PerfumesPage = lazy(() =>
  import('./pages/PerfumesPage').then((module) => ({
    default: module.PerfumesPage,
  })),
)
const PrivacyPolicyPage = lazy(() =>
  import('./pages/PrivacyPolicyPage').then((module) => ({
    default: module.PrivacyPolicyPage,
  })),
)
const ProductPage = lazy(() =>
  import('./pages/ProductPage').then((module) => ({
    default: module.ProductPage,
  })),
)
const ShippingPage = lazy(() =>
  import('./pages/ShippingPage').then((module) => ({
    default: module.ShippingPage,
  })),
)
const TermsPage = lazy(() =>
  import('./pages/TermsPage').then((module) => ({
    default: module.TermsPage,
  })),
)
const TrackOrderPage = lazy(() =>
  import('./pages/TrackOrderPage').then((module) => ({
    default: module.TrackOrderPage,
  })),
)

function App() {
  return (
    <BrowserRouter>
      <CatalogProvider>
        <CartProvider>
        <AdminAuthProvider>
          <RouteSEO />
          <Suspense
            fallback={
              <div className="catalog-loading" role="status">
                Carregando...
              </div>
            }
          >
            <Routes>
            <Route path="admin/login" element={<AdminLoginPage />} />
            <Route
              path="admin"
              element={
                <AdminGuard>
                  <AdminLayout />
                </AdminGuard>
              }
            >
              <Route index element={<AdminDashboardPage />} />
              <Route path="produtos" element={<AdminProductsPage />} />
              <Route path="pedidos" element={<AdminOrdersPage />} />
              <Route path="clientes" element={<AdminCustomersPage />} />
              <Route path="integracoes" element={<AdminIntegrationsPage />} />
            </Route>

            <Route element={<StoreLayout />}>
              <Route index element={<HomePage />} />
              <Route path="perfumes" element={<PerfumesPage />} />
              <Route path="femininos" element={<FemininosPage />} />
              <Route path="masculinos" element={<MasculinosPage />} />
              <Route
                path="compartilhaveis"
                element={<CompartilhaveisPage />}
              />
              <Route path="marcas" element={<MarcasPage />} />
              <Route path="ofertas" element={<OfertasPage />} />
              <Route path="sobre" element={<AboutPage />} />
              <Route path="contato" element={<ContactPage />} />
              <Route path="produto/:slug" element={<ProductPage />} />
              <Route path="carrinho" element={<CartPage />} />
              <Route path="checkout" element={<CheckoutPage />} />
              <Route path="acompanhar-pedido" element={<TrackOrderPage />} />
              <Route
                path="pedido/sucesso"
                element={<OrderStatusPage kind="success" />}
              />
              <Route
                path="pedido/falha"
                element={<OrderStatusPage kind="failure" />}
              />
              <Route
                path="pedido/pendente"
                element={<OrderStatusPage kind="pending" />}
              />
              <Route path="politica-de-privacidade" element={<PrivacyPolicyPage />} />
              <Route path="trocas-e-devolucoes" element={<ExchangesPage />} />
              <Route path="politica-de-entrega" element={<ShippingPage />} />
              <Route path="termos-e-condicoes" element={<TermsPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
            </Routes>
          </Suspense>
        </AdminAuthProvider>
        </CartProvider>
      </CatalogProvider>
    </BrowserRouter>
  )
}

export default App
