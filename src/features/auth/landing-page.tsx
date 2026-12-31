import {
  ArrowRight,
  Boxes,
  ChevronDown,
  CircleHelp,
  CircleCheck,
  FileText,
  Megaphone,
  Minus,
  Package,
  Plug,
  ShieldCheck,
  Gift,
  ShoppingCart,
  Tag,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { BrandStripe } from '@/components/brand/brand-stripe'
import { APP_NAME, Logo } from '@/components/brand/logo'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import {
  CYCLE_CATALOG,
  PLAN_CATALOG,
  PLAN_SALES_CHANNELS,
  TRIAL_DAYS,
  TRIAL_PLAN_ID,
  TRIAL_PLAN_NAME,
} from '@/features/plan/catalog'
import { CycleSelector } from '@/features/plan/cycle-selector'
import { bytesLabel, cyclePeriodText, cyclePrice } from '@/features/plan/plan'
import type { BillingCycle, PlanDefinition } from '@/features/plan/plan-api'
import { formatMoney } from '@/lib/money'
import { cn } from '@/lib/utils'
import { AcceptInvitationPage } from './accept-invitation-page'
import { ConfirmEmailPage } from './confirm-email-page'
import { ForgotPasswordPanel } from './forgot-password-page'
import { LoginPage } from './login-page'
import { RegisterPage } from './register-page'
import { ContactPanel } from './contact-panel'
import { REGISTRATION_ENABLED, SIGNUP_CTA } from './registration'
import type { LoginRequiredState } from './route-guards'
import { RecoverAccountPage } from './recover-account-page'
import { ResetPasswordPage } from './reset-password-page'

/** O que a caixa da página inicial mostra. */
export type AuthPanel =
  'login' | 'register' | 'forgot' | 'reset' | 'confirm' | 'invite' | 'recover' | 'contact'

const PANEL_TEXT: Record<AuthPanel, { title: string; description: string }> = {
  login: { title: 'Entrar', description: 'Acesse o painel da sua loja' },
  register: {
    title: 'Cadastre sua loja',
    description: 'Comece a gerenciar todos os seus canais de venda',
  },
  forgot: { title: 'Esqueci minha senha', description: 'Receba um link para criar uma nova senha' },
  reset: { title: 'Criar nova senha', description: 'Defina a nova senha da sua conta' },
  confirm: { title: 'Confirmação de e-mail', description: 'Confirmação do e-mail da conta' },
  invite: { title: 'Convite', description: 'Aceite o convite para a equipe da loja' },
  contact: {
    title: 'Quero conhecer',
    description: 'Deixe seu contato para conhecer a plataforma',
  },
  recover: {
    title: 'Recuperar minha conta',
    description: 'Volte a conta para o e-mail anterior com uma senha nova',
  },
}

interface Feature {
  icon: LucideIcon
  title: string
  description: string
  points: string[]
}

/** Só o que a plataforma já faz; o que ainda não existe fica em CHANNELS como "Em breve". */
const FEATURES: Feature[] = [
  {
    icon: ShoppingCart,
    title: 'Pedidos centralizados',
    description: 'Os pedidos dos canais chegam sozinhos, com cliente, entrega e pagamento.',
    points: [
      'Importação automática do Mercado Livre e da Nuvemshop',
      'Pedidos de carrinho agrupados',
      'Pedidos de balcão e WhatsApp cadastrados na mão',
    ],
  },
  {
    icon: Tag,
    title: 'Catálogo único',
    description: 'Um cadastro de produto serve para todos os canais e para a nota fiscal.',
    points: [
      'Variações (cor, tamanho) e kits',
      'Importação de produtos por planilha',
      'Fotos, medidas e dados fiscais no mesmo lugar',
    ],
  },
  {
    icon: Megaphone,
    title: 'Anúncios',
    description: 'Crie o anúncio a partir do produto e publique sem sair da plataforma.',
    points: [
      'Rascunho com categoria e atributos do canal',
      'Publicação em lote',
      'Aviso quando o produto muda depois de anunciado',
    ],
  },
  {
    icon: Package,
    title: 'Estoque',
    description: 'Saldo por local, atualizado a cada venda, devolução ou contagem.',
    points: [
      'Baixa automática quando o pagamento é confirmado',
      'Histórico de entradas, saídas e ajustes',
      'Disponível dos kits calculado pelos componentes',
    ],
  },
  {
    icon: FileText,
    title: 'Nota fiscal',
    description: 'Os dados fiscais são conferidos antes da emissão, para a nota não voltar.',
    points: [
      'Pendências de cada pedido em uma tela',
      'Prévia da NF-e com CFOP, frete e descontos rateados',
      'Já preparada para o IBS e a CBS da reforma tributária',
    ],
  },
  {
    icon: Users,
    title: 'Equipe',
    description: 'Convide quem trabalha com você e defina o que cada pessoa pode fazer.',
    points: ['Convite por link', 'Permissões por usuário', 'Cada loja vê apenas os próprios dados'],
  },
]

const STEPS = [
  {
    title: 'Cadastre sua loja',
    description: 'Crie a conta da empresa em poucos minutos.',
  },
  {
    title: 'Conecte seus canais',
    description: 'Autorize o Mercado Livre e a Nuvemshop e os pedidos começam a chegar sozinhos.',
  },
  {
    title: 'Venda e acompanhe',
    description: 'Produtos, anúncios, estoque e notas em uma única tela.',
  },
]

interface Channel {
  name: string
  description: string
  icon: LucideIcon
  available: boolean
}

const CHANNELS: Channel[] = [
  {
    name: 'Mercado Livre',
    description: 'Pedidos, anúncios, estoque e mensagens.',
    icon: ShoppingCart,
    available: true,
  },
  {
    name: 'Nuvemshop',
    description: 'Pedidos e estoque da sua loja virtual.',
    icon: ShoppingCart,
    available: true,
  },
  {
    name: 'Bling (ERP)',
    description: 'Produtos e estoque sincronizados com o Bling, para quem já usa.',
    icon: Plug,
    available: true,
  },
  {
    name: 'Financeiro',
    description: 'Repasses e taxas de cada canal, contas a pagar e fluxo de caixa.',
    icon: Wallet,
    available: true,
  },
  {
    name: 'Emissão de NF-e',
    description: 'Nota emitida direto do pedido, com cancelamento e devolução.',
    icon: FileText,
    available: false,
  },
  {
    name: 'Shopee',
    description: 'Pedidos e estoque junto com os demais canais.',
    icon: ShoppingCart,
    available: false,
  },
]

const PAINS = [
  {
    question: 'Ainda digita os pedidos do marketplace na mão?',
    answer: 'Os pedidos chegam sozinhos, com cliente, endereço e pagamento.',
  },
  {
    question: 'Vendeu um produto que já tinha acabado?',
    answer: 'Cada venda baixa o estoque na hora, com histórico de tudo o que entrou e saiu.',
  },
  {
    question: 'Copia o mesmo produto para cada anúncio?',
    answer: 'O anúncio sai do cadastro do produto, com fotos, medidas e atributos.',
  },
  {
    question: 'A nota fiscal volta por causa de NCM ou CFOP?',
    answer: 'A plataforma aponta o que falta em cada produto antes da emissão.',
  },
]

const FAQ = [
  {
    question: 'Quando a plataforma entra em vigor?',
    answer:
      'A plataforma está prevista para iniciar suas funcionalidades no início de março de 2027.',
  },
  {
    question: 'Como funciona o teste grátis?',
    answer: `São ${TRIAL_DAYS} dias com tudo do plano ${TRIAL_PLAN_NAME}, sem cartão${REGISTRATION_ENABLED ? '' : ', assim que o cadastro abrir (deixe seu contato em "Quero conhecer" para ser avisado)'}. Durante o teste dá para assinar qualquer plano; se ele terminar sem assinatura, os dados ficam guardados e o painel volta assim que você assinar.`,
  },
  {
    question: 'E se eu passar da cota de notas fiscais?',
    answer:
      'A emissão nunca é bloqueada. Cada NF-e além da cota do plano custa R$ 0,25 e entra na mensalidade seguinte.',
  },
  {
    question: 'Quais canais de venda estão disponíveis?',
    answer:
      'Mercado Livre (pedidos, anúncios, estoque e mensagens) e Nuvemshop (pedidos e estoque) já estão disponíveis. A Shopee é a próxima. Pedidos de balcão, WhatsApp ou loja física podem ser cadastrados na mão.',
  },
  {
    question: 'Preciso ter um ERP?',
    answer:
      'Não. Produtos, estoque, pedidos e dados fiscais ficam na própria plataforma. Se você já usa o Bling, dá para integrar e manter os dois sincronizados.',
  },
  {
    question: 'A plataforma emite a nota fiscal?',
    answer:
      'A emissão da NF-e direto do pedido já está pronta na plataforma, com cancelamento, carta de correção e notas de devolução, e entra em operação junto com o provedor de notas fiscais. Enquanto isso, a plataforma já confere os dados fiscais de cada pedido e mostra a prévia da nota.',
  },
  {
    question: 'Posso importar os produtos que já tenho?',
    answer:
      'Sim. Baixe o modelo de planilha, preencha com seus produtos (inclusive variações e dados fiscais) e importe de uma vez.',
  },
  {
    question: 'Minha equipe pode usar?',
    answer:
      'Sim. Convide as pessoas por link e escolha o que cada uma pode fazer. Cada loja vê apenas os próprios dados.',
  },
]

const NAV_LINKS = [
  { label: 'Recursos', href: '#recursos' },
  { label: 'Como funciona', href: '#como-funciona' },
  { label: 'Canais', href: '#canais' },
  { label: 'Planos', href: '#planos' },
  { label: 'Dúvidas', href: '#duvidas' },
]

/** Cores de destaque sobre o azul-marinho, alternadas entre os cartões. */
const ACCENTS = [
  { icon: 'bg-sky/15 text-sky', ring: 'hover:ring-sky/40' },
  { icon: 'bg-purple-soft/15 text-purple-soft', ring: 'hover:ring-purple-soft/40' },
  { icon: 'bg-mark/15 text-mark', ring: 'hover:ring-mark/40' },
  { icon: 'bg-warning/15 text-warning', ring: 'hover:ring-warning/40' },
]

const STEP_COLORS = ['bg-cta', 'bg-purple', 'bg-brand']

/** Cartão translúcido sobre o fundo azul-marinho. */
const GLASS = 'rounded-xl bg-white/5 ring-1 ring-white/10 backdrop-blur-sm'

/** Caminho de uma venda na plataforma (ilustração do topo). */
const FLOW = [
  { icon: Tag, title: 'Produto', text: 'Cadastrado uma vez, com dados fiscais' },
  { icon: Megaphone, title: 'Anúncio', text: 'Publicado no Mercado Livre' },
  { icon: ShoppingCart, title: 'Pedido', text: 'Importado sozinho' },
  { icon: Package, title: 'Estoque', text: 'Baixado no pagamento' },
  { icon: FileText, title: 'Nota fiscal', text: 'Dados conferidos antes da emissão' },
]

const FLOW_COLORS = [
  'bg-sky/15 text-sky',
  'bg-purple-soft/15 text-purple-soft',
  'bg-mark/15 text-mark',
  'bg-warning/15 text-warning',
  'bg-sky/15 text-sky',
]

/** Endereços em que a página inicial é ela mesma (fechar a caixa não muda o endereço). */
const HOME_PATHS = new Set(['/', '/login'])

/**
 * Tela inicial pública (`/` sem sessão, e `/login`): apresentação da plataforma. O login abre
 * numa caixa pelo botão "Entrar", e já aberto quando a pessoa chegou aqui
 * tentando acessar uma tela que exige login. A mesma caixa mostra o cadastro
 * ("Criar conta", e já aberto em `/cadastro`), "Esqueci minha senha" e, pelos
 * links dos e-mails (`/redefinir-senha#…`,
 * `/confirmar-email#…`, `/convite#…`, `/recuperar-conta#…`), a nova senha,
 * a confirmação do e-mail, o aceite do convite e a recuperação da conta.
 */
export function LandingPage({ panel: initialPanel }: { panel?: AuthPanel }) {
  const location = useLocation()
  const navigate = useNavigate()
  const [panel, setPanel] = useState<AuthPanel>(initialPanel ?? 'login')
  const [loginOpen, setLoginOpen] = useState(
    () => !!initialPanel || !!(location.state as Partial<LoginRequiredState> | null)?.loginRequired,
  )
  const [forgotEmail, setForgotEmail] = useState('')
  const openPanel = (next: AuthPanel) => {
    setPanel(next)
    setLoginOpen(true)
  }
  const openLogin = () => openPanel('login')
  // Cadastro fechado: os botões de cadastro abrem o "Quero conhecer".
  const openRegister = () => openPanel(REGISTRATION_ENABLED ? 'register' : 'contact')
  const onOpenChange = (open: boolean) => {
    setLoginOpen(open)
    // Fechou a caixa aberta por um link: volta para o endereço da página inicial.
    if (!open && !HOME_PATHS.has(location.pathname)) void navigate('/login', { replace: true })
  }

  return (
    <div className="relative min-h-svh overflow-hidden bg-navy text-white">
      <BrandStripe className="fixed inset-x-0 top-0 z-40" />
      <Glow />

      <header className="sticky top-1 z-30 border-b border-white/10 bg-navy/80 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4 sm:px-6">
          <Logo variant="inverted" />
          <nav className="hidden gap-6 text-sm text-white/70 md:flex" aria-label="Seções">
            {NAV_LINKS.map((link) => (
              <a key={link.href} href={link.href} className="hover:text-white">
                {link.label}
              </a>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <Button
              variant="ghost"
              className="text-white hover:bg-white/10 hover:text-white"
              onClick={openLogin}
            >
              Entrar
            </Button>
            <Button className="hidden sm:inline-flex" onClick={openRegister}>
              {SIGNUP_CTA}
            </Button>
          </div>
        </div>
      </header>

      <main className="relative">
        <Hero onLogin={openLogin} onRegister={openRegister} />
        <Pains />
        <About />
        <Features />
        <HowItWorks />
        <Channels />
        <Pricing onRegister={openRegister} />
        <Faq />
        <CallToAction onRegister={openRegister} />
      </main>

      <Footer />

      <Dialog open={loginOpen} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[calc(100svh-2rem)] overflow-y-auto bg-navy text-foreground shadow-2xl shadow-black/40 ring-1 ring-white/15 sm:max-w-md">
          <DialogTitle className="sr-only">{PANEL_TEXT[panel].title}</DialogTitle>
          <DialogDescription className="sr-only">{PANEL_TEXT[panel].description}</DialogDescription>
          <div className="p-2 sm:p-4">
            {panel === 'login' && (
              <LoginPage
                onForgotPassword={(email) => {
                  setForgotEmail(email)
                  setPanel('forgot')
                }}
                onRegister={() => setPanel(REGISTRATION_ENABLED ? 'register' : 'contact')}
              />
            )}
            {panel === 'register' && <RegisterPage onLogin={() => setPanel('login')} />}
            {panel === 'forgot' && (
              <ForgotPasswordPanel initialEmail={forgotEmail} onBack={() => setPanel('login')} />
            )}
            {panel === 'reset' && <ResetPasswordPage />}
            {panel === 'confirm' && <ConfirmEmailPage />}
            {panel === 'invite' && <AcceptInvitationPage />}
            {panel === 'recover' && <RecoverAccountPage />}
            {panel === 'contact' && <ContactPanel onClose={() => onOpenChange(false)} />}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

/** Manchas de luz (azul, roxo e verde) ao fundo da página. */
function Glow() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <div className="absolute -top-40 -right-32 size-[36rem] rounded-full bg-brand/50 blur-3xl" />
      <div className="absolute top-[28rem] -left-40 size-[32rem] rounded-full bg-purple/30 blur-3xl" />
      <div className="absolute top-[70rem] -right-40 size-[30rem] rounded-full bg-cta/25 blur-3xl" />
      <div className="absolute top-[120rem] -left-32 size-[32rem] rounded-full bg-brand/40 blur-3xl" />
      <div className="absolute top-[170rem] -right-32 size-[30rem] rounded-full bg-purple/25 blur-3xl" />
    </div>
  )
}

function Hero({ onLogin, onRegister }: { onLogin: () => void; onRegister: () => void }) {
  return (
    <section className="border-b border-white/10">
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-14 sm:px-6 lg:grid-cols-[1fr_22rem] lg:py-24">
        <div className="space-y-6">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white/90 ring-1 ring-white/20">
            <Plug className="size-3.5 text-mark" aria-hidden />
            Gestão de vendas multicanal
          </span>
          <h1 className="max-w-xl text-4xl leading-tight font-semibold tracking-tight text-balance sm:text-5xl">
            Venda em vários canais.{' '}
            <span className="bg-linear-to-r from-sky via-purple-soft to-mark bg-clip-text text-transparent">
              Gerencie tudo em um só lugar.
            </span>
          </h1>
          <p className="max-w-xl text-lg text-white/75">
            Cadastre seus produtos uma vez, publique nos marketplaces e acompanhe pedidos, estoque e
            notas fiscais sem pular de um painel para outro.
          </p>
          <ul className="grid max-w-xl gap-3 sm:grid-cols-2">
            {[
              'Pedidos do Mercado Livre e da Nuvemshop importados sozinhos',
              'Estoque baixado a cada venda',
              'Anúncios criados a partir do produto',
              'Dados fiscais conferidos antes da nota',
            ].map((item) => (
              <li key={item} className="flex gap-2.5 text-sm text-white/90">
                <CircleCheck className="mt-0.5 size-4 shrink-0 text-mark" aria-hidden />
                {item}
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-3 pt-2">
            <Button size="lg" className="h-11 px-5 text-base" onClick={onRegister}>
              {SIGNUP_CTA}
              <ArrowRight />
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="h-11 border-white/30 bg-white/5 px-5 text-base text-white hover:bg-white/15 hover:text-white"
              onClick={onLogin}
            >
              Já tenho conta
            </Button>
          </div>
          <p className="flex items-start gap-2 text-sm text-white/80">
            <Gift className="mt-0.5 size-4 shrink-0 text-mark" aria-hidden />
            <span>
              {TRIAL_TEXT}
              {!REGISTRATION_ENABLED && ' Deixe seu contato para ser avisado.'}
            </span>
          </p>
        </div>

        <SaleFlow />
      </div>
    </section>
  )
}

/** Ilustração: o caminho de uma venda, do produto à nota. */
function SaleFlow() {
  return (
    <div className={cn(GLASS, 'p-6 shadow-2xl shadow-black/30')} aria-label="Caminho de uma venda">
      <p className="text-xs font-semibold tracking-wide text-white/60 uppercase">
        Do produto à nota fiscal
      </p>
      <ol className="mt-5 space-y-0">
        {FLOW.map(({ icon: Icon, title, text }, i) => (
          <li key={title} className="relative flex gap-4 pb-5 last:pb-0">
            {i < FLOW.length - 1 && (
              <span
                aria-hidden
                className="absolute top-10 bottom-0 left-5 w-px bg-linear-to-b from-white/30 to-white/5"
              />
            )}
            <span
              className={cn(
                'relative flex size-10 shrink-0 items-center justify-center rounded-xl',
                FLOW_COLORS[i % FLOW_COLORS.length],
              )}
            >
              <Icon className="size-5" aria-hidden />
            </span>
            <div className="pt-0.5">
              <p className="font-medium">{title}</p>
              <p className="text-sm text-white/65">{text}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  )
}

function SectionHeading({
  eyebrow,
  title,
  description,
  eyebrowClass = 'text-mark',
}: {
  /** Rótulo pequeno acima do título (opcional). */
  eyebrow?: string
  title: string
  description?: string
  eyebrowClass?: string
}) {
  return (
    <div className="mx-auto max-w-2xl space-y-3 text-center">
      {eyebrow && (
        <p className={cn('text-sm font-semibold tracking-wide uppercase', eyebrowClass)}>
          {eyebrow}
        </p>
      )}
      <h2 className="text-3xl font-semibold tracking-tight text-balance">{title}</h2>
      {description && <p className="text-white/70">{description}</p>}
    </div>
  )
}

function Pains() {
  return (
    <section className="border-b border-white/10">
      <div className="mx-auto max-w-6xl space-y-10 px-4 py-16 sm:px-6">
        <SectionHeading title="Vender em vários canais não precisa ser tão trabalhoso" />
        <div className="grid gap-4 sm:grid-cols-2">
          {PAINS.map(({ question, answer }) => (
            <div key={question} className={cn(GLASS, 'flex gap-4 p-5')}>
              <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-warning/15 text-warning">
                <CircleHelp className="size-4" aria-hidden />
              </span>
              <div>
                <p className="font-medium">{question}</p>
                <p className="mt-1 text-sm text-white/70">{answer}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function About() {
  return (
    <section className="border-b border-white/10">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:items-center">
        <div className="space-y-4">
          <p className="text-sm font-semibold tracking-wide text-purple-soft uppercase">
            O que fazemos
          </p>
          <h2 className="text-3xl font-semibold tracking-tight text-balance">
            A {APP_NAME} liga a sua loja aos marketplaces.
          </h2>
          <p className="text-white/70">
            Quem vende em mais de um canal perde tempo copiando produtos, conferindo estoque e
            digitando dados de nota. A plataforma faz essa ponte: o produto é cadastrado uma vez, os
            anúncios saem dele e cada venda atualiza o estoque e prepara a nota fiscal.
          </p>
          <p className="text-white/70">
            Feita para pequenas e médias lojas, com tudo em português e as regras fiscais
            brasileiras.
          </p>
        </div>
        <dl className="grid gap-4 sm:grid-cols-2">
          {[
            {
              icon: Boxes,
              title: 'Um cadastro',
              text: 'Produto, foto e dado fiscal em um lugar só.',
            },
            {
              icon: Plug,
              title: 'Canais conectados',
              text: 'Pedidos e anúncios sem copiar e colar.',
            },
            {
              icon: Package,
              title: 'Estoque confiável',
              text: 'Cada venda baixa o saldo na hora.',
            },
            {
              icon: ShieldCheck,
              title: 'Dados protegidos',
              text: 'Acesso por usuário e dados separados por loja.',
            },
          ].map(({ icon: Icon, title, text }, i) => (
            <div key={title} className={cn(GLASS, 'p-5')}>
              <span
                className={cn(
                  'flex size-9 items-center justify-center rounded-lg',
                  ACCENTS[i % ACCENTS.length].icon,
                )}
              >
                <Icon className="size-5" aria-hidden />
              </span>
              <dt className="mt-3 font-medium">{title}</dt>
              <dd className="mt-1 text-sm text-white/70">{text}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}

function Features() {
  return (
    <section id="recursos" className="scroll-mt-20 border-b border-white/10">
      <div className="mx-auto max-w-6xl space-y-12 px-4 py-16 sm:px-6">
        <SectionHeading
          eyebrow="Recursos"
          eyebrowClass="text-sky"
          title="Tudo o que a sua operação de vendas precisa"
          description="Do cadastro do produto à nota fiscal, cada etapa conversa com a seguinte."
        />
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, description, points }, i) => {
            const accent = ACCENTS[i % ACCENTS.length]
            return (
              <article
                key={title}
                className={cn(GLASS, 'flex flex-col p-6 transition-shadow', accent.ring)}
              >
                <span
                  className={cn('flex size-10 items-center justify-center rounded-lg', accent.icon)}
                >
                  <Icon className="size-5" aria-hidden />
                </span>
                <h3 className="mt-4 font-semibold">{title}</h3>
                <p className="mt-1 text-sm text-white/70">{description}</p>
                <ul className="mt-4 space-y-2 border-t border-white/10 pt-4">
                  {points.map((point) => (
                    <li key={point} className="flex gap-2 text-sm text-white/90">
                      <CircleCheck className="mt-0.5 size-4 shrink-0 text-mark" aria-hidden />
                      {point}
                    </li>
                  ))}
                </ul>
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}

function HowItWorks() {
  return (
    <section id="como-funciona" className="scroll-mt-20 border-b border-white/10">
      <div className="mx-auto max-w-6xl space-y-12 px-4 py-16 sm:px-6">
        <SectionHeading
          eyebrow="Como funciona"
          eyebrowClass="text-purple-soft"
          title="Comece a vender em três passos"
        />
        <ol className="grid gap-6 md:grid-cols-3">
          {STEPS.map((step, i) => (
            <li key={step.title} className={cn(GLASS, 'p-6')}>
              <span
                className={cn(
                  'flex size-9 items-center justify-center rounded-full text-sm font-semibold text-white',
                  STEP_COLORS[i % STEP_COLORS.length],
                )}
              >
                {i + 1}
              </span>
              <h3 className="mt-4 font-semibold">{step.title}</h3>
              <p className="mt-1 text-sm text-white/70">{step.description}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

function Channels() {
  return (
    <section id="canais" className="scroll-mt-20 border-b border-white/10">
      <div className="mx-auto max-w-6xl space-y-12 px-4 py-16 sm:px-6">
        <SectionHeading
          eyebrow="Canais e serviços"
          title="Conectados hoje e chegando em breve"
          description="Mercado Livre, Nuvemshop e Bling já conectados. Novos canais a cada etapa."
        />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CHANNELS.map(({ name, description, icon: Icon, available }) => (
            <div key={name} className={cn(GLASS, 'p-5', available && 'bg-mark/10 ring-mark/40')}>
              <div className="flex items-center justify-between gap-2">
                <Icon
                  className={cn('size-5', available ? 'text-mark' : 'text-white/60')}
                  aria-hidden
                />
                <span
                  className={cn(
                    'rounded-full px-2 py-0.5 text-xs font-medium',
                    available ? 'bg-mark/20 text-mark' : 'bg-warning/15 text-warning',
                  )}
                >
                  {available ? 'Disponível' : 'Em breve'}
                </span>
              </div>
              <h3 className="mt-3 font-medium">{name}</h3>
              <p className="mt-1 text-sm text-white/70">{description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

/** Chamada do teste grátis (com o cadastro fechado, avisa que vale quando abrir). */
const TRIAL_TEXT = REGISTRATION_ENABLED
  ? `Teste grátis por ${TRIAL_DAYS} dias no plano ${TRIAL_PLAN_NAME}, sem cartão.`
  : `${TRIAL_DAYS} dias grátis no plano ${TRIAL_PLAN_NAME}, sem cartão, quando o cadastro abrir.`

/** Itens de cada plano na página inicial: o que o plano não oferece fica por último. */
function planPoints(p: PlanDefinition): Array<{ text: string; included: boolean }> {
  const { limits } = p
  const n = (v: number) => v.toLocaleString('pt-BR')
  const points = [
    { text: PLAN_SALES_CHANNELS, included: true },
    { text: `${n(limits.orders)} pedidos por mês`, included: true },
    { text: `${n(limits.invoices)} NF-e inclusas por mês`, included: true },
    {
      text:
        limits.accountsPerChannel === null
          ? 'Contas ilimitadas por canal'
          : `${limits.accountsPerChannel} ${limits.accountsPerChannel === 1 ? 'conta' : 'contas'} por canal`,
      included: true,
    },
    { text: `${limits.users} usuários`, included: true },
    { text: `${bytesLabel(limits.storageBytes)} para fotos e anexos`, included: true },
    { text: 'Integração com o Bling', included: limits.bling },
    { text: `Suporte: ${p.support}`, included: true },
    { text: 'Treinamento para emissão de notas e configuração', included: true },
    { text: 'Personalização sob medida (menus, telas e recursos)', included: limits.customization },
  ]
  // sort estável: mantém a ordem dentro dos incluídos e dos não incluídos.
  return points.sort((a, b) => Number(b.included) - Number(a.included))
}

function Pricing({ onRegister }: { onRegister: () => void }) {
  const [cycleId, setCycleId] = useState<BillingCycle>('mensal')
  const cycle = CYCLE_CATALOG.find((c) => c.id === cycleId) ?? CYCLE_CATALOG[0]
  return (
    <section id="planos" className="scroll-mt-20 border-b border-white/10">
      <div className="mx-auto max-w-6xl space-y-10 px-4 py-16 sm:px-6">
        <SectionHeading
          eyebrow="Planos"
          eyebrowClass="text-purple-soft"
          title="Um plano para cada tamanho de loja"
          description={`Todos com catálogo, estoque, anúncios, pedidos, nota fiscal, financeiro e mensagens. ${TRIAL_TEXT}`}
        />
        <div className="flex justify-center">
          <CycleSelector
            cycles={CYCLE_CATALOG}
            value={cycle.id}
            onChange={setCycleId}
            variant="landing"
          />
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {PLAN_CATALOG.map((p) => {
            const { monthly, total } = cyclePrice(p, cycle)
            const featured = p.id === TRIAL_PLAN_ID
            return (
              <div
                key={p.id}
                className={cn(GLASS, 'flex flex-col p-6', featured && 'bg-white/10 ring-mark/40')}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-lg font-semibold">{p.name}</h3>
                  {featured && (
                    <span className="flex items-center gap-1 rounded-full bg-mark/20 px-2 py-0.5 text-xs font-medium text-mark">
                      <Gift className="size-3.5" aria-hidden />
                      {TRIAL_DAYS} dias grátis
                    </span>
                  )}
                </div>
                <p className="mt-4 flex items-baseline gap-2">
                  <span className="text-3xl font-semibold tracking-tight">
                    {formatMoney(monthly)}
                  </span>
                  <span className="text-sm text-white/70">por mês</span>
                </p>
                <p className="mt-1 min-h-5 text-sm text-white/60">
                  {cycle.months > 1 ? (
                    <>
                      <span className="line-through">{formatMoney(p.monthlyPrice)}</span>{' '}
                      {formatMoney(total)} {cyclePeriodText(cycle)}
                    </>
                  ) : (
                    'Cobrança mensal'
                  )}
                </p>
                <ul className="mt-6 flex-1 space-y-2 text-sm">
                  {planPoints(p).map((point) => (
                    <li
                      key={point.text}
                      className={cn('flex items-start gap-2', !point.included && 'text-white/45')}
                    >
                      {point.included ? (
                        <CircleCheck className="mt-0.5 size-4 shrink-0 text-mark" aria-hidden />
                      ) : (
                        <Minus className="mt-0.5 size-4 shrink-0" aria-hidden />
                      )}
                      <span>
                        {!point.included && <span className="sr-only">Não inclui: </span>}
                        {point.text}
                      </span>
                    </li>
                  ))}
                </ul>
                <Button
                  className={cn('mt-6', !featured && 'bg-white/10 text-white hover:bg-white/20')}
                  onClick={onRegister}
                >
                  {REGISTRATION_ENABLED ? 'Começar teste grátis' : 'Quero conhecer'}
                </Button>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

function Faq() {
  return (
    <section id="duvidas" className="scroll-mt-20 border-b border-white/10">
      <div className="mx-auto max-w-3xl space-y-10 px-4 py-16 sm:px-6">
        <SectionHeading
          eyebrow="Dúvidas frequentes"
          eyebrowClass="text-sky"
          title="Perguntas comuns"
        />
        <div className={cn(GLASS, 'divide-y divide-white/10')}>
          {FAQ.map(({ question, answer }) => (
            <details
              key={question}
              className="group px-5 py-4 [&_summary::-webkit-details-marker]:hidden"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
                {question}
                <ChevronDown
                  className="size-4 shrink-0 text-white/60 transition-transform group-open:rotate-180"
                  aria-hidden
                />
              </summary>
              <p className="mt-2 text-sm text-white/70">{answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}

function CallToAction({ onRegister }: { onRegister: () => void }) {
  return (
    <section>
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="flex flex-col items-start gap-6 rounded-2xl bg-linear-to-r from-brand via-purple to-cta p-8 shadow-2xl shadow-black/30 sm:p-10 md:flex-row md:items-center md:justify-between">
          <div className="space-y-2">
            <h2 className="text-2xl font-semibold tracking-tight">
              Pronto para organizar suas vendas?
            </h2>
            <p className="text-white/85">
              {REGISTRATION_ENABLED
                ? 'Crie a conta da sua loja e conecte seus canais hoje mesmo.'
                : 'Deixe seu contato e mostramos a plataforma funcionando com a sua loja.'}
            </p>
          </div>
          <Button size="lg" className="bg-white text-navy hover:bg-white/90" onClick={onRegister}>
            {SIGNUP_CTA}
            <ArrowRight />
          </Button>
        </div>
      </div>
    </section>
  )
}

function Footer() {
  return (
    <footer className="relative border-t border-white/10">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-white/60 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <Logo variant="inverted" />
        <nav className="flex gap-4">
          <Link to="/termos" className="hover:text-white">
            Termos de uso
          </Link>
          <Link to="/privacidade" className="hover:text-white">
            Política de privacidade
          </Link>
        </nav>
        <p>
          © {new Date().getFullYear()} {APP_NAME}. Todos os direitos reservados.
        </p>
      </div>
    </footer>
  )
}
