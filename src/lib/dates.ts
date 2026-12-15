/** Data e hora curtas ("15/12/2026, 17:40"). */
export const dateTime = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

/** Data curta ("15/12/2026"). */
export const date = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' })
