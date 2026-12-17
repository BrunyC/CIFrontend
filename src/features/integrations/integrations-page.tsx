import { useQueryClient } from '@tanstack/react-query'
import { Can } from '@/components/can'
import { useCan } from '@/features/auth/permissions'
import {
  Building2,
  CircleAlert,
  CircleCheck,
  Download,
  ExternalLink,
  LoaderCircle,
  Plug,
  RefreshCw,
  ShoppingBag,
  Store,
  Unplug,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { toast } from 'sonner'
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
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { ApiError } from '@/lib/api'
import { cn } from '@/lib/utils'
import {
  blingCallbackMessage,
  callbackMessage,
  checksSummary,
  integrationsApi,
  nuvemshopCallbackMessage,
  type BlingAccount,
  type MeliAccount,
  type NuvemshopStore,
} from './integrations-api'
import {
  integrationKeys,
  useBlingAccounts,
  useMeliAccounts,
  useNuvemshopStores,
} from './use-integrations'

/** Parâmetro do resultado da conexão, um por integração. */
const CALLBACK_PARAMS = ['mercadolivre', 'nuvemshop', 'bling']

const DATE = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

/** /integracoes: contas dos canais de venda. */
export function IntegrationsPage() {
  const [params, setParams] = useSearchParams()
  const [result, setResult] = useState(
    () =>
      callbackMessage(params.get('mercadolivre'), params.get('motivo')) ??
      nuvemshopCallbackMessage(params.get('nuvemshop'), params.get('motivo')) ??
      blingCallbackMessage(params.get('bling'), params.get('motivo')),
  )
  const queryClient = useQueryClient()

  // Voltou do Mercado Livre, da Nuvemshop ou do Bling: mostra o resultado uma vez e limpa a URL.
  const handled = useRef(false)
  useEffect(() => {
    if (handled.current || !CALLBACK_PARAMS.some((p) => params.has(p))) return
    handled.current = true
    if (result?.ok) toast.success(result.message)
    void queryClient.invalidateQueries({ queryKey: integrationKeys.all })
    setParams({}, { replace: true })
  }, [params, result, setParams, queryClient])

  return (
    <div className="space-y-6">
      <PageHeader
        title="Integrações"
        description="Conecte seus canais de venda e o seu ERP para importar pedidos e manter o estoque em dia."
      />

      {import.meta.env.DEV && window.location.hostname === 'localhost' && (
        <Alert>
          <CircleAlert />
          <AlertTitle>Ambiente de desenvolvimento</AlertTitle>
          <AlertDescription>
            Para conectar, rode <code>npm run tunnel</code> no backend e abra o sistema pelo domínio
            do ngrok. Por <code>localhost</code> o retorno do Mercado Livre, da Nuvemshop e do Bling
            não chega.
          </AlertDescription>
        </Alert>
      )}

      {result && !result.ok && (
        <Alert variant="destructive">
          <CircleAlert />
          <AlertTitle>Conexão não concluída</AlertTitle>
          <AlertDescription>
            {result.message}
            <Button variant="link" className="ml-2 h-auto p-0" onClick={() => setResult(null)}>
              Fechar
            </Button>
          </AlertDescription>
        </Alert>
      )}

      <MercadoLivreCard />

      <NuvemshopCard />

      <BlingCard />

      <ComingSoonCard
        icon={Store}
        title="Shopee"
        description="Pedidos da Shopee junto com os demais canais."
      />
    </div>
  )
}

function MercadoLivreCard() {
  const accounts = useMeliAccounts()
  const canManage = useCan('integrations.manage')
  const [connecting, setConnecting] = useState(false)
  const [connectError, setConnectError] = useState<string | null>(null)
  const notConfigured = accounts.error instanceof ApiError && accounts.error.status === 503
  const active = accounts.data?.filter((a) => a.status === 'active') ?? []
  const lost = accounts.data?.filter((a) => a.status === 'disconnected') ?? []

  /** Sem `mlUserId`: conta nova. Com ele: reconecta só aquela conta. */
  async function connect(mlUserId?: string) {
    setConnecting(true)
    setConnectError(null)
    try {
      const { authorizationUrl } = mlUserId
        ? await integrationsApi.reconnectMeli(mlUserId)
        : await integrationsApi.authorizeMeli()
      window.location.assign(authorizationUrl)
    } catch (err) {
      setConnectError(err instanceof ApiError ? err.message : 'Não foi possível iniciar a conexão.')
      setConnecting(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Store className="size-5 text-muted-foreground" aria-hidden />
          Mercado Livre
        </CardTitle>
        <CardDescription>
          Anúncios, pedidos e estoque. Você autoriza o acesso no site do Mercado Livre; a senha da
          sua conta não passa por aqui.
        </CardDescription>
        {!notConfigured && !accounts.isPending && canManage && (
          <CardAction>
            <Button onClick={() => void connect()} disabled={connecting}>
              {connecting ? <LoaderCircle className="animate-spin" /> : <Plug />}
              {active.length > 0 ? 'Conectar outra conta' : 'Conectar'}
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="space-y-3">
        {connectError && (
          <Alert variant="destructive">
            <CircleAlert />
            <AlertDescription>{connectError}</AlertDescription>
          </Alert>
        )}
        {accounts.isPending ? (
          <Skeleton className="h-16 w-full" />
        ) : notConfigured ? (
          <p className="text-sm text-muted-foreground">
            A integração com o Mercado Livre ainda não está configurada no servidor.
          </p>
        ) : accounts.isError ? (
          <p className="text-sm text-destructive">Não foi possível carregar as contas.</p>
        ) : accounts.data.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhuma conta conectada.</p>
        ) : (
          <ul className="divide-y rounded-lg border">
            {[...active, ...lost].map((account) => (
              <AccountRow
                key={account.mlUserId}
                account={account}
                reconnecting={connecting}
                onReconnect={() => connect(account.mlUserId)}
              />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

function AccountRow({
  account,
  reconnecting,
  onReconnect,
}: {
  account: MeliAccount
  reconnecting: boolean
  onReconnect: () => Promise<void>
}) {
  const queryClient = useQueryClient()
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [checking, setChecking] = useState(false)
  const checkRunning = checking || account.checks.running
  const isActive = account.status === 'active'

  async function disconnect() {
    setBusy(true)
    try {
      await integrationsApi.disconnectMeli(account.mlUserId)
      await queryClient.invalidateQueries({ queryKey: integrationKeys.all })
      toast.success(`Conta ${account.nickname} desconectada`)
      setConfirming(false)
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível desconectar.')
    } finally {
      setBusy(false)
    }
  }

  async function check() {
    setChecking(true)
    try {
      await integrationsApi.checkMeli(account.mlUserId)
      await queryClient.invalidateQueries({ queryKey: integrationKeys.all })
      toast.success(`Conferindo ${account.nickname} no Mercado Livre`, {
        description: 'Pedidos, anúncios e avisos que não chegaram são conferidos em segundo plano.',
      })
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível conferir agora.')
    } finally {
      setChecking(false)
    }
  }

  async function syncOrders() {
    setSyncing(true)
    try {
      await integrationsApi.syncMeliOrders(account.mlUserId)
      toast.success(`Importando os pedidos dos últimos 30 dias de ${account.nickname}`, {
        description: 'Eles aparecem em Pedidos em alguns instantes.',
      })
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível importar os pedidos.')
    } finally {
      setSyncing(false)
    }
  }

  return (
    <li className="flex flex-wrap items-center gap-3 p-3">
      {isActive ? (
        <CircleCheck className="size-5 shrink-0 text-success" aria-hidden />
      ) : (
        <Unplug className="size-5 shrink-0 text-muted-foreground" aria-hidden />
      )}
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2 font-medium">
          <span className="truncate">{account.nickname}</span>
          <Badge variant={isActive ? 'secondary' : 'outline'}>
            {isActive ? 'Conectada' : 'Desconectada'}
          </Badge>
        </p>
        <p className="text-sm text-muted-foreground">
          {isActive
            ? `Conectada em ${DATE.format(new Date(account.connectedAt))}`
            : disconnectedText(account)}
        </p>
        {isActive && (
          <div className="mt-1 space-y-0.5 text-xs text-muted-foreground">
            {checksSummary(account.checks, new Date()).map((line) => (
              <p key={line}>{line}</p>
            ))}
            {account.checks.missedFeedsError && (
              <p className="text-warning-foreground">
                Não foi possível ler os avisos perdidos: {account.checks.missedFeedsError}
              </p>
            )}
            {account.userProductSeller === false && (
              <p className="text-warning-foreground">
                Esta conta ainda está no modelo antigo de anúncios do Mercado Livre: por enquanto a
                plataforma não publica nela. Importar e vincular os anúncios funciona normalmente.
              </p>
            )}
            {account.mercadoEnvios === false && (
              <p className="text-warning-foreground">
                Esta conta está sem Mercado Envios: a plataforma não publica nela, porque os
                anúncios ficariam sem envio e as vendas chegariam sem etiqueta. Ative o Mercado
                Envios nas preferências de venda da conta, no site do Mercado Livre.
              </p>
            )}
          </div>
        )}
      </div>
      {isActive ? (
        <>
          <Button
            variant="outline"
            size="sm"
            disabled={checkRunning}
            onClick={() => void check()}
            title="Confere pedidos, anúncios e avisos que o Mercado Livre não conseguiu entregar"
          >
            <RefreshCw className={cn(checkRunning && 'animate-spin')} />
            {checkRunning ? 'Conferindo…' : 'Conferir agora'}
          </Button>
          <Button variant="outline" size="sm" disabled={syncing} onClick={() => void syncOrders()}>
            {syncing ? <LoaderCircle className="animate-spin" /> : <Download />}
            Importar pedidos
          </Button>
          <Can permission="integrations.manage">
            <Button variant="outline" size="sm" onClick={() => setConfirming(true)}>
              Desconectar
            </Button>
          </Can>
        </>
      ) : (
        <Can permission="integrations.manage">
          <Button
            variant="outline"
            size="sm"
            disabled={reconnecting}
            onClick={() => void onReconnect()}
          >
            Reconectar
          </Button>
        </Can>
      )}

      <AlertDialog open={confirming} onOpenChange={(open) => !busy && setConfirming(open)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Desconectar {account.nickname}?</AlertDialogTitle>
            <AlertDialogDescription>
              Pedidos e estoque dessa conta deixam de ser sincronizados. Os anúncios continuam no
              Mercado Livre e você pode reconectá-la quando quiser.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={busy}
              onClick={(e) => {
                e.preventDefault()
                void disconnect()
              }}
            >
              {busy && <LoaderCircle className="animate-spin" />}
              Desconectar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </li>
  )
}

function disconnectedText(account: MeliAccount): string {
  const when = account.disconnectedAt ? ` em ${DATE.format(new Date(account.disconnectedAt))}` : ''
  switch (account.disconnectReason) {
    case 'user_request':
      return `Desconectada por você${when}.`
    case 'account_closed':
      return `Desconectada no encerramento da conta${when}. Reconecte para voltar a sincronizar.`
    case 'revoked':
      return `O acesso foi removido no Mercado Livre${when}. Reconecte para voltar a sincronizar.`
    default:
      return `O Mercado Livre deixou de aceitar o acesso${when}. Reconecte para voltar a sincronizar.`
  }
}

function NuvemshopCard() {
  const stores = useNuvemshopStores()
  const canManage = useCan('integrations.manage')
  const [connecting, setConnecting] = useState(false)
  const [connectError, setConnectError] = useState<string | null>(null)
  const notConfigured = stores.error instanceof ApiError && stores.error.status === 503
  const active = stores.data?.filter((s) => s.status === 'active') ?? []
  const lost = stores.data?.filter((s) => s.status === 'disconnected') ?? []

  /** Conectar e reconectar são o mesmo fluxo: a Nuvemshop autoriza a loja logada. */
  async function connect() {
    setConnecting(true)
    setConnectError(null)
    try {
      const { authorizationUrl } = await integrationsApi.authorizeNuvemshop()
      window.location.assign(authorizationUrl)
    } catch (err) {
      setConnectError(err instanceof ApiError ? err.message : 'Não foi possível iniciar a conexão.')
      setConnecting(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ShoppingBag className="size-5 text-muted-foreground" aria-hidden />
          Nuvemshop
        </CardTitle>
        <CardDescription>
          Sua loja própria na Nuvemshop: anúncios, pedidos e estoque. Você autoriza o acesso no
          painel da Nuvemshop; a senha da loja não passa por aqui.
        </CardDescription>
        {!notConfigured && !stores.isPending && canManage && (
          <CardAction>
            <Button onClick={() => void connect()} disabled={connecting}>
              {connecting ? <LoaderCircle className="animate-spin" /> : <Plug />}
              {active.length > 0 ? 'Conectar outra loja' : 'Conectar'}
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="space-y-3">
        {connectError && (
          <Alert variant="destructive">
            <CircleAlert />
            <AlertDescription>{connectError}</AlertDescription>
          </Alert>
        )}
        {stores.isPending ? (
          <Skeleton className="h-16 w-full" />
        ) : notConfigured ? (
          <p className="text-sm text-muted-foreground">
            A integração com a Nuvemshop ainda não está configurada no servidor.
          </p>
        ) : stores.isError ? (
          <p className="text-sm text-destructive">Não foi possível carregar as lojas.</p>
        ) : stores.data.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhuma loja conectada.</p>
        ) : (
          <ul className="divide-y rounded-lg border">
            {[...active, ...lost].map((store) => (
              <StoreRow
                key={store.storeId}
                store={store}
                reconnecting={connecting}
                onReconnect={connect}
              />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

function StoreRow({
  store,
  reconnecting,
  onReconnect,
}: {
  store: NuvemshopStore
  reconnecting: boolean
  onReconnect: () => Promise<void>
}) {
  const queryClient = useQueryClient()
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const isActive = store.status === 'active'

  async function disconnect() {
    setBusy(true)
    try {
      await integrationsApi.disconnectNuvemshop(store.storeId)
      await queryClient.invalidateQueries({ queryKey: integrationKeys.all })
      toast.success(`Loja ${store.name} desconectada`)
      setConfirming(false)
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível desconectar.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <li className="flex flex-wrap items-center gap-3 p-3">
      {isActive ? (
        <CircleCheck className="size-5 shrink-0 text-success" aria-hidden />
      ) : (
        <Unplug className="size-5 shrink-0 text-muted-foreground" aria-hidden />
      )}
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2 font-medium">
          <span className="truncate">{store.name}</span>
          <Badge variant={isActive ? 'secondary' : 'outline'}>
            {isActive ? 'Conectada' : 'Desconectada'}
          </Badge>
        </p>
        <p className="text-sm text-muted-foreground">
          {isActive
            ? `Conectada em ${DATE.format(new Date(store.connectedAt))}`
            : storeDisconnectedText(store)}
        </p>
        {store.url && (
          <a
            href={store.url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs text-muted-foreground underline-offset-4 hover:underline"
          >
            {store.url.replace(/^https?:\/\//, '')}
            <ExternalLink className="size-3" aria-hidden />
          </a>
        )}
        {isActive && !store.webhooksRegistered && (
          <p className="mt-1 text-xs text-warning-foreground">
            Não foi possível cadastrar o aviso de desinstalação nesta loja: se o app for removido na
            Nuvemshop, a desconexão só aparece aqui mais tarde. Reconecte para tentar de novo.
          </p>
        )}
      </div>
      <Can permission="integrations.manage">
        {isActive ? (
          <Button variant="outline" size="sm" onClick={() => setConfirming(true)}>
            Desconectar
          </Button>
        ) : (
          <Button
            variant="outline"
            size="sm"
            disabled={reconnecting}
            onClick={() => void onReconnect()}
          >
            Reconectar
          </Button>
        )}
      </Can>

      <AlertDialog open={confirming} onOpenChange={(open) => !busy && setConfirming(open)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Desconectar {store.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              A plataforma deixa de acessar esta loja. O app continua instalado na Nuvemshop: para
              removê-lo de vez, desinstale em Aplicativos, no painel da sua loja. Você pode
              reconectar quando quiser.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={busy}
              onClick={(e) => {
                e.preventDefault()
                void disconnect()
              }}
            >
              {busy && <LoaderCircle className="animate-spin" />}
              Desconectar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </li>
  )
}

function storeDisconnectedText(store: NuvemshopStore): string {
  const when = store.disconnectedAt ? ` em ${DATE.format(new Date(store.disconnectedAt))}` : ''
  switch (store.disconnectReason) {
    case 'user_request':
      return `Desconectada por você${when}.`
    case 'account_closed':
      return `Desconectada no encerramento da conta${when}. Reconecte para voltar a sincronizar.`
    case 'revoked':
      return `O app foi desinstalado na Nuvemshop${when}. Reconecte para voltar a sincronizar.`
    default:
      return `A Nuvemshop deixou de aceitar o acesso${when}. Reconecte para voltar a sincronizar.`
  }
}

function BlingCard() {
  const accounts = useBlingAccounts()
  const canManage = useCan('integrations.manage')
  const [connecting, setConnecting] = useState(false)
  const [connectError, setConnectError] = useState<string | null>(null)
  const notConfigured = accounts.error instanceof ApiError && accounts.error.status === 503
  const active = accounts.data?.filter((a) => a.status === 'active') ?? []
  const lost = accounts.data?.filter((a) => a.status === 'disconnected') ?? []

  /** Conectar e reconectar são o mesmo fluxo: o Bling autoriza a conta logada. */
  async function connect() {
    setConnecting(true)
    setConnectError(null)
    try {
      const { authorizationUrl } = await integrationsApi.authorizeBling()
      window.location.assign(authorizationUrl)
    } catch (err) {
      setConnectError(err instanceof ApiError ? err.message : 'Não foi possível iniciar a conexão.')
      setConnecting(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Building2 className="size-5 text-muted-foreground" aria-hidden />
          Bling (ERP)
        </CardTitle>
        <CardDescription>
          Para quem já usa o Bling. Você autoriza o acesso no site do Bling; a senha da sua conta
          não passa por aqui. Por enquanto só a conexão: produtos, estoque, pedidos e notas chegam
          nas próximas etapas.
        </CardDescription>
        {!notConfigured && !accounts.isPending && canManage && active.length === 0 && (
          <CardAction>
            <Button onClick={() => void connect()} disabled={connecting}>
              {connecting ? <LoaderCircle className="animate-spin" /> : <Plug />}
              Conectar
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="space-y-3">
        {connectError && (
          <Alert variant="destructive">
            <CircleAlert />
            <AlertDescription>{connectError}</AlertDescription>
          </Alert>
        )}
        {accounts.isPending ? (
          <Skeleton className="h-16 w-full" />
        ) : notConfigured ? (
          <p className="text-sm text-muted-foreground">
            A integração com o Bling ainda não está configurada no servidor.
          </p>
        ) : accounts.isError ? (
          <p className="text-sm text-destructive">Não foi possível carregar as contas.</p>
        ) : accounts.data.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhuma conta conectada.</p>
        ) : (
          <ul className="divide-y rounded-lg border">
            {[...active, ...lost].map((account) => (
              <BlingAccountRow
                key={account.companyId}
                account={account}
                reconnecting={connecting}
                onReconnect={connect}
              />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

function BlingAccountRow({
  account,
  reconnecting,
  onReconnect,
}: {
  account: BlingAccount
  reconnecting: boolean
  onReconnect: () => Promise<void>
}) {
  const queryClient = useQueryClient()
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const isActive = account.status === 'active'

  async function disconnect() {
    setBusy(true)
    try {
      await integrationsApi.disconnectBling(account.companyId)
      await queryClient.invalidateQueries({ queryKey: integrationKeys.all })
      toast.success(`Conta ${account.name} desconectada`)
      setConfirming(false)
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível desconectar.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <li className="flex flex-wrap items-center gap-3 p-3">
      {isActive ? (
        <CircleCheck className="size-5 shrink-0 text-success" aria-hidden />
      ) : (
        <Unplug className="size-5 shrink-0 text-muted-foreground" aria-hidden />
      )}
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2 font-medium">
          <span className="truncate">{account.name}</span>
          <Badge variant={isActive ? 'secondary' : 'outline'}>
            {isActive ? 'Conectada' : 'Desconectada'}
          </Badge>
        </p>
        <p className="text-sm text-muted-foreground">
          {isActive
            ? `Conectada em ${DATE.format(new Date(account.connectedAt))}`
            : blingDisconnectedText(account)}
        </p>
      </div>
      <Can permission="integrations.manage">
        {isActive ? (
          <Button variant="outline" size="sm" onClick={() => setConfirming(true)}>
            Desconectar
          </Button>
        ) : (
          <Button
            variant="outline"
            size="sm"
            disabled={reconnecting}
            onClick={() => void onReconnect()}
          >
            Reconectar
          </Button>
        )}
      </Can>

      <AlertDialog open={confirming} onOpenChange={(open) => !busy && setConfirming(open)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Desconectar {account.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              A plataforma deixa de acessar esta conta do Bling e o acesso é revogado lá. Nada é
              apagado no Bling, e você pode reconectar quando quiser.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={busy}
              onClick={(e) => {
                e.preventDefault()
                void disconnect()
              }}
            >
              {busy && <LoaderCircle className="animate-spin" />}
              Desconectar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </li>
  )
}

function blingDisconnectedText(account: BlingAccount): string {
  const when = account.disconnectedAt ? ` em ${DATE.format(new Date(account.disconnectedAt))}` : ''
  switch (account.disconnectReason) {
    case 'user_request':
      return `Desconectada por você${when}.`
    case 'account_closed':
      return `Desconectada no encerramento da conta${when}. Reconecte para voltar a sincronizar.`
    default:
      return `O Bling deixou de aceitar o acesso${when}. Reconecte para voltar a sincronizar.`
  }
}

function ComingSoonCard({
  icon: Icon,
  title,
  description,
}: {
  icon: typeof Store
  title: string
  description: string
}) {
  return (
    <Card className="opacity-70">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Icon className="size-5 text-muted-foreground" aria-hidden />
          {title}
        </CardTitle>
        <CardDescription>{description}</CardDescription>
        <CardAction>
          <Badge variant="outline">Em breve</Badge>
        </CardAction>
      </CardHeader>
    </Card>
  )
}
