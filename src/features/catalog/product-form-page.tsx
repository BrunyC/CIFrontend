import { zodResolver } from '@hookform/resolvers/zod'
import { BackButton } from '@/components/layout/back-button'
import { useGoBack } from '@/components/layout/history'
import { useCan } from '@/features/auth/permissions'
import { useQueryClient } from '@tanstack/react-query'
import {
  Archive,
  Megaphone,
  ArchiveRestore,
  CircleAlert,
  LoaderCircle,
  RefreshCw,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { useBreadcrumb } from '@/components/layout/breadcrumb-context'
import { PageHeader } from '@/components/page-header'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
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
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { ApiError } from '@/lib/api'
import { catalogApi, type ProductDetail, type ProductKind } from './catalog-api'
import { ImageGallerySection } from './image-gallery-section'
import { KitComponentsSection } from './kit-components-section'
import { FiscalSection } from './fiscal-section'
import { ListingDetailsSection, PackageSection } from './master-data-sections'
import { NuvemshopProductCard } from '@/features/listings/nuvemshop-product-card'
import { ProductListingsCard } from '@/features/listings/product-listings-card'
import { listingKeys, listingsApi } from '@/features/listings/listings-api'
import {
  prefilledFormValues,
  productFormSchema,
  toFormValues,
  toProductInput,
  type ProductFormValues,
} from './product-form'
import { catalogKeys, useProduct } from './use-catalog'
import { UnsavedChangesGuard } from '@/components/unsaved-changes-guard'
import { leaveWithoutPrompt } from '@/lib/unsaved-changes'
import { integrationKeys } from '@/features/integrations/use-integrations'
import type { NuvemshopStore } from '@/features/integrations/integrations-api'
import { nuvemshopApi, nuvemshopKeys } from '@/features/listings/nuvemshop-api'
import { SalesChannelsPicker } from './sales-channels-picker'
import { NO_SALES_CHANNELS, submitLabel, type SalesChannelsSelection } from './sales-channels'
import { SingleVariantFields, VariantsSection } from './variants-section'

/** Tela anterior (ex.: Nota fiscal, pelo "Corrigir") ou, aberta direto, a lista. */
const backLink = <BackButton fallback={{ to: '/produtos', label: 'Produtos' }} />

/** /produtos/novo (?tipo=kit) e /produtos/:id. */
export function ProductFormPage() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const query = useProduct(id)
  useBreadcrumb(id ? query.data?.name : null)

  if (id && query.isPending) return <FormSkeleton />
  if (id && query.isError) {
    const notFound = query.error instanceof ApiError && query.error.status === 404
    return (
      <div className="space-y-6">
        <PageHeader eyebrow={backLink} title={notFound ? 'Produto não encontrado' : 'Erro'} />
        <Alert variant="destructive">
          <CircleAlert />
          <AlertDescription>
            {notFound
              ? 'Este produto não existe ou pertence a outra loja.'
              : 'Não foi possível carregar o produto.'}
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  const product = query.data
  const kind: ProductKind = product?.kind ?? (params.get('tipo') === 'kit' ? 'kit' : 'standard')
  // A chave recria o formulário quando outra versão do produto é carregada.
  return (
    <ProductForm
      key={product ? `${product.id}:${product.version}` : kind}
      kind={kind}
      product={product}
    />
  )
}

function ProductForm({ kind, product }: { kind: ProductKind; product?: ProductDetail }) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [params] = useSearchParams()
  const goBack = useGoBack('/produtos')
  const schema = useMemo(() => productFormSchema(kind), [kind])
  const form = useForm<ProductFormValues>({
    resolver: zodResolver(schema),
    defaultValues: product ? toFormValues(product) : prefilledFormValues(params),
  })
  const [staleVersion, setStaleVersion] = useState(false)
  const [uploading, setUploading] = useState(0)
  const [announcing, setAnnouncing] = useState(false)
  /** Produto novo: canais marcados para anunciar logo após cadastrar. */
  const [channels, setChannels] = useState<SalesChannelsSelection>(NO_SALES_CHANNELS)
  const [publishing, setPublishing] = useState(false)
  const rootError = form.formState.errors.root?.message
  const isKit = kind === 'kit'

  function cache(saved: ProductDetail) {
    queryClient.setQueryData(catalogKeys.detail(saved.id), saved)
    void queryClient.invalidateQueries({ queryKey: catalogKeys.lists() })
    void queryClient.invalidateQueries({ queryKey: [...catalogKeys.all, 'variant-options'] })
    // Os rascunhos mostram o que mudou no produto ("Atualizar rascunho").
    void queryClient.invalidateQueries({ queryKey: listingKeys.byProduct(saved.id) })
    // Dados fiscais do produto entram nas pendências e na prévia da nota dos pedidos.
    void queryClient.invalidateQueries({ queryKey: ['nfe-pending'] })
    void queryClient.invalidateQueries({ queryKey: ['nfe-preview'] })
  }

  async function onSubmit(values: ProductFormValues, announce = false) {
    const input = toProductInput(values, kind)
    try {
      let saved: ProductDetail
      if (product) {
        saved = await catalogApi.update(product.id, { ...input, version: product.version })
        cache(saved)
        toast.success('Alterações salvas')
      } else {
        saved = await catalogApi.create({ ...input, kind })
        cache(saved)
        toast.success(isKit ? 'Kit cadastrado' : 'Produto cadastrado')
        await publishToStores(saved.id, channels.nuvemshopStoreIds)
        // Abre o produto salvo; ao anunciar, o "voltar" do rascunho leva a ele.
        navigate(`/produtos/${saved.id}`, leaveWithoutPrompt({ replace: true }))
      }
      if (announce || (!product && channels.meli)) await createListing(saved.id)
    } catch (err) {
      if (
        err instanceof ApiError &&
        err.status === 409 &&
        product &&
        /alterado/.test(err.message)
      ) {
        setStaleVersion(true)
        return
      }
      form.setError('root', {
        message: err instanceof ApiError ? err.messages.join(' ') : 'Não foi possível salvar.',
      })
    }
  }

  /**
   * Publica o produto recém-cadastrado nas lojas marcadas em "Canais de venda".
   * Uma loja que falha não impede as outras: o erro também fica no cartão da
   * Nuvemshop do produto, para tentar de novo.
   */
  async function publishToStores(productId: string, storeIds: string[]) {
    if (storeIds.length === 0) return
    setPublishing(true)
    const names = new Map(
      (queryClient.getQueryData<NuvemshopStore[]>(integrationKeys.nuvemshopStores()) ?? []).map(
        (s) => [s.storeId, s.name],
      ),
    )
    try {
      for (const storeId of storeIds) {
        const store = names.get(storeId) ?? 'Nuvemshop'
        try {
          const view = await nuvemshopApi.publish(productId, storeId)
          queryClient.setQueryData(nuvemshopKeys.product(productId), view)
          toast.success(`Publicado na loja ${store}`)
        } catch (err) {
          toast.error(
            `Não foi possível publicar na loja ${store}: ${
              err instanceof ApiError ? err.message : 'tente de novo pelo cartão da Nuvemshop.'
            }`,
          )
        }
      }
    } finally {
      void queryClient.invalidateQueries({ queryKey: nuvemshopKeys.product(productId) })
      setPublishing(false)
    }
  }

  async function createListing(productId: string) {
    setAnnouncing(true)
    try {
      const listing = await listingsApi.create(productId)
      queryClient.setQueryData(listingKeys.detail(listing.id), listing)
      void queryClient.invalidateQueries({ queryKey: listingKeys.byProduct(productId) })
      navigate(`/anuncios/${listing.id}`, leaveWithoutPrompt())
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : 'Não foi possível criar o anúncio no Mercado Livre.',
      )
    } finally {
      setAnnouncing(false)
    }
  }

  /** "Anunciar": salva antes se houver alterações (ou se o produto é novo). */
  function announce() {
    if (!product || form.formState.isDirty) {
      void form.handleSubmit((values) => onSubmit(values, true))()
    } else {
      void createListing(product.id)
    }
  }

  async function reload() {
    if (!product) return
    await queryClient.invalidateQueries({ queryKey: catalogKeys.detail(product.id) })
  }

  const title = product ? product.name : isKit ? 'Novo kit' : 'Novo produto'

  return (
    <form
      onSubmit={form.handleSubmit((values) => onSubmit(values))}
      noValidate
      className="space-y-6 pb-24"
    >
      <PageHeader
        eyebrow={backLink}
        title={title}
        badges={
          (isKit || product?.status === 'archived') && (
            <>
              {isKit && <Badge variant="secondary">Kit</Badge>}
              {product?.status === 'archived' && <Badge variant="outline">Arquivado</Badge>}
            </>
          )
        }
        description={
          product
            ? undefined
            : isKit
              ? 'Um kit junta outros produtos, ex.: "Kit 3 camisetas" ou "Caneca + colher".'
              : 'Cadastre o produto com o mesmo SKU usado nos seus anúncios.'
        }
        actions={product && <ArchiveButton product={product} onChanged={cache} />}
      />

      <UnsavedChangesGuard when={form.formState.isDirty} />

      {staleVersion && (
        <Alert variant="warning">
          <RefreshCw />
          <AlertTitle>Este produto foi alterado em outro lugar</AlertTitle>
          <AlertDescription className="space-y-3">
            <p>
              Recarregue para ver a versão mais nova. Suas alterações nesta tela serão perdidas.
            </p>
            <Button type="button" size="sm" variant="outline" onClick={reload}>
              Recarregar produto
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {rootError && (
        <Alert variant="destructive">
          <CircleAlert />
          <AlertDescription>{rootError}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Informações</CardTitle>
        </CardHeader>
        <CardContent>
          <FieldGroup className="grid gap-4 sm:grid-cols-2">
            <Controller
              name="name"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid} className="sm:col-span-2">
                  <FieldLabel htmlFor="name">Nome</FieldLabel>
                  <Input
                    {...field}
                    id="name"
                    placeholder={isKit ? 'Ex.: Kit 3 Camisetas Básicas' : 'Ex.: Camiseta Básica'}
                    aria-invalid={fieldState.invalid}
                    autoFocus={!product}
                  />
                  <FieldError errors={[fieldState.error]} />
                </Field>
              )}
            />
            <Controller
              name="brand"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="brand">Marca</FieldLabel>
                  <Input
                    {...field}
                    id="brand"
                    placeholder="Opcional"
                    aria-invalid={fieldState.invalid}
                  />
                  <FieldError errors={[fieldState.error]} />
                </Field>
              )}
            />
            <Controller
              name="description"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid} className="sm:col-span-2">
                  <FieldLabel htmlFor="description">Descrição</FieldLabel>
                  <Textarea
                    {...field}
                    id="description"
                    rows={5}
                    placeholder="Descrição completa do produto: materiais, medidas, o que vem na caixa... É usada nos anúncios dos canais."
                    aria-invalid={fieldState.invalid}
                  />
                  <FieldError errors={[fieldState.error]} />
                </Field>
              )}
            />
          </FieldGroup>
        </CardContent>
      </Card>

      <ImageGallerySection form={form} onUploadingChange={setUploading} />

      {isKit ? (
        <>
          <KitComponentsSection form={form} />
          <Card>
            <CardHeader>
              <CardTitle>Código e preço do kit</CardTitle>
            </CardHeader>
            <CardContent>
              <SingleVariantFields form={form} showCost={false} />
            </CardContent>
          </Card>
        </>
      ) : (
        <VariantsSection form={form} />
      )}

      <ListingDetailsSection form={form} />
      <PackageSection form={form} />
      <FiscalSection
        form={form}
        showMissing={!!product}
        focusMissing={!!product && params.get('corrigir') === 'fiscal'}
      />

      {product ? (
        <>
          <ProductListingsCard
            productId={product.id}
            archived={product.status === 'archived'}
            dirty={form.formState.isDirty}
          />
          <NuvemshopProductCard
            productId={product.id}
            archived={product.status === 'archived'}
            dirty={form.formState.isDirty}
          />
        </>
      ) : (
        <SalesChannelsPicker
          value={channels}
          onChange={setChannels}
          disabled={form.formState.isSubmitting}
        />
      )}

      <div className="fixed inset-x-0 bottom-0 z-10 border-t bg-background/95 backdrop-blur lg:left-64">
        <div className="flex flex-wrap justify-end gap-2 px-4 py-3 sm:px-6 lg:px-8">
          <Button type="button" variant="ghost" onClick={goBack}>
            {product ? 'Voltar' : 'Cancelar'}
          </Button>
          {/* No produto novo, o Mercado Livre é marcado em "Canais de venda". */}
          {product && (
            <Button
              type="button"
              variant="outline"
              onClick={announce}
              disabled={
                announcing ||
                form.formState.isSubmitting ||
                staleVersion ||
                uploading > 0 ||
                product.status === 'archived'
              }
              title={
                product.status === 'archived'
                  ? 'Reative o produto para anunciar'
                  : 'Cria o rascunho do anúncio a partir deste produto'
              }
            >
              {announcing ? <LoaderCircle className="animate-spin" /> : <Megaphone />}
              {form.formState.isDirty ? 'Salvar e anunciar no ML' : 'Anunciar no ML'}
            </Button>
          )}
          <Button
            type="submit"
            disabled={form.formState.isSubmitting || staleVersion || uploading > 0}
          >
            {(form.formState.isSubmitting || uploading > 0) && (
              <LoaderCircle className="animate-spin" />
            )}
            {uploading > 0
              ? 'Enviando fotos...'
              : publishing
                ? 'Publicando nas lojas...'
                : announcing
                  ? 'Criando rascunho no ML...'
                  : product
                    ? 'Salvar alterações'
                    : submitLabel(channels)}
          </Button>
        </div>
      </div>
    </form>
  )
}

