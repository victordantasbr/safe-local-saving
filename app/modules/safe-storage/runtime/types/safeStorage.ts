import type { EncryptedEnvelope } from '../crypto/aesGcmEnvelope'

export interface SafeStorageService {
  registerPasskey<T>(userLabel: string, initialPayload: T): Promise<void>
  unlock<T>(): Promise<T>
  lock(): void
  scheduleCommit(payload: unknown): void
  readStoredEnvelope(): Promise<EncryptedEnvelope | null>
}
