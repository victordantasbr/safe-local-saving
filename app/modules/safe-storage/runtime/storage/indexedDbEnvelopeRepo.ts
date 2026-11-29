import type { EncryptedEnvelope } from '../crypto/aesGcmEnvelope'

export interface PasskeyVaultMeta {
  credentialId: string
  createdAt: string
  prfSalt: string
  hkdfSalt: string
}

interface StoredRecord {
  key: string
  value: unknown
}

const DATABASE_NAME = 'passkey-secure-vault'
const DATABASE_VERSION = 1
const RECORDS_STORE = 'records'

let databasePromise: Promise<IDBDatabase> | undefined

export async function readMeta(metaKey: string): Promise<PasskeyVaultMeta | null> {
  const value = await readRecord(metaKey)
  if (value === undefined) return null
  if (!isPasskeyVaultMeta(value)) throw new Error('Os metadados do cofre estão inválidos.')
  return value
}

export async function readEnvelope(dataKey: string): Promise<EncryptedEnvelope | null> {
  const value = await readRecord(dataKey)
  if (value === undefined) return null
  if (!isEncryptedEnvelope(value)) throw new Error('O envelope cifrado está inválido.')
  return value
}

export async function writeEnvelope(dataKey: string, envelope: EncryptedEnvelope): Promise<void> {
  await writeRecords([{ key: dataKey, value: envelope }])
}

export async function writeVault(
  metaKey: string,
  meta: PasskeyVaultMeta,
  dataKey: string,
  envelope: EncryptedEnvelope,
): Promise<void> {
  await writeRecords([
    { key: metaKey, value: meta },
    { key: dataKey, value: envelope },
  ])
}

export async function clearVault(metaKey: string, dataKey: string): Promise<void> {
  const db = await openDatabase()
  const transaction = db.transaction(RECORDS_STORE, 'readwrite')
  const store = transaction.objectStore(RECORDS_STORE)
  store.delete(metaKey)
  store.delete(dataKey)
  await transactionDone(transaction)
}

export async function migrateLegacyLocalStorage(
  metaKey: string,
  dataKey: string,
): Promise<void> {
  const legacyMeta = localStorage.getItem(metaKey)
  const legacyEnvelope = localStorage.getItem(dataKey)
  if (legacyMeta === null && legacyEnvelope === null) return

  const meta = legacyMeta === null ? null : parseLegacy(legacyMeta, isPasskeyVaultMeta, 'metadados')
  const envelope = legacyEnvelope === null
    ? null
    : parseLegacy(legacyEnvelope, isEncryptedEnvelope, 'envelope cifrado')
  const [storedMeta, storedEnvelope] = await Promise.all([
    readRecord(metaKey),
    readRecord(dataKey),
  ])

  if (storedMeta === undefined && storedEnvelope === undefined && meta && envelope) {
    await writeVault(metaKey, meta, dataKey, envelope)
  } else if (storedMeta === undefined || storedEnvelope === undefined) {
    return
  }

  localStorage.removeItem(metaKey)
  localStorage.removeItem(dataKey)
}

async function readRecord(key: string): Promise<unknown | undefined> {
  const db = await openDatabase()
  const transaction = db.transaction(RECORDS_STORE, 'readonly')
  const request = transaction.objectStore(RECORDS_STORE).get(key) as IDBRequest<StoredRecord | undefined>
  const record = await requestResult(request)
  await transactionDone(transaction)
  return record?.value
}

async function writeRecords(records: StoredRecord[]): Promise<void> {
  const db = await openDatabase()
  const transaction = db.transaction(RECORDS_STORE, 'readwrite')
  const store = transaction.objectStore(RECORDS_STORE)
  for (const record of records) store.put(record)
  await transactionDone(transaction)
}

function openDatabase(): Promise<IDBDatabase> {
  if (!databasePromise) {
    databasePromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION)
      request.onupgradeneeded = () => {
        const db = request.result
        if (!db.objectStoreNames.contains(RECORDS_STORE)) {
          db.createObjectStore(RECORDS_STORE, { keyPath: 'key' })
        }
      }
      request.onsuccess = () => {
        request.result.onversionchange = () => request.result.close()
        resolve(request.result)
      }
      request.onerror = () => {
        databasePromise = undefined
        reject(request.error ?? new Error('Não foi possível abrir o banco IndexedDB.'))
      }
      request.onblocked = () => {
        databasePromise = undefined
        reject(new Error('A abertura do banco IndexedDB foi bloqueada por outra aba.'))
      }
    })
  }
  return databasePromise
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('Falha ao consultar o IndexedDB.'))
  })
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve()
    transaction.onabort = () => reject(transaction.error ?? new Error('A transação IndexedDB foi cancelada.'))
    transaction.onerror = () => reject(transaction.error ?? new Error('Falha na transação IndexedDB.'))
  })
}

function parseLegacy<T>(
  raw: string,
  isExpectedType: (value: unknown) => value is T,
  label: string,
): T {
  let value: unknown
  try {
    value = JSON.parse(raw)
  } catch {
    throw new Error(`Os ${label} antigos no localStorage não contêm JSON válido.`)
  }
  if (!isExpectedType(value)) throw new Error(`Os ${label} antigos no localStorage estão inválidos.`)
  return value
}

function isPasskeyVaultMeta(value: unknown): value is PasskeyVaultMeta {
  if (typeof value !== 'object' || value === null) return false
  const meta = value as Record<string, unknown>
  return (
    typeof meta.credentialId === 'string' &&
    typeof meta.createdAt === 'string' &&
    typeof meta.prfSalt === 'string' &&
    typeof meta.hkdfSalt === 'string'
  )
}

function isEncryptedEnvelope(value: unknown): value is EncryptedEnvelope {
  if (typeof value !== 'object' || value === null) return false
  const envelope = value as Record<string, unknown>
  return (
    envelope.version === 1 &&
    envelope.alg === 'AES-GCM' &&
    typeof envelope.iv === 'string' &&
    typeof envelope.ciphertext === 'string' &&
    typeof envelope.updatedAt === 'string'
  )
}
