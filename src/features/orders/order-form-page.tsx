import { useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, CircleAlert, Layers, LoaderCircle, PackageX, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { MoneyInput } from '@/components/money-input'
import { PageHeader } from '@/components/page-header'
import { ProductThumbnail } from '@/components/product-thumbnail'
import { UnsavedChangesGuard } from '@/components/unsaved-changes-guard'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Separator } from '@/components/ui/separator'
import { Textarea } from '@/components/ui/textarea'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { ApiError } from '@/lib/api'
import { centsToInput, formatMoney, parseMoneyInput } from '@/lib/money'
import { leaveWithoutPrompt } from '@/lib/unsaved-changes'
import { cn } from '@/lib/utils'
import { inventoryKeys, useAvailability } from '@/features/inventory/use-inventory'
import { ordersApi, type SellableVariant } from './orders-api'
import {
  buildOrderInput,
  draftTotals,
  EMPTY_DRAFT,
  MAX_ORDER_ITEMS,
  type DraftErrors,
  type DraftItem,
  type OrderDraft,
} from './order-form'
import { orderKeys, useSellableProducts } from './use-orders'

const backLink = (
  <Link
    to="/pedidos"
    className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
  >
    <ArrowLeft className="size-4" />
    Pedidos
  </Link>
)