function ArchiveButton({
  product,
  onChanged,
}: {
  product: ProductDetail
  onChanged: (saved: ProductDetail) => void
}) {
  const [pending, setPending] = useState(false)
  const allowed = useCan('products.archive')
  const archived = product.status === 'archived'

  async function run() {
    setPending(true)
    try {
      const saved = archived
        ? await catalogApi.unarchive(product.id)
        : await catalogApi.archive(product.id)
      onChanged(saved)
      toast.success(archived ? 'Produto reativado' : 'Produto arquivado')
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível concluir.')
    } finally {
      setPending(false)
    }
  }

  if (!allowed) return null

  if (archived) {
    return (
      <Button type="button" variant="outline" onClick={run} disabled={pending}>
        {pending ? <LoaderCircle className="animate-spin" /> : <ArchiveRestore />}
        Reativar
      </Button>
    )
  }

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button type="button" variant="outline" disabled={pending}>
          {pending ? <LoaderCircle className="animate-spin" /> : <Archive />}
          Arquivar
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Arquivar "{product.name}"?</AlertDialogTitle>
          <AlertDialogDescription>
            O produto sai da lista de ativos e deixa de ser sincronizado com os canais. O histórico
            é mantido e você pode reativá-lo quando quiser.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction onClick={run}>Arquivar</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

function FormSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-4 w-24" />
      <Skeleton className="h-8 w-64" />
      <Skeleton className="h-48 w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  )
}
