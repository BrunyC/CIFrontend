import { z } from 'zod'
import type { LoginRequiredState } from './route-guards'

/** Nova senha com confirmação (mesmas regras do backend: 8 a 128 caracteres). */
export const newPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, 'A senha deve ter pelo menos 8 caracteres')
      .max(128, 'A senha deve ter no máximo 128 caracteres'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'As senhas não coincidem',
  })

export type NewPasswordForm = z.infer<typeof newPasswordSchema>

/** Sem o campo (backend antigo) conta como confirmado: não mostra o aviso. */
export function needsEmailConfirmation(user: { emailVerified?: boolean }): boolean {
  return user.emailVerified === false
}

/** Estado que faz a página inicial abrir a caixa de login. */
export const LOGIN_STATE: LoginRequiredState = { loginRequired: true }
