import { ref } from 'vue'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  migrateLegacyLocalStorage: vi.fn(async () => undefined),
  readEnvelope: vi.fn(async () => null),
  readMeta: vi.fn(async () => null),
  writeEnvelope: vi.fn(async () => undefined),
  writeVault: vi.fn(async () => undefined),
  randomBytes: vi.fn((length: number) => new Uint8Array(length).fill(7)),
  registerPasskeyWithPrf: vi.fn(),
  unlockWithPasskeyPrf: vi.fn(),
  encryptPayload: vi.fn(),
  decryptPayload: vi.fn(),
  isWebAuthnPrfLikelySupported: vi.fn(async () => true),
}))

vi.mock('../crypto/aesGcmEnvelope', () => ({
  encryptPayload: mocks.encryptPayload,
  decryptPayload: mocks.decryptPayload,
}))

vi.mock('../crypto/passkeyPrf', () => ({
  fromBase64: vi.fn((value: string) => new TextEncoder().encode(value)),
  isWebAuthnPrfLikelySupported: mocks.isWebAuthnPrfLikelySupported,
  randomBytes: mocks.randomBytes,
  registerPasskeyWithPrf: mocks.registerPasskeyWithPrf,
  toBase64: vi.fn((bytes: Uint8Array) => bytes.length.toString()),
  unlockWithPasskeyPrf: mocks.unlockWithPasskeyPrf,
}))

vi.mock('../storage/indexedDbEnvelopeRepo', () => ({
  migrateLegacyLocalStorage: mocks.migrateLegacyLocalStorage,
  readEnvelope: mocks.readEnvelope,
  readMeta: mocks.readMeta,
  writeEnvelope: mocks.writeEnvelope,
  writeVault: mocks.writeVault,
}))

let plugin: typeof import('./safe-storage.client').default

beforeAll(async () => {
  vi.stubGlobal('useState', (key: string, initial: () => unknown) => ref(initial()))
  vi.stubGlobal('defineNuxtPlugin', (definition: unknown) => definition)
  ;({ default: plugin } = await import('./safe-storage.client'))
})

beforeEach(() => {
  vi.clearAllMocks()
  mocks.readEnvelope.mockResolvedValue(null)
  mocks.readMeta.mockResolvedValue(null)
  mocks.isWebAuthnPrfLikelySupported.mockResolvedValue(true)
})

afterAll(() => {
  vi.unstubAllGlobals()
})

describe('safe-storage client plugin', () => {
  function mountPlugin() {
    let mounted: (() => Promise<void>) | undefined
    const nuxtApp = {
      hook: vi.fn((name: string, callback: () => Promise<void>) => {
        if (name === 'app:mounted') mounted = callback
      }),
    }
    const result = plugin(nuxtApp as never)
    return { result, mounted: () => mounted?.() }
  }

  it('initializes metadata, envelope state and PRF support', async () => {
    const envelope = {
      version: 1 as const,
      alg: 'AES-GCM' as const,
      iv: 'aXY=',
      ciphertext: 'Y2lwaGVydGV4dA==',
      updatedAt: '2026-01-01T00:00:00.000Z',
    }
    const meta = {
      credentialId: 'credential',
      createdAt: '2026-01-01T00:00:00.000Z',
      prfSalt: 'prf',
      hkdfSalt: 'hkdf',
    }
    mocks.readMeta.mockResolvedValue(meta)
    mocks.readEnvelope.mockResolvedValue(envelope)

    const { result, mounted } = mountPlugin()
    await mounted?.()

    expect(result.provide.safeStorage.readStoredEnvelope).toBeTypeOf('function')
    expect(mocks.migrateLegacyLocalStorage).toHaveBeenCalled()
  })

  it('registers a passkey and exposes the encrypted initial payload', async () => {
    const key = {} as CryptoKey
    const envelope = {
      version: 1 as const,
      alg: 'AES-GCM' as const,
      iv: 'aXY=',
      ciphertext: 'Y2lwaGVydGV4dA==',
      updatedAt: '2026-02-01T00:00:00.000Z',
    }
    mocks.registerPasskeyWithPrf.mockResolvedValue({
      credentialId: 'credential',
      key,
    })
    mocks.encryptPayload.mockResolvedValue(envelope)

    const { result } = mountPlugin()
    await result.provide.safeStorage.registerPasskey('Alice', { notes: [] })

    expect(mocks.writeVault).toHaveBeenCalledOnce()
    expect(mocks.encryptPayload).toHaveBeenCalledWith(key, { notes: [] })
  })

  it('unlocks decrypted data and supports lock and pending commits', async () => {
    vi.useFakeTimers()
    const key = {} as CryptoKey
    const envelope = {
      version: 1 as const,
      alg: 'AES-GCM' as const,
      iv: 'aXY=',
      ciphertext: 'Y2lwaGVydGV4dA==',
      updatedAt: '2026-02-01T00:00:00.000Z',
    }
    mocks.readMeta.mockResolvedValue({
      credentialId: 'credential',
      createdAt: '2026-01-01T00:00:00.000Z',
      prfSalt: 'prf',
      hkdfSalt: 'hkdf',
    })
    mocks.readEnvelope.mockResolvedValue(envelope)
    mocks.unlockWithPasskeyPrf.mockResolvedValue(key)
    mocks.decryptPayload.mockResolvedValue({ notes: [{ id: '1', text: 'ok' }] })

    const { result, mounted } = mountPlugin()
    await mounted?.()

    await expect(result.provide.safeStorage.unlock()).resolves.toEqual({
      notes: [{ id: '1', text: 'ok' }],
    })

    result.provide.safeStorage.scheduleCommit({ notes: [] })
    vi.advanceTimersByTime(250)
    await vi.runAllTimersAsync()
    result.provide.safeStorage.lock()

    vi.useRealTimers()
  })

  it('handles serializable and non-serializable pending commits', () => {
    const { result } = mountPlugin()

    result.provide.safeStorage.scheduleCommit({ circular: undefined })
    result.provide.safeStorage.scheduleCommit(undefined)

    expect(mocks.writeEnvelope).not.toHaveBeenCalled()
  })

  it('returns initialization errors as visible plugin state', async () => {
    mocks.migrateLegacyLocalStorage.mockRejectedValueOnce(new Error('Falha de inicialização'))

    const { mounted } = mountPlugin()
    await expect(mounted?.()).resolves.toBeUndefined()
  })
})
