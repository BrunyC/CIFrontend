import { ArrowLeft } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { canGoBack } from './history'

/**
 * Volta para a tela anterior do app (como o botão do navegador). Some na
 * primeira tela aberta, quando não há para onde voltar dentro do app.
 */
export function BackButton({ className }: { className?: string }) {
  const navigate = useNavigate()
  // Relê o histórico a cada troca de tela.
  useLocation()
  if (!canGoBack(window.history.state)) return null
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
