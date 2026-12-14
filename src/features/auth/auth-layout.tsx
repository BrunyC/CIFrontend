import { CircleCheck } from 'lucide-react'
import { Link, Outlet } from 'react-router'
import { BrandStripe } from '@/components/brand/brand-stripe'
import { Logo } from '@/components/brand/logo'

const HIGHLIGHTS = [
  'Pedidos do Mercado Livre importados sozinhos',
  'Produto cadastrado uma vez, anunciado em vários canais',
  'Estoque baixado a cada venda e dados fiscais conferidos',
]

/** Layout do convite: painel da marca + formulário. Login e cadastro abrem na caixa da página inicial (LandingPage). */
export function AuthLayout() {
  return (
    <div className="grid min-h-svh lg:grid-cols-2">
      <BrandStripe className="fixed inset-x-0 top-0 z-30" />
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-linear-to-br from-brand via-purple/60 to-navy p-10 text-white lg:flex">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-24 -right-24 size-96 rounded-full bg-white/10 blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-32 -left-24 size-96 rounded-full bg-info/50 blur-3xl"
        />
        <Link to="/login" aria-label="Página inicial" className="relative w-fit">
          <Logo variant="inverted" />
        </Link>
        <div className="relative max-w-md space-y-6">
          <h2 className="text-3xl leading-tight font-semibold text-balance">
            Todas as suas vendas, em um só lugar.
          </h2>
          <ul className="space-y-3">
            {HIGHLIGHTS.map((item) => (
              <li key={item} className="flex gap-3 text-white/85">
                <CircleCheck className="mt-0.5 size-5 shrink-0 text-mark" aria-hidden />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm text-white/70">
          © {new Date().getFullYear()} Cardoso Integrações
        </p>
      </aside>

      <main className="flex flex-col items-center justify-center gap-8 p-6 md:p-10">
        <Link to="/login" aria-label="Página inicial" className="lg:hidden">
          <Logo />
        </Link>
        <div className="w-full max-w-sm">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
