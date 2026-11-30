# Fluxo de desenvolvimento e deploy

Este projeto usa Nuxt 3, Vue 3 e um deploy estático no GitHub Pages. Os agentes devem seguir estes fluxos conforme a etapa da tarefa.

## Ambiente local

Use Node.js 24 LTS e instale as dependências com:

```sh
nvm use
corepack pnpm install
```

Inicie o servidor de desenvolvimento:

```sh
corepack pnpm dev
```

Use `pnpm dev` para implementar e validar mudanças rapidamente. O servidor atualiza a aplicação automaticamente e é adequado para desenvolvimento de UI, rotas e composição de componentes.

Para simular localmente o prefixo de URL usado em produção no GitHub Pages:

```sh
NUXT_APP_BASE_URL=/safe-local-saving/ corepack pnpm dev
```

A aplicação ficará disponível sob `/safe-local-saving/`. Encerre qualquer servidor de desenvolvimento já iniciado antes de executar esse comando.

O teste de rotas via Playwright também inicia um servidor próprio na porta `4173`. Não deixe um servidor manual concorrente quando executar `pnpm test:e2e`.

## Validação durante o desenvolvimento

Para uma mudança pequena, execute primeiro o menor conjunto relevante:

```sh
corepack pnpm test
corepack pnpm typecheck
```

Use o modo interativo ou o teste coberto pela alteração:

```sh
corepack pnpm test:watch
corepack pnpm test:e2e
```

O Playwright cria o servidor com `pnpm dev --host 127.0.0.1 --port 4173` e o encerra ao finalizar. Consulte [os guias de testes](./tests/README.md) para padrões de unitários e E2E.

## Geração de produção

Não use `pnpm build` como comando principal de entrega deste repositório. O projeto é publicado como site estático no GitHub Pages e usa:

```sh
corepack pnpm generate
```

Antes de gerar, pare o servidor `pnpm dev`. Nuxt mantém um lock de processo para evitar builds simultâneos na mesma pasta.

A geração produz:

- O conteúdo estático em `.output/public`.
- Rotas prerenderizadas, incluindo as rotas dinâmicas conhecidas.
- Os arquivos PWA e Service Worker.

Para simular o prefixo usado pelo GitHub Pages:

```sh
NUXT_APP_BASE_URL=/safe-local-saving/ corepack pnpm generate
```

Sem o prefixo, a geração serve como raiz (`/`), adequada para preview local ou hospedagem na raiz.

Para inspecionar o resultado estático localmente:

```sh
corepack pnpm exec serve .output/public
```

Caso adicione o pacote `serve` ao projeto ou use outro servidor estático, não execute o servidor sobre portas já ocupadas pelo ambiente de desenvolvimento.

## Fluxo recomendado por tarefa

Para alterações comuns:

1. Corrigir ou implementar no modo `pnpm dev`.
2. Executar testes unitários afetados ou `pnpm test`.
3. Executar `pnpm typecheck`.
4. Executar `pnpm test:e2e` para fluxos completos ou rotas alteradas.
5. Parar o servidor manual.
6. Executar `pnpm generate` com o prefixo de produção quando necessário.
7. Validar a página gerada antes de concluir.

Não é necessário executar a geração a cada pequena alteração. Use `generate` como validação final de produção, assim como faz o workflow de deploy.

## Deploy

O workflow `.github/workflows/deploy-pages.yml` executa `pnpm generate` no GitHub Actions com:

```yaml
NUXT_APP_BASE_URL: /safe-local-saving/
```

Depois copia `index.html` para `404.html`, publica `.output/public` como artefato e implanta no GitHub Pages.

O conteúdo gerado nunca deve ser editado manualmente em `.output/` ou `.nuxt/`. Mudanças persistentes devem ser feitas nos arquivos em `app/`, `docs/` e `specs/`.
