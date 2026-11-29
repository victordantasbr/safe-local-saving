import type { EncryptedEnvelope } from '../crypto/aesGcmEnvelope'
import type { SafeStorageService } from '../types/safeStorage'

export function useSafeStorage() {
  const isUnlocked = useState('safe-storage:is-unlocked', () => false)
  const hasPasskey = useState('safe-storage:has-passkey', () => false)
  const isBusy = useState('safe-storage:is-busy', () => false)
  const hasPendingCommit = useState('safe-storage:pending-commit', () => false)
  const prfSupported = useState('safe-storage:prf-supported', () => false)
  const errorMessage = useState<string | null>('safe-storage:error', () => null)
  const lastSavedAt = useState<string | null>('safe-storage:last-saved-at', () => null)
  const envelopeJson = useState<string | null>('safe-storage:envelope-json', () => null)

  const service = (): SafeStorageService => {
    if (!import.meta.client) throw new Error('O cofre só está disponível no navegador.')
    return useNuxtApp().$safeStorage
  }

  return {
    isUnlocked,
    isLocked: computed(() => !isUnlocked.value),
    hasPasskey,
    isBusy,
    hasPendingCommit,
    prfSupported,
    errorMessage,
    lastSavedAt,
    envelopeJson,
    registerPasskey: <T>(userLabel: string, initialPayload: T) =>
      service().registerPasskey(userLabel, initialPayload),
    unlock: <T>() => service().unlock<T>(),
    lock: () => service().lock(),
    scheduleCommit: (payload: unknown) => service().scheduleCommit(payload),
    readStoredEnvelope: (): Promise<EncryptedEnvelope | null> => service().readStoredEnvelope(),
  }
}
