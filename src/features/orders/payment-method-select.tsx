import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  isPaymentMethod,
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHODS,
  type PaymentMethod,
} from './payment'

/** Escolha da forma de pagamento (ou de reembolso). */
export function PaymentMethodSelect({
  id,
  value,
  onChange,
  invalid,
}: {
  id: string
  value: PaymentMethod | null
  onChange: (method: PaymentMethod) => void
  invalid?: boolean
}) {
  return (
    <Select value={value ?? ''} onValueChange={(v) => isPaymentMethod(v) && onChange(v)}>
      <SelectTrigger id={id} className="w-full" aria-invalid={invalid || undefined}>
        <SelectValue placeholder="Escolha" />
      </SelectTrigger>
      <SelectContent>
        {PAYMENT_METHODS.map((m) => (
          <SelectItem key={m} value={m}>
            {PAYMENT_METHOD_LABELS[m]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
