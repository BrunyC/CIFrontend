import { ChevronLeft, ChevronRight, Maximize2, Minimize2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { setListExpanded, useListExpanded } from '@/components/list-expanded'
import { Button } from '@/components/ui/button'

/**
 * Rodapé das listas: total, botão de expandir a tabela (telas largas) e
 * paginação.
 */
export function ListFooter({
  summary,
  page,
  totalPages,
  onPageChange,
}: {
  /** Ex.: "37 pedidos". */
  summary: ReactNode
  page: number
  totalPages: number
  onPageChange: (page: number) => void
}) {
  const expanded = useListExpanded()
  return (
    <div className="flex items-center justify-between gap-4 text-sm text-muted-foreground">
      <div className="flex items-center gap-3">
        <span>{summary}</span>
        <Button
          variant="ghost"
          size="sm"
          className="hidden text-muted-foreground lg:inline-flex"
          onClick={() => setListExpanded(!expanded)}
          title={
            expanded
              ? 'A tabela volta a caber na tela e rola por dentro'
              : 'Mostra a tabela inteira; a página rola'
          }
        >
          {expanded ? <Minimize2 /> : <Maximize2 />}
          {expanded ? 'Recolher tabela' : 'Expandir tabela'}
        </Button>
      </div>
      {totalPages > 1 && (
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon-sm"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            aria-label="Página anterior"
          >
            <ChevronLeft />
          </Button>
          <span>
            Página {page} de {totalPages}
          </span>
          <Button
            variant="outline"
            size="icon-sm"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            aria-label="Próxima página"
          >
            <ChevronRight />
          </Button>
        </div>
      )}
    </div>
  )
}
