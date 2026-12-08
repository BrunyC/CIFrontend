import type { ReactNode } from 'react'
import { useCan, type OperatorPermission } from '@/features/auth/permissions'

/** Mostra o conteúdo só para quem tem a permissão (o backend também recusa). */
export function Can({
  permission,
  children,
  fallback = null,
}: {
  permission: OperatorPermission
  children: ReactNode
  fallback?: ReactNode
}) {
  return useCan(permission) ? children : fallback
}
