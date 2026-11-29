<script setup lang="ts">
import PasskeyUsageTutorial from '../components/PasskeyUsageTutorial.vue'
import { createEncryptedAppPayload, restoreEncryptedAppPayload } from '../modules/financial/domain/vaultPayload'
import { useFinancialStore } from '../stores/financial'
import { useSecureNotesStore } from '../stores/secureNotes'

const vault = useSafeStorage()
const notes = useSecureNotesStore()
const financial = useFinancialStore()
const noteText = ref('')
const userLabel = ref('Meu cofre')
let hydrating = false

if (import.meta.client) {
  notes.$subscribe(() => {
    if (!hydrating) vault.scheduleCommit(createEncryptedAppPayload(financial.$state, notes.notes))
  }, { flush: 'sync' })
}

function addNote() {
  notes.addNote(noteText.value)
  noteText.value = ''
}

function handleVaultError(error: unknown) {
  if (error instanceof Error && !vault.errorMessage.value) {
    vault.errorMessage.value = error.message
  }
}

function register() {
  void vault.registerPasskey(userLabel.value, createEncryptedAppPayload(financial.$state, notes.notes)).catch(handleVaultError)
}

async function unlock() {
  try {
    const payload = restoreEncryptedAppPayload(await vault.unlock<unknown>())
    hydrating = true
    try {
      notes.replaceNotes(payload.notes)
      financial.replaceState(payload.financial)
    } finally {
      hydrating = false
    }
  } catch (error) {
    handleVaultError(error)
  }
}

function lock() {
  vault.lock()
  hydrating = true
  try {
    notes.replaceNotes([])
    financial.clear()
  } finally {
    hydrating = false
  }
}
</script>

<template>
  <main class="page">
    <header class="hero">
      <p class="eyebrow">PWA · offline · AES-GCM 256</p>
      <h1>Cofre local com Passkey</h1>
      <p>As notas são cifradas no navegador. A chave existe apenas em memória após autenticação.</p>
    </header>

    <Card as="section" class="panel status-panel" aria-live="polite">
      <div>
        <span class="status-dot" :class="{ active: vault.isUnlocked.value }" />
        <strong>{{ vault.isUnlocked.value ? 'Desbloqueado' : 'Bloqueado' }}</strong>
      </div>
      <p>Passkey: {{ vault.hasPasskey.value ? 'registrada' : 'não registrada' }}</p>
      <p>Suporte PRF provável: {{ vault.prfSupported.value ? 'sim' : 'não detectado' }}</p>
      <p v-if="vault.hasPendingCommit.value" class="warning">Alterações aguardando desbloqueio ou salvamento.</p>
      <p v-if="vault.errorMessage.value" class="error">{{ vault.errorMessage.value }}</p>
    </Card>

    <Card as="section" v-if="!vault.isUnlocked.value" class="panel">
      <h2>{{ vault.hasPasskey.value ? 'Desbloquear cofre' : 'Criar seu cofre' }}</h2>
      <Label v-if="!vault.hasPasskey.value" class="form-label">
        Nome de exibição
        <Input v-model="userLabel" autocomplete="name" maxlength="80" />
      </Label>
      <Button
        v-if="vault.hasPasskey.value"
        :disabled="vault.isBusy.value || !vault.prfSupported.value"
        @click="unlock"
      >
        {{ vault.isBusy.value ? 'Aguardando Passkey…' : 'Desbloquear com Passkey' }}
      </Button>
      <Button
        v-else
        :disabled="vault.isBusy.value || !vault.prfSupported.value"
        @click="register"
      >
        {{ vault.isBusy.value ? 'Registrando…' : 'Criar Passkey e Cofre' }}
      </Button>
      <p v-if="!vault.prfSupported.value" class="hint">
        PRF não foi detectado neste navegador/autenticador. Nenhum dado será salvo sem criptografia.
        Use um autenticador compatível; um fallback por passphrase/PBKDF2 precisaria ser implementado explicitamente.
      </p>
    </Card>

    <Card as="section" v-else class="panel">
      <div class="section-title">
        <h2>Notas cifradas</h2>
        <Button @click="lock" variant="secondary">Bloquear</Button>
      </div>
      <form class="note-form" @submit.prevent="addNote">
        <Input v-model="noteText" aria-label="Nova nota" placeholder="Escreva uma nota…" maxlength="2000" />
        <Button type="submit">Adicionar</Button>
      </form>
      <ul v-if="notes.notes.length" class="notes">
        <li v-for="note in notes.notes" :key="note.id">
          <Textarea
            :model-value="note.text"
            :aria-label="`Editar nota ${note.id}`"
            rows="2"
            @input="notes.updateNote(note.id, ($event.target as HTMLTextAreaElement).value)"
          />
          <Button :aria-label="`Remover nota ${note.id}`" @click="notes.removeNote(note.id)" variant="destructive">
            Remover
          </Button>
        </li>
      </ul>
      <p v-else class="hint">Nenhuma nota ainda. As alterações são cifradas automaticamente.</p>
      <p class="save-state">
        <span v-if="vault.hasPendingCommit.value">Cifrando alterações…</span>
        <span v-else-if="vault.lastSavedAt.value">Cifrado e salvo às {{ new Date(vault.lastSavedAt.value).toLocaleTimeString() }}</span>
      </p>
    </Card>

    <Card as="details" v-if="vault.envelopeJson.value" class="panel envelope">
      <summary>Ver envelope cifrado persistido</summary>
      <p>O IndexedDB contém os metadados da Passkey e o envelope cifrado (IV e ciphertext), nunca as notas em claro.</p>
      <pre>{{ vault.envelopeJson.value }}</pre>
    </Card>
    <PasskeyUsageTutorial />
  </main>
