import { useNavigate } from 'react-router'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { SALES_CHANNEL_ORDER, SALES_CHANNELS, type SalesChannel } from '@/lib/sales-channels'

/** Endereço da aba Anúncios de cada canal (o Mercado Livre é o padrão). */
function channelListingsPath(channel: SalesChannel): string {
  return channel === 'mercadolivre' ? '/anuncios' : `/anuncios?canal=${channel}`
}

/**
 * Canal da aba Anúncios: trocar de canal abre a lista dele, sem os filtros do outro.
 * Seletor no mesmo estilo dos outros filtros, para não crescer com a lista de canais.
 */
export function ChannelTabs({ value }: { value: SalesChannel }) {
  const navigate = useNavigate()
  return (
    <div className="flex items-center gap-2">
      <span className="text-sm text-muted-foreground">Canal</span>
      <Select value={value} onValueChange={(v) => navigate(channelListingsPath(v as SalesChannel))}>
        <SelectTrigger className="w-48" aria-label="Canal">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {SALES_CHANNEL_ORDER.map((id) => {
            const info = SALES_CHANNELS[id]
            return (
              <SelectItem key={id} value={id} disabled={!info.available}>
                <span className={`size-2 rounded-full ${info.colorClass}`} aria-hidden />
                {info.label}
                {!info.available && <SoonTag />}
              </SelectItem>
            )
          })}
        </SelectContent>
      </Select>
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
