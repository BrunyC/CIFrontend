import { LoaderCircle } from 'lucide-react'
import { useEffect, useEffectEvent, useRef } from 'react'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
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
import { BRAZIL_STATES, formatZipCode } from '@/lib/brazil'
import { ApiError } from '@/lib/api'
import { CnpjLookupButton } from './cnpj-lookup-button'
import {
  applyCnpjCompany,
  MAX_ADDRESS_FIELD,
  type AddressDraft,
  type RecipientDraft,
  type RecipientErrors,
  type Taxpayer,
} from './recipient'
import type { PostalCodeAddress } from './orders-api'
import { usePostalCode } from './use-orders'

const TAXPAYER_OPTIONS: ReadonlyArray<[Taxpayer, string]> = [
  ['none', 'Não contribuinte (consumidor)'],
  ['contributor', 'Contribuinte (tem IE)'],
  ['exempt', 'Contribuinte isento de IE'],
]

const CORREIOS_SEARCH = 'https://buscacepinter.correios.com.br/app/endereco/index.php'

interface Props {
  value: RecipientDraft
  onChange: (value: RecipientDraft) => void
  errors: RecipientErrors
  /** Prefixo dos ids (o formulário e o diálogo podem coexistir). */
  idPrefix: string
}

/** Cliente, endereço de entrega (com busca pelo CEP) e de faturamento. */
export function RecipientFields({ value, onChange, errors, idPrefix }: Props) {
  const id = (name: string) => `${idPrefix}-${name}`
  const customer = (field: keyof RecipientDraft['customer'], text: string) =>
    onChange({ ...value, customer: { ...value.customer, [field]: text } })
  const contributor = value.customer.taxpayer === 'contributor'

  return (
    <div className="space-y-6">
      <FieldGroup className="grid gap-4 sm:grid-cols-2">
        <Field data-invalid={!!errors['customer.name']} className="sm:col-span-2">
          <FieldLabel htmlFor={id('name')}>Nome</FieldLabel>
          <Input
            id={id('name')}
            autoComplete="off"
            maxLength={120}
            value={value.customer.name}
            aria-invalid={!!errors['customer.name']}
            onChange={(e) => customer('name', e.target.value)}
          />
          <FieldError>{errors['customer.name']}</FieldError>
        </Field>
        <Field data-invalid={!!errors['customer.document']}>
          <FieldLabel htmlFor={id('document')}>CPF ou CNPJ (opcional)</FieldLabel>
          <div className="flex gap-2">
            <Input
              id={id('document')}
              autoComplete="off"
              maxLength={20}
              value={value.customer.document}
              aria-invalid={!!errors['customer.document']}
              onChange={(e) => customer('document', e.target.value)}
            />
            <CnpjLookupButton
              document={value.customer.document}
              onFound={(company) => onChange(applyCnpjCompany(value, company))}
            />
          </div>
          <FieldError>{errors['customer.document']}</FieldError>
        </Field>
        <Field>
          <FieldLabel htmlFor={id('phone')}>Telefone (opcional)</FieldLabel>
          <Input
            id={id('phone')}
            type="tel"
            autoComplete="off"
            maxLength={30}
            value={value.customer.phone}
            onChange={(e) => customer('phone', e.target.value)}
          />
        </Field>
        <Field data-invalid={!!errors['customer.email']} className="sm:col-span-2">
          <FieldLabel htmlFor={id('email')}>E-mail (opcional)</FieldLabel>
          <Input
            id={id('email')}
            type="email"
            autoComplete="off"
            maxLength={200}
            value={value.customer.email}
            aria-invalid={!!errors['customer.email']}
            onChange={(e) => customer('email', e.target.value)}
          />
          <FieldError>{errors['customer.email']}</FieldError>
        </Field>
        <Field>
          <FieldLabel htmlFor={id('taxpayer')}>Contribuinte do ICMS</FieldLabel>
          <Select value={value.customer.taxpayer} onValueChange={(v) => customer('taxpayer', v)}>
            <SelectTrigger id={id('taxpayer')} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TAXPAYER_OPTIONS.map(([option, label]) => (
                <SelectItem key={option} value={option}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldDescription>
            Para empresa com inscrição estadual, escolha Contribuinte.
          </FieldDescription>
        </Field>
        {contributor && (
          <Field data-invalid={!!errors['customer.stateRegistration']}>
            <FieldLabel htmlFor={id('stateRegistration')}>Inscrição estadual</FieldLabel>
            <Input
              id={id('stateRegistration')}
              autoComplete="off"
              inputMode="numeric"
              maxLength={20}
              value={value.customer.stateRegistration}
              aria-invalid={!!errors['customer.stateRegistration']}
              onChange={(e) => customer('stateRegistration', e.target.value)}
            />
            <FieldError>{errors['customer.stateRegistration']}</FieldError>
          </Field>
        )}
      </FieldGroup>

      <FieldSet>
        <FieldLegend variant="label">Endereço de entrega (opcional)</FieldLegend>
        <FieldDescription>
          Necessário para a nota fiscal de venda com entrega. Digite o CEP para preencher o resto.
        </FieldDescription>
        <AddressFields
          value={value.shipping}
          onChange={(shipping) => onChange({ ...value, shipping })}
          errors={errors}
          prefix="shipping"
          idPrefix={id('shipping')}
        />
      </FieldSet>

      <Field orientation="horizontal">
        <Checkbox
          id={id('billing-different')}
          checked={value.billingDifferent}
          onCheckedChange={(checked) => onChange({ ...value, billingDifferent: checked === true })}
        />
        <FieldLabel htmlFor={id('billing-different')} className="font-normal">
          Endereço de faturamento (da nota) diferente do de entrega
        </FieldLabel>
      </Field>
      {value.billingDifferent && (
        <FieldSet>
          <FieldLegend variant="label">Endereço de faturamento</FieldLegend>
          <AddressFields
            value={value.billing}
            onChange={(billing) => onChange({ ...value, billing })}
            errors={errors}
            prefix="billing"
            idPrefix={id('billing')}
          />
        </FieldSet>
      )}
    </div>
  )
}

interface AddressProps {
  value: AddressDraft
  onChange: (value: AddressDraft) => void
  errors: RecipientErrors
  /** Prefixo das chaves de erro (`shipping`, `billing`). */
  prefix: string
  idPrefix: string
}

export function AddressFields({ value, onChange, errors, prefix, idPrefix }: AddressProps) {
  const id = (name: string) => `${idPrefix}-${name}`
  const error = (field: keyof AddressDraft) => errors[`${prefix}.${field}`]
  const zip = value.zipCode.replace(/\D/g, '')
  const lookup = usePostalCode(zip)
  const numberRef = useRef<HTMLInputElement>(null)
  const streetRef = useRef<HTMLInputElement>(null)
  /**
   * Campo que recebe o foco depois do preenchimento pelo CEP. O foco só muda
   * depois que a tela já mostra o endereço: mudar antes dispara o onBlur do
   * CEP com o endereço antigo, que apagava o que o CEP preencheu.
   */
  const focusNext = useRef<HTMLInputElement | null>(null)
  useEffect(() => {
    const target = focusNext.current
    if (!target) return
    focusNext.current = null
    target.focus()
  }, [value])

  // Preenche com o endereço do CEP quando o vendedor digita um CEP novo. Ao
  // abrir um endereço salvo, o CEP dele já conta como aplicado.
  const appliedFor = useRef(zip.length === 8 ? zip : '')
  const fill = useEffectEvent((found: PostalCodeAddress) => {
    onChange({
      ...value,
      zipCode: formatZipCode(found.zipCode),
      // CEP geral de cidade pequena não tem rua: mantém o que foi digitado.
      street: found.street || value.street,
      district: found.district || value.district,
      city: found.city,
      state: found.state,
      cityCode: found.cityCode ?? '',
    })
    // Próximo campo a preencher (focado depois que o endereço aparece).
    focusNext.current = (found.street ? numberRef : streetRef).current
  })
  useEffect(() => {
    const found = lookup.data
    if (!found || found.zipCode !== zip || appliedFor.current === zip) return
    appliedFor.current = zip
    fill(found)
  }, [lookup.data, zip])

  const set = (field: keyof AddressDraft, text: string) => {
    const next = { ...value, [field]: text }
    // Cidade trocada à mão: o código IBGE do CEP deixa de valer.
    if (field === 'city' || field === 'state') next.cityCode = ''
    onChange(next)
  }

  const text = (field: keyof AddressDraft, label: string, className: string, extra = {}) => (
    <Field data-invalid={!!error(field)} className={className}>
      <FieldLabel htmlFor={id(field)}>{label}</FieldLabel>
      <Input
        id={id(field)}
        autoComplete="off"
        maxLength={MAX_ADDRESS_FIELD}
        value={value[field]}
        aria-invalid={!!error(field)}
        onChange={(e) => set(field, e.target.value)}
        {...extra}
      />
      <FieldError>{error(field)}</FieldError>
    </Field>
  )

  return (
    <FieldGroup className="grid gap-4 sm:grid-cols-6">
      <Field data-invalid={!!error('zipCode')} className="sm:col-span-2">
        <FieldLabel htmlFor={id('zipCode')}>CEP</FieldLabel>
        <div className="relative">
          <Input
            id={id('zipCode')}
            inputMode="numeric"
            autoComplete="off"
            maxLength={9}
            placeholder="00000-000"
            value={value.zipCode}
            aria-invalid={!!error('zipCode')}
            onChange={(e) => set('zipCode', e.target.value)}
            onBlur={() => set('zipCode', formatZipCode(value.zipCode))}
            className="pr-8"
          />
          {lookup.isFetching && (
            <LoaderCircle className="absolute top-1/2 right-2.5 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />
          )}
        </div>
        <FieldError>{error('zipCode')}</FieldError>
      </Field>
      <div className="flex items-end pb-2 text-sm sm:col-span-4">
        <ZipStatus zip={zip} lookup={lookup} />
      </div>
      {text('street', 'Rua', 'sm:col-span-4', { ref: streetRef })}
      {text('number', 'Número', 'sm:col-span-2', { ref: numberRef, placeholder: 'Ou S/N' })}
      {text('complement', 'Complemento (opcional)', 'sm:col-span-3', {
        placeholder: 'Apto, bloco, sala',
      })}
      {text('district', 'Bairro', 'sm:col-span-3')}
      {text('city', 'Cidade', 'sm:col-span-4')}
      <Field data-invalid={!!error('state')} className="sm:col-span-2">
        <FieldLabel htmlFor={id('state')}>UF</FieldLabel>
        <Select value={value.state || undefined} onValueChange={(v) => set('state', v)}>
          <SelectTrigger id={id('state')} className="w-full" aria-invalid={!!error('state')}>
            <SelectValue placeholder="UF" />
          </SelectTrigger>
          <SelectContent>
            {BRAZIL_STATES.map((uf) => (
              <SelectItem key={uf} value={uf}>
                {uf}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <FieldError>{error('state')}</FieldError>
      </Field>
    </FieldGroup>
  )
}

function ZipStatus({ zip, lookup }: { zip: string; lookup: ReturnType<typeof usePostalCode> }) {
  const correios = (
    <a
      href={CORREIOS_SEARCH}
      target="_blank"
      rel="noreferrer"
      className="underline underline-offset-4 hover:text-foreground"
    >
      Não sei o CEP
    </a>
  )
  if (zip.length !== 8 || lookup.isFetching) {
    return <span className="text-muted-foreground">{correios}</span>
  }
  if (lookup.data === null) {
    return (
      <span className="text-destructive">
        CEP não encontrado: confira o número ou preencha o endereço.
      </span>
    )
  }
  if (lookup.isError) {
    const message =
      lookup.error instanceof ApiError && lookup.error.status === 400
        ? lookup.error.message
        : 'Busca pelo CEP indisponível agora: preencha o endereço.'
    return <span className="text-muted-foreground">{message}</span>
  }
  return <span className="text-muted-foreground">{correios}</span>
}
