import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCan } from '@/features/auth/permissions'
import { CircleAlert, Info, LoaderCircle, TriangleAlert } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/page-header'
import { UnsavedChangesGuard } from '@/components/unsaved-changes-guard'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSet,
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { ApiError } from '@/lib/api'
import { formatDocument, cleanDocument } from '@/lib/brazil'
import { useAuth } from '@/features/auth/use-auth'
import { AddressFields } from '@/features/orders/recipient-fields'
import type { RecipientErrors } from '@/features/orders/recipient'
import { Textarea } from '@/components/ui/textarea'
import {
  buildCompanyInput,
  formatPhone,
  MAX_ADDITIONAL_INFO,
  MAX_LEGAL_NAME,
  MAX_OPERATION_NATURE,
  toCompanyDraft,
  type CompanyDraft,
  type FiscalDraft,
} from './company'
import {
  companyApi,
  CSOSN_LABELS,
  TAX_REGIME_LABELS,
  type CompanyProfile,
  type Csosn,
  type TaxRegime,
} from './company-api'

const companyKey = ['company'] as const
const NO_REGIME = 'nenhum'

/** Nome da loja e dados cadastrais da empresa (usados na nota fiscal). */
export function CompanyPage() {
  const query = useQuery({
    queryKey: companyKey,
    queryFn: ({ signal }) => companyApi.get(signal),
  })

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader
        title="Dados da empresa"
        description="Nome da loja e dados cadastrais. A nota fiscal vai usar estes dados quando a emissão for ligada."
      />
      {query.isError ? (
        <Alert variant="destructive">
          <TriangleAlert />
          <AlertDescription>
            {query.error instanceof ApiError
              ? query.error.message
              : 'Não foi possível carregar os dados da empresa.'}
          </AlertDescription>
        </Alert>
      ) : !query.data ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-40 w-full" />
          ))}
        </div>
      ) : (
        // key: recomeça o formulário com os dados salvos.
        <CompanyForm key={JSON.stringify(query.data)} company={query.data} />
      )}
    </div>
  )
}

