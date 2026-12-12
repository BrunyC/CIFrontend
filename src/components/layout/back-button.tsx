import { ArrowLeft } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { canGoBack } from './history'

/** Para onde ir quando a tela foi aberta direto (link colado, aba nova). */
export interface BackFallback {
  to: string
  label: string
}

/**
 * Volta para a tela anterior do app (como o botão do navegador). Na primeira
 * tela aberta, sem para onde voltar dentro do app, mostra o `fallback` (ex.:
 * "← Produtos") ou some.
 */
export function BackButton({
  className,
  fallback,
}: {
  className?: string
  fallback?: BackFallback
}) {
  const navigate = useNavigate()
  // Relê o histórico a cada troca de tela.
  useLocation()
  if (!canGoBack(window.history.state)) {
    if (!fallback) return null
    return (
      <Link
        to={fallback.to}
        className={cn(
          'inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground',
          className,
        )}
      >
        <ArrowLeft className="size-4" />
        {fallback.label}
      </Link>
    )
  }
  return (
    <Button
      variant="ghost"
      size="sm"
      className={cn('-ml-2 h-auto px-2 py-1 text-muted-foreground', className)}
      onClick={() => void navigate(-1)}
      aria-label="Voltar para a tela anterior"
    >
      <ArrowLeft />
      Voltar
    </Button>
  )
}
