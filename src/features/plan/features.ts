import type { Me } from '@/features/auth/auth-api'

/**
 * Recursos personalizados da empresa (plano Avançado): menus, telas e ajustes
 * de layout feitos sob medida. O suporte liga cada um pela chave
 * (ex.: `menu-producao`) em `PUT /internal/tenants/:id/features`; o backend
 * só devolve as chaves enquanto o plano tiver personalização.
 */
export function hasFeature(me: Me | null | undefined, key: string): boolean {
  return !!me?.tenant.features?.includes(key)
}
