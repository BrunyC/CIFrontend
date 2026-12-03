import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Route, Routes } from 'react-router'
import { AppLayout } from '@/components/layout/app-layout'
import { Toaster } from '@/components/ui/sonner'
import { AuthLayout } from '@/features/auth/auth-layout'
import { AuthProvider } from '@/features/auth/auth-context'
import { LoginPage } from '@/features/auth/login-page'
import { RegisterPage } from '@/features/auth/register-page'
import { GuestOnly, RequireAuth } from '@/features/auth/route-guards'
import { ImportProductsPage } from '@/features/catalog/import-products-page'
import { AttributeGridPage } from '@/features/listings/attribute-grid-page'
import { BulkJobPage } from '@/features/listings/bulk-job-page'
import { ListingDraftPage } from '@/features/listings/listing-draft-page'
import { ListingsPage } from '@/features/listings/listings-page'
import { ProductFormPage } from '@/features/catalog/product-form-page'
import { ProductsPage } from '@/features/catalog/products-page'
import { ApiError } from '@/lib/api'
import { DashboardPage } from '@/pages/dashboard-page'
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

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route element={<GuestOnly />}>
              <Route element={<AuthLayout />}>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/cadastro" element={<RegisterPage />} />
              </Route>
            </Route>

            <Route element={<RequireAuth />}>
              <Route element={<AppLayout />}>
                <Route index element={<DashboardPage />} />
                <Route path="/produtos" element={<ProductsPage />} />
                <Route path="/produtos/novo" element={<ProductFormPage />} />
                <Route path="/produtos/importar" element={<ImportProductsPage />} />
                <Route path="/produtos/:id" element={<ProductFormPage />} />
                <Route path="/anuncios" element={<ListingsPage />} />
                <Route path="/anuncios/grade" element={<AttributeGridPage />} />
                <Route path="/anuncios/lote/:jobId" element={<BulkJobPage />} />
                <Route path="/anuncios/:id" element={<ListingDraftPage />} />
              </Route>
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
      <Toaster richColors position="top-right" />
    </QueryClientProvider>
  )
}
