import { useMutation, useQueryClient } from '@tanstack/react-query'
import { LoaderCircle, RefreshCw } from 'lucide-react'
import { useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { PageHeader } from '@/components/page-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ApiError } from '@/lib/api'
import { ClaimsPanel } from './claims-panel'
import { ConversationsPanel } from './conversations-panel'
import { messagesApi } from './messages-api'
import { QuestionsPanel } from './questions-panel'
import {
  claimKeys,
  conversationKeys,
  questionKeys,
  useClaimsSummary,
  useConversationsSummary,
  useQuestionsSummary,
} from './use-messages'

type Tab = 'perguntas' | 'pos-venda' | 'reclamacoes'

const TABS: Tab[] = ['perguntas', 'pos-venda', 'reclamacoes']

function plural(n: number, one: string, many: string): string {
  return n === 1 ? `1 ${one}` : `${n} ${many}`
}

/** /mensagens: perguntas, conversas pós-venda e reclamações do Mercado Livre. */
export function MessagesPage() {
  const [params, setParams] = useSearchParams()
  const tab: Tab = TABS.find((t) => t === params.get('aba')) ?? 'perguntas'
  const questions = useQuestionsSummary()
  const conversations = useConversationsSummary()
  const claims = useClaimsSummary()
  const queryClient = useQueryClient()

  const sync = useMutation({
    mutationFn: async (): Promise<string> => {
      if (tab === 'perguntas') {
        const n = (await messagesApi.sync()).unanswered
        await queryClient.invalidateQueries({ queryKey: questionKeys.all })
        return n === 0
          ? 'Nenhuma pergunta esperando resposta'
          : `${plural(n, 'pergunta', 'perguntas')} esperando resposta`
      }
      if (tab === 'pos-venda') {
        const n = (await messagesApi.syncConversations()).unread
        await queryClient.invalidateQueries({ queryKey: conversationKeys.all })
        return n === 0
          ? 'Nenhuma conversa não lida'
          : plural(n, 'conversa não lida', 'conversas não lidas')
      }
      const n = (await messagesApi.syncClaims()).open
      await queryClient.invalidateQueries({ queryKey: claimKeys.all })
      return n === 0
        ? 'Nenhuma reclamação aberta'
        : plural(n, 'reclamação aberta', 'reclamações abertas')
    },
    onSuccess: (message) => toast.success(message),
    onError: (err) =>
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível atualizar'),
  })

  function changeTab(value: string) {
    // Cada aba tem os próprios filtros: troca de aba começa do zero.
    setParams(value === 'perguntas' ? {} : { aba: value }, { replace: true })
  }

  const unanswered = questions.data?.unanswered ?? 0
  const unread = conversations.data?.unread ?? 0
  const openClaims = claims.data?.open ?? 0

  return (
    <div className="space-y-6">
      <PageHeader
        title="Mensagens"
        description="Perguntas nos seus anúncios, conversas com quem já comprou e reclamações no Mercado Livre. Responder rápido ajuda a vender e conta na reputação."
        actions={
          <Button variant="outline" onClick={() => sync.mutate()} disabled={sync.isPending}>
            {sync.isPending ? <LoaderCircle className="animate-spin" /> : <RefreshCw />}
            Atualizar
          </Button>
        }
      />

      <Tabs value={tab} onValueChange={changeTab}>
        <TabsList variant="line">
          <TabsTrigger value="perguntas">
            Perguntas
            {unanswered > 0 && <Badge className="ml-1">{unanswered}</Badge>}
          </TabsTrigger>
          <TabsTrigger value="pos-venda">
            Pós-venda
            {unread > 0 && <Badge className="ml-1">{unread}</Badge>}
          </TabsTrigger>
          <TabsTrigger value="reclamacoes">
            Reclamações
            {openClaims > 0 && (
              <Badge variant="destructive" className="ml-1">
                {openClaims}
              </Badge>
            )}
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {tab === 'perguntas' ? (
        <QuestionsPanel />
      ) : tab === 'pos-venda' ? (
        <ConversationsPanel />
      ) : (
        <ClaimsPanel />
      )}
    </div>
  )
}
