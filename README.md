# Passkey Secure Vault

Aplicação de exemplo Nuxt 3 + Vue 3 + Pinia que usa o módulo local [safe-storage](./app/modules/safe-storage/README.md) para cifrar notas com WebAuthn PRF, HKDF-SHA-256 e AES-GCM-256 e persistir envelopes no IndexedDB.

O código da aplicação (página, store de notas e tutorial) permanece em `app/`. O módulo reutilizável e seu guia estão em `app/modules/safe-storage/`. O módulo [financial](./app/modules/financial/README.md) adiciona o resumo financeiro local em `/finances` usando o mesmo cofre cifrado; o [índice de módulos](./app/modules/README.md) lista os módulos disponíveis.
As decisões visuais e os tokens do shadcn-vue estão documentados no [design system](./docs/design-system/README.md).

## Executar

Use Node.js 24 LTS (Krypton), conforme definido em `.nvmrc`, e depois instale as dependências:

```sh
nvm use
corepack pnpm install
corepack pnpm dev
```

WebAuthn exige contexto seguro: use `localhost` ou HTTPS. A primeira operação registra a Passkey e autentica novamente para obter o resultado PRF. Depois, use **Desbloquear com Passkey** após recarregar ou bloquear. O service worker do PWA armazena os recursos necessários para abrir a aplicação offline; a autenticação PRF continua dependendo do autenticador.

Comandos de validação:

```sh
corepack pnpm test
corepack pnpm test:watch
corepack pnpm exec playwright install chromium
corepack pnpm test:e2e
corepack pnpm typecheck
```

Para desenvolvimento rápido, use `pnpm dev`. Para gerar a versão estática usada no GitHub Pages, use `pnpm generate`; veja [o fluxo de desenvolvimento](./docs/desenvolvimento.md).

## Deploy no GitHub Pages

O workflow `.github/workflows/deploy-pages.yml` gera os arquivos estáticos e publica-os no GitHub Pages ao atualizar a branch `main` (ou manualmente via `workflow_dispatch`). O endereço do projeto é `https://victordantasbr.github.io/safe-local-saving/`; o prefixo `/safe-local-saving/` é configurado na geração para que rotas, recursos e o PWA funcionem no subdiretório.

Na primeira publicação, em **Settings → Pages**, selecione **GitHub Actions** como origem. Para gerar localmente com o mesmo prefixo:

```sh
NUXT_APP_BASE_URL=/safe-local-saving/ corepack pnpm generate
```

O resultado fica em `.output/public`.

Os E2E Playwright ficam nos diretórios `e2e/` dos módulos. Em Linux, caso o navegador indique dependências ausentes, instale-as com `pnpm exec playwright install-deps chromium`.

## Persistência e limites

- O IndexedDB `passkey-secure-vault` guarda o ID da credencial e os salts públicos, além do envelope AES-GCM (IV aleatório de 12 bytes, ciphertext e timestamp).
- Na primeira inicialização, os dados legados em `localStorage` são migrados para IndexedDB e removidos somente após a gravação bem-sucedida.
- A `CryptoKey` não é extraível e permanece apenas na memória do plugin client-side do módulo; nenhum dado é descriptografado durante SSR.
- Cada gravação usa novo IV e a fila serializa operações. Alterações pendentes são indicadas até a gravação terminar ou o cofre ser desbloqueado.
- IndexedDB evita o limite típico de cerca de 5 MB do `localStorage`. O espaço efetivo ainda depende da cota do navegador/dispositivo; excedê-la produz erro visível, sem fallback para texto claro.
- PRF não é suportado por todos os navegadores/autenticadores. O exemplo falha explicitamente sem PRF e não grava texto claro. Não implementa o fallback PBKDF2.
- Este é um exemplo local para um único cofre/origem, não substitui uma revisão de segurança para produção. Apagar os metadados do navegador pode tornar o ciphertext irrecuperável.
