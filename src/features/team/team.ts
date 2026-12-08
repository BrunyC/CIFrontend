import type { UserRole } from '@/features/auth/auth-api'
import type { AssignableRole } from './team-api'

/** Mesmas regras do backend (identity), só para esconder o que não é permitido. */
export function canManageTeam(role: UserRole | undefined): boolean {
  return role === 'owner' || role === 'admin'
}

/** Papéis que quem está logado pode dar: o dono dá todos; o administrador, só operador. */
export function assignableRoles(role: UserRole | undefined): AssignableRole[] {
  if (role === 'owner') return ['admin', 'operator']
  if (role === 'admin') return ['operator']
  return []
}

/** Pode mudar o papel ou o acesso deste usuário? */
export function canManageMember(
  me: { id: string; role: UserRole } | undefined,
  member: { id: string; role: UserRole },
): boolean {
  if (!me || !canManageTeam(me.role)) return false
  if (member.id === me.id || member.role === 'owner') return false
  return me.role === 'owner' || member.role === 'operator'
}

/** Link do convite. O token vai no fragmento (#), que o navegador não envia ao servidor. */
export function invitationLink(origin: string, token: string): string {
  return `${origin}/convite#${token}`
}
