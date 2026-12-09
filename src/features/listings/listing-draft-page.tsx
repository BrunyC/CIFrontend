import { zodResolver } from '@hookform/resolvers/zod'
import { useCan } from '@/features/auth/permissions'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArchiveRestore, ArrowLeft, CircleAlert, LoaderCircle, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { MoneyInput } from '@/components/money-input'
import { ChannelBadge } from '@/components/channel-badge'
import { useBreadcrumb } from '@/components/layout/breadcrumb-context'
import { PageHeader } from '@/components/page-header'
import { UnsavedChangesGuard } from '@/components/unsaved-changes-guard'
import { leaveWithoutPrompt } from '@/lib/unsaved-changes'
import { ProductThumbnail } from '@/components/product-thumbnail'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { ApiError } from '@/lib/api'
import { formatMoney, parseMoneyInput } from '@/lib/money'
import { catalogApi, type ProductDetail } from '@/features/catalog/catalog-api'
import { ImageGallerySection } from '@/features/catalog/image-gallery-section'
import { ListingDetailsSection, PackageSection } from '@/features/catalog/master-data-sections'
import {
  productFormSchema,
  toFormValues,
  toProductInput,
  type ProductFormValues,
} from '@/features/catalog/product-form'
import { catalogKeys, useProduct } from '@/features/catalog/use-catalog'
import { AttributeField } from './attribute-field'
import { isEmpty as isEmptyValue } from './attribute-grid'
import { CategoryPicker } from './category-picker'
import {
  invalidVariantPrices,
  listingPriceLabel,
  splitAttributes,
  toDraftState,
  toUpdateInput,
  type DraftState,
} from './listing-draft'
import { LISTING_TYPES, listingKeys, listingsApi, type ListingView } from './listings-api'
import { ListingStatusBadge } from './listing-status-badge'
import { storedFailure } from './publication'
import { PublishButton, PublishFailureAlert } from './publish-dialog'
import { PublishedListing } from './published-listing'
import { ReadinessPanel } from './readiness-panel'
import { VariationPricesField } from './variation-prices-field'

/** Seção da tela onde cada pendência do checklist é corrigida. */
const SECTION_BY_CODE: Record<string, string> = {
  title: 'secao-titulo',
  category: 'secao-titulo',
  photos: 'secao-fotos',
  photo_size: 'secao-fotos',
  description: 'secao-descricao',
  price: 'secao-preco',
  variation_mapping: 'secao-variacoes',
  condition: 'secao-detalhes',
  package: 'secao-embalagem',
  size_grid: 'secao-ficha',
}

function sectionFor(code: string): string | undefined {
  return code.startsWith('attribute:') ? 'secao-ficha' : SECTION_BY_CODE[code]
}

/** /anuncios/:id — rascunho de anúncio do Mercado Livre, ou o anúncio já publicado. */
export function ListingDraftPage() {
  const { id = '' } = useParams()
  const listing = useQuery({
    queryKey: listingKeys.detail(id),
    queryFn: ({ signal }) => listingsApi.get(id, signal),
  })
  const product = useProduct(listing.data?.productId)
  useBreadcrumb(listing.data?.title)

  if (listing.isError || product.isError) {
    const notFound = listing.error instanceof ApiError && listing.error.status === 404
    return (
      <Alert variant="destructive">
        <CircleAlert />
        <AlertDescription>
          {notFound ? 'Anúncio não encontrado.' : 'Não foi possível carregar o anúncio.'}
        </AlertDescription>
      </Alert>
    )
  }
  if (!listing.data || !product.data) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-72" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }
  if (listing.data.status !== 'draft') {
    return <PublishedListing listing={listing.data} product={product.data} />
  }
  // A chave recria o editor quando o anúncio ou o produto ganham nova versão.
  return (
    <ListingEditor
      key={`${listing.data.id}:${listing.data.version}:${product.data.version}`}
      listing={listing.data}
      product={product.data}
    />
  )
}

