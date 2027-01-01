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
import { CnpjLookupButton } from '@/features/orders/cnpj-lookup-button'
import type { RecipientErrors } from '@/features/orders/recipient'
import {
  applyCnpjToCompany,
  buildCompanyInput,
  formatPhone,
  MAX_LEGAL_NAME,
  toCompanyDraft,
  type CompanyDraft,
} from './company'
import { AccountDataSection } from './account-data-section'
import { companyApi, TAX_REGIME_LABELS, type CompanyProfile, type TaxRegime } from './company-api'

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
        description="Nome da loja e dados cadastrais, usados como emitente na nota fiscal."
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
        <>
          {/* key: recomeça o formulário com os dados salvos. */}
          <CompanyForm key={JSON.stringify(query.data)} company={query.data} />
          <AccountDataSection companyName={query.data.name} />
        </>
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
                <div className="flex gap-2">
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
                  <CnpjLookupButton
                    document={draft.document}
                    disabled={!canEdit}
                    onFound={(found) => setDraft((d) => applyCnpjToCompany(d, found))}
                  />
                </div>
                {!errors.document && (
                  <FieldDescription>
                    Com o CNPJ, &quot;Buscar CNPJ&quot; preenche os dados da Receita Federal.
                  </FieldDescription>
                )}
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
