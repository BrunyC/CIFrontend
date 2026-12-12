import { RefreshCw, TriangleAlert } from 'lucide-react'
import { useEffect, useState } from 'react'
import { isRouteErrorResponse, Link, useRouteError } from 'react-router'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { NotFoundPage } from '@/pages/not-found-page'
import { errorDetails, isChunkLoadError, reloadOnceForNewVersion } from './route-errors'

/**
 * Tela de erro das rotas: no lugar da tela que quebrou (dentro do painel, o
 * menu continua) ou na página inteira (fora do painel). Versão nova do app
 * publicada: recarrega sozinha uma vez.
 */
export function RouteError({ fullScreen = false }: { fullScreen?: boolean }) {
  const error = useRouteError()
  const chunk = isChunkLoadError(error)
  const [reloading, setReloading] = useState(() => chunk && reloadOnceForNewVersion())

  useEffect(() => {
    // Erro inesperado: registra no console para quem estiver investigando.
    if (!chunk) console.error(error)
  }, [chunk, error])

  if (isRouteErrorResponse(error) && error.status === 404) return <NotFoundPage />
  if (reloading) return null

  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center justify-center gap-4 p-6 text-center',
        fullScreen ? 'min-h-svh' : 'min-h-[60svh]',
      )}
    >
      <TriangleAlert className="size-10 text-amber-500" aria-hidden />
      <h1 className="text-2xl font-semibold tracking-tight">
        {chunk ? 'Saiu uma versão nova do sistema' : 'Algo deu errado nesta tela'}
      </h1>
      <p className="max-w-md text-muted-foreground">
        {chunk
          ? 'Recarregue a página para usar a versão atualizada. Nada do que já foi salvo se perde.'
          : 'Um erro inesperado impediu a tela de abrir. Tente de novo; se continuar, volte ao painel e avise o suporte.'}
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button
          onClick={() => {
            setReloading(true)
            window.location.reload()
          }}
        >
          <RefreshCw />
          {chunk ? 'Recarregar' : 'Tentar de novo'}
        </Button>
        <Button variant="outline" asChild>
          <Link to="/" reloadDocument>
            Voltar ao painel
          </Link>
        </Button>
      </div>
      {import.meta.env.DEV && !chunk && (
        <details className="w-full max-w-2xl text-left">
          <summary className="cursor-pointer text-sm text-muted-foreground">
            Detalhes (só em desenvolvimento)
          </summary>
          <pre className="mt-2 max-h-64 overflow-auto rounded-md bg-muted p-3 text-xs whitespace-pre-wrap">
            {errorDetails(error)}
          </pre>
        </details>
      )}
    </div>
  )
}
