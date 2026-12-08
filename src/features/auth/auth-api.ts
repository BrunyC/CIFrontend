import { api } from '@/lib/api'

export type UserRole = 'owner' | 'admin' | 'operator'

export interface Me {
  user: { id: string; name: string; email: string; role: UserRole }
  tenant: { id: string; name: string }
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

export const authApi = {
  login: (input: LoginInput) =>
    api<AccessTokenResponse>('/auth/login', { method: 'POST', body: input, auth: false }),

  register: (input: RegisterInput) =>
    api<AccessTokenResponse>('/auth/register', { method: 'POST', body: input, auth: false }),

  logout: () => api<void>('/auth/logout', { method: 'POST', auth: false }),

  me: () => api<Me>('/auth/me'),

  updateProfile: (input: UpdateProfileInput) =>
    api<Me>('/auth/me', { method: 'PATCH', body: input }),

  /** As outras sessões (outros navegadores) são encerradas; esta continua. */
  changePassword: (input: ChangePasswordInput) =>
    api<void>('/auth/me/password', { method: 'POST', body: input }),
}