function ListingEditor({ listing, product }: { listing: ListingView; product: ProductDetail }) {
  const canReactivate = useCan('products.archive')
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [draft, setDraft] = useState<DraftState>(() => toDraftState(listing))
  const [categoryPath, setCategoryPath] = useState(listing.categoryPath)
  const [saving, setSaving] = useState(false)
  const [reactivating, setReactivating] = useState(false)
  const [uploading, setUploading] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [showOptional, setShowOptional] = useState(false)

  // Dados do PRODUTO editáveis aqui (fotos, descrição, condição, embalagem).
  const productSchema = useMemo(() => productFormSchema(product.kind), [product.kind])
  const productForm = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema),
    defaultValues: toFormValues(product),
  })

  const category = useQuery({
    queryKey: ['meli-category', draft.categoryId],
    queryFn: ({ signal }) => listingsApi.getCategory(draft.categoryId ?? '', signal),
    enabled: !!draft.categoryId,
    initialData:
      listing.category?.id === draft.categoryId ? (listing.category ?? undefined) : undefined,
    staleTime: 10 * 60_000,
  }).data

  const savedListing = useMemo(
    () => JSON.stringify(toUpdateInput(toDraftState(listing), 0)),
    [listing],
  )
  const listingDirty = JSON.stringify(toUpdateInput(draft, 0)) !== savedListing
  const productDirty = productForm.formState.isDirty
  const dirty = listingDirty || productDirty
  const update = (changes: Partial<DraftState>) => setDraft((d) => ({ ...d, ...changes }))
  const maxTitle = category?.maxTitleLength ?? 60
  const variationOptions = (category?.attributes ?? []).filter((a) => a.allowVariations)
  const { required, optional } = splitAttributes(category?.attributes ?? [], draft.variationMapping)
  const priceCents = parseMoneyInput(draft.price)
  const gallery = useWatch({ control: productForm.control, name: 'images' })
  const condition = useWatch({ control: productForm.control, name: 'condition' })
  const cover = gallery[0]?.url

  // Campos com pendência no checklist salvo ganham borda vermelha até serem
  // preenchidos na tela (antes mesmo de salvar).
  const blocked = new Set(listing.readiness.blockers.map((b) => b.code))
  const titleInvalid =
    draft.title.length > maxTitle || (blocked.has('title') && !draft.title.trim())
  const priceInvalid = priceCents === undefined || (blocked.has('price') && !priceCents)
  const hasVariants = listing.variants.length > 0
  const previewPrice = hasVariants
    ? listingPriceLabel({
        price: null,
        variants: listing.variants.map((v) => ({
          ...v,
          price: parseMoneyInput(draft.variantPrices[v.id] ?? '') ?? null,
        })),
      })
    : formatMoney(priceCents ?? null)
  const publishFailure = storedFailure(listing.publishError)
  const attributeInvalid = (id: string) =>
    blocked.has(`attribute:${id}`) && isEmptyValue(draft.attributes[id])

  function goTo(code: string) {
    const section = sectionFor(code)
    if (section === 'secao-ficha') setShowOptional(true)
    if (section)
      document.getElementById(section)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  /** Salva primeiro o produto (se mudou) e depois o anúncio, para o checklist ver o produto novo. */
  async function save() {
    setError(null)
    if (invalidVariantPrices(draft.variantPrices).length > 0) {
      setError('Corrija os preços das variações destacados (use o formato 179,90).')
      return
    }
    if (productDirty && !(await productForm.trigger())) {
      setError('Corrija os campos destacados do produto antes de salvar.')
      return
    }
    setSaving(true)
    try {
      if (productDirty) {
        const updatedProduct = await catalogApi.update(product.id, {
          ...toProductInput(productForm.getValues(), product.kind),
          version: product.version,
        })
        queryClient.setQueryData(catalogKeys.detail(product.id), updatedProduct)
        void queryClient.invalidateQueries({ queryKey: catalogKeys.lists() })
      }
      if (listingDirty) {
        const updated = await listingsApi.update(listing.id, toUpdateInput(draft, listing.version))
        queryClient.setQueryData(listingKeys.detail(listing.id), updated)
      } else {
        // Só o produto mudou: recarrega o anúncio para refazer o checklist.
        await queryClient.invalidateQueries({ queryKey: listingKeys.detail(listing.id) })
      }
      void queryClient.invalidateQueries({ queryKey: listingKeys.byProduct(listing.productId) })
      toast.success('Alterações salvas')
    } catch (err) {
      setError(err instanceof ApiError ? err.messages.join(' ') : 'Não foi possível salvar.')
    } finally {
      setSaving(false)
    }
  }

  /**
   * Reativa o produto arquivado sem sair da tela. Recarrega primeiro o anúncio
   * (o checklist consulta o produto na hora) e só então troca o produto no
   * cache, o que recria o editor já sem a pendência.
   */
  async function reactivateProduct() {
    setReactivating(true)
    try {
      const saved = await catalogApi.unarchive(product.id)
      await queryClient.invalidateQueries({ queryKey: listingKeys.detail(listing.id) })
      queryClient.setQueryData(catalogKeys.detail(product.id), saved)
      void queryClient.invalidateQueries({ queryKey: catalogKeys.lists() })
      void queryClient.invalidateQueries({ queryKey: listingKeys.lists() })
      toast.success('Produto reativado')
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível reativar o produto.')
    } finally {
      setReactivating(false)
    }
  }

  async function remove() {
    try {
      await listingsApi.remove(listing.id)
      void queryClient.invalidateQueries({ queryKey: listingKeys.byProduct(listing.productId) })
      toast.success('Rascunho excluído')
      navigate(`/produtos/${listing.productId}`, leaveWithoutPrompt({ replace: true }))
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível excluir.')
    }
  }

  return (
    <div className="space-y-6 pb-24">
      <UnsavedChangesGuard when={dirty} />
      <PageHeader
        eyebrow={
          <span className="inline-flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
            <Link to="/anuncios" className="inline-flex items-center gap-1 hover:text-foreground">
              <ArrowLeft className="size-4" />
              Anúncios
            </Link>
            <span aria-hidden>·</span>
            <Link to={`/produtos/${listing.productId}`} className="hover:text-foreground">
              {product.name}
            </Link>
          </span>
        }
        title={
          <span className="flex flex-wrap items-center gap-2">
            Rascunho de anúncio
            <ChannelBadge channel="mercadolivre" className="text-sm" />
            <ListingStatusBadge status={listing.status} />
          </span>
        }
        description="Ainda não está no Mercado Livre: ninguém vê nem compra até você publicar. Fotos, descrição, condição, garantia e embalagem são do produto: alterá-las aqui atualiza o cadastro do produto e os demais anúncios dele."
        actions={
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline">
                <Trash2 />
                Excluir rascunho
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Excluir este rascunho?</AlertDialogTitle>
                <AlertDialogDescription>
                  O produto não é afetado. Você pode criar outro anúncio quando quiser.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction onClick={remove}>Excluir</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        }
      />

      {error && (
        <Alert variant="destructive">
          <CircleAlert />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {publishFailure && (
        <PublishFailureAlert
          failure={publishFailure}
          title="A última tentativa de publicar não deu certo"
        />
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-6">
          <Card id="secao-titulo" className="scroll-mt-24">
            <CardHeader>
              <CardTitle>Nome e categoria</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <Field>
                <FieldLabel htmlFor="title">Nome da família</FieldLabel>
                <Input
                  id="title"
                  value={draft.title}
                  onChange={(e) => update({ title: e.target.value })}
                  aria-invalid={titleInvalid}
                />
                <FieldDescription
                  className={draft.title.length > maxTitle ? 'text-destructive' : undefined}
                >
                  {draft.title.length}/{maxTitle} caracteres. Nome genérico do produto: tipo, marca,
                  modelo e característica principal
                  {hasVariants &&
                    ', sem a variação (ex.: "Camiseta Básica Algodão", não "Camiseta Básica Azul M")'}
                  . O Mercado Livre monta{' '}
                  {hasVariants ? 'o título de cada variação' : 'o título do anúncio'} a partir dele.
                </FieldDescription>
              </Field>
              <Field>
                <FieldLabel>Categoria no Mercado Livre</FieldLabel>
                <CategoryPicker
                  path={categoryPath}
                  title={draft.title}
                  invalid={blocked.has('category') && !draft.categoryId}
                  onSelect={(categoryId, path) => {
                    setCategoryPath(path)
                    update({ categoryId, variationMapping: {} })
                  }}
                />
              </Field>
            </CardContent>
          </Card>

          <div id="secao-fotos" className="scroll-mt-24">
            <ImageGallerySection
              form={productForm}
              onUploadingChange={setUploading}
              missing={blocked.has('photos')}
            />
          </div>

          <Card id="secao-descricao" className="scroll-mt-24">
            <CardHeader>
              <CardTitle>Descrição</CardTitle>
              <CardDescription>
                Materiais, medidas, o que vem na caixa e diferenciais do produto.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Controller
                name="description"
                control={productForm.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <Textarea
                      {...field}
                      rows={8}
                      aria-label="Descrição"
                      aria-invalid={fieldState.invalid}
                    />
                    <FieldError errors={[fieldState.error]} />
                  </Field>
                )}
              />
            </CardContent>
          </Card>

          <Card id="secao-preco" className="scroll-mt-24">
            <CardHeader>
              <CardTitle>Tipo de anúncio e preço</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <RadioGroup
                value={draft.listingType}
                onValueChange={(v) => update({ listingType: v as DraftState['listingType'] })}
                className="grid gap-3 sm:grid-cols-2"
              >
                {LISTING_TYPES.map((type) => (
                  <Label
                    key={type.value}
                    htmlFor={`type-${type.value}`}
                    className="flex cursor-pointer items-start gap-3 rounded-lg border bg-card p-4 has-data-[state=checked]:border-primary has-data-[state=checked]:ring-1 has-data-[state=checked]:ring-primary"
                  >
                    <RadioGroupItem
                      value={type.value}
                      id={`type-${type.value}`}
                      className="mt-0.5"
                    />
                    <span className="space-y-1">
                      <span className="block font-medium">{type.label}</span>
                      <span className="block text-sm font-normal text-muted-foreground">
                        {type.description}
                      </span>
                    </span>
                  </Label>
                ))}
              </RadioGroup>
              {hasVariants && (
                <Field>
                  <FieldLabel>Preço por variação</FieldLabel>
                  <FieldDescription>
                    No Mercado Livre cada variação vira um anúncio da mesma família, com preço
                    próprio. Pode ser diferente do preço de referência do produto.
                  </FieldDescription>
                  <VariationPricesField
                    variants={listing.variants}
                    value={draft.variantPrices}
                    onChange={(variantPrices) => update({ variantPrices })}
                    pending={blocked.has('price')}
                  />
                </Field>
              )}
              <FieldGroup className="grid gap-4 sm:grid-cols-2">
                {!hasVariants && (
                  <Field>
                    <FieldLabel htmlFor="price">Preço no Mercado Livre</FieldLabel>
                    <MoneyInput
                      id="price"
                      value={draft.price}
                      onChange={(e) => update({ price: e.target.value })}
                      aria-invalid={priceInvalid}
                    />
                    <FieldDescription>
                      Pode ser diferente do preço de referência do produto.
                    </FieldDescription>
                  </Field>
                )}
                <Field
                  orientation="horizontal"
                  className={hasVariants ? 'items-center' : 'items-center sm:mt-7'}
                >
                  <Switch
                    id="freeShipping"
                    checked={draft.freeShipping}
                    onCheckedChange={(checked) => update({ freeShipping: checked })}
                  />
                  <FieldLabel htmlFor="freeShipping">Oferecer frete grátis</FieldLabel>
                </Field>
              </FieldGroup>
            </CardContent>
          </Card>

          {product.variationAttributes.length > 0 && (
            <Card id="secao-variacoes" className="scroll-mt-24">
              <CardHeader>
                <CardTitle>Variações</CardTitle>
                <CardDescription>
                  Escolha qual atributo do Mercado Livre corresponde a cada variação do produto.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <FieldGroup className="grid gap-4 sm:grid-cols-2">
                  {product.variationAttributes.map((name) => (
                    <Field key={name}>
                      <FieldLabel htmlFor={`map-${name}`}>{name}</FieldLabel>
                      <Select
                        value={draft.variationMapping[name] ?? ''}
                        onValueChange={(attributeId) =>
                          update({
                            variationMapping: { ...draft.variationMapping, [name]: attributeId },
                          })
                        }
                        disabled={!category}
                      >
                        <SelectTrigger
                          id={`map-${name}`}
                          className="w-full"
                          aria-invalid={
                            (blocked.has('variation_mapping') && !draft.variationMapping[name]) ||
                            undefined
                          }
                        >
                          <SelectValue
                            placeholder={category ? 'Selecione' : 'Escolha a categoria primeiro'}
                          />
                        </SelectTrigger>
                        <SelectContent>
                          {variationOptions.map((attr) => (
                            <SelectItem key={attr.id} value={attr.id}>
                              {attr.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Field>
                  ))}
                </FieldGroup>
              </CardContent>
            </Card>
          )}

          {category && (
            <Card id="secao-ficha" className="scroll-mt-24">
              <CardHeader>
                <CardTitle>Ficha técnica</CardTitle>
                <CardDescription>
                  Atributos da categoria "{category.name}". Os marcados com * são obrigatórios; os
                  demais ajudam o anúncio a aparecer nos filtros de busca.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {category.requiresSizeGrid && (
                  <Alert variant="warning">
                    <CircleAlert />
                    <AlertDescription>
                      Esta categoria exige tabela de medidas, que ainda não é suportada pela
                      plataforma.
                    </AlertDescription>
                  </Alert>
                )}
                <FieldGroup className="grid gap-4 sm:grid-cols-2">
                  {required.map((attr) => (
                    <AttributeField
                      key={attr.id}
                      attribute={attr}
                      value={draft.attributes[attr.id]}
                      invalid={attributeInvalid(attr.id)}
                      onChange={(value) =>
                        update({ attributes: { ...draft.attributes, [attr.id]: value } })
                      }
                    />
                  ))}
                </FieldGroup>
                {optional.length > 0 && (
                  <div className="space-y-4">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setShowOptional((s) => !s)}
                    >
                      {showOptional
                        ? 'Ocultar atributos opcionais'
                        : `Mostrar atributos opcionais (${optional.length})`}
                    </Button>
                    {showOptional && (
                      <FieldGroup className="grid gap-4 sm:grid-cols-2">
                        {optional.map((attr) => (
                          <AttributeField
                            key={attr.id}
                            attribute={attr}
                            value={draft.attributes[attr.id]}
                            onChange={(value) =>
                              update({ attributes: { ...draft.attributes, [attr.id]: value } })
                            }
                          />
                        ))}
                      </FieldGroup>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          <div id="secao-detalhes" className="scroll-mt-24">
            <ListingDetailsSection
              form={productForm}
              conditionInvalid={blocked.has('condition') && condition === product.condition}
            />
          </div>
          <div id="secao-embalagem" className="scroll-mt-24">
            <PackageSection form={productForm} missing={blocked.has('package')} />
          </div>
        </div>

        <aside className="space-y-6 lg:sticky lg:top-24">
          <ReadinessPanel
            readiness={listing.readiness}
            stale={dirty}
            onFix={(code) => (sectionFor(code) ? () => goTo(code) : undefined)}
            productLink={`/produtos/${product.id}`}
            action={(code) =>
              code === 'product_archived' &&
              canReactivate && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={reactivateProduct}
                  disabled={reactivating || dirty}
                  title={dirty ? 'Salve as alterações antes de reativar o produto' : undefined}
                >
                  {reactivating ? <LoaderCircle className="animate-spin" /> : <ArchiveRestore />}
                  Reativar produto
                </Button>
              )
            }
          />
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Prévia</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <ProductThumbnail
                url={cover}
                alt={draft.title}
                className="aspect-square size-auto w-full rounded-lg"
              />
              <p className="line-clamp-2 font-medium">{draft.title || 'Sem nome'}</p>
              <p className="text-2xl font-semibold">{previewPrice}</p>
              <div className="flex flex-wrap gap-2">
                <Badge variant="secondary">
                  {LISTING_TYPES.find((t) => t.value === draft.listingType)?.label}
                </Badge>
                {draft.freeShipping && (
                  <Badge className="bg-success text-success-foreground">Frete grátis</Badge>
                )}
              </div>
            </CardContent>
          </Card>
        </aside>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-10 border-t bg-background/95 backdrop-blur lg:left-64">
        <div className="flex flex-wrap items-center justify-end gap-2 px-4 py-3 sm:px-6 lg:px-8">
          <span className="mr-auto text-sm text-muted-foreground">
            {dirty
              ? 'Há alterações não salvas: salve antes de publicar.'
              : listing.readiness.ready
                ? 'Pronto para publicar.'
                : 'Resolva as pendências do checklist para publicar.'}
          </span>
          <Button type="button" onClick={save} disabled={!dirty || saving || uploading > 0}>
            {(saving || uploading > 0) && <LoaderCircle className="animate-spin" />}
            {uploading > 0 ? 'Enviando fotos...' : 'Salvar'}
          </Button>
          <PublishButton
            listing={listing}
            label="Publicar"
            disabled={dirty || saving || uploading > 0 || !listing.readiness.ready}
            disabledReason={
              dirty ? 'Salve as alterações antes de publicar' : 'Resolva as pendências do checklist'
            }
          />
        </div>
      </div>
    </div>
  )
}
