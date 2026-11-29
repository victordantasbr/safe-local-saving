import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { EncryptedEnvelope } from '../crypto/aesGcmEnvelope'
import {
  clearVault,
  migrateLegacyLocalStorage,
  readEnvelope,
  readMeta,
  writeEnvelope,
  writeVault,
  type PasskeyVaultMeta,
} from './indexedDbEnvelopeRepo'

const DATABASE_NAME = 'passkey-secure-vault'
let testNumber = 0

function createKeys() {
  testNumber += 1
  return {
    metaKey: `test:meta:${testNumber}`,
    dataKey: `test:data:${testNumber}`,
  }
}

function createMeta(): PasskeyVaultMeta {
  return {
    credentialId: 'Y3JlZGVudGlhbA',
    createdAt: '2026-01-02T03:04:05.000Z',
    prfSalt: 'cHJmLXNhbHQ=',
    hkdfSalt: 'aGtkZi1zYWx0',
  }
}

function createEnvelope(): EncryptedEnvelope {
  return {
    version: 1,
    alg: 'AES-GCM',
    iv: 'AAAAAAAAAAAAAAAA',
    ciphertext: 'ZW5jcnlwdGVk',
    updatedAt: '2026-01-02T03:04:05.000Z',
  }
}

function installLocalStorage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial))
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, String(value)),
    removeItem: (key: string) => values.delete(key),
    clear: () => values.clear(),
    key: (index: number) => [...values.keys()][index] ?? null,
    get length() {
      return values.size
    },
  }
  vi.stubGlobal('localStorage', storage)
  return storage
}

async function writeRawRecord(key: string, value: unknown) {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, 1)
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains('records')) {
        request.result.createObjectStore('records', { keyPath: 'key' })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })

  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction('records', 'readwrite')
    transaction.objectStore('records').put({ key, value })
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error)
    transaction.onabort = () => reject(transaction.error)
  })
  db.close()
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('IndexedDB envelope repository', () => {
  it('writes and reads vault metadata and encrypted envelopes', async () => {
    const { metaKey, dataKey } = createKeys()
    const meta = createMeta()
    const envelope = createEnvelope()

    await writeVault(metaKey, meta, dataKey, envelope)

    await expect(readMeta(metaKey)).resolves.toEqual(meta)
    await expect(readEnvelope(dataKey)).resolves.toEqual(envelope)

    const nextEnvelope = { ...envelope, updatedAt: '2026-02-03T04:05:06.000Z' }
    await writeEnvelope(dataKey, nextEnvelope)
    await expect(readEnvelope(dataKey)).resolves.toEqual(nextEnvelope)
  })

  it('stores and reads an envelope containing 6 MiB of ciphertext', async () => {
    const { dataKey } = createKeys()
    const ciphertext = 'A'.repeat(6 * 1024 * 1024)
    const envelope = { ...createEnvelope(), ciphertext }

    await writeEnvelope(dataKey, envelope)

    const storedEnvelope = await readEnvelope(dataKey)
    expect(storedEnvelope?.ciphertext).toHaveLength(6 * 1024 * 1024)
    expect(new TextEncoder().encode(JSON.stringify(storedEnvelope)).byteLength)
      .toBeGreaterThan(5 * 1024 * 1024)
  })

  it('returns null for missing records and removes records when clearing the vault', async () => {
    const { metaKey, dataKey } = createKeys()

    await expect(readMeta(metaKey)).resolves.toBeNull()
    await expect(readEnvelope(dataKey)).resolves.toBeNull()

    await writeVault(metaKey, createMeta(), dataKey, createEnvelope())
    await clearVault(metaKey, dataKey)

    await expect(readMeta(metaKey)).resolves.toBeNull()
    await expect(readEnvelope(dataKey)).resolves.toBeNull()
  })

  it('validates stored record shapes instead of returning malformed data', async () => {
    const { metaKey, dataKey } = createKeys()
    await writeRawRecord(metaKey, { credentialId: 3 })
    await writeRawRecord(dataKey, { alg: 'AES-CBC' })

    await expect(readMeta(metaKey)).rejects.toThrow('Os metadados do cofre estão inválidos')
    await expect(readEnvelope(dataKey)).rejects.toThrow('O envelope cifrado está inválido')
  })

  it('migrates valid legacy localStorage records and removes them after persistence', async () => {
    const { metaKey, dataKey } = createKeys()
    const meta = createMeta()
    const envelope = createEnvelope()
    const storage = installLocalStorage({
      [metaKey]: JSON.stringify(meta),
      [dataKey]: JSON.stringify(envelope),
    })

    await migrateLegacyLocalStorage(metaKey, dataKey)

    expect(storage.getItem(metaKey)).toBeNull()
    expect(storage.getItem(dataKey)).toBeNull()
    await expect(readMeta(metaKey)).resolves.toEqual(meta)
    await expect(readEnvelope(dataKey)).resolves.toEqual(envelope)
  })

  it('preserves legacy values when migration input is incomplete or invalid', async () => {
    const { metaKey, dataKey } = createKeys()
    const storage = installLocalStorage({
      [metaKey]: JSON.stringify(createMeta()),
    })

    await migrateLegacyLocalStorage(metaKey, dataKey)
    expect(storage.getItem(metaKey)).not.toBeNull()

    const next = createKeys()
    const invalidStorage = installLocalStorage({
      [next.metaKey]: '{invalid json',
      [next.dataKey]: JSON.stringify(createEnvelope()),
    })

    await expect(migrateLegacyLocalStorage(next.metaKey, next.dataKey))
      .rejects.toThrow('não contêm JSON válido')
    expect(invalidStorage.getItem(next.metaKey)).toBe('{invalid json')
    expect(invalidStorage.getItem(next.dataKey)).not.toBeNull()
  })
})
