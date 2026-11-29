# safe-storage

Módulo Nuxt local e reutilizável para persistir qualquer payload serializável com WebAuthn PRF, HKDF-SHA-256, AES-GCM-256 e IndexedDB. A aplicação consome `useSafeStorage()` e conecta sua própria store; este módulo não importa nem conhece stores ou componentes da aplicação.

## Instalação no projeto

Registre o módulo local em `nuxt.config.ts`:

```ts
export default defineNuxtConfig({
  modules: [
    './app/modules/safe-storage/module',
    '@pinia/nuxt',
  ],
})
```

O Nuxt registra o plugin client-side e autoimporta `useSafeStorage()`. Não há dependência npm adicional para IndexedDB, WebAuthn ou Web Crypto.

## Uso com Pinia

```ts
const notes = useNotesStore()
const vault = useSafeStorage()
let hydrating = false

notes.$subscribe(() => {
  if (!hydrating) vault.scheduleCommit(notes.$state)
}, { detached: true })

async function createVault() {
  await vault.registerPasskey('Meu cofre', notes.$state)
}

async function unlockVault() {
  const saved = await vault.unlock<typeof notes.$state>()
  hydrating = true
  try {
    notes.$state = saved
  } finally {
    hydrating = false
  }
}

function lockVault() {
  vault.lock()
  notes.$reset()
}
```

`registerPasskey(label, payload)` cria a credencial e grava o payload inicial cifrado. `unlock<T>()` solicita a Passkey e retorna o payload descriptografado para a aplicação hidratar sua store. `scheduleCommit(payload)` agrupa gravações por 200 ms; a chave permanece privada no módulo. Se chamado enquanto bloqueado, mantém o payload pendente em memória e o grava após desbloquear. A aplicação deve limpar seu estado em claro ao bloquear.

O composable expõe `isUnlocked`, `isLocked`, `hasPasskey`, `isBusy`, `hasPendingCommit`, `prfSupported`, `errorMessage`, `lastSavedAt` e `envelopeJson`.

## Persistência e compatibilidade

- O IndexedDB `passkey-secure-vault` guarda os metadados públicos da credencial e o envelope cifrado.
- Dados legados nas chaves `passkey-vault:meta` e `passkey-vault:data` do `localStorage` são migrados e removidos somente após gravação segura no IndexedDB.
- Cada gravação usa IV aleatório de 12 bytes. A `CryptoKey` não é extraível e existe somente na memória do plugin client-side.
- IndexedDB normalmente permite payloads maiores que o limite típico do `localStorage`, mas a cota depende do navegador e do dispositivo. Falhas de quota são expostas; não há fallback para texto claro.
- WebAuthn exige localhost ou HTTPS e um autenticador com suporte à extensão PRF. Este módulo falha explicitamente sem um resultado PRF.

## Código do módulo

- `module.ts` registra o plugin e o autoimport do composable.
- `runtime/composables/useSafeStorage.ts` é a API pública para a aplicação.
- `runtime/plugins/safe-storage.client.ts` mantém a chave e coordena commits.
- `runtime/crypto/` implementa PRF/HKDF e envelopes AES-GCM.
- `runtime/storage/` implementa o repositório IndexedDB e a migração.
- `e2e/` contém testes Playwright organizados por caso de uso, em arquivos PascalCase.
