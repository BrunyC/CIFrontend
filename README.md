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

| Comando                | Descrição                                             |
| ---------------------- | ----------------------------------------------------- |
| `npm run verify`       | Tudo o que o CI confere, antes de abrir o PR          |
| `npm run dev`          | Servidor de desenvolvimento                           |
| `npm run build`        | Typecheck + build de produção em `dist/`              |
| `npm run lint`         | ESLint                                                |
| `npm test`             | Testes (Vitest), inclusive de componentes             |
| `npm run e2e`          | Ponta a ponta (Playwright, ver [e2e/](e2e/README.md)) |
| `npm run format`       | Formata tudo com Prettier (`.prettierrc`)             |
| `npm run format:check` | Confere a formatação                                  |
| `npm run check:bundle` | Confere o `dist/` antes de publicar                   |

Commits passam por um hook de pre-commit (husky + lint-staged) que formata com Prettier os arquivos do commit. O hook é instalado pelo `npm install` (script `prepare`). O Dependabot (`.github/dependabot.yml`) abre PRs agrupados de atualização toda segunda. Os componentes do shadcn em `src/components/ui` ficam fora (como o CLI gera).

Testes de componente ficam junto do componente (`*.test.tsx`), começam com `// @vitest-environment jsdom` e usam a Testing Library; `renderWithAuth` ([src/test/render.tsx](src/test/render.tsx)) simula a sessão. Os de ponta a ponta precisam do app e do backend rodando, por isso ficam fora do CI.

O CI (GitHub Actions, [.github/workflows/ci.yml](.github/workflows/ci.yml)) roda `format:check`, `lint`, `test`, `build` e `check:bundle` em todo pull request e push na `main`.

**Segredos:** tudo o que está em `dist/` vai para o navegador de qualquer pessoa. O front não guarda chave, senha nem token: tudo isso fica no backend. Variável `VITE_*` tem o valor embutido no build, então só pode ser pública e precisa entrar na lista `PUBLIC_ENV` de [scripts/check-bundle.mjs](scripts/check-bundle.mjs). O `check:bundle` falha com mapa de código-fonte, algo com cara de segredo (chave privada, JWT, chaves de nuvem, `secret`/`password`/`token` com valor) ou variável `VITE_*` fora da lista.

### Imagem Docker

```bash
docker build -t cardoso/frontend .
docker run -p 8080:8080 -e API_UPSTREAM=http://api-gateway:3000 cardoso/frontend
```

- O [Dockerfile](Dockerfile) faz o build (com o `check:bundle`) e serve o `dist/` pelo nginx sem root, na porta `8080`.
- Cabeçalhos de segurança: gerados no build a partir de [security-headers.ts](security-headers.ts) por [scripts/nginx-headers.mjs](scripts/nginx-headers.mjs), os mesmos do `vite preview`.
- `/api` vai para o `API_UPSTREAM` (o api-gateway) na mesma origem; o gateway deve contar esse proxy em `TRUST_PROXY`. `/storage` só é repassado se `STORAGE_UPSTREAM` estiver definido (ex.: `http://seaweedfs:8333`); com CDN em produção, deixe vazio.
- Cache: `assets/` (nomes com hash) por 1 ano; `index.html` sempre revalidado. Pacote que sumiu num deploy responde 404 (não o `index.html`), para o app recarregar sozinho.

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