</template>

<style>
:root {
  color-scheme: dark;
  font-family: var(--app-font-sans);
  background: var(--background);
  color: var(--foreground);
  font-synthesis: none;
}

* { box-sizing: border-box; }
body { margin: 0; min-width: var(--minimum-layout-width); }
button, input, textarea { font: inherit; }
button {
  border: 0;
  border-radius: var(--space-2-5);
  padding: var(--space-3) var(--space-4);
  color: var(--primary-foreground);
  background: var(--primary);
  font-weight: 700;
  cursor: pointer;
}
button:disabled { opacity: 0.55; cursor: not-allowed; }
input, textarea {
  width: 100%;
  border: 1px solid var(--border);
  border-radius: var(--space-2);
  padding: var(--space-3);
  color: var(--foreground);
  background: var(--control-background);
}
.page { width: min(760px, calc(100% - var(--space-8))); margin: 0 auto; padding: var(--space-16) 0; }
.hero { margin-bottom: var(--space-8); }
.hero h1 { margin: var(--space-2) 0; font-size: var(--font-size-hero); letter-spacing: -0.05em; }
.hero p { color: var(--muted-foreground); line-height: var(--line-height-relaxed); }
.eyebrow { color: var(--primary) !important; font-size: var(--font-size-xs); font-weight: 800; letter-spacing: var(--tracking-wider); text-transform: uppercase; }
.panel { margin: var(--space-4) 0; padding: var(--space-6); border: 1px solid var(--border); border-radius: var(--space-4); background: var(--card); }
.panel h2 { margin-top: 0; }
.status-panel p, .hint, .envelope p { color: var(--muted-foreground); font-size: var(--font-size-sm); }
.status-dot { display: inline-block; width: var(--space-3); height: var(--space-3); margin-right: var(--space-2); border-radius: 50%; background: var(--destructive); }
.status-dot.active { background: var(--primary); }
label { display: grid; gap: var(--space-2); margin: var(--space-4) 0; color: var(--foreground); }
.warning { color: var(--warning) !important; }
.error { color: var(--destructive) !important; overflow-wrap: anywhere; }
.section-title { display: flex; align-items: center; justify-content: space-between; gap: var(--space-4); }
.section-title h2 { margin-bottom: 0; }
.secondary { color: var(--foreground); background: var(--border); }
.note-form { display: flex; gap: var(--space-2-5); margin: var(--space-4) 0; }
.notes { display: grid; gap: var(--space-3); padding: 0; list-style: none; }
.notes li { display: flex; align-items: start; gap: var(--space-2-5); }
.danger { color: var(--destructive-foreground); background: var(--destructive-surface); white-space: nowrap; }
.save-state { min-height: var(--space-6); color: var(--primary); font-size: var(--font-size-sm); }
.envelope summary { cursor: pointer; font-weight: 700; }
.envelope pre { max-height: 20rem; overflow: auto; padding: var(--space-4); border-radius: var(--space-2); background: var(--code-surface); color: var(--info); font-size: var(--space-3); overflow-wrap: anywhere; white-space: pre-wrap; }
@media (max-width: 520px) {
  .page { padding-top: var(--space-8); }
  .note-form { flex-direction: column; }
  .notes li { flex-direction: column; }
}
</style>
