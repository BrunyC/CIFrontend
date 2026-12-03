# Cardoso Integrações: Frontend

Painel web da plataforma de gestão multicanal. É uma SPA em React que consome o `api-gateway` do backend.

## Stack

- **React 19 + Vite + TypeScript** (strict)
- **Tailwind CSS 4 + shadcn/ui**: os componentes ficam em `src/components/ui` e podem ser editados
- **React Router**: rotas
- **TanStack Query**: cache e estado das chamadas à API
- **React Hook Form + Zod**: formulários e validação
- **Vitest**: testes

## Como rodar

O backend precisa estar rodando (`npm run dev` na pasta `Backend`).

```bash
npm install
npm run dev        # http://localhost:5173
```

Em desenvolvimento, o Vite repassa `/api/*` para o gateway em `http://localhost:3000`. Assim, front e API ficam na mesma origem e o cookie de sessão funciona sem configurar CORS.

| Comando                | Descrição                                 |
| ---------------------- | ----------------------------------------- |
| `npm run dev`          | Servidor de desenvolvimento               |
| `npm run build`        | Typecheck + build de produção em `dist/`  |
| `npm run lint`         | ESLint                                    |
| `npm test`             | Testes (Vitest)                           |
| `npm run format`       | Formata tudo com Prettier (`.prettierrc`) |
| `npm run format:check` | Confere a formatação                      |

Commits passam por um hook de pre-commit (husky + lint-staged) que formata com Prettier os arquivos do commit. O hook é instalado pelo `npm install` (script `prepare`). Os componentes do shadcn em `src/components/ui` ficam fora (como o CLI gera).

O CI (GitHub Actions, [.github/workflows/ci.yml](.github/workflows/ci.yml)) roda `format:check`, `lint`, `test` e `build` em todo pull request e push na `main`.

## Estrutura

```
src/
├── components/
│   ├── ui/            componentes do shadcn/ui
│   ├── layout/        layout da área logada (menu lateral, topo, menu do usuário)
│   └── brand/         logo e nome do produto
├── features/
│   └── auth/          login, cadastro, sessão (AuthProvider) e proteção de rotas
├── lib/
│   └── api.ts         cliente HTTP: token, refresh automático, erros
└── pages/             páginas da área logada
```

## Autenticação

- O **access token** fica só em memória. Ao recarregar a página, a sessão é restaurada pelo cookie de refresh (`POST /api/auth/refresh`).
- O **refresh token** fica num cookie `httpOnly`, que o JavaScript não lê.
- Quando a API responde **401**, o cliente renova a sessão uma vez e repete a requisição. Renovações simultâneas compartilham a mesma chamada, porque o backend revoga a sessão se o mesmo refresh token for usado duas vezes.
- `RequireAuth` protege as rotas logadas. `GuestOnly` impede que quem já está logado abra login e cadastro.

## Personalizar a marca

- **Cor principal:** variável `--primary` em `src/index.css`
- **Nome e logo:** `src/components/brand/logo.tsx`
- **Favicon:** `public/favicon.svg`
