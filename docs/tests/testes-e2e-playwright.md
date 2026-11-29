# Testes E2E com Playwright

Testes end-to-end verificam o comportamento da aplicação como um usuário ou navegador real: navegação, interação com a interface e integração entre módulos do browser, como IndexedDB e Web Crypto.

## Configuração atual

- Os testes ficam em `app/modules/safe-storage/e2e/`.
- `playwright.config.ts` inicia `pnpm dev` em `http://127.0.0.1:4173` automaticamente.
- O projeto de navegador configurado é Chromium.
- Em falhas, o trace é preservado para investigação.
- O script `pnpm test:e2e` executa a suíte completa.

Instale o browser uma vez por ambiente:

```sh
pnpm exec playwright install chromium
```

Em Linux, se faltarem bibliotecas do sistema:

```sh
pnpm exec playwright install-deps chromium
```

## Executar

```sh
pnpm test:e2e
```

Para executar um arquivo específico:

```sh
pnpm exec playwright test StoresLargeEncryptedPayload.spec.ts
```

Para abrir o browser durante a execução:

```sh
pnpm exec playwright test --headed
```

Não é necessário iniciar `pnpm dev` manualmente: o `webServer` da configuração inicia e encerra o servidor de teste.

## Criar um teste

Adicione arquivos `*.spec.ts` à pasta `app/modules/safe-storage/e2e/`. Prefira nomes que descrevam o caso de uso. Use `page` para interagir com a aplicação e `expect` para verificar resultados observáveis:

```ts
import { expect, test } from '@playwright/test'

test('exibe o estado inicial do cofre', async ({ page }) => {
  await page.goto('/')

  await expect(page.getByRole('heading', { name: 'Cofre local com Passkey' }))
    .toBeVisible()
  await expect(page.getByText('Bloqueado')).toBeVisible()
})
```

## Boas práticas

- Verifique o resultado observável, não detalhes internos da implementação.
- Use locators acessíveis, como `getByRole`, `getByLabel` e `getByText`.
- Para testes com IndexedDB, use chaves únicas e remova os registros criados ao final.
- Não dependa de uma Passkey física ou de dados que já existam no perfil do browser.
- Mantenha os testes independentes, pois `fullyParallel` está habilitado.
- Testes de detalhes criptográficos isolados são normalmente mais rápidos e estáveis como testes unitários; reserve E2E para integrações reais do browser.

Um exemplo atual de persistência de envelope grande no IndexedDB está em `app/modules/safe-storage/e2e/StoresLargeEncryptedPayload.spec.ts`.
