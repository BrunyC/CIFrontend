import {
  ChevronLeft,
  ChevronRight,
  Layers,
  Package,
  Plus,
  Search,
  TriangleAlert,
  Upload,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { PageHeader } from '@/components/page-header'
import { ProductThumbnail } from '@/components/product-thumbnail'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { ApiError } from '@/lib/api'
import { formatMoneyRange } from '@/lib/money'
import type { CatalogStatus, ProductKind, ProductSummary } from './catalog-api'
import { useProducts } from './use-catalog'

const PAGE_SIZE = 20

type KindFilter = 'todos' | 'produtos' | 'kits'
const KIND_PARAM: Record<KindFilter, ProductKind | undefined> = {
  todos: undefined,
  produtos: 'standard',
  kits: 'kit',
}

export function ProductsPage() {
  const [params, setParams] = useSearchParams()
  const status: CatalogStatus = params.get('situacao') === 'arquivados' ? 'archived' : 'active'
  const kindFilter = (params.get('tipo') as KindFilter | null) ?? 'todos'
  const page = Math.max(1, Number(params.get('pagina')) || 1)
  const [search, setSearch] = useState(params.get('busca') ?? '')
  const debouncedSearch = useDebouncedValue(search.trim())

  /** Atualiza os filtros na URL. Mudar filtro volta para a página 1. */
  function updateParams(changes: Record<string, string | null>) {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        for (const [key, value] of Object.entries(changes)) {
          if (value) next.set(key, value)
          else next.delete(key)
        }
        if (!('pagina' in changes)) next.delete('pagina')
        return next
      },
      { replace: true },
    )
  }

  // A busca digitada vai para a URL depois do debounce.
  useEffect(() => {
    if (debouncedSearch !== (params.get('busca') ?? '')) {
      updateParams({ busca: debouncedSearch || null })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só reage à busca
  }, [debouncedSearch])

  const query = useProducts({
    search: params.get('busca') ?? undefined,
    status,
    kind: KIND_PARAM[kindFilter] ?? undefined,
    page,
    pageSize: PAGE_SIZE,
  })
  const data = query.data
  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1
  const filtered = !!params.get('busca') || kindFilter !== 'todos' || status === 'archived'

  return (
    <div className="space-y-6">
      <PageHeader
        title="Produtos"
        description="Cadastre seus produtos, variações e kits. O SKU liga cada produto aos anúncios dos canais."
        actions={
          <>
            <Button variant="outline" asChild>
              <Link to="/produtos/importar">
                <Upload />
                Importar planilha
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link to="/produtos/novo?tipo=kit">
                <Layers />
                Novo kit
              </Link>
            </Button>
            <Button asChild>
              <Link to="/produtos/novo">
                <Plus />
                Novo produto
              </Link>
            </Button>
          </>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <InputGroup className="sm:max-w-sm">
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            placeholder="Buscar por nome, marca ou SKU"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Buscar produtos"
          />
        </InputGroup>
        <div className="flex flex-wrap gap-2 sm:ml-auto">
          <Tabs
            value={kindFilter}
            onValueChange={(v) => updateParams({ tipo: v === 'todos' ? null : v })}
          >
            <TabsList>
              <TabsTrigger value="todos">Todos</TabsTrigger>
              <TabsTrigger value="produtos">Produtos</TabsTrigger>
              <TabsTrigger value="kits">Kits</TabsTrigger>
            </TabsList>
          </Tabs>
          <Tabs
            value={status === 'archived' ? 'arquivados' : 'ativos'}
            onValueChange={(v) => updateParams({ situacao: v === 'arquivados' ? v : null })}
          >
            <TabsList>
              <TabsTrigger value="ativos">Ativos</TabsTrigger>
              <TabsTrigger value="arquivados">Arquivados</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      </div>

      {query.isError ? (
        <Alert variant="destructive">
          <TriangleAlert />
          <AlertDescription>
            {query.error instanceof ApiError
              ? query.error.message
              : 'Não foi possível carregar os produtos.'}
          </AlertDescription>
        </Alert>
      ) : !data ? (
        <ProductsTableSkeleton />
      ) : data.items.length === 0 ? (
        filtered ? (
          <Card>
            <CardContent className="py-12 text-center text-muted-foreground">
              Nenhum produto encontrado com esses filtros.
            </CardContent>
          </Card>
        ) : (
          <EmptyCatalog />
        )
      ) : (
        <>
          <ProductsTable products={data.items} stale={query.isPlaceholderData} />
          <div className="flex items-center justify-between gap-4 text-sm text-muted-foreground">
            <span>
              {data.total} {data.total === 1 ? 'produto' : 'produtos'}
            </span>
            {totalPages > 1 && (
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="icon-sm"
                  disabled={page <= 1}
                  onClick={() => updateParams({ pagina: String(page - 1) })}
                  aria-label="Página anterior"
                >
                  <ChevronLeft />
                </Button>
                <span>
                  Página {page} de {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="icon-sm"
                  disabled={page >= totalPages}
                  onClick={() => updateParams({ pagina: String(page + 1) })}
                  aria-label="Próxima página"
                >
                  <ChevronRight />
                </Button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}

function ProductsTable({ products, stale }: { products: ProductSummary[]; stale: boolean }) {
  const navigate = useNavigate()
  return (
    <Card className={stale ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
      <CardContent className="px-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-6">Produto</TableHead>
              <TableHead>SKU</TableHead>
              <TableHead className="hidden md:table-cell">Variações</TableHead>
              <TableHead className="pr-6 text-right">Preço</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {products.map((p) => (
              <TableRow
                key={p.id}
                className="cursor-pointer"
                onClick={() => navigate(`/produtos/${p.id}`)}
              >
                <TableCell className="max-w-80 pl-6">
                  <div className="flex items-center gap-3">
                    <ProductThumbnail url={p.imageUrl} alt={p.name} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Link
                          to={`/produtos/${p.id}`}
                          className="truncate font-medium hover:underline"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {p.name}
                        </Link>
                        {p.kind === 'kit' && <Badge variant="secondary">Kit</Badge>}
                      </div>
                      {p.brand && (
                        <p className="truncate text-sm text-muted-foreground">{p.brand}</p>
                      )}
                    </div>
                  </div>
                </TableCell>
                <TableCell className="font-mono text-xs">
                  {p.skus[0] ?? '—'}
                  {p.variantCount > 1 && (
                    <span className="ml-1 font-sans text-muted-foreground">
                      +{p.variantCount - 1}
                    </span>
                  )}
                </TableCell>
                <TableCell className="hidden md:table-cell">
                  {p.variantCount === 1 ? '—' : p.variantCount}
                </TableCell>
                <TableCell className="pr-6 text-right whitespace-nowrap">
                  {formatMoneyRange(p.priceMin, p.priceMax)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}

function ProductsTableSkeleton() {
  return (
    <Card>
      <CardContent className="space-y-3">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-10 w-full" />
        ))}
      </CardContent>
    </Card>
  )
}

function EmptyCatalog() {
  return (
    <Card>
      <CardContent className="flex flex-col items-center gap-4 py-14 text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Package className="size-6" aria-hidden />
        </span>
        <div className="space-y-1">
          <p className="font-medium">Nenhum produto cadastrado</p>
          <p className="max-w-md text-sm text-muted-foreground">
            Cadastre seus produtos com o mesmo SKU usado nos anúncios. Assim os pedidos dos canais
            baixam o estoque certo automaticamente.
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          <Button variant="outline" asChild>
            <Link to="/produtos/importar">
              <Upload />
              Importar planilha
            </Link>
          </Button>
          <Button asChild>
            <Link to="/produtos/novo">
              <Plus />
              Cadastrar primeiro produto
            </Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
