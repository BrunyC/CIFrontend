import { LoaderCircle, Search, TriangleAlert } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Controller, useWatch, type UseFormReturn } from 'react-hook-form'
import { Link } from 'react-router'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { useCompanyProfile } from '@/features/company/use-company'
import { DEFAULT_FISCAL, type ProductFiscalDefaults } from '@/features/fiscal/nfe-settings'
import type { CestOption, ClassTribOption, NcmDetail } from './catalog-api'
import {
  CSOSN_LABELS,
  FISCAL_REQUIRED_LABELS,
  formatCest,
  missingFiscalFields,
  formatNcm,
  onlyDigits,
  IBS_CBS_REQUIRED_FROM,
  ORIGINS,
  SUGGESTED_IBS_CBS,
  saleCfops,
  SUGGESTED_ITEM_TAX,
  SUGGESTED_ST_ITEM_TAX,
  type Csosn,
  type FiscalRequiredField,
  type ProductFormValues,
} from './product-form'
import { filterClassTribs, groupClassTribs } from './class-trib'
import { useClassTribs, useNcm, useNcmSearch, useNcmSuggestions } from './use-catalog'

interface Props {
  form: UseFormReturn<ProductFormValues>
}

interface FieldsProps extends Props {
  /** Campo obrigatório para a nota ainda vazio (destacado em vermelho). */
  missing: (field: FiscalRequiredField) => boolean
  /** Padrão fiscal da empresa: vale para o grupo deixado em branco. */
  defaults: ProductFiscalDefaults
}

/** Padrões da nota, onde o padrão fiscal dos produtos é editado. */
const DEFAULTS_PATH = '/nota-fiscal?aba=padroes'

interface SectionProps extends Props {
  /** Avisa e destaca o que falta para emitir (produto já salvo). */
  showMissing?: boolean
  /** Veio do "Corrigir" da tela Nota fiscal: rola até aqui e foca o 1º campo vazio. */
  focusMissing?: boolean
}

/** Âncora do bloco: `/produtos/:id?corrigir=fiscal` abre direto nele. */
export const FISCAL_SECTION_ID = 'dados-fiscais'

/** Valor do Select para "não informada" (o Select não aceita valor vazio). */
const NO_ORIGIN = 'none'

/**
 * NCM (com busca na tabela oficial), origem e CEST (sugerido pelo NCM a
 * partir do Convênio ICMS 142/2018): usados na emissão da nota fiscal.
 */
