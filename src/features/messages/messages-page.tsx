import { useMutation, useQueryClient } from '@tanstack/react-query'
import { LoaderCircle, RefreshCw } from 'lucide-react'
import { useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { PageHeader } from '@/components/page-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ApiError } from '@/lib/api'
import { ConversationsPanel } from './conversations-panel'
import { messagesApi } from './messages-api'
import { QuestionsPanel } from './questions-panel'
import {
  conversationKeys,
  questionKeys,
  useConversationsSummary,
  useQuestionsSummary,
} from './use-messages'

type Tab = 'perguntas' | 'pos-venda'

function plural(n: number, one: string, many: string): string {
  return n === 1 ? `1 ${one}` : `${n} ${many}`
}

/** /mensagens: perguntas nos anúncios e conversas pós-venda do Mercado Livre. */
export function MessagesPage() {
  const [params, setParams] = useSearchParams()
  const tab: Tab = params.get('aba') === 'pos-venda' ? 'pos-venda' : 'perguntas'
  const questions = useQuestionsSummary()
  const conversations = useConversationsSummary()
  const queryClient = useQueryClient()

  const sync = useMutation({
    mutationFn: async () =>
      tab === 'perguntas'
        ? (await messagesApi.sync()).unanswered
        : (await messagesApi.syncConversations()).unread,
    onSuccess: (n) => {
      void queryClient.invalidateQueries({
        queryKey: tab === 'perguntas' ? questionKeys.all : conversationKeys.all,
      })
      if (tab === 'perguntas') {
        toast.success(
          n === 0
            ? 'Nenhuma pergunta esperando resposta'
            : `${plural(n, 'pergunta', 'perguntas')} esperando resposta`,
        )
      } else {
        toast.success(
          n === 0
            ? 'Nenhuma conversa não lida'
            : plural(n, 'conversa não lida', 'conversas não lidas'),
        )
      }
    },
    onError: (err) =>
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível atualizar'),
  })

  function changeTab(value: string) {
    // Cada aba tem os próprios filtros: troca de aba começa do zero.
    setParams(value === 'perguntas' ? {} : { aba: value }, { replace: true })
  }

  const unanswered = questions.data?.unanswered ?? 0
  const unread = conversations.data?.unread ?? 0

  return (
    <div className="space-y-6">
      <PageHeader
        title="Mensagens"
        description="Perguntas nos seus anúncios e conversas com quem já comprou no Mercado Livre. Responder rápido ajuda a vender e conta na reputação."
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
        </TabsList>
      </Tabs>

      {tab === 'perguntas' ? <QuestionsPanel /> : <ConversationsPanel />}
    </div>
  )
}
