import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { LoaderCircle } from 'lucide-react'
import type { ComponentType } from 'react'
import { createBrowserRouter, createRoutesFromElements, Route } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { AppLayout } from '@/components/layout/app-layout'
import { Toaster } from '@/components/ui/sonner'
import { AuthProvider } from '@/features/auth/auth-context'
import { LandingPage } from '@/features/auth/landing-page'
import { GuestOnly, RequireAuth } from '@/features/auth/route-guards'
import { RouteError } from '@/components/errors/route-error'
import { ApiError } from '@/lib/api'
import { NotFoundPage } from '@/pages/not-found-page'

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

/**
 * Tela carregada sob demanda: o navegador só baixa o código dela quando ela é
 * aberta (a tela atual continua visível enquanto isso).
 */
function page<M, K extends keyof M>(load: () => Promise<M>, name: K) {
  return async () => ({ Component: (await load())[name] as ComponentType })
}

function AppLoading() {
  return (
    <div className="flex min-h-svh items-center justify-center">
      <LoaderCircle className="size-6 animate-spin text-muted-foreground" aria-label="Carregando" />
    </div>
  )
}

// Roteador "de dados": necessário para o aviso de alterações não salvas (useBlocker).
const router = createBrowserRouter(
  createRoutesFromElements(
    // Erro fora do painel: página inteira. Primeira tela ainda baixando: carregando.
    <Route errorElement={<RouteError fullScreen />} hydrateFallbackElement={<AppLoading />}>
      <Route element={<GuestOnly />}>
        <Route path="/login" element={<LandingPage />} />
        <Route path="/esqueci-senha" element={<LandingPage panel="forgot" />} />
        <Route path="/cadastro" element={<LandingPage panel="register" />} />
      </Route>

      {/* Fora do GuestOnly: quem está logado vê o aviso para sair antes de aceitar. */}
      <Route path="/convite" element={<LandingPage panel="invite" />} />

      {/* Links dos e-mails (valem logado ou não): abrem a caixa da página inicial. */}
      <Route path="/redefinir-senha" element={<LandingPage panel="reset" />} />
      <Route path="/confirmar-email" element={<LandingPage panel="confirm" />} />
      <Route path="/recuperar-conta" element={<LandingPage panel="recover" />} />

      {/* Documentos públicos (logado ou não; o Mercado Livre exige o link da política). */}
      <Route
        path="/privacidade"
        lazy={page(() => import('@/features/legal/privacy-page'), 'PrivacyPage')}
      />
      <Route path="/termos" lazy={page(() => import('@/features/legal/terms-page'), 'TermsPage')} />

      <Route element={<RequireAuth />}>
        <Route element={<AppLayout />}>
          {/* Erro numa tela do painel: o menu continua e só a área da tela mostra o erro. */}
          <Route errorElement={<RouteError />}>
            <Route index lazy={page(() => import('@/pages/dashboard-page'), 'DashboardPage')} />
            <Route
              path="/produtos"
              lazy={page(() => import('@/features/catalog/products-page'), 'ProductsPage')}
            />
            <Route
              path="/produtos/novo"
              lazy={page(() => import('@/features/catalog/product-form-page'), 'ProductFormPage')}
            />
            <Route
              path="/produtos/importar"
              lazy={page(
                () => import('@/features/catalog/import-products-page'),
                'ImportProductsPage',
              )}
            />
            <Route
              path="/produtos/:id"
              lazy={page(() => import('@/features/catalog/product-form-page'), 'ProductFormPage')}
            />
            <Route
              path="/pedidos"
              lazy={page(() => import('@/features/orders/orders-page'), 'OrdersPage')}
            />
            <Route
              path="/pedidos/novo"
              lazy={page(() => import('@/features/orders/order-form-page'), 'OrderFormPage')}
            />
            <Route
              path="/pedidos/:id"
              lazy={page(() => import('@/features/orders/order-detail-page'), 'OrderDetailPage')}
            />
            <Route
              path="/mensagens"
              lazy={page(() => import('@/features/messages/messages-page'), 'MessagesPage')}
            />
            <Route
              path="/expedicao"
              lazy={page(() => import('@/features/shipping/shipping-page'), 'ShippingPage')}
            />
            <Route
              path="/estoque"
              lazy={page(() => import('@/features/inventory/stock-page'), 'StockPage')}
            />
            <Route
              path="/compras"
              lazy={page(() => import('@/features/purchases/purchases-page'), 'PurchasesPage')}
            />
            <Route
              path="/automacoes"
              lazy={page(() => import('@/features/company/automations-page'), 'AutomationsPage')}
            />
            <Route
              path="/nota-fiscal"
              lazy={page(() => import('@/features/fiscal/nfe-page'), 'NfePage')}
            />
            <Route
              path="/financeiro"
              lazy={page(() => import('@/features/finance/finance-page'), 'FinancePage')}
            />
            <Route
              path="/financeiro/fluxo-de-caixa"
              lazy={page(() => import('@/features/finance/cash-flow-page'), 'CashFlowPage')}
            />
            <Route
              path="/financeiro/contas-a-pagar"
              lazy={page(() => import('@/features/finance/expenses-page'), 'ExpensesPage')}
            />
            <Route
              path="/integracoes"
              lazy={page(
                () => import('@/features/integrations/integrations-page'),
                'IntegrationsPage',
              )}
            />
            <Route
              path="/anuncios"
              lazy={page(() => import('@/features/listings/listings-page'), 'ListingsPage')}
            />
            <Route
              path="/anuncios/grade"
              lazy={page(
                () => import('@/features/listings/attribute-grid-page'),
                'AttributeGridPage',
              )}
            />
            <Route
              path="/anuncios/tabelas-de-medidas"
              lazy={page(() => import('@/features/listings/size-charts-page'), 'SizeChartsPage')}
            />
            <Route
              path="/anuncios/importados"
              lazy={page(
                () => import('@/features/listings/imported-items-page'),
                'ImportedItemsPage',
              )}
            />
            <Route
              path="/anuncios/lote/:jobId"
              lazy={page(() => import('@/features/listings/bulk-job-page'), 'BulkJobPage')}
            />
            <Route
              path="/anuncios/:id"
              lazy={page(
                () => import('@/features/listings/listing-draft-page'),
                'ListingDraftPage',
              )}
            />
            <Route
              path="/conta"
              lazy={page(() => import('@/features/account/account-page'), 'AccountPage')}
            />
            <Route
              path="/empresa"
              lazy={page(() => import('@/features/company/company-page'), 'CompanyPage')}
            />
            <Route
              path="/plano"
              lazy={page(() => import('@/features/plan/plan-page'), 'PlanPage')}
            />
            <Route
              path="/privacidade-dos-compradores"
              lazy={page(() => import('@/features/privacy/privacy-page'), 'PrivacyPage')}
            />
            <Route
              path="/usuarios"
              lazy={page(() => import('@/features/team/team-page'), 'TeamPage')}
            />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Route>,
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
