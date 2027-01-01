import { LoaderCircle, Search } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ApiError } from '@/lib/api'
import { cleanDocument, isValidCnpj } from '@/lib/brazil'
import { ordersApi, type CnpjCompany } from './orders-api'

interface Props {
  /** Documento como está no campo (só aparece com um CNPJ válido). */
  document: string
  onFound: (company: CnpjCompany) => void
  disabled?: boolean
}

/**
 * Busca os dados públicos do CNPJ na Receita Federal e entrega para o
 * formulário preencher. Avisa quando o CNPJ não está ativo.
 */
export function CnpjLookupButton({ document, onFound, disabled }: Props) {
  const [loading, setLoading] = useState(false)
  const cnpj = cleanDocument(document)
  if (cnpj.length !== 14 || !isValidCnpj(cnpj)) return null

  async function lookup() {
    setLoading(true)
    try {
      const company = await ordersApi.lookupCnpj(cnpj)
      onFound(company)
      if (company.active) toast.success('Dados do CNPJ preenchidos: confira antes de salvar')
      else toast.warning(`Preenchido, mas a situação do CNPJ na Receita é: ${company.status}`)
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível consultar o CNPJ.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      className="shrink-0"
      disabled={disabled || loading}
      onClick={() => void lookup()}
    >
      {loading ? <LoaderCircle className="animate-spin" /> : <Search />}
      Buscar CNPJ
    </Button>
  )
}