export function FiscalSection({ form, showMissing = false, focusMissing = false }: SectionProps) {
  const ncm = onlyDigits(useWatch({ control: form.control, name: 'ncm' }) ?? '')
  const cest = onlyDigits(useWatch({ control: form.control, name: 'cest' }) ?? '')
  const productName = useDebouncedValue(
    (useWatch({ control: form.control, name: 'name' }) ?? '').trim(),
  )
  const detail = useNcm(ncm)
  const ncmDetail = /^\d{8}$/.test(ncm) ? detail.data : undefined

  // NCM trocado pelo vendedor: com um CEST só na tabela, preenche; o CEST de
  // outro NCM é limpo. Ao abrir um produto salvo, nada muda sozinho.
  const appliedFor = useRef<string | null>(null)
  useEffect(() => {
    if (!ncmDetail || appliedFor.current === ncmDetail.code) return
    appliedFor.current = ncmDetail.code
    if (!form.getFieldState('ncm').isDirty) return
    const current = onlyDigits(form.getValues('cest'))
    const fits = ncmDetail.cests.some((c) => c.cest === current)
    if (ncmDetail.cests.length === 1 && !fits) {
      form.setValue('cest', formatCest(ncmDetail.cests[0].cest), {
        shouldDirty: true,
        shouldValidate: true,
      })
    } else if (current && !fits) {
      form.setValue('cest', '', { shouldDirty: true, shouldValidate: true })
    }
  }, [ncmDetail, form])

  const required = useWatch({
    control: form.control,
    name: Object.keys(FISCAL_REQUIRED_LABELS) as FiscalRequiredField[],
  })
  const missingList = showMissing
    ? missingFiscalFields(
        Object.fromEntries(
          (Object.keys(FISCAL_REQUIRED_LABELS) as FiscalRequiredField[]).map((k, i) => [
            k,
            required[i],
          ]),
        ) as Record<FiscalRequiredField, string>,
      )
    : []
  const missing = (field: FiscalRequiredField) => missingList.includes(field)
  const company = useCompanyProfile()
  const defaults = company.data?.fiscal.productDefaults ?? DEFAULT_FISCAL.productDefaults

  // Uma vez, ao abrir pelo "Corrigir": o bloco no topo e o cursor no que falta.
  const card = useRef<HTMLDivElement>(null)
  const firstMissing = useRef(missingList[0])
  useEffect(() => {
    if (!focusMissing) return
    card.current?.scrollIntoView({ block: 'start' })
    const field = firstMissing.current
    if (field) document.getElementById(field)?.focus({ preventScroll: true })
  }, [focusMissing])

  function pickNcm(code: string) {
    form.setValue('ncm', formatNcm(code), { shouldDirty: true, shouldValidate: true })
  }

  return (
    <Card id={FISCAL_SECTION_ID} ref={card} className="scroll-mt-24">
      <CardHeader>
        <CardTitle>Dados fiscais</CardTitle>
        <CardDescription>
          Usados na nota fiscal (NCM e origem são obrigatórios para emitir; CFOP, CSOSN e IBS/CBS em
          branco usam o padrão da empresa). Na dúvida sobre a classificação, confirme com seu
          contador.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {missingList.length > 0 && (
          <Alert variant="destructive" role="status">
            <TriangleAlert />
            <AlertTitle>Este produto ainda não sai na nota fiscal</AlertTitle>
            <AlertDescription>
              Falta preencher: {missingList.map((f) => FISCAL_REQUIRED_LABELS[f]).join(', ')}.
            </AlertDescription>
          </Alert>
        )}
        <FieldGroup className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <Controller
            name="ncm"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid || missing('ncm')}>
                <FieldLabel htmlFor="ncm">NCM</FieldLabel>
                <div className="flex gap-2">
                  <Input
                    {...field}
                    id="ncm"
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={12}
                    placeholder="0000.00.00"
                    aria-invalid={fieldState.invalid || ncmDetail === null || missing('ncm')}
                  />
                  <NcmPicker onSelect={pickNcm} />
                </div>
                <FieldError errors={[fieldState.error]} />
                {!fieldState.invalid && <NcmDescription code={ncm} query={detail} />}
                {!ncm && <NcmSuggestions name={productName} onSelect={pickNcm} />}
              </Field>
            )}
          />
          <Controller
            name="origin"
            control={form.control}
            render={({ field }) => (
              <Field data-invalid={missing('origin')}>
                <FieldLabel htmlFor="origin">Origem da mercadoria</FieldLabel>
                <Select
                  value={field.value === '' ? NO_ORIGIN : field.value}
                  onValueChange={(v) => field.onChange(v === NO_ORIGIN ? '' : v)}
                >
                  <SelectTrigger
                    id="origin"
                    className="w-full min-w-0"
                    aria-invalid={missing('origin')}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NO_ORIGIN}>Não informada</SelectItem>
                    {ORIGINS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            )}
          />
        </FieldGroup>

        <Controller
          name="cest"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="cest">CEST</FieldLabel>
              {ncmDetail && ncmDetail.cests.length > 1 ? (
                <CestSelect
                  options={ncmDetail.cests}
                  value={cest}
                  onChange={(value) =>
                    form.setValue('cest', value ? formatCest(value) : '', {
                      shouldDirty: true,
                      shouldValidate: true,
                    })
                  }
                />
              ) : (
                <Input
                  {...field}
                  id="cest"
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={12}
                  placeholder="00.000.00"
                  className="sm:max-w-48"
                  aria-invalid={fieldState.invalid}
                />
              )}
              <FieldError errors={[fieldState.error]} />
              <FieldDescription>
                <CestHint detail={ncmDetail} cest={cest} />
              </FieldDescription>
            </Field>
          )}
        />

        <SaleTaxFields form={form} missing={missing} defaults={defaults} />
        <IbsCbsFields form={form} missing={missing} defaults={defaults} />

        <p className="text-xs text-muted-foreground">
          Tabelas: NCM do Siscomex; CEST do Convênio ICMS 142/2018 (dados abertos do projeto
          icms-st-dados, CC BY 4.0); cClassTrib da Calculadora de Tributos da Receita Federal. A
          venda porta a porta (segmento 28) não entra nas sugestões.
        </p>
      </CardContent>
    </Card>
  )
}

