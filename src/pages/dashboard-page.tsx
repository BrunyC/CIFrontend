import { Building2, CircleCheck, Plug, Store } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useAuth } from '@/features/auth/use-auth'
import { cn } from '@/lib/utils'

interface OnboardingStep {
  title: string
  description: string
  icon: typeof Store
  done?: boolean
}

const STEPS: OnboardingStep[] = [
  {
    title: 'Criar sua conta',
    description: 'Sua loja já está cadastrada na plataforma.',
    icon: CircleCheck,
    done: true,
  },
  {
    title: 'Conectar o Mercado Livre',
    description: 'Importe pedidos e sincronize o estoque dos seus anúncios.',
    icon: Store,
  },
  {
    title: 'Conectar a Shopee',
    description: 'Centralize os pedidos da Shopee junto com os demais canais.',
    icon: Store,
  },
  {
    title: 'Conectar seu ERP',
    description: 'Mantenha produtos, estoque e notas fiscais em dia.',
    icon: Building2,
  },
]

export function DashboardPage() {
  const { me } = useAuth()
  const firstName = me?.user.name.split(' ')[0] ?? ''

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Olá, {firstName}!</h1>
        <p className="text-muted-foreground">
          Vamos configurar a {me?.tenant.name} para vender em todos os canais.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Primeiros passos</CardTitle>
          <CardDescription>
            Conecte seus canais de venda para ver pedidos, estoque e caixa em um só lugar.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ol className="divide-y">
            {STEPS.map(({ title, description, icon: Icon, done }) => (
              <li key={title} className="flex items-center gap-4 py-4 first:pt-0 last:pb-0">
                <span
                  className={cn(
                    'flex size-10 shrink-0 items-center justify-center rounded-full',
                    done ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground',
                  )}
                >
                  <Icon className="size-5" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{title}</p>
                  <p className="text-sm text-muted-foreground">{description}</p>
                </div>
                {done ? (
                  <span className="text-sm font-medium text-primary">Concluído</span>
                ) : (
                  <Button variant="outline" size="sm" disabled>
                    <Plug />
                    Em breve
                  </Button>
                )}
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>
    </div>
  )
}
