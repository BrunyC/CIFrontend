import { Download, LoaderCircle } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { ApiError } from '@/lib/api'
import { useCan } from '@/features/auth/permissions'
import { downloadBase64 } from '@/features/shipping/shipping'
import { defaultExportMonth, exportMonths } from './fiscal-export'
import { nfeApi } from './nfe-api'

/** Pacote com os XML do mês para mandar ao contador. */
export function FiscalExportTab() {
  const canExport = useCan('invoices.issue')
  const months = useMemo(() => exportMonths(new Date()), [])
  const [month, setMonth] = useState(() => defaultExportMonth(new Date()))
  const [downloading, setDownloading] = useState(false)

  async function download() {
    setDownloading(true)
    try {
      const file = await nfeApi.exportXml(month)
      downloadBase64({
        filename: file.fileName,
        contentType: file.contentType,
        base64: file.base64,
      })
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        toast.info('Nenhum documento fiscal neste mês.')
      } else {
        toast.error(err instanceof ApiError ? err.message : 'Não foi possível exportar.')
      }
    } finally {
      setDownloading(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>XML para o contador</CardTitle>
        <CardDescription>
          Um arquivo ZIP com os XML do mês: notas de venda e de devolução autorizadas,
          cancelamentos, cartas de correção e inutilizações, separados por pasta, e uma planilha com
          o resumo (resumo.csv).
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Field>
          <FieldLabel htmlFor="fiscal-export-month">Mês</FieldLabel>
          <div className="flex flex-wrap items-center gap-2">
            <Select value={month} onValueChange={setMonth}>
              <SelectTrigger id="fiscal-export-month" className="w-full sm:w-72">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {months.map((m) => (
                  <SelectItem key={m.value} value={m.value}>
                    {m.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button onClick={() => void download()} disabled={!canExport || downloading}>
              {downloading ? (
                <LoaderCircle className="animate-spin" aria-hidden />
              ) : (
                <Download aria-hidden />
              )}
              {downloading ? 'Preparando…' : 'Baixar ZIP'}
            </Button>
          </div>
          <FieldDescription>
            Cada documento entra no mês do próprio evento (horário de Brasília): uma nota autorizada
            em um mês e cancelada no seguinte aparece nos dois.
          </FieldDescription>
        </Field>
        {!canExport && (
          <Alert>
            <AlertDescription>
              Para exportar, peça ao dono ou a um administrador a permissão "Emitir notas fiscais".
            </AlertDescription>
          </Alert>
        )}
      </CardContent>
    </Card>
  )
}
