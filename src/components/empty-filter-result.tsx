import { FilterX } from 'lucide-react'
import { Button } from '@/components/ui/button'

/**
 * Linha vazia de uma tabela filtrada. Fica dentro da tabela para que os
 * cabeçalhos (com ordenação e filtros) continuem à mão para desfazer o filtro.
 */
export function EmptyFilterResult({
  message,
  onClear,
}: {
  message: string
  /** Sem função, o botão "Limpar filtros" não aparece. */
  onClear?: () => void
}) {
  return (
    <div className="flex flex-col items-center gap-3 py-10 text-center text-muted-foreground">
      <p>{message}</p>
      {onClear && (
        <Button variant="outline" size="sm" onClick={onClear}>
          <FilterX />
          Limpar filtros
        </Button>
      )}
    </div>
  )
}