/** Último nível da descrição do NCM ("... > De algodão" → "De algodão"), para caber na linha. */
function shortNcmDescription(description: string): string {
  const levels = description.split(' > ')
  return levels.length > 1 ? `${levels[0]} › ${levels[levels.length - 1]}` : description
}

/** NCM em branco: os mais parecidos com o nome do produto, para conferir e escolher. */
function NcmSuggestions({ name, onSelect }: { name: string; onSelect: (code: string) => void }) {
  const query = useNcmSuggestions(name, true)
  if (!query.data || query.data.length === 0) return null
  return (
    <div className="space-y-1">
      <p className="text-xs text-muted-foreground">
        Parecidos com o nome do produto (confira a descrição; na dúvida, o contador):
      </p>
      <ul className="space-y-1">
        {query.data.map((option) => (
          <li key={option.code}>
            <button
              type="button"
              className="w-full rounded-md border px-2 py-1 text-left text-xs hover:bg-muted"
              title={option.description}
              onClick={() => onSelect(option.code)}
            >
              <span className="font-mono">{formatNcm(option.code)}</span>{' '}
              <span className="line-clamp-1 text-muted-foreground">
                {shortNcmDescription(option.description)}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Descrição do NCM digitado, ou o aviso de que ele não está na tabela. */
function NcmDescription({
  code,
  query,
}: {
  code: string
  query: { data?: NcmDetail | null; isFetching: boolean; isError: boolean }
}) {
  if (!/^\d{8}$/.test(code)) return null
  if (query.isFetching && query.data === undefined) {
    return <FieldDescription>Consultando a tabela NCM…</FieldDescription>
  }
  if (query.isError) return null
  if (query.data === null) {
    return (
      <p className="text-sm text-destructive">
        Este NCM não está na tabela vigente: busque pela descrição.
      </p>
    )
  }
  if (!query.data) return null
  return (
    <FieldDescription className="line-clamp-3" title={query.data.description}>
      {query.data.description}
    </FieldDescription>
  )
}

function CestHint({ detail, cest }: { detail: NcmDetail | null | undefined; cest: string }) {
  if (detail === null) return 'Corrija o NCM para ver a sugestão de CEST.'
  if (!detail) {
    return 'Obrigatório quando o produto está na tabela do CEST. Informe o NCM para ver a sugestão.'
  }
  const current = detail.cests.find((c) => c.cest === cest)
  if (detail.cests.length === 0) {
    return cest
      ? 'Este NCM não aparece na tabela do CEST (fora a venda porta a porta): confira o código.'
      : 'Este NCM não está na tabela do CEST: deixe em branco.'
  }
  if (detail.cests.length === 1) {
    return current
      ? `Pela tabela do CEST: ${current.description}`
      : `Sugerido para este NCM: ${formatCest(detail.cests[0].cest)} (${detail.cests[0].description})`
  }
  return current
    ? `${detail.cests.length} opções para este NCM. Escolhido: ${current.description}`
    : `${detail.cests.length} opções para este NCM: escolha pela descrição do produto.`
}

/** Vários CESTs para o NCM: o vendedor escolhe pela descrição. */
function CestSelect({
  options,
  value,
  onChange,
}: {
  options: CestOption[]
  value: string
  onChange: (value: string) => void
}) {
  const known = options.some((o) => o.cest === value)
  return (
    <Select
      value={known ? value : value ? 'other' : 'none'}
      onValueChange={(v) => onChange(v === 'none' || v === 'other' ? '' : v)}
    >
      <SelectTrigger id="cest" className="w-full min-w-0">
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="max-w-[min(40rem,calc(100vw-2rem))]">
        <SelectItem value="none">Sem CEST</SelectItem>
        {value && !known && (
          <SelectItem value="other">{formatCest(value)} (não é deste NCM)</SelectItem>
        )}
        {options.map((o) => (
          <SelectItem key={o.cest} value={o.cest}>
            <span className="truncate">
              <span className="font-mono">{formatCest(o.cest)}</span> · {o.description}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/** Busca de NCM por palavras da descrição ou pelo código. */
function NcmPicker({ onSelect }: { onSelect: (code: string) => void }) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const debounced = useDebouncedValue(search.trim())
  const results = useNcmSearch(debounced, open)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" className="shrink-0">
          <Search />
          Buscar
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[min(36rem,calc(100vw-2rem))] p-0" align="end">
        {/* A busca é feita no servidor: desliga o filtro local do cmdk. */}
        <Command shouldFilter={false}>
          <CommandInput
            placeholder="Ex.: camiseta algodão, caneca, 6109"
            value={search}
            onValueChange={setSearch}
          />
          <CommandList>
            {debounced.length < 2 ? (
              <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                Digite o que é o produto ou o começo do código.
              </p>
            ) : results.isFetching && !results.data ? (
              <div className="flex justify-center py-6">
                <LoaderCircle className="size-4 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <CommandEmpty className="px-3 py-6 text-center text-sm">
                {results.isError
                  ? 'Não foi possível buscar.'
                  : 'Nenhum NCM com essas palavras. A tabela usa termos técnicos: tente o material ou o uso (ex.: caneca → cerâmica cozinha) ou o começo do código.'}
              </CommandEmpty>
            )}
            {debounced.length >= 2 && results.data && results.data.length > 0 && (
              <CommandGroup heading="Tabela NCM vigente">
                {results.data.map((option) => (
                  <CommandItem
                    key={option.code}
                    value={option.code}
                    onSelect={() => {
                      onSelect(option.code)
                      setOpen(false)
                      setSearch('')
                    }}
                    className="items-start gap-3"
                  >
                    <span className="shrink-0 font-mono text-sm">{formatNcm(option.code)}</span>
                    <span className="line-clamp-3 min-w-0 text-sm">{option.description}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

/** Valor do Select para "não informado" (o Select não aceita valor vazio). */
const NO_CSOSN = 'none'

/**
 * CFOP (mesmo estado e outro estado) e CSOSN do produto: obrigatórios para
 * emitir. A sugestão da venda comum só é aplicada pelo botão.
 */
function SaleTaxFields({ form, missing, defaults }: FieldsProps) {
  const [inState, outOfState, csosn] = useWatch({
    control: form.control,
    name: ['cfopInState', 'cfopOutOfState', 'csosn'],
  })
  const complete = !!inState && !!outOfState && !!csosn
  // Todo em branco: a nota usa o padrão da empresa (aparece no campo).
  const usesDefault = !inState && !outOfState && !csosn

  function applySuggestion(suggestion: typeof SUGGESTED_ITEM_TAX | typeof SUGGESTED_ST_ITEM_TAX) {
    const opts = { shouldDirty: true, shouldValidate: true }
    if (!inState) form.setValue('cfopInState', suggestion.cfopInState, opts)
    if (!outOfState) form.setValue('cfopOutOfState', suggestion.cfopOutOfState, opts)
    if (!csosn) form.setValue('csosn', suggestion.csosn, opts)
  }

  const cfopField = (name: 'cfopInState' | 'cfopOutOfState', label: string, hint: string) => (
    <Controller
      name={name}
      control={form.control}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid || missing(name)}>
          <FieldLabel htmlFor={name}>{label}</FieldLabel>
          <Input
            {...field}
            id={name}
            inputMode="numeric"
            autoComplete="off"
            maxLength={5}
            placeholder={hint}
            list={`${name}-options`}
            aria-invalid={fieldState.invalid || missing(name)}
          />
          <datalist id={`${name}-options`}>
            {saleCfops(name === 'cfopInState' ? 'in_state' : 'out_of_state').map((c) => (
              <option key={c.code} value={c.code}>
                {c.label}
              </option>
            ))}
          </datalist>
          <FieldError errors={[fieldState.error]} />
        </Field>
      )}
    />
  )

  return (
    <div className="space-y-3 border-t pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          Venda comum de mercadoria no Simples Nacional costuma usar CFOP 5102 e 6102 e CSOSN 102;
          produto com ICMS por substituição tributária usa outros (ex.: 5405, 6404 e 500).
        </p>
        {!complete && (
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => applySuggestion(SUGGESTED_ITEM_TAX)}
            >
              Usar 5102, 6102 e 102
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => applySuggestion(SUGGESTED_ST_ITEM_TAX)}
            >
              Usar 5405, 6404 e 500 (com ST)
            </Button>
          </div>
        )}
      </div>
      <FieldGroup className="grid gap-4 sm:grid-cols-3">
        {cfopField(
          'cfopInState',
          'CFOP para o mesmo estado',
          usesDefault ? `Padrão: ${defaults.cfopInState}` : '5102',
        )}
        {cfopField(
          'cfopOutOfState',
          'CFOP para outro estado',
          usesDefault ? `Padrão: ${defaults.cfopOutOfState}` : '6102',
        )}
        <Controller
          name="csosn"
          control={form.control}
          render={({ field }) => (
            <Field data-invalid={missing('csosn')}>
              <FieldLabel htmlFor="csosn">CSOSN</FieldLabel>
              <Select
                value={field.value === '' ? NO_CSOSN : field.value}
                onValueChange={(v) => field.onChange(v === NO_CSOSN ? '' : (v as Csosn))}
              >
                <SelectTrigger
                  id="csosn"
                  className="w-full min-w-0"
                  aria-invalid={missing('csosn')}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_CSOSN}>
                    {usesDefault ? `Padrão da empresa (${defaults.csosn})` : 'Não informado'}
                  </SelectItem>
                  {(Object.keys(CSOSN_LABELS) as Csosn[]).map((c) => (
                    <SelectItem key={c} value={c}>
                      {CSOSN_LABELS[c]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          )}
        />
      </FieldGroup>
      {usesDefault && <DefaultsNote />}
    </div>
  )
}

/** Aviso de que o grupo em branco sai com o padrão da empresa. */
function DefaultsNote() {
  return (
    <p className="text-xs text-muted-foreground">
      Em branco, a nota usa o padrão fiscal da empresa (
      <Link to={DEFAULTS_PATH} className="text-primary hover:underline">
        Nota fiscal → Padrões da nota
      </Link>
      ). Preencher um dos campos faz o produto usar só os próprios códigos.
    </p>
  )
}

/**
 * CST e classificação tributária (cClassTrib) do IBS/CBS. As alíquotas não
 * ficam no produto: vêm da tabela oficial na emissão.
 */
function IbsCbsFields({ form, missing, defaults }: FieldsProps) {
  const [cst, classTrib] = useWatch({
    control: form.control,
    name: ['ibsCbsCst', 'ibsCbsClassTrib'],
  })
  const table = useClassTribs()
  const code = onlyDigits(classTrib ?? '')
  const usesDefault = !cst && !classTrib

  function applySuggestion() {
    const opts = { shouldDirty: true, shouldValidate: true }
    form.setValue('ibsCbsCst', SUGGESTED_IBS_CBS.cst, opts)
    form.setValue('ibsCbsClassTrib', SUGGESTED_IBS_CBS.classTrib, opts)
  }

  /** A classificação começa pelo CST: escolher uma preenche os dois. */
  function pickClassTrib(option: ClassTribOption) {
    const opts = { shouldDirty: true, shouldValidate: true }
    form.setValue('ibsCbsCst', option.cst, opts)
    form.setValue('ibsCbsClassTrib', option.code, opts)
  }

  return (
    <div className="space-y-3 border-t pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-1">
          <p className="text-sm font-medium">IBS e CBS (reforma tributária)</p>
          <p className="text-sm text-muted-foreground">
            Obrigatórios na nota a partir de {IBS_CBS_REQUIRED_FROM}; até lá, a falta aparece só
            como aviso. Venda comum com tributação integral usa CST 000 e classificação 000001.
            Confirme com o contador.
          </p>
        </div>
        {(!cst || !classTrib) && (
          <Button type="button" variant="outline" size="sm" onClick={applySuggestion}>
            Usar 000 e 000001
          </Button>
        )}
      </div>
      <FieldGroup className="grid gap-4 sm:grid-cols-[9rem_minmax(0,1fr)]">
        <Controller
          name="ibsCbsCst"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid || missing('ibsCbsCst')}>
              <FieldLabel htmlFor="ibsCbsCst">CST do IBS/CBS</FieldLabel>
              <Input
                {...field}
                id="ibsCbsCst"
                inputMode="numeric"
                autoComplete="off"
                maxLength={3}
                placeholder={usesDefault ? defaults.ibsCbsCst : '000'}
                aria-invalid={fieldState.invalid || missing('ibsCbsCst')}
              />
              <FieldError errors={[fieldState.error]} />
            </Field>
          )}
        />
        <Controller
          name="ibsCbsClassTrib"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid || missing('ibsCbsClassTrib')}>
              <FieldLabel htmlFor="ibsCbsClassTrib">
                Classificação tributária (cClassTrib)
              </FieldLabel>
              <div className="flex gap-2">
                <Input
                  {...field}
                  id="ibsCbsClassTrib"
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={7}
                  placeholder={usesDefault ? `Padrão: ${defaults.ibsCbsClassTrib}` : '000001'}
                  className="sm:max-w-36"
                  aria-invalid={fieldState.invalid || missing('ibsCbsClassTrib')}
                />
                <ClassTribPicker
                  options={table.data}
                  loading={table.isPending}
                  failed={table.isError}
                  onSelect={pickClassTrib}
                />
              </div>
              <FieldError errors={[fieldState.error]} />
              {!fieldState.invalid && <ClassTribDescription code={code} options={table.data} />}
            </Field>
          )}
        />
      </FieldGroup>
      {usesDefault && <DefaultsNote />}
    </div>
  )
}

/** "Alíquota zero · redução de 100%" para a linha da classificação. */
function classTribSummary(option: ClassTribOption): string {
  const reduction = Math.max(option.reductionCbs, option.reductionIbs)
  return reduction > 0 && reduction < 100
    ? `${option.treatment} · redução de ${reduction}%`
    : option.treatment
}

/** Descrição da classificação digitada, ou o aviso de que ela não está na tabela. */
function ClassTribDescription({
  code,
  options,
}: {
  code: string
  options: ClassTribOption[] | undefined
}) {
  // Tabela ainda não carregada no servidor: nada a conferir.
  if (code.length !== 6 || !options || options.length === 0) return null
  const option = options.find((o) => o.code === code)
  if (!option) {
    return (
      <p className="text-sm text-destructive">
        Esta classificação não está na tabela da Receita Federal para NF-e: busque pela descrição.
      </p>
    )
  }
  return (
    <FieldDescription className="line-clamp-3" title={option.description}>
      {classTribSummary(option)}: {option.description}
    </FieldDescription>
  )
}

/** Escolha da classificação na tabela da Receita, agrupada pelo CST. */
function ClassTribPicker({
  options,
  loading,
  failed,
  onSelect,
}: {
  options: ClassTribOption[] | undefined
  loading: boolean
  failed: boolean
  onSelect: (option: ClassTribOption) => void
}) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const groups = groupClassTribs(filterClassTribs(options ?? [], search))

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" className="shrink-0">
          <Search />
          Buscar
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[min(36rem,calc(100vw-2rem))] p-0" align="end">
        {/* Filtro por palavras inteiras (o do cmdk aproxima demais). */}
        <Command shouldFilter={false}>
          <CommandInput
            placeholder="Ex.: tributação integral, alimentação, 200"
            value={search}
            onValueChange={setSearch}
          />
          <CommandList>
            {loading ? (
              <div className="flex justify-center py-6">
                <LoaderCircle className="size-4 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <CommandEmpty className="px-3 py-6 text-center text-sm">
                {failed
                  ? 'Não foi possível carregar a tabela.'
                  : options?.length === 0
                    ? 'A tabela da Receita ainda não foi carregada: digite o código.'
                    : 'Nenhuma classificação com essas palavras.'}
              </CommandEmpty>
            )}
            {groups.map(([cst, items]) => (
              <CommandGroup key={cst} heading={`CST ${cst} · ${items[0].treatment}`}>
                {items.map((option) => (
                  <CommandItem
                    key={option.code}
                    value={option.code}
                    onSelect={() => {
                      onSelect(option)
                      setOpen(false)
                      setSearch('')
                    }}
                    className="items-start gap-3"
                  >
                    <span className="shrink-0 font-mono text-sm">{option.code}</span>
                    <span className="min-w-0 text-sm">
                      <span className="line-clamp-3">{option.description}</span>
                      {Math.max(option.reductionCbs, option.reductionIbs) > 0 && (
                        <span className="text-xs text-muted-foreground">
                          {classTribSummary(option)}
                        </span>
                      )}
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
