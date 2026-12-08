import { CircleCheck } from 'lucide-react'
import { Outlet } from 'react-router'
import { BrandStripe } from '@/components/brand/brand-stripe'
import { Logo } from '@/components/brand/logo'

const HIGHLIGHTS = [
  'Pedidos do Mercado Livre e Shopee em uma única tela',
  'Estoque sincronizado entre todos os canais de venda',
  'Caixa e repasses de cada marketplace sob controle',
]

/** Layout das telas públicas (login e cadastro): painel da marca + formulário. */
export function AuthLayout() {
  return (
    <div className="grid min-h-svh lg:grid-cols-2">
      <BrandStripe className="fixed inset-x-0 top-0 z-30" />
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-primary p-10 text-primary-foreground lg:flex">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-24 -right-24 size-96 rounded-full bg-primary-foreground/15 blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-32 -left-24 size-96 rounded-full bg-info/50 blur-3xl"
        />
        <Logo variant="inverted" className="relative" />
        <div className="relative max-w-md space-y-6">
          <h2 className="text-3xl leading-tight font-semibold text-balance">
            Todas as suas vendas, em um só lugar.
          </h2>
          <ul className="space-y-3">
            {HIGHLIGHTS.map((item) => (
              <li key={item} className="flex gap-3 text-primary-foreground/85">
                <CircleCheck className="mt-0.5 size-5 shrink-0 text-mark" aria-hidden />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm text-primary-foreground/70">
          © {new Date().getFullYear()} Cardoso Integrações
        </p>
      </aside>

      <main className="flex flex-col items-center justify-center gap-8 p-6 md:p-10">
        <Logo className="lg:hidden" />
        <div className="w-full max-w-sm">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
