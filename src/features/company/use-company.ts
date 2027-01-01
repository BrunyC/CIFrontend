import { useQuery } from '@tanstack/react-query'
import { companyApi } from './company-api'

/** Dados da empresa (mesma chave das telas Dados da empresa e Nota fiscal). */
export function useCompanyProfile() {
  return useQuery({
    queryKey: ['company'] as const,
    queryFn: ({ signal }) => companyApi.get(signal),
    staleTime: 60_000,
  })
}
