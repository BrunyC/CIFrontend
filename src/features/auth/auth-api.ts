import type { OperatorPermission } from './permissions'
import { api } from '@/lib/api'

export type UserRole = 'owner' | 'admin' | 'operator'

export const ROLE_LABELS: Record<UserRole, string> = {
  owner: 'Proprietário',
  admin: 'Administrador',
  operator: 'Operador',
}

export interface Me {
  user: {
    id: string
    name: string
    email: string
    /** E-mail atual confirmado pelo link (ausente em backends antigos = trata como confirmado). */
    emailVerified?: boolean
    role: UserRole
    /** Permissões extras do operador (dono e admin podem tudo). */
    permissions?: OperatorPermission[]
  }
  tenant: {
    id: string
    name: string
    /** Fim do teste grátis; null depois de assinar (ausente em backends antigos). */
    trialEndsAt?: string | null
    /** Recursos personalizados em vigor (plano com personalização). */
    features?: string[]
  }
}

export interface AccessTokenResponse {
  accessToken: string
  expiresIn: number
}

export interface LoginInput {
  email: string
  password: string
}

export interface RegisterInput {
  companyName: string
  name: string
  email: string
  password: string
}

export interface UpdateProfileInput {
  name?: string
  email?: string
  /** Obrigatória para trocar o e-mail. */
  currentPassword?: string
}

export interface ChangePasswordInput {
  currentPassword: string
  newPassword: string
}

/** Dados do convite mostrados antes de criar a conta. */
export interface InvitationPreview {
  companyName: string
  email: string
  role: UserRole
}

export interface AcceptInvitationInput {
  token: string
  name: string
  password: string
}

export const authApi = {
  login: (input: LoginInput) =>
    api<AccessTokenResponse>('/auth/login', { method: 'POST', body: input, auth: false }),

  register: (input: RegisterInput) =>
    api<AccessTokenResponse>('/auth/register', { method: 'POST', body: input, auth: false }),

  logout: () => api<void>('/auth/logout', { method: 'POST', auth: false }),

  me: () => api<Me>('/auth/me'),

  /** O token do convite vai no corpo (nunca na URL). */
  lookupInvitation: (token: string) =>
    api<InvitationPreview>('/auth/invitations/lookup', {
      method: 'POST',
      body: { token },
      auth: false,
    }),

  acceptInvitation: (input: AcceptInvitationInput) =>
    api<AccessTokenResponse>('/auth/invitations/accept', {
      method: 'POST',
      body: input,
      auth: false,
    }),

  updateProfile: (input: UpdateProfileInput) =>
    api<Me>('/auth/me', { method: 'PATCH', body: input }),

  /** "Esqueci minha senha": responde igual exista ou não a conta. */
  forgotPassword: (email: string) =>
    api<void>('/auth/password/forgot', { method: 'POST', body: { email }, auth: false }),

  /** Confere o link de redefinição e devolve o e-mail da conta. */
  lookupPasswordReset: (token: string) =>
    api<{ email: string }>('/auth/password/reset/lookup', {
      method: 'POST',
      body: { token },
      auth: false,
    }),

  /** Nova senha pelo link: encerra todas as sessões da conta. */
  resetPassword: (input: { token: string; password: string }) =>
    api<void>('/auth/password/reset', { method: 'POST', body: input, auth: false }),

  /** Confere o link "Não fui eu" e devolve o e-mail para onde a conta volta. */
  lookupAccountRecovery: (token: string) =>
    api<{ email: string }>('/auth/account/recover/lookup', {
      method: 'POST',
      body: { token },
      auth: false,
    }),

  /** "Não fui eu": volta o e-mail anterior com senha nova e encerra todas as sessões. */
  recoverAccount: (input: { token: string; password: string }) =>
    api<{ email: string }>('/auth/account/recover', {
      method: 'POST',
      body: input,
      auth: false,
    }),

  verifyEmail: (token: string) =>
    api<{ email: string }>('/auth/email/verify', {
      method: 'POST',
      body: { token },
      auth: false,
    }),

  resendVerification: () => api<void>('/auth/me/email/verification', { method: 'POST' }),

  /** As outras sessões (outros navegadores) são encerradas; esta continua. */
  changePassword: (input: ChangePasswordInput) =>
    api<void>('/auth/me/password', { method: 'POST', body: input }),
}
