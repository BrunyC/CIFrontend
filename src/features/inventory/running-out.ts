/** Quanto tempo o estoque dura, em texto curto. */
export function daysLeftText(daysLeft: number): string {
  if (daysLeft <= 0) return 'Acabou'
  if (daysLeft === 1) return 'Acaba em 1 dia'
  return `Acaba em ${daysLeft} dias`
}

/** Ritmo de vendas por dia, arredondado para leitura. */
export function dailySalesText(perDay: number): string {
  const value = perDay >= 10 ? Math.round(perDay) : Math.round(perDay * 10) / 10
  return `${value.toLocaleString('pt-BR')} por dia`
}
