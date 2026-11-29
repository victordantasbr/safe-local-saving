import { computed, ref } from 'vue'
import { useFinancialStore } from './financial'
import { useSecureNotesStore } from './secureNotes'
import {
  createEncryptedAppPayload,
  restoreEncryptedAppPayload,
  type EncryptedAppPayload,
  type VaultNote,
} from '../modules/financial/domain/vaultPayload'

interface StoreBinding {
  hydrating: boolean
}

const storeBindings = new WeakMap<object, StoreBinding>()
const subscribedStoreInstances = new WeakSet<object>()

export function useFinancialPersistence() {
  const financial = useFinancialStore()
  const notes = useSecureNotesStore()
  const vault = useSafeStorage()
  const operationError = ref<string | null>(null)
  let binding = storeBindings.get(financial)
  if (!binding) {
    binding = { hydrating: false }
    storeBindings.set(financial, binding)
  }

  if (!subscribedStoreInstances.has(financial)) {
    subscribedStoreInstances.add(financial)
    financial.$subscribe(() => {
      if (binding.hydrating || !vault.isUnlocked.value) return

      try {
        vault.scheduleCommit(createEncryptedAppPayload(financial.$state, notes.notes))
      } catch (error) {
        operationError.value = errorMessage(error, 'Falha ao salvar os dados financeiros.')
      }
    }, { detached: true, flush: 'sync' })
  }

  const clearFinancialState = () => {
    binding.hydrating = true
    try {
      financial.clear()
      notes.replaceNotes([])
    } finally {
      binding.hydrating = false
    }
  }

  const register = (userLabel: string) => runVaultOperation(async () => {
    await vault.registerPasskey(userLabel, createEncryptedAppPayload(financial.$state, notes.notes))
  })

  const unlock = () => runVaultOperation(async () => {
    const restored = await vault.unlock<unknown>()
    let restoredPayload: EncryptedAppPayload

    try {
      restoredPayload = restoreEncryptedAppPayload(restored)
    } catch (error) {
      vault.lock()
      clearFinancialState()
      throw error
    }

    binding.hydrating = true
    try {
      notes.replaceNotes(restoredPayload.notes)
      financial.replaceState(restoredPayload.financial)
    } catch (error) {
      vault.lock()
      clearFinancialState()
      throw error
    } finally {
      binding.hydrating = false
    }
  })

  const lock = () => {
    vault.lock()
    clearFinancialState()
  }

  async function runVaultOperation(operation: () => Promise<void>) {
    try {
      await operation()
      operationError.value = null
    } catch (error) {
      operationError.value = errorMessage(error, 'Ocorreu um erro no cofre financeiro.')
      throw error
    }
  }

  return {
    state: computed(() => vault.isUnlocked.value ? 'unlocked' : 'locked'),
    isUnlocked: vault.isUnlocked,
    isLocked: vault.isLocked,
    isBusy: vault.isBusy,
    hasPendingCommit: vault.hasPendingCommit,
    lastSavedAt: vault.lastSavedAt,
    hasPasskey: vault.hasPasskey,
    errorMessage: computed(() => vault.errorMessage.value ?? operationError.value),
    register,
    unlock,
    lock,
  }
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback
}
