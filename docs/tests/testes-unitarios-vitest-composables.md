# Testes unitários com Vitest para composables

Composables encapsulam estado reativo e comportamento reutilizável do Vue/Nuxt. Teste os valores e ações que o composable expõe, incluindo transições de estado, chamadas ao serviço e comportamento quando o ambiente Nuxt não está disponível.

## Configuração e restrições atuais

O composable `useSafeStorage` depende de auto-imports do Nuxt (`useState`, `useNuxtApp` e `computed`). Em testes unitários no ambiente `node`, esses helpers devem ser fornecidos ou isolados por mocks. O teste existente demonstra o uso de refs reais do Vue e globals simulados.

O Vitest atualmente descobre `*.spec.ts` apenas em `app/modules/`. Coloque os testes de composables do módulo junto ao composable, por exemplo `runtime/composables/useSafeStorage.spec.ts`. Para composables da aplicação fora dessa pasta, será necessário ampliar `test.include` em `vitest.config.ts`.

## Executar

```sh
pnpm exec vitest run app/modules/safe-storage/runtime/composables/useSafeStorage.spec.ts
pnpm test
pnpm test:coverage
```

## Padrão de teste

Mocke somente a fronteira Nuxt necessária e mantenha reatividade real com `ref` e `computed`:

```ts
import { computed, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useSafeStorage } from './useSafeStorage'

beforeEach(() => {
  vi.stubGlobal('useState', (_key: string, initial: () => unknown) => ref(initial()))
  vi.stubGlobal('computed', computed)
  vi.stubGlobal('useNuxtApp', () => ({
    $safeStorage: {
      lock: vi.fn(),
      registerPasskey: vi.fn(),
      unlock: vi.fn(),
      scheduleCommit: vi.fn(),
      readStoredEnvelope: vi.fn(),
    },
  }))
})

describe('useSafeStorage', () => {
  it('reflete a transição entre bloqueado e desbloqueado', () => {
    const vault = useSafeStorage()

    expect(vault.isLocked.value).toBe(true)
    vault.isUnlocked.value = true
    expect(vault.isLocked.value).toBe(false)
  })
})
```

Adapte o mock ao contrato do composable sendo testado. Quando uma ação delegar para um serviço, verifique argumentos e resultado da delegação; quando for assíncrona, cubra tanto sucesso quanto rejeição.

## Cuidados

- Use `vi.stubGlobal` para auto-imports Nuxt que o ambiente não fornece e limpe os globals após cada teste se a configuração local não fizer isso.
- Crie estado novo por teste para não compartilhar refs.
- Verifique também valores computados, não apenas os valores de origem.
- Teste erros de contexto de execução, como uma API disponível somente no client, sem simular o framework inteiro.
- Não use shallow copies ou mocks de `ref`/`computed`: a reatividade é parte do comportamento em teste.

Veja `app/modules/safe-storage/runtime/composables/useSafeStorage.spec.ts` como referência do projeto.
