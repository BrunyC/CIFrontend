import { LoaderCircle, Search } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Controller, useWatch, type UseFormReturn } from 'react-hook-form'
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
import type { CestOption, NcmDetail } from './catalog-api'
import { formatCest, formatNcm, onlyDigits, type ProductFormValues } from './product-form'
import { useNcm, useNcmSearch } from './use-catalog'

interface Props {
  form: UseFormReturn<ProductFormValues>
}

/** Tabela de origem da mercadoria da SEFAZ (textos resumidos). */
const ORIGINS: Array<{ value: string; label: string }> = [
  { value: '0', label: '0 - Nacional' },
  { value: '1', label: '1 - Estrangeira, importação direta' },
  { value: '2', label: '2 - Estrangeira, comprada no Brasil' },
  { value: '3', label: '3 - Nacional, importação acima de 40% e até 70%' },
  { value: '4', label: '4 - Nacional, processo produtivo básico (PPB)' },
  { value: '5', label: '5 - Nacional, importação de até 40%' },
  { value: '6', label: '6 - Estrangeira, importação direta, sem similar nacional' },
  { value: '7', label: '7 - Estrangeira, comprada no Brasil, sem similar nacional' },
  { value: '8', label: '8 - Nacional, importação acima de 70%' },
]

/** Valor do Select para "não informada" (o Select não aceita valor vazio). */
const NO_ORIGIN = 'none'

/**
 * NCM (com busca na tabela oficial), origem e CEST (sugerido pelo NCM a
 * partir do Convênio ICMS 142/2018): usados na emissão da nota fiscal.
 */
export function FiscalSection({ form }: Props) {
  const ncm = onlyDigits(useWatch({ control: form.control, name: 'ncm' }) ?? '')
  const cest = onlyDigits(useWatch({ control: form.control, name: 'cest' }) ?? '')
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

  function pickNcm(code: string) {
    form.setValue('ncm', formatNcm(code), { shouldDirty: true, shouldValidate: true })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Dados fiscais</CardTitle>
        <CardDescription>
          Usados na nota fiscal (NCM e origem são obrigatórios para emitir). Na dúvida sobre a
          classificação, confirme com seu contador.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <FieldGroup className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <Controller
            name="ncm"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="ncm">NCM</FieldLabel>
                <div className="flex gap-2">
                  <Input
                    {...field}
                    id="ncm"
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={12}
                    placeholder="0000.00.00"
                    aria-invalid={fieldState.invalid || ncmDetail === null}
                  />
                  <NcmPicker onSelect={pickNcm} />
                </div>
                <FieldError errors={[fieldState.error]} />
                {!fieldState.invalid && <NcmDescription code={ncm} query={detail} />}
              </Field>
            )}
          />
          <Controller
            name="origin"
            control={form.control}
            render={({ field }) => (
              <Field>
                <FieldLabel htmlFor="origin">Origem da mercadoria</FieldLabel>
                <Select
                  value={field.value === '' ? NO_ORIGIN : field.value}
                  onValueChange={(v) => field.onChange(v === NO_ORIGIN ? '' : v)}
                >
                  <SelectTrigger id="origin" className="w-full min-w-0">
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

        <p className="text-xs text-muted-foreground">
          Tabelas: NCM do Siscomex; CEST do Convênio ICMS 142/2018 (dados abertos do projeto
          icms-st-dados, CC BY 4.0). A venda porta a porta (segmento 28) não entra nas sugestões.
        </p>
      </CardContent>
    </Card>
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