function CompanyForm({ company }: { company: CompanyProfile }) {
  const { me, updateMe } = useAuth()
  const queryClient = useQueryClient()
  const canEdit = useCan('company.edit')
  const [initial] = useState(() => toCompanyDraft(company))
  const [draft, setDraft] = useState(initial)
  const [errors, setErrors] = useState<RecipientErrors>({})
  const [rootError, setRootError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial)

  const set = <K extends keyof CompanyDraft>(field: K, value: CompanyDraft[K]) =>
    setDraft((d) => ({ ...d, [field]: value }))

  async function save() {
    const found: RecipientErrors = {}
    const input = buildCompanyInput(draft, found)
    setErrors(found)
    setRootError(null)
    if (Object.keys(found).length > 0) return
    setSaving(true)
    try {
      const saved = await companyApi.update(input)
      if (me && saved.name !== me.tenant.name) {
        updateMe({ ...me, tenant: { ...me.tenant, name: saved.name } })
      }
      queryClient.setQueryData(companyKey, saved)
      toast.success('Dados da empresa salvos')
    } catch (err) {
      setRootError(err instanceof ApiError ? err.message : 'Não foi possível salvar.')
    } finally {
      setSaving(false)
    }
  }

  const textField = (
    field: 'name' | 'legalName' | 'stateRegistration' | 'email',
    label: string,
    props: { maxLength: number; description?: ReactNode; type?: string; placeholder?: string },
  ) => (
    <Field data-invalid={!!errors[field]}>
      <FieldLabel htmlFor={`company-${field}`}>{label}</FieldLabel>
      <Input
        id={`company-${field}`}
        type={props.type}
        autoComplete="off"
        maxLength={props.maxLength}
        placeholder={props.placeholder}
        value={draft[field]}
        aria-invalid={!!errors[field]}
        onChange={(e) => set(field, e.target.value)}
      />
      {props.description && !errors[field] && (
        <FieldDescription>{props.description}</FieldDescription>
      )}
      <FieldError>{errors[field]}</FieldError>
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
            Você não tem permissão para alterar os dados da empresa. Peça ao proprietário ou a um
            administrador.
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
            <CardTitle>Loja</CardTitle>
            <CardDescription>Nome que aparece no sistema.</CardDescription>
          </CardHeader>
          <CardContent>{textField('name', 'Nome da loja', { maxLength: 120 })}</CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Dados cadastrais</CardTitle>
            <CardDescription>
              Identificam a empresa na nota fiscal. Pessoa física pode usar o CPF.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <FieldGroup className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                {textField('legalName', 'Razão social (ou nome completo)', {
                  maxLength: MAX_LEGAL_NAME + 20,
                  description: `Até ${MAX_LEGAL_NAME} caracteres, como na nota fiscal.`,
                })}
              </div>
              <Field data-invalid={!!errors.document}>
                <FieldLabel htmlFor="company-document">CNPJ ou CPF</FieldLabel>
                <Input
                  id="company-document"
                  autoComplete="off"
                  maxLength={20}
                  value={draft.document}
                  aria-invalid={!!errors.document}
                  onChange={(e) => set('document', e.target.value)}
                  onBlur={() => {
                    const clean = cleanDocument(draft.document)
                    if (clean) set('document', formatDocument(clean))
                  }}
                />
                <FieldError>{errors.document}</FieldError>
              </Field>
              {textField('stateRegistration', 'Inscrição estadual', {
                maxLength: 20,
                placeholder: 'Números ou ISENTO',
              })}
              <Field className="sm:col-span-2">
                <FieldLabel htmlFor="company-taxRegime">Regime tributário</FieldLabel>
                <Select
                  value={draft.taxRegime || NO_REGIME}
                  onValueChange={(v) => set('taxRegime', v === NO_REGIME ? '' : (v as TaxRegime))}
                  disabled={!canEdit}
                >
                  <SelectTrigger id="company-taxRegime" className="w-full sm:w-72">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NO_REGIME}>Não informado</SelectItem>
                    {(Object.keys(TAX_REGIME_LABELS) as TaxRegime[]).map((r) => (
                      <SelectItem key={r} value={r}>
                        {TAX_REGIME_LABELS[r]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </FieldGroup>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Contato</CardTitle>
          </CardHeader>
          <CardContent>
            <FieldGroup className="grid gap-4 sm:grid-cols-2">
              <Field data-invalid={!!errors.phone}>
                <FieldLabel htmlFor="company-phone">Telefone</FieldLabel>
                <Input
                  id="company-phone"
                  type="tel"
                  autoComplete="off"
                  maxLength={20}
                  placeholder="(11) 98765-4321"
                  value={draft.phone}
                  aria-invalid={!!errors.phone}
                  onChange={(e) => set('phone', e.target.value)}
                  onBlur={() => set('phone', formatPhone(draft.phone))}
                />
                <FieldError>{errors.phone}</FieldError>
              </Field>
              {textField('email', 'E-mail da empresa', { maxLength: 254, type: 'email' })}
            </FieldGroup>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Endereço</CardTitle>
            <CardDescription>Digite o CEP para preencher o resto.</CardDescription>
          </CardHeader>
          <CardContent>
            <FieldSet>
              <AddressFields
                value={draft.address}
                onChange={(address) => set('address', address)}
                errors={errors}
                prefix="address"
                idPrefix="company-address"
              />
            </FieldSet>
          </CardContent>
        </Card>

        <FiscalCard
          value={draft.fiscal}
          onChange={(fiscal) => set('fiscal', fiscal)}
          errors={errors}
          canEdit={canEdit}
          taxRegime={draft.taxRegime}
        />
      </fieldset>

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
            Salvar dados da empresa
          </Button>
        </div>
      )}
    </form>
  )
}

/** Regimes cuja nota a plataforma já sabe montar. */
const NFE_REGIMES: Array<TaxRegime | ''> = ['simples_nacional', 'mei']

/**
 * Regra fiscal: série, numeração e códigos que vão em toda NF-e de venda.
 * Só Simples Nacional e MEI (ICMS pelo CSOSN).
 */
function FiscalCard({
  value,
  onChange,
  errors,
  canEdit,
  taxRegime,
}: {
  value: FiscalDraft
  onChange: (value: FiscalDraft) => void
  errors: RecipientErrors
  canEdit: boolean
  taxRegime: TaxRegime | ''
}) {
  const set = <K extends keyof FiscalDraft>(field: K, v: FiscalDraft[K]) =>
    onChange({ ...value, [field]: v })
  const error = (field: keyof FiscalDraft) => errors[`fiscal.${field}`]

  const field = (
    name: 'series' | 'nextNumber' | 'operationNature' | 'cfopInState' | 'cfopOutOfState',
    label: string,
    props: { maxLength: number; description?: string; numeric?: boolean; className?: string },
  ) => (
    <Field data-invalid={!!error(name)} className={props.className}>
      <FieldLabel htmlFor={`company-fiscal-${name}`}>{label}</FieldLabel>
      <Input
        id={`company-fiscal-${name}`}
        autoComplete="off"
        inputMode={props.numeric ? 'numeric' : undefined}
        maxLength={props.maxLength}
        value={value[name]}
        aria-invalid={!!error(name)}
        onChange={(e) => set(name, e.target.value)}
      />
      {props.description && !error(name) && (
        <FieldDescription>{props.description}</FieldDescription>
      )}
      <FieldError>{error(name)}</FieldError>
    </Field>
  )

  return (
    <Card>
      <CardHeader>
        <CardTitle>Nota fiscal</CardTitle>
        <CardDescription>
          O que vai em toda NF-e de venda. Os códigos já vêm com o padrão da venda comum de
          mercadoria no Simples Nacional; confirme com o seu contador antes da primeira emissão.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {taxRegime && !NFE_REGIMES.includes(taxRegime) && (
          <Alert>
            <Info />
            <AlertDescription>
              Por enquanto a nota só é preparada para empresas do Simples Nacional ou MEI.
            </AlertDescription>
          </Alert>
        )}
        <FieldGroup className="grid gap-4 sm:grid-cols-2">
          {field('series', 'Série', {
            maxLength: 3,
            numeric: true,
            description: 'De 0 a 999. Quem está começando costuma usar a série 1.',
          })}
          {field('nextNumber', 'Próximo número', {
            maxLength: 9,
            numeric: true,
            description: 'Se já emitia notas em outro sistema, continue a numeração de lá.',
          })}
          {field('operationNature', 'Natureza da operação', {
            maxLength: MAX_OPERATION_NATURE + 20,
            className: 'sm:col-span-2',
          })}
          {field('cfopInState', 'CFOP para o mesmo estado', {
            maxLength: 5,
            numeric: true,
            description: 'Cliente no estado da empresa (padrão 5102).',
          })}
          {field('cfopOutOfState', 'CFOP para outro estado', {
            maxLength: 5,
            numeric: true,
            description: 'Cliente em outro estado (padrão 6102).',
          })}
          <Field className="sm:col-span-2">
            <FieldLabel htmlFor="company-fiscal-csosn">CSOSN (situação do ICMS)</FieldLabel>
            <Select
              value={value.csosn}
              onValueChange={(v) => set('csosn', v as Csosn)}
              disabled={!canEdit}
            >
              <SelectTrigger id="company-fiscal-csosn" className="w-full">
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
          </Field>
          <Field data-invalid={!!error('additionalInfo')} className="sm:col-span-2">
            <FieldLabel htmlFor="company-fiscal-additionalInfo">
              Informações complementares
            </FieldLabel>
            <Textarea
              id="company-fiscal-additionalInfo"
              rows={3}
              maxLength={MAX_ADDITIONAL_INFO}
              value={value.additionalInfo}
              aria-invalid={!!error('additionalInfo')}
              onChange={(e) => set('additionalInfo', e.target.value)}
            />
            {!error('additionalInfo') && (
              <FieldDescription>
                Impressas em toda nota. Ex.: &quot;Documento emitido por ME ou EPP optante pelo
                Simples Nacional.&quot; (o contador diz o texto certo).
              </FieldDescription>
            )}
            <FieldError>{error('additionalInfo')}</FieldError>
          </Field>
        </FieldGroup>
      </CardContent>
    </Card>
  )
}
