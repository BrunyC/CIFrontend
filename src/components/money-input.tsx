import type { ComponentProps } from 'react'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from '@/components/ui/input-group'

/** Campo de valor em reais. O texto digitado é convertido com `parseMoneyInput`. */
export function MoneyInput(props: Omit<ComponentProps<typeof InputGroupInput>, 'type'>) {
  return (
    <InputGroup>
      <InputGroupAddon>
        <InputGroupText>R$</InputGroupText>
      </InputGroupAddon>
      <InputGroupInput inputMode="decimal" placeholder="0,00" autoComplete="off" {...props} />
    </InputGroup>
  )
}
