/**
 * Cadastro de novas lojas. Desligado enquanto a plataforma está em construção:
 * no lugar dos botões de cadastro, a página inicial e o login oferecem
 * "Quero conhecer" (formulário de contato).
 */
export const REGISTRATION_ENABLED = false

/** Texto do botão principal da página inicial. */
export const SIGNUP_CTA = REGISTRATION_ENABLED ? 'Criar conta' : 'Quero conhecer'
