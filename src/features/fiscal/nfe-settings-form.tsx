import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CircleAlert, Info, LoaderCircle, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { UnsavedChangesGuard } from '@/components/unsaved-changes-guard'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { ApiError } from '@/lib/api'
import { useCan } from '@/features/auth/permissions'
import { companyApi, type CompanyProfile, type TaxRegime } from '@/features/company/company-api'
import { CSOSN_LABELS, saleCfops, type Csosn } from '@/features/catalog/product-form'
import {
  buildFiscalInput,
  MAX_ADDITIONAL_INFO,
  MAX_OPERATION_NATURE,
  toFiscalDraft,
  type FiscalDraft,
  type FiscalErrors,
} from './nfe-settings'

/** Mesma chave da tela Dados da empresa: os padrões vêm junto com a empresa. */
const companyKey = ['company'] as const

/** Regimes cuja nota a plataforma já sabe montar. */
const NFE_REGIMES: TaxRegime[] = ['simples_nacional', 'mei']

/**
 * Padrões da NF-e de venda: o ponto de partida para montar a nota de cada
 * pedido (a prévia do pedido mostra o que vale para ele).
 */
export function NfeSettingsForm() {
  const query = useQuery({
    queryKey: companyKey,
    queryFn: ({ signal }) => companyApi.get(signal),
  })

  if (query.isError) {
    return (
      <Alert variant="destructive">
        <TriangleAlert />
        <AlertDescription>
          {query.error instanceof ApiError
            ? query.error.message
            : 'Não foi possível carregar os padrões da nota.'}
        </AlertDescription>
      </Alert>
    )
  }
  if (!query.data) return <Skeleton className="h-96 w-full" />
  // key: recomeça o formulário com os dados salvos.
  return <SettingsForm key={JSON.stringify(query.data.fiscal)} company={query.data} />
}

type ProductDefaultText = 'cfopInState' | 'cfopOutOfState' | 'ibsCbsCst' | 'ibsCbsClassTrib'

/** Sugestões de CFOP de venda no campo (o vendedor pode digitar outro). */
function CfopOptions({ id, scope }: { id: string; scope: 'in_state' | 'out_of_state' }) {
  return (
    <datalist id={id}>
      {saleCfops(scope).map((c) => (
        <option key={c.code} value={c.code}>
          {c.label}
        </option>
      ))}
    </datalist>
  )
}

