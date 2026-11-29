import {
  decryptPayload,
  encryptPayload,
  type EncryptedEnvelope,
} from '../crypto/aesGcmEnvelope'
import {
  fromBase64,
  isWebAuthnPrfLikelySupported,
  randomBytes,
  registerPasskeyWithPrf,
  toBase64,
  unlockWithPasskeyPrf,
} from '../crypto/passkeyPrf'
import {
  migrateLegacyLocalStorage,
  readEnvelope,
  readMeta,
  writeEnvelope,
  writeVault,
  type PasskeyVaultMeta,
} from '../storage/indexedDbEnvelopeRepo'
import type { SafeStorageService } from '../types/safeStorage'

const META_KEY = 'passkey-vault:meta'
const DATA_KEY = 'passkey-vault:data'
const HKDF_INFO = new TextEncoder().encode('passkey-secure-vault:aes-gcm:v1')
const COMMIT_DEBOUNCE_MS = 200

interface VaultStatus {
  isUnlocked: Ref<boolean>
  hasPasskey: Ref<boolean>
  isBusy: Ref<boolean>
  hasPendingCommit: Ref<boolean>
  prfSupported: Ref<boolean>
  errorMessage: Ref<string | null>
  lastSavedAt: Ref<string | null>
  envelopeJson: Ref<string | null>
}