export function OrderFormPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [draft, setDraft] = useState<OrderDraft>(EMPTY_DRAFT)
  /** Depois da primeira tentativa, os erros acompanham o que é digitado. */
  const [submitted, setSubmitted] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const dirty = draft !== EMPTY_DRAFT
  const totals = draftTotals(draft)
  const validation = buildOrderInput(draft)
  const errors: DraftErrors = submitted && !validation.ok ? validation.errors : {}
  const availability = useAvailability(draft.items.map((i) => i.variantId)).data
  /** Itens com quantidade acima do disponível agora (o pagamento cancelaria o pedido). */
  const shortItems = draft.items.filter((i) => {
    const available = availability?.get(i.variantId)
    return available !== undefined && (Number(i.quantity) || 0) > Math.max(0, available)
  })

  function update(changes: Partial<OrderDraft>) {
    setDraft((d) => ({ ...d, ...changes }))
  }
  function updateCustomer(field: keyof OrderDraft['customer'], value: string) {
    setDraft((d) => ({ ...d, customer: { ...d.customer, [field]: value } }))
  }
  function updateItem(index: number, changes: Partial<DraftItem>) {
    setDraft((d) => ({
      ...d,
      items: d.items.map((item, i) => (i === index ? { ...item, ...changes } : item)),
    }))
  }

  function addProduct(option: SellableVariant) {
    const existing = draft.items.findIndex((i) => i.variantId === option.variantId)
    if (existing >= 0) {
      // Já está no pedido: soma uma unidade em vez de repetir a linha.
      const current = Number(draft.items[existing]?.quantity) || 0
      updateItem(existing, { quantity: String(current + 1) })
      return
    }
    update({
      items: [
        ...draft.items,
        {
          variantId: option.variantId,
          productName: option.productName,
          label: option.attributes
            .map((a) => a.value)
            .filter(Boolean)
            .join(' / '),
          sku: option.sku,
          kind: option.kind,
          imageUrl: option.imageUrl,
          quantity: '1',
          unitPrice: centsToInput(option.price),
        },
      ],
    })
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setServerError(null)
    setSubmitted(true)
    if (!validation.ok) return
    setSaving(true)
    try {
      const order = await ordersApi.create(validation.input)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: orderKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: inventoryKeys.all }),
      ])
      queryClient.setQueryData(orderKeys.detail(order.id), order)
      toast.success(`Pedido #${order.number} criado`, {
        description:
          order.status === 'paid'
            ? 'Pagamento confirmado: conferindo o estoque para dar baixa.'
            : 'Confirme o pagamento para baixar o estoque.',
      })
      navigate(`/pedidos/${order.id}`, leaveWithoutPrompt({ replace: true }))
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : 'Não foi possível criar o pedido.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="space-y-6" noValidate>
      <UnsavedChangesGuard when={dirty && !saving} />
      <PageHeader
        eyebrow={backLink}
        title="Novo pedido"
        description="Venda de balcão, WhatsApp ou qualquer venda fora dos marketplaces."
      />

      {serverError && (
        <Alert variant="destructive">
          <CircleAlert />
          <AlertDescription>{serverError}</AlertDescription>
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Produtos</CardTitle>
              <CardDescription>
                O preço vem do cadastro e pode ser ajustado nesta venda.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {draft.items.length > 0 && (
                <ul className="divide-y rounded-lg border">
                  {draft.items.map((item, index) => (
                    <ItemRow
                      key={item.variantId}
                      item={item}
                      index={index}
                      errors={errors}
                      available={availability?.get(item.variantId)}
                      onChange={(changes) => updateItem(index, changes)}
                      onRemove={() => update({ items: draft.items.filter((_, i) => i !== index) })}
                    />
                  ))}
                </ul>
              )}
              {errors.items && <p className="text-sm text-destructive">{errors.items}</p>}
              <ProductPicker
                onSelect={addProduct}
                disabled={draft.items.length >= MAX_ORDER_ITEMS}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Cliente</CardTitle>
            </CardHeader>
            <CardContent>
              <FieldGroup className="grid gap-4 sm:grid-cols-2">
                <Field data-invalid={!!errors['customer.name']} className="sm:col-span-2">
                  <FieldLabel htmlFor="customer-name">Nome</FieldLabel>
                  <Input
                    id="customer-name"
                    autoComplete="off"
                    maxLength={120}
                    value={draft.customer.name}
                    aria-invalid={!!errors['customer.name']}
                    onChange={(e) => updateCustomer('name', e.target.value)}
                  />
                  <FieldError>{errors['customer.name']}</FieldError>
                </Field>
                <Field>
                  <FieldLabel htmlFor="customer-phone">Telefone (opcional)</FieldLabel>
                  <Input
                    id="customer-phone"
                    type="tel"
                    autoComplete="off"
                    maxLength={30}
                    value={draft.customer.phone}
                    onChange={(e) => updateCustomer('phone', e.target.value)}
                  />
                </Field>
                <Field data-invalid={!!errors['customer.email']}>
                  <FieldLabel htmlFor="customer-email">E-mail (opcional)</FieldLabel>
                  <Input
                    id="customer-email"
                    type="email"
                    autoComplete="off"
                    maxLength={200}
                    value={draft.customer.email}
                    aria-invalid={!!errors['customer.email']}
                    onChange={(e) => updateCustomer('email', e.target.value)}
                  />
                  <FieldError>{errors['customer.email']}</FieldError>
                </Field>
                <Field data-invalid={!!errors['customer.document']}>
                  <FieldLabel htmlFor="customer-document">CPF ou CNPJ (opcional)</FieldLabel>
                  <Input
                    id="customer-document"
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={20}
                    value={draft.customer.document}
                    aria-invalid={!!errors['customer.document']}
                    onChange={(e) => updateCustomer('document', e.target.value)}
                  />
                  <FieldError>{errors['customer.document']}</FieldError>
                </Field>
                <Field className="sm:col-span-2">
                  <FieldLabel htmlFor="order-notes">Observações (opcional)</FieldLabel>
                  <Textarea
                    id="order-notes"
                    rows={2}
                    maxLength={1000}
                    value={draft.notes}
                    onChange={(e) => update({ notes: e.target.value })}
                  />
                </Field>
              </FieldGroup>
            </CardContent>
          </Card>
        </div>

        <Card className="lg:sticky lg:top-6">
          <CardHeader>
            <CardTitle>Resumo</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <FieldGroup className="gap-4">
              <Field data-invalid={!!errors.shippingPrice}>
                <FieldLabel htmlFor="order-shipping">Frete cobrado</FieldLabel>
                <MoneyInput
                  id="order-shipping"
                  value={draft.shippingPrice}
                  aria-invalid={!!errors.shippingPrice}
                  onChange={(e) => update({ shippingPrice: e.target.value })}
                />
                <FieldError>{errors.shippingPrice}</FieldError>
              </Field>
              <Field data-invalid={!!errors.discount}>
                <FieldLabel htmlFor="order-discount">Desconto</FieldLabel>
                <MoneyInput
                  id="order-discount"
                  value={draft.discount}
                  aria-invalid={!!errors.discount}
                  onChange={(e) => update({ discount: e.target.value })}
                />
                <FieldError>{errors.discount}</FieldError>
              </Field>
            </FieldGroup>

            <Separator />
            <dl className="space-y-1.5 text-sm">
              <SummaryLine label="Produtos" value={totals.itemsTotal} />
              <SummaryLine label="Frete" value={totals.shippingPrice} />
              {totals.discount > 0 && <SummaryLine label="Desconto" value={-totals.discount} />}
              <div className="flex items-center justify-between pt-1.5 text-base font-semibold">
                <dt>Total</dt>
                <dd className="tabular-nums">{formatMoney(totals.total)}</dd>
              </div>
            </dl>
            <Separator />

            <label
              htmlFor="order-paid"
              className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm has-data-[state=checked]:border-primary/50 has-data-[state=checked]:bg-primary/5"
            >
              <Checkbox
                id="order-paid"
                checked={draft.paid}
                onCheckedChange={(c) => update({ paid: c === true })}
                className="mt-0.5"
              />
              <span className="space-y-0.5">
                <span className="block font-medium">Pagamento já recebido</span>
                <span className="block text-muted-foreground">
                  O pedido nasce pago e os itens saem do estoque. Se faltar saldo, ele é cancelado
                  automaticamente.
                </span>
              </span>
            </label>

            {draft.paid && shortItems.length > 0 && (
              <Alert variant="warning">
                <PackageX />
                <AlertDescription>
                  Sem estoque suficiente de {shortItems.map((i) => i.sku).join(', ')}: com o
                  pagamento confirmado, o pedido será cancelado automaticamente.
                </AlertDescription>
              </Alert>
            )}

            <Button type="submit" className="w-full" disabled={saving}>
              {saving && <LoaderCircle className="animate-spin" />}
              Criar pedido
            </Button>
          </CardContent>
        </Card>
      </div>
    </form>
  )
}

