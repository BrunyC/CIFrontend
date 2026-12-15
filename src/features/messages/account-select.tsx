import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

/** Filtro por conta do Mercado Livre (só aparece com 2 ou mais contas). */
export function AccountSelect({
  id,
  value,
  accounts,
  onChange,
}: {
  id: string
  value: string | undefined
  accounts: { id: string; nickname: string }[]
  /** null = todas as contas. */
  onChange: (value: string | null) => void
}) {
  return (
    <div className="grid gap-1 sm:ml-auto">
      <Label htmlFor={id} className="text-xs text-muted-foreground">
        Conta
      </Label>
      <Select value={value ?? 'todas'} onValueChange={(v) => onChange(v === 'todas' ? null : v)}>
        <SelectTrigger id={id} className="w-56">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="todas">Todas as contas</SelectItem>
          {accounts.map((a) => (
            <SelectItem key={a.id} value={a.id}>
              {a.nickname}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
