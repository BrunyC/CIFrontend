# Testes de ponta a ponta (Playwright)

Rodam no navegador contra o app de verdade: o front (`npm run dev`) e os serviços do Backend precisam estar no ar. Não rodam no CI.

```powershell
npx playwright install chromium   # só na primeira vez
$env:E2E_EMAIL = '<e-mail da conta de testes>'
$env:E2E_PASSWORD = '<senha>'
npm run e2e
```

- Use uma conta só de testes (a "Loja Testes"); nunca a de uma loja real. As credenciais vêm só do ambiente.
- `E2E_BASE_URL` muda o endereço (padrão `http://localhost:5173`).
- Cada rodada cadastra um produto `Camiseta E2E <id>` e um pedido manual com ele na conta de testes.
- O cadastro de loja (`signup.spec.ts`) cria uma conta nova `e2e-<id>@cardoso.test` a cada execução, por isso só roda com `E2E_SIGNUP=1`.
- Cada teste entra pela API (`signIn`), porque o backend troca o refresh token a cada uso e revoga a sessão se um token já usado voltar; uma sessão salva não pode ser reaproveitada entre testes.
- Falhas deixam captura de tela e trace em `test-results/` (`npx playwright show-trace <arquivo>`); o relatório fica em `playwright-report/`. As duas pastas ficam fora do git.
