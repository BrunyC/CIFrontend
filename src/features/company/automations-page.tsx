import { useQueryClient } from '@tanstack/react-query'
import { CircleAlert, LoaderCircle } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { PageHeader } from '@/components/page-header'
import { UnsavedChangesGuard } from '@/components/unsaved-changes-guard'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { ApiError } from '@/lib/api'
import { formatPhone } from './company'
import { useCan } from '@/features/auth/permissions'
import { COST_UPDATE_LABELS, COST_UPDATES } from '@/features/purchases/purchase-entry'
import {
  buildAutomationsInput,
  DIGEST_HOURS,
  hourLabel,
  toAutomationsDraft,
  type AutomationsDraft,
  type AutomationsErrors,
} from './automations'
import { companyApi, type CompanyProfile } from './company-api'
import { useCompanyProfile } from './use-company'

const companyKey = ['company'] as const

/** Configurações > Automações: o que a plataforma faz sozinha, ligado pela empresa. */
export function AutomationsPage() {
  const company = useCompanyProfile()
  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        title="Automações"
        description="Escolha o que a plataforma faz sozinha por você. Tudo começa desligado, menos os padrões de compras e o aviso de estoque."
      />
      {company.isPending ? (
        <Skeleton className="h-96 w-full" />
      ) : company.isError ? (
        <Alert variant="destructive">
          <CircleAlert />
          <AlertDescription>Não foi possível carregar as automações.</AlertDescription>
        </Alert>
      ) : (
        <AutomationsForm company={company.data} />
      )}
    </div>
  )
}

function Toggle({
  id,
  label,
  description,
  checked,
  disabled,
  onChange,
}: {
  id: string
  label: string
  description: React.ReactNode
  checked: boolean
  disabled?: boolean
  onChange: (on: boolean) => void
}) {
  return (
    <Field orientation="horizontal">
      <Switch id={id} checked={checked} disabled={disabled} onCheckedChange={onChange} />
      <div className="grid gap-1">
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        <FieldDescription>{description}</FieldDescription>
      </div>
    </Field>
  )
}

