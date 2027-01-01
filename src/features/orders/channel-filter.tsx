import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { OrderChannel } from './orders-api'
import { CHANNEL_ALL, channelParamsFor } from './channel-params'
import {
  channelFilterOptions,
  MELI_ACCOUNT_PREFIX,
  useChannelAccounts,
} from './use-channel-accounts'

/** Seletor "Canal" com as contas do ML (quando há mais de uma). */
export function ChannelFilterSelect({
  id,
  channel,
  account,
  onChange,
  className,
}: {
  id?: string
  channel?: OrderChannel
  account?: string
  onChange: (params: { canal: string | null; conta: string | null }) => void
  className?: string
}) {
  const accounts = useChannelAccounts()
  return (
    <Select
      value={account ? MELI_ACCOUNT_PREFIX + account : (channel ?? CHANNEL_ALL)}
      onValueChange={(v) => onChange(channelParamsFor(v))}
    >
      <SelectTrigger id={id} className={className} aria-label={id ? undefined : 'Canal'}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={CHANNEL_ALL}>Todos os canais</SelectItem>
        {channelFilterOptions(accounts).map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
