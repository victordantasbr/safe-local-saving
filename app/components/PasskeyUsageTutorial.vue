<template>
  <Card as="details" class="panel tutorial">
    <summary>Como integrar o cofre em outra store</summary>
    <p class="intro">
      A integração usa <code>useSafeStorage()</code>. O exemplo abaixo usa Pinia
      para os dados e deixa a criptografia e o armazenamento com o módulo client-side.
    </p>

    <h3>Pacotes necessários</h3>
    <ul>
      <li><code>nuxt</code> e <code>vue</code>: aplicação e interface.</li>
      <li><code>pinia</code> e <code>@pinia/nuxt</code>: store reativa e integração Nuxt.</li>
      <li><code>@vite-pwa/nuxt</code>: service worker e recursos offline.</li>
      <li>IndexedDB, WebAuthn e Web Crypto são APIs nativas do navegador; não precisam de pacote npm.</li>
    </ul>
    <pre><code>pnpm add nuxt vue pinia @pinia/nuxt @vite-pwa/nuxt</code></pre>

    <h3>Desbloquear e bloquear</h3>
    <pre><code>const vault = useSafeStorage()

async function createVault() {
  await vault.registerPasskey('Meu cofre', { notes: notes.notes })
}

async function unlockVault() {
  const saved = await vault.unlock&lt;{ notes: SecureNote[] }&gt;()
  notes.replaceNotes(saved.notes) // a aplicação hidrata sua própria store
}

function lockVault() {
  vault.lock() // descarta a chave em memória
  notes.replaceNotes([]) // a aplicação limpa o estado em claro
}</code></pre>
    <p>
      O módulo descarta a chave ao bloquear. A aplicação deve limpar os dados descriptografados do Pinia.
      O envelope cifrado permanece no IndexedDB. A capacidade disponível depende das cotas e políticas do navegador.
    </p>

    <h3>Commit automático e explícito</h3>
    <pre><code>// A aplicação conecta a store; mudanças são agrupadas por 200 ms.
notes.$subscribe(() =&gt; vault.scheduleCommit(notes.$state))

// Para solicitar uma gravação explicitamente:
vault.scheduleCommit(notes.$state)</code></pre>
    <p>
      <code>scheduleCommit(payload)</code> agenda o commit cifrado; não é uma função que retorna uma
      Promise para aguardar o disco. Acompanhe <code>vault.hasPendingCommit</code> e
      <code>vault.lastSavedAt</code> para mostrar o estado na interface. Se o cofre estiver
      bloqueado, a alteração fica pendente até o próximo desbloqueio. O IndexedDB suporta dados
      maiores que o limite típico do <code>localStorage</code>, mas não oferece espaço ilimitado.
    </p>

    <h3>Instalar o observador em outra store</h3>
    <pre><code>const notes = useNotesStore()
const vault = useSafeStorage()

notes.$subscribe(() =&gt; vault.scheduleCommit(notes.$state))</code></pre>
    <p class="note">
          O módulo é agnóstico quanto à store: a aplicação fornece o payload em cada commit e hidrata
          o resultado retornado por <code>unlock()</code>.
      A migração do exemplo transfere o envelope legado do <code>localStorage</code> para IndexedDB.
      Nunca persista a chave ou o estado em claro em nenhum storage.
    </p>
  </Card>
</template>

<style scoped>
.tutorial {
  color: var(--foreground);
  line-height: var(--line-height-relaxed);
}

.tutorial summary {
  cursor: pointer;
  font-weight: 700;
}

.intro,
.tutorial p,
.tutorial li {
  color: var(--muted-foreground);
  font-size: var(--font-size-sm);
}

.tutorial h3 {
  margin: var(--space-6) 0 var(--space-2);
  font-size: var(--font-size-base);
}

.tutorial ul {
  padding-left: 1.25rem;
}

.tutorial code {
  color: var(--accent-foreground);
  overflow-wrap: anywhere;
}

.tutorial pre {
  overflow-x: auto;
  padding: var(--space-4);
  border-radius: var(--space-2);
  background: var(--code-surface);
  color: var(--code-foreground);
  font-size: var(--font-size-xs);
}

.tutorial pre code {
  color: inherit;
}

.note {
  border-left: 2px solid var(--primary);
  padding-left: var(--space-3);
}
</style>
