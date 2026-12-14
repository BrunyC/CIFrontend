import { z } from 'zod'

/**
 * Sem o modo JIT do zod: ele testa se pode usar `new Function`, e a política de
 * segurança da página (sem eval) registra esse teste como violação. Importado
 * primeiro no main.tsx, antes de qualquer schema ser criado.
 */
z.config({ jitless: true })
