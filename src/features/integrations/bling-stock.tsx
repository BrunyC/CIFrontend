import { CircleCheck, LoaderCircle, TriangleAlert, Warehouse } from 'lucide-react'
import type { BlingStockSync } from './integrations-api'
import { useBlingStockSync } from './use-integrations'

/**
 * Saldo enviado ao Bling. Vai sozinho junto com os produtos: a cada mudança
 * no estoque da plataforma o Bling recebe o disponível.
 */
export function BlingStock({ companyId }: { companyId: string }) {
  const stock = useBlingStockSync(companyId)
  if (stock.isPending) return null
  if (stock.isError) {
    return <p className="text-xs text-destructive">Não foi possível carregar o envio do estoque.</p>
  }

  const data = stock.data
  // SKU fora do Bling já aparece nas pendências dos produtos.
  const problems = data.problems.filter((p) => p.status !== 'skipped')
  const { pending, synced, error } = data.counts
  return (
    <div className="space-y-1">
      <p className="flex items-center gap-1.5 text-muted-foreground">
        {pending > 0 ? (
          <LoaderCircle className="size-4 shrink-0 animate-spin text-info" aria-hidden />
        ) : error > 0 ? (
          <TriangleAlert className="size-4 shrink-0 text-warning-foreground" aria-hidden />
        ) : synced > 0 ? (
          <CircleCheck className="size-4 shrink-0 text-success" aria-hidden />
        ) : (
          <Warehouse className="size-4 shrink-0" aria-hidden />
        )}
        <span>{stockText(data)}</span>
      </p>
      {problems.length > 0 && (
        <details className="rounded-md border px-3 py-2 text-xs">
          <summary className="cursor-pointer text-warning-foreground">
            {problems.length === 1
              ? 'Ver 1 SKU com saldo pendente'
              : `Ver os ${problems.length} SKUs com saldo pendente`}
          </summary>
          <ul className="mt-2 space-y-1">
            {problems.map((p) => (
              <li key={p.variantId}>
                <span className="font-medium">{p.sku}</span>
                {p.productName && <span className="text-muted-foreground"> ({p.productName})</span>}
                <span className="text-muted-foreground">
                  {' — '}
                  {p.status === 'retrying' ? `tentando de novo: ${p.message}` : p.message}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  )
}

function stockText(data: BlingStockSync): string {
  const { pending, synced, error } = data.counts
  const where = data.deposit ? ` no depósito "${data.deposit.name}"` : ''
  if (pending > 0) {
    return `Enviando o saldo de ${pending} ${pending === 1 ? 'SKU' : 'SKUs'} ao Bling${where}.`
  }
  if (synced === 0 && error === 0) {
    return 'Estoque: o saldo vai ao Bling assim que os produtos estiverem lá.'
  }
  const parts = [`saldo de ${synced} ${synced === 1 ? 'SKU' : 'SKUs'} em dia no Bling${where}`]
  if (error > 0) parts.push(`${error} com erro`)
  return `Estoque: ${parts.join(' · ')}. Mudanças no estoque vão sozinhas.`
}
