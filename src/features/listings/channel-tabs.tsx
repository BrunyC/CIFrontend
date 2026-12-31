import { useNavigate } from 'react-router'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { SALES_CHANNEL_ORDER, SALES_CHANNELS, type SalesChannel } from '@/lib/sales-channels'

/** Endereço da aba Anúncios de cada canal (o Mercado Livre é o padrão). */
function channelListingsPath(channel: SalesChannel): string {
  return channel === 'mercadolivre' ? '/anuncios' : `/anuncios?canal=${channel}`
}

/** Canal da aba Anúncios: trocar de canal abre a lista dele, sem os filtros do outro. */
export function ChannelTabs({ value }: { value: SalesChannel }) {
  const navigate = useNavigate()
  return (
    <div className="flex min-w-0 items-center gap-2">
      <span className="text-sm text-muted-foreground">Canal</span>
      <Tabs
        className="min-w-0"
        value={value}
        onValueChange={(v) => navigate(channelListingsPath(v as SalesChannel))}
      >
        {/* No celular os canais rolam para o lado em vez de cortar o último. */}
        <TabsList aria-label="Canal" className="max-w-full justify-start overflow-x-auto">
          {SALES_CHANNEL_ORDER.map((id) => {
            const info = SALES_CHANNELS[id]
            return (
              <TabsTrigger key={id} value={id} disabled={!info.available}>
                <span className={`size-2 rounded-full ${info.colorClass}`} aria-hidden />
                {info.label}
                {!info.available && <SoonTag />}
              </TabsTrigger>
            )
          })}
        </TabsList>
      </Tabs>
    </div>
  )
}

export function SoonTag() {
  return (
    <span className="rounded-full bg-warning/20 px-1.5 py-px text-[0.65rem] font-medium text-warning-foreground">
      Em breve
    </span>
  )
}
