import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createBrowserRouter, createRoutesFromElements, Route } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { AppLayout } from '@/components/layout/app-layout'
import { Toaster } from '@/components/ui/sonner'
import { AcceptInvitationPage } from '@/features/auth/accept-invitation-page'
import { AuthLayout } from '@/features/auth/auth-layout'
import { AuthProvider } from '@/features/auth/auth-context'
import { ConfirmEmailPage } from '@/features/auth/confirm-email-page'
import { ForgotPasswordPage } from '@/features/auth/forgot-password-page'
import { ResetPasswordPage } from '@/features/auth/reset-password-page'
import { LandingPage } from '@/features/auth/landing-page'
import { RegisterPage } from '@/features/auth/register-page'
import { GuestOnly, RequireAuth } from '@/features/auth/route-guards'
import { ImportProductsPage } from '@/features/catalog/import-products-page'
import { StockPage } from '@/features/inventory/stock-page'
import { ShippingPage } from '@/features/shipping/shipping-page'
import { FinancePage } from '@/features/finance/finance-page'
import { IntegrationsPage } from '@/features/integrations/integrations-page'
import { OrderDetailPage } from '@/features/orders/order-detail-page'
import { OrderFormPage } from '@/features/orders/order-form-page'
import { OrdersPage } from '@/features/orders/orders-page'
import { AttributeGridPage } from '@/features/listings/attribute-grid-page'
import { SizeChartsPage } from '@/features/listings/size-charts-page'
import { BulkJobPage } from '@/features/listings/bulk-job-page'
import { ListingDraftPage } from '@/features/listings/listing-draft-page'
import { ListingsPage } from '@/features/listings/listings-page'
import { ImportedItemsPage } from '@/features/listings/imported-items-page'
import { ProductFormPage } from '@/features/catalog/product-form-page'
import { ProductsPage } from '@/features/catalog/products-page'
import { ApiError } from '@/lib/api'
import { DashboardPage } from '@/pages/dashboard-page'
import { NotFoundPage } from '@/pages/not-found-page'
import { AccountPage } from '@/features/account/account-page'
import { CompanyPage } from '@/features/company/company-page'
import { TeamPage } from '@/features/team/team-page'
import { NfePage } from '@/features/fiscal/nfe-page'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // Não repete requisições que falharam por erro do cliente (4xx).
      retry: (failureCount, error) =>
        !(error instanceof ApiError && error.status >= 400 && error.status < 500) &&
        failureCount < 2,
    },
  },
})

// Roteador "de dados": necessário para o aviso de alterações não salvas (useBlocker).
const router = createBrowserRouter(
  createRoutesFromElements(
    <>
      <Route element={<GuestOnly />}>
        <Route path="/login" element={<LandingPage />} />
        <Route element={<AuthLayout />}>
          <Route path="/cadastro" element={<RegisterPage />} />
          <Route path="/esqueci-senha" element={<ForgotPasswordPage />} />
        </Route>
      </Route>

      {/* Fora do GuestOnly: quem está logado vê o aviso para sair antes de aceitar. */}
      <Route element={<AuthLayout />}>
        <Route path="/convite" element={<AcceptInvitationPage />} />
        {/* Links dos e-mails: valem logado ou não. */}
        <Route path="/redefinir-senha" element={<ResetPasswordPage />} />
        <Route path="/confirmar-email" element={<ConfirmEmailPage />} />
      </Route>

      <Route element={<RequireAuth />}>
        <Route element={<AppLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="/produtos" element={<ProductsPage />} />
          <Route path="/produtos/novo" element={<ProductFormPage />} />
          <Route path="/produtos/importar" element={<ImportProductsPage />} />
          <Route path="/produtos/:id" element={<ProductFormPage />} />
          <Route path="/pedidos" element={<OrdersPage />} />
          <Route path="/pedidos/novo" element={<OrderFormPage />} />
          <Route path="/pedidos/:id" element={<OrderDetailPage />} />
          <Route path="/expedicao" element={<ShippingPage />} />
          <Route path="/estoque" element={<StockPage />} />
          <Route path="/nota-fiscal" element={<NfePage />} />
          <Route path="/financeiro" element={<FinancePage />} />
          <Route path="/integracoes" element={<IntegrationsPage />} />
          <Route path="/anuncios" element={<ListingsPage />} />
          <Route path="/anuncios/grade" element={<AttributeGridPage />} />
          <Route path="/anuncios/tabelas-de-medidas" element={<SizeChartsPage />} />
          <Route path="/anuncios/importados" element={<ImportedItemsPage />} />
          <Route path="/anuncios/lote/:jobId" element={<BulkJobPage />} />
          <Route path="/anuncios/:id" element={<ListingDraftPage />} />
          <Route path="/conta" element={<AccountPage />} />
          <Route path="/empresa" element={<CompanyPage />} />
          <Route path="/usuarios" element={<TeamPage />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </>,
  ),
)

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
      <Toaster theme="dark" richColors position="top-right" />
    </QueryClientProvider>
  )
}
