# Testes unitários com Vitest para TypeScript

Use testes unitários para funções e módulos `.ts` cujo comportamento possa ser verificado sem montar a interface. O foco é testar resultados, limites, erros e integrações pequenas com dependências controladas por mocks.

## Configuração atual

O Vitest usa ambiente `node`. A configuração em `vitest.config.ts` atualmente:

- descobre `*.spec.ts` em `app/modules/`;
- exclui testes E2E;
- limpa mocks entre testes;
- habilita coverage com `pnpm test:coverage`.

Por isso, coloque novos testes unitários de módulos em `app/modules/` junto ao código testado, usando o padrão `nomeDoModulo.spec.ts`. Testes `*.spec.ts` fora de `app/modules/` não são descobertos pela configuração atual.

## Executar

```sh
# Executar todos os testes unitários descobertos
pnpm test

# Executar um arquivo específico
pnpm exec vitest run app/modules/safe-storage/runtime/crypto/aesGcmEnvelope.spec.ts

# Executar em modo watch
pnpm test:watch

# Executar testes e atualizar os relatórios de coverage
pnpm test:coverage
```

O coverage HTML é gravado em `test-results/coverage/`; o resumo inclui statements, branches, functions e lines.

## Criar um teste

Importe o comportamento real e valide seus resultados públicos. Para APIs assíncronas, use as assertions assíncronas do Vitest:

```ts
import { describe, expect, it } from 'vitest'
import { decryptPayload, encryptPayload } from './aesGcmEnvelope'

describe('envelope', () => {
  it('cifra e recupera um payload', async () => {
    const key = await crypto.subtle.generateKey(
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt'],
    )
    const payload = { note: 'conteúdo privado' }

    const envelope = await encryptPayload(key, payload)

    expect(envelope.ciphertext).not.toContain(payload.note)
    await expect(decryptPayload(key, envelope)).resolves.toEqual(payload)
  })
})
```

## Boas práticas

- Cubra o caminho válido e casos de erro importantes, incluindo entradas inválidas e limites.
- Use dados de teste pequenos e determinísticos; gere chaves reais quando o teste valida Web Crypto.
- Faça mock de dependências externas apenas quando o objetivo é isolar o módulo. Evite mockar a função que está sendo testada.
- Restaure globals, timers e mocks modificados (`vi.unstubAllGlobals`, `vi.useRealTimers`, `vi.restoreAllMocks`) para manter os testes isolados.
- Para IndexedDB em Node, siga o padrão de importação de `fake-indexeddb/auto` usado em `app/modules/safe-storage/runtime/storage/indexedDbEnvelopeRepo.spec.ts`.
- Não aumente coverage testando apenas detalhes triviais; priorize caminhos e erros que protegem o comportamento.

Exemplos existentes: `app/modules/safe-storage/runtime/crypto/aesGcmEnvelope.spec.ts`, `app/modules/safe-storage/runtime/crypto/passkeyPrf.spec.ts` e `app/modules/safe-storage/runtime/storage/indexedDbEnvelopeRepo.spec.ts`.