function SummaryLine({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center justify-between text-muted-foreground">
      <dt>{label}</dt>
      <dd className="tabular-nums">{formatMoney(value)}</dd>
    </div>
  )
}

function ItemRow({
  item,
  index,
  errors,
  available,
  onChange,
  onRemove,
}: {
  item: DraftItem
  index: number
  errors: DraftErrors
  /** Disponível agora; undefined enquanto carrega. */
  available: number | undefined
  onChange: (changes: Partial<DraftItem>) => void
  onRemove: () => void
}) {
  const qtyError = errors[`items.${index}.quantity`]
  const priceError = errors[`items.${index}.unitPrice`]
  const quantity = Number(item.quantity) || 0
  const lineTotal = quantity * (parseMoneyInput(item.unitPrice) ?? 0)
  const stock = available === undefined ? undefined : Math.max(0, available)
  const short = stock !== undefined && quantity > stock
  return (
    <li className="flex flex-wrap items-start gap-3 p-3 sm:flex-nowrap">
      <ProductThumbnail url={item.imageUrl} alt={item.productName} />
      <div className="min-w-0 flex-1 basis-40">
        <p className="flex items-center gap-2 text-sm font-medium">
          <span className="truncate">{item.productName}</span>
          {item.kind === 'kit' && <Badge variant="secondary">Kit</Badge>}
        </p>
        <p className="truncate text-xs text-muted-foreground">
          <span className="font-mono">{item.sku}</span>
          {item.label && ` · ${item.label}`}
        </p>
        {stock !== undefined && (
          <p
            className={cn(
              'text-xs',
              short ? 'font-medium text-warning-foreground' : 'text-muted-foreground',
            )}
          >
            {stock === 0 ? 'Sem estoque' : `${stock} disponíve${stock === 1 ? 'l' : 'is'}`}
            {short && stock > 0 && ': quantidade acima do estoque'}
          </p>
        )}
      </div>
      <div className="w-20 shrink-0">
        <Input
          aria-label={`Quantidade de ${item.sku}`}
          inputMode="numeric"
          autoComplete="off"
          value={item.quantity}
          aria-invalid={!!qtyError}
          onChange={(e) => onChange({ quantity: e.target.value })}
        />
        {qtyError && <p className="mt-1 text-xs text-destructive">{qtyError}</p>}
      </div>
      <div className="w-32 shrink-0">
        <MoneyInput
          aria-label={`Preço unitário de ${item.sku}`}
          value={item.unitPrice}
          aria-invalid={!!priceError}
          onChange={(e) => onChange({ unitPrice: e.target.value })}
        />
        {priceError && <p className="mt-1 text-xs text-destructive">{priceError}</p>}
      </div>
      <p className="w-24 shrink-0 pt-2 text-right text-sm font-medium tabular-nums">
        {formatMoney(lineTotal)}
      </p>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        className="mt-0.5"
        onClick={onRemove}
        aria-label={`Remover ${item.sku}`}
      >
        <Trash2 />
      </Button>
    </li>
  )
}

function ProductPicker({
  onSelect,
  disabled,
}: {
  onSelect: (option: SellableVariant) => void
  disabled: boolean
}) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const debounced = useDebouncedValue(search.trim())
  const options = useSellableProducts(debounced, open)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" disabled={disabled}>
          <Plus />
          Adicionar produto
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[min(30rem,calc(100vw-2rem))] p-0" align="start">
        {/* A busca é feita no servidor: desliga o filtro local do cmdk. */}
        <Command shouldFilter={false}>
          <CommandInput
            placeholder="Buscar por nome ou SKU"
            value={search}
            onValueChange={setSearch}
          />
          <CommandList>
            {options.isFetching && !options.data ? (
              <div className="flex justify-center py-6">
                <LoaderCircle className="size-4 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <CommandEmpty>
                {options.isError ? 'Não foi possível buscar.' : 'Nenhum produto encontrado.'}
              </CommandEmpty>
            )}
            {options.data && options.data.length > 0 && (
              <CommandGroup heading="Produtos e kits ativos">
                {options.data.map((option) => (
                  <CommandItem
                    key={option.variantId}
                    value={option.variantId}
                    onSelect={() => {
                      onSelect(option)
                      setOpen(false)
                      setSearch('')
                    }}
                    className="items-start gap-3"
                  >
                    <ProductThumbnail url={option.imageUrl} alt="" className="size-9" />
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="flex items-center gap-1.5">
                        {option.kind === 'kit' && (
                          <Layers className="size-3.5 shrink-0 text-muted-foreground" />
                        )}
                        <span className="truncate">
                          {option.productName}
                          {option.attributes.length > 0 && (
                            <span className="text-muted-foreground">
                              {' '}
                              · {option.attributes.map((a) => a.value).join(' / ')}
                            </span>
                          )}
                        </span>
                      </span>
                      <span className="font-mono text-xs text-muted-foreground">{option.sku}</span>
                    </span>
                    <span className="shrink-0 text-sm tabular-nums">
                      {formatMoney(option.price)}
                    </span>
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
