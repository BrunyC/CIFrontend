import { api } from '@/lib/api'
import type { UserRole } from '@/features/auth/auth-api'
import type { OperatorPermission } from '@/features/auth/permissions'

export type AssignableRole = Exclude<UserRole, 'owner'>
export type UserStatus = 'active' | 'disabled'

export interface TeamUser {
  id: string
  name: string
  email: string
  role: UserRole
  status: UserStatus
  /** Permissões extras (só operadores). */
  permissions: OperatorPermission[]
  lastLoginAt: string | null
  createdAt: string
}

export interface Invitation {
  id: string
  email: string
  role: UserRole
  invitedBy: string | null
  expiresAt: string
  expired: boolean
  createdAt: string
}

export interface Team {
  users: TeamUser[]
  invitations: Invitation[]
}

export interface CreatedInvitation {
  invitation: Invitation
  /** Só vem na criação: o link não pode ser recuperado depois. */
  token: string
}

export const teamApi = {
  list: (signal?: AbortSignal) => api<Team>('/team', { signal }),

  invite: (input: { email: string; role: AssignableRole }) =>
    api<CreatedInvitation>('/team/invitations', { method: 'POST', body: input }),

  revokeInvitation: (id: string) =>
    api<void>(`/team/invitations/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  updateUser: (
    id: string,
    input: { role?: AssignableRole; status?: UserStatus; permissions?: OperatorPermission[] },
  ) => api<TeamUser>(`/team/users/${encodeURIComponent(id)}`, { method: 'PATCH', body: input }),
}