function AutomationsForm({ company }: { company: CompanyProfile }) {
  const queryClient = useQueryClient()
  const canEdit = useCan('company.edit')
  const [initial] = useState(() => toAutomationsDraft(company.automations))
  const [draft, setDraft] = useState(initial)
  const [errors, setErrors] = useState<AutomationsErrors>({})
  const [rootError, setRootError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial)
  const disabled = !canEdit || saving

  const set = <K extends keyof AutomationsDraft>(field: K, v: AutomationsDraft[K]) =>
    setDraft((d) => ({ ...d, [field]: v }))

  async function save() {
    const found: AutomationsErrors = {}
    const automations = buildAutomationsInput(draft, found)
    setErrors(found)
    setRootError(null)
    if (!automations) return
    setSaving(true)
    try {
      const saved = await companyApi.update({ automations })
      queryClient.setQueryData(companyKey, saved)
      toast.success('Automações salvas')
    } catch (err) {
      setRootError(err instanceof ApiError ? err.message : 'Não foi possível salvar.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <UnsavedChangesGuard when={dirty && !saving} />
      {!canEdit && (
        <Alert>
          <CircleAlert />
          <AlertDescription>
            Só quem pode alterar os dados da empresa muda as automações.
          </AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Compras e estoque</CardTitle>
          <CardDescription>
            Padrões da entrada pela nota do fornecedor (dá para trocar em cada entrada) e o aviso de
            estoque acabando.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <Field>
            <FieldLabel htmlFor="auto-cost">Custo dos produtos na compra</FieldLabel>
            <Select
              value={draft.costUpdate}
              disabled={disabled}
              onValueChange={(v) => set('costUpdate', v as AutomationsDraft['costUpdate'])}
            >
              <SelectTrigger id="auto-cost" className="w-full min-w-0 sm:w-96">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {COST_UPDATES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {COST_UPDATE_LABELS[c]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldDescription>
              O custo soma frete, IPI e substituição tributária da nota.
            </FieldDescription>
          </Field>
          <Toggle
            id="auto-payables"
            label="Lançar as parcelas da nota em contas a pagar"
            description="Usa as duplicatas do XML; sem duplicata, uma conta com o total vencendo na data da nota."
            checked={draft.createPayables}
            disabled={disabled}
            onChange={(on) => set('createPayables', on)}
          />
          <Field data-invalid={!!errors.alertDays} className="sm:max-w-md">
            <FieldLabel htmlFor="auto-alert-days">Avisar estoque acabando com (dias)</FieldLabel>
            <Input
              id="auto-alert-days"
              inputMode="numeric"
              maxLength={2}
              value={draft.alertDays}
              disabled={disabled}
              aria-invalid={!!errors.alertDays}
              onChange={(e) => set('alertDays', e.target.value)}
            />
            {errors.alertDays ? (
              <FieldError>{errors.alertDays}</FieldError>
            ) : (
              <FieldDescription>
                Pelo ritmo de vendas dos últimos 30 dias. Aparece na Visão geral e no Estoque.
              </FieldDescription>
            )}
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Nota fiscal</CardTitle>
          <CardDescription>
            Sem estas opções, a plataforma só avisa na Visão geral e em Nota fiscal.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <Toggle
            id="auto-void"
            label="Inutilizar sozinho os números de NF-e pulados"
            description="Quando faltar 10 dias para o prazo da SEFAZ (dia 10 do mês seguinte), a plataforma pede a inutilização das faixas sem nota."
            checked={draft.autoVoid}
            disabled={disabled}
            onChange={(on) => set('autoVoid', on)}
          />
          <Toggle
            id="auto-cancel"
            label="Cancelar sozinho a NF-e da venda cancelada no canal"
            description="Vale dentro das 24 horas depois da autorização e se o pedido não foi enviado. Depois disso, só com nota de devolução."
            checked={draft.autoCancelInvoice}
            disabled={disabled}
            onChange={(on) => set('autoCancelInvoice', on)}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Contador</CardTitle>
          <CardDescription>
            Os XML do mês (vendas, devoluções, compras, cancelamentos, cartas de correção e
            inutilizações) num ZIP, com um resumo em planilha.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <Field data-invalid={!!errors.accountantEmail} className="sm:w-96">
            <FieldLabel htmlFor="auto-accountant">E-mail do contador</FieldLabel>
            <Input
              id="auto-accountant"
              type="email"
              autoComplete="off"
              maxLength={254}
              value={draft.accountantEmail}
              disabled={disabled}
              aria-invalid={!!errors.accountantEmail}
              onChange={(e) => set('accountantEmail', e.target.value)}
            />
            {errors.accountantEmail && <FieldError>{errors.accountantEmail}</FieldError>}
          </Field>
          <Toggle
            id="auto-monthly-xml"
            label="Mandar os XML do mês anterior todo começo de mês"
            description="No dia 1º, a partir das 7h. Ligando no meio do mês, o mês anterior sai no mesmo dia. Mês grande demais para e-mail: o contador recebe o aviso para pedir o arquivo."
            checked={draft.monthlyXml}
            disabled={disabled}
            onChange={(on) => set('monthlyXml', on)}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Resumo diário</CardTitle>
          <CardDescription>
            Pedidos para enviar, notas rejeitadas, perguntas sem resposta, contas vencendo, estoque
            acabando, certificado perto de vencer e uso do plano. Sem pendência, não sai nada.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <Toggle
            id="auto-digest-email"
            label="Por e-mail"
            description="Para o proprietário e os administradores."
            checked={draft.digestEmail}
            disabled={disabled}
            onChange={(on) => set('digestEmail', on)}
          />
          <Toggle
            id="auto-digest-whatsapp"
            label="Por WhatsApp"
            description={
              company.phone ? (
                `Para o telefone da empresa, ${formatPhone(company.phone)}.`
              ) : (
                <>
                  Cadastre o telefone em <Link to="/empresa">Dados da empresa</Link> para receber.
                </>
              )
            }
            checked={draft.digestWhatsapp}
            disabled={disabled || (!company.phone && !draft.digestWhatsapp)}
            onChange={(on) => set('digestWhatsapp', on)}
          />
          <Field className="sm:w-48">
            <FieldLabel htmlFor="auto-digest-hour">Horário (Brasília)</FieldLabel>
            <Select
              value={String(draft.digestHour)}
              disabled={disabled}
              onValueChange={(v) => set('digestHour', Number(v))}
            >
              <SelectTrigger id="auto-digest-hour" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {DIGEST_HOURS.map((h) => (
                  <SelectItem key={h} value={String(h)}>
                    {hourLabel(h)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        </CardContent>
      </Card>

      {rootError && <p className="text-sm text-destructive">{rootError}</p>}
      {canEdit && (
        <div className="flex justify-end">
          <Button disabled={!dirty || saving} onClick={() => void save()}>
            {saving && <LoaderCircle className="animate-spin" />}
            Salvar
          </Button>
        </div>
      )}
    </div>
  )
}