function SettingsForm({ company }: { company: CompanyProfile }) {
  const queryClient = useQueryClient()
  const canEdit = useCan('company.edit')
  const [initial] = useState(() => toFiscalDraft(company.fiscal))
  const [draft, setDraft] = useState(initial)
  const [errors, setErrors] = useState<FiscalErrors>({})
  const [rootError, setRootError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial)

  const set = <K extends keyof FiscalDraft>(field: K, v: FiscalDraft[K]) =>
    setDraft((d) => ({ ...d, [field]: v }))

  async function save() {
    const found: FiscalErrors = {}
    const fiscal = buildFiscalInput(draft, found)
    setErrors(found)
    setRootError(null)
    if (Object.keys(found).length > 0) return
    setSaving(true)
    try {
      const saved = await companyApi.update({ fiscal })
      queryClient.setQueryData(companyKey, saved)
      // A prévia dos pedidos usa estes padrões.
      void queryClient.invalidateQueries({ queryKey: ['nfe-preview'] })
      toast.success('Padrões da nota salvos')
    } catch (err) {
      setRootError(err instanceof ApiError ? err.message : 'Não foi possível salvar.')
    } finally {
      setSaving(false)
    }
  }

  const field = (
    name: 'series' | 'nextNumber' | 'operationNature' | ProductDefaultText,
    label: string,
    props: {
      maxLength: number
      description?: string
      numeric?: boolean
      className?: string
      list?: string
    },
  ) => (
    <Field data-invalid={!!errors[name]} className={props.className}>
      <FieldLabel htmlFor={`nfe-${name}`}>{label}</FieldLabel>
      <Input
        id={`nfe-${name}`}
        autoComplete="off"
        inputMode={props.numeric ? 'numeric' : undefined}
        maxLength={props.maxLength}
        list={props.list}
        value={draft[name]}
        aria-invalid={!!errors[name]}
        onChange={(e) => set(name, e.target.value)}
      />
      {props.description && !errors[name] && (
        <FieldDescription>{props.description}</FieldDescription>
      )}
      <FieldError>{errors[name]}</FieldError>
    </Field>
  )

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        void save()
      }}
      className="space-y-6"
    >
      <UnsavedChangesGuard when={dirty && !saving} />
      {!canEdit && (
        <Alert>
          <Info />
          <AlertDescription>
            Você não tem permissão para alterar os padrões da nota. Peça ao proprietário ou a um
            administrador.
          </AlertDescription>
        </Alert>
      )}
      {company.taxRegime && !NFE_REGIMES.includes(company.taxRegime) && (
        <Alert>
          <Info />
          <AlertDescription>
            Por enquanto a nota só é preparada para empresas do Simples Nacional ou MEI.
          </AlertDescription>
        </Alert>
      )}
      {rootError && (
        <Alert variant="destructive">
          <CircleAlert />
          <AlertDescription>{rootError}</AlertDescription>
        </Alert>
      )}

      <fieldset disabled={!canEdit} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Numeração</CardTitle>
            <CardDescription>Cada nota emitida usa o próximo número da série.</CardDescription>
          </CardHeader>
          <CardContent>
            <FieldGroup className="grid gap-4 sm:grid-cols-2">
              {field('series', 'Série', {
                maxLength: 3,
                numeric: true,
                description: 'De 0 a 999. Quem está começando costuma usar a série 1.',
              })}
              {field('nextNumber', 'Próximo número', {
                maxLength: 9,
                numeric: true,
                description:
                  company.nfeLastNumber === null
                    ? 'Se já emitia notas em outro sistema, continue a numeração de lá.'
                    : `A última nota da série ${company.fiscal.series} foi a ${company.nfeLastNumber}: o próximo número não pode ser menor que ${company.nfeLastNumber + 1}.`,
              })}
            </FieldGroup>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Padrão fiscal dos produtos</CardTitle>
            <CardDescription>
              Vale para o produto que deixou CFOP e CSOSN (ou o IBS/CBS) em branco nos{' '}
              <Link to="/produtos" className="text-primary hover:underline">
                Dados fiscais do produto
              </Link>
              . Produto com ICMS por substituição tributária ou outra tributação precisa dos
              próprios códigos. Confirme com o contador.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <FieldGroup className="grid gap-4 sm:grid-cols-3">
              {field('cfopInState', 'CFOP para o mesmo estado', {
                maxLength: 5,
                numeric: true,
                list: 'nfe-cfop-in-state',
              })}
              {field('cfopOutOfState', 'CFOP para outro estado', {
                maxLength: 5,
                numeric: true,
                list: 'nfe-cfop-out-of-state',
              })}
              <Field data-invalid={!!errors.csosn}>
                <FieldLabel htmlFor="nfe-csosn">CSOSN</FieldLabel>
                <Select value={draft.csosn} onValueChange={(v) => set('csosn', v as Csosn)}>
                  <SelectTrigger id="nfe-csosn" className="w-full min-w-0">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(CSOSN_LABELS) as Csosn[]).map((c) => (
                      <SelectItem key={c} value={c}>
                        {CSOSN_LABELS[c]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FieldError>{errors.csosn}</FieldError>
              </Field>
            </FieldGroup>
            <CfopOptions id="nfe-cfop-in-state" scope="in_state" />
            <CfopOptions id="nfe-cfop-out-of-state" scope="out_of_state" />
            <FieldGroup className="grid gap-4 sm:grid-cols-3">
              {field('ibsCbsCst', 'CST do IBS/CBS', { maxLength: 3, numeric: true })}
              {field('ibsCbsClassTrib', 'Classificação tributária (cClassTrib)', {
                maxLength: 7,
                numeric: true,
                className: 'sm:col-span-2',
                description: 'Venda comum com tributação integral: CST 000 e classificação 000001.',
              })}
            </FieldGroup>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Texto da nota</CardTitle>
            <CardDescription>Valem para a nota inteira.</CardDescription>
          </CardHeader>
          <CardContent>
            <FieldGroup className="grid gap-4 sm:grid-cols-2">
              {field('operationNature', 'Natureza da operação', {
                maxLength: MAX_OPERATION_NATURE + 20,
                className: 'sm:col-span-2',
              })}
              <Field data-invalid={!!errors.additionalInfo} className="sm:col-span-2">
                <FieldLabel htmlFor="nfe-additionalInfo">Informações complementares</FieldLabel>
                <Textarea
                  id="nfe-additionalInfo"
                  rows={3}
                  maxLength={MAX_ADDITIONAL_INFO}
                  value={draft.additionalInfo}
                  aria-invalid={!!errors.additionalInfo}
                  onChange={(e) => set('additionalInfo', e.target.value)}
                />
                {!errors.additionalInfo && (
                  <FieldDescription>
                    Texto impresso nas notas. Ex.: &quot;Documento emitido por ME ou EPP optante
                    pelo Simples Nacional.&quot; (o contador diz o texto certo).
                  </FieldDescription>
                )}
                <FieldError>{errors.additionalInfo}</FieldError>
              </Field>
            </FieldGroup>
          </CardContent>
        </Card>
      </fieldset>

      <p className="text-sm text-muted-foreground">
        Os dados do emitente (razão social, CNPJ, inscrição estadual, endereço) ficam em{' '}
        <Link to="/empresa" className="text-primary hover:underline">
          Dados da empresa
        </Link>
        .
      </p>

      {canEdit && (
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={!dirty || saving}
            onClick={() => {
              setDraft(initial)
              setErrors({})
              setRootError(null)
            }}
          >
            Descartar
          </Button>
          <Button type="submit" disabled={!dirty || saving}>
            {saving && <LoaderCircle className="animate-spin" />}
            Salvar padrões da nota
          </Button>
        </div>
      )}
    </form>
  )
}