export default defineNuxtPlugin((nuxtApp) => {
  const status: VaultStatus = {
    isUnlocked: useState('safe-storage:is-unlocked', () => false),
    hasPasskey: useState('safe-storage:has-passkey', () => false),
    isBusy: useState('safe-storage:is-busy', () => false),
    hasPendingCommit: useState('safe-storage:pending-commit', () => false),
    prfSupported: useState('safe-storage:prf-supported', () => false),
    errorMessage: useState<string | null>('safe-storage:error', () => null),
    lastSavedAt: useState<string | null>('safe-storage:last-saved-at', () => null),
    envelopeJson: useState<string | null>('safe-storage:envelope-json', () => null),
  }

  let key: CryptoKey | null = null
  let storedMeta: PasskeyVaultMeta | null = null
  let storedEnvelope: EncryptedEnvelope | null = null
  let pendingPayload: unknown
  let hasPendingPayload = false
  let payloadRevision = 0
  let timer: ReturnType<typeof setTimeout> | null = null
  let commitQueue: Promise<void> = Promise.resolve()
  let generation = 0

  const readStoredEnvelope = async () => {
    storedEnvelope = await readEnvelope(DATA_KEY)
    status.envelopeJson.value = storedEnvelope ? JSON.stringify(storedEnvelope, null, 2) : null
    status.lastSavedAt.value = storedEnvelope?.updatedAt ?? null
    return storedEnvelope
  }

  const registerPasskey = async <T>(userLabel: string, initialPayload: T) => {
    await withBusy(async () => {
      const prfSalt = randomBytes(32)
      const hkdfSalt = randomBytes(32)
      const result = await registerPasskeyWithPrf({
        rpName: 'Passkey Secure Vault',
        userName: userLabel,
        userDisplayName: userLabel,
        prfSalt,
        hkdfSalt,
        hkdfInfo: HKDF_INFO,
      })

      const meta: PasskeyVaultMeta = {
        credentialId: result.credentialId,
        createdAt: new Date().toISOString(),
        prfSalt: toBase64(prfSalt),
        hkdfSalt: toBase64(hkdfSalt),
      }
      const initialEnvelope = await encryptPayload(result.key, initialPayload)
      await writeVault(META_KEY, meta, DATA_KEY, initialEnvelope)

      storedMeta = meta
      storedEnvelope = initialEnvelope
      key = result.key
      generation += 1
      pendingPayload = undefined
      hasPendingPayload = false
      status.hasPasskey.value = true
      status.isUnlocked.value = true
      status.hasPendingCommit.value = false
      status.lastSavedAt.value = initialEnvelope.updatedAt
      status.envelopeJson.value = JSON.stringify(initialEnvelope, null, 2)
      status.errorMessage.value = null
    })
  }

  const unlock = async <T>(): Promise<T> => {
    let restoredPayload!: T
    await withBusy(async () => {
      const meta = storedMeta
      const envelope = storedEnvelope
      if (!meta) throw new Error('Nenhuma Passkey foi registrada neste dispositivo.')
      if (!envelope) throw new Error('Não há dados cifrados para desbloquear.')

      const restoredKey = await unlockWithPasskeyPrf({
        credentialId: meta.credentialId,
        prfSalt: fromBase64(meta.prfSalt),
        hkdfSalt: fromBase64(meta.hkdfSalt),
        hkdfInfo: HKDF_INFO,
      })
      const decryptedPayload = await decryptPayload<T>(restoredKey, envelope)

      key = restoredKey
      generation += 1
      status.hasPasskey.value = true
      status.isUnlocked.value = true

      if (hasPendingPayload) {
        restoredPayload = pendingPayload as T
        queueCommit(pendingPayload, payloadRevision, restoredKey, generation)
      } else {
        restoredPayload = decryptedPayload
      }
      status.errorMessage.value = null
    })
    return restoredPayload
  }

  const lock = () => {
    generation += 1
    key = null
    if (timer) clearTimeout(timer)
    timer = null
    status.isUnlocked.value = false
  }

  const scheduleCommit = (payload: unknown) => {
    let snapshot: unknown
    try {
      snapshot = clonePayload(payload)
    } catch (error) {
      status.errorMessage.value = error instanceof Error
        ? error.message
        : 'O payload precisa ser serializável para persistência.'
      return
    }

    pendingPayload = snapshot
    hasPendingPayload = true
    payloadRevision += 1
    status.hasPendingCommit.value = true
    if (!key || !status.isUnlocked.value) return
    if (timer) clearTimeout(timer)
    const activeKey = key
    const activeGeneration = generation

    timer = setTimeout(() => {
      timer = null
      queueCommit(snapshot, payloadRevision, activeKey, activeGeneration)
    }, COMMIT_DEBOUNCE_MS)
  }

  function queueCommit(
    snapshot: unknown,
    revision: number,
    activeKey: CryptoKey,
    activeGeneration: number,
  ) {
    commitQueue = commitQueue.then(async () => {
      if (key !== activeKey || generation !== activeGeneration) return
      try {
        const envelope = await encryptPayload(activeKey, snapshot)
        if (key !== activeKey || generation !== activeGeneration) return
        await writeEnvelope(DATA_KEY, envelope)
        storedEnvelope = envelope
        status.envelopeJson.value = JSON.stringify(envelope, null, 2)
        status.lastSavedAt.value = envelope.updatedAt
        status.errorMessage.value = null
        if (payloadRevision === revision) {
          pendingPayload = undefined
          hasPendingPayload = false
          status.hasPendingCommit.value = false
        }
      } catch (error) {
        status.errorMessage.value = error instanceof Error ? error.message : 'Falha ao salvar o cofre.'
        status.hasPendingCommit.value = true
      }
    })
  }

  async function withBusy(operation: () => Promise<void>) {
    status.isBusy.value = true
    status.errorMessage.value = null
    try {
      await operation()
    } catch (error) {
      status.errorMessage.value = error instanceof Error ? error.message : 'Ocorreu um erro no cofre.'
      throw error
    } finally {
      status.isBusy.value = false
    }
  }

  nuxtApp.hook('app:mounted', async () => {
    try {
      await migrateLegacyLocalStorage(META_KEY, DATA_KEY)
      storedMeta = await readMeta(META_KEY)
      status.hasPasskey.value = storedMeta !== null
      await readStoredEnvelope()
      status.prfSupported.value = await isWebAuthnPrfLikelySupported()
    } catch (error) {
      status.errorMessage.value = error instanceof Error ? error.message : 'Falha ao inicializar o cofre.'
    }
  })

  const service: SafeStorageService = {
    registerPasskey,
    unlock,
    lock,
    scheduleCommit,
    readStoredEnvelope,
  }
  return { provide: { safeStorage: service } }
})

function clonePayload(payload: unknown): unknown {
  const serialized = JSON.stringify(payload)
  if (serialized === undefined) {
    throw new Error('O payload precisa ser serializável para persistência.')
  }
  return JSON.parse(serialized) as unknown
}
