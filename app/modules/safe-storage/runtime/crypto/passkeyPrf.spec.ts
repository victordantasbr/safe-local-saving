import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  fromBase64,
  fromBase64Url,
  isWebAuthnPrfLikelySupported,
  PrfNotSupportedError,
  registerPasskeyWithPrf,
  toBase64,
  toBase64Url,
  unlockWithPasskeyPrf,
} from './passkeyPrf'
import { decryptPayload, encryptPayload } from './aesGcmEnvelope'

const credentialIdBytes = Uint8Array.from([1, 2, 3, 250, 251, 252])
const prfBytes = Uint8Array.from({ length: 32 }, (_, index) => index + 10)
const prfResult = prfBytes.buffer

class MockPublicKeyCredential {
  readonly rawId = credentialIdBytes.buffer

  constructor(
    private readonly extensionResults: AuthenticationExtensionsClientOutputs = {},
  ) {}

  getClientExtensionResults() {
    return this.extensionResults
  }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('WebAuthn PRF helpers', () => {
  it('round-trips base64 and base64url bytes', () => {
    const bytes = Uint8Array.from([0, 1, 2, 250, 251, 252, 253, 254, 255])

    expect(fromBase64(toBase64(bytes))).toEqual(bytes)
    expect(fromBase64Url(toBase64Url(bytes))).toEqual(bytes)
    expect(toBase64Url(bytes)).not.toContain('=')
  })

  it('reports PRF capability and requires a secure context', async () => {
    vi.stubGlobal('window', { isSecureContext: true })
    vi.stubGlobal('navigator', { credentials: {} })
    vi.stubGlobal('PublicKeyCredential', class {
      static async getClientCapabilities() {
        return { 'extension:prf': true }
      }
    })

    await expect(isWebAuthnPrfLikelySupported()).resolves.toBe(true)

    vi.stubGlobal('window', { isSecureContext: false })
    await expect(isWebAuthnPrfLikelySupported()).resolves.toBe(false)
  })

  it('registers then derives a compatible non-extractable AES key on unlock', async () => {
    const credential = new MockPublicKeyCredential({
      prf: { enabled: true, results: { first: prfResult } },
    })
    const create = vi.fn(async () => credential)
    const get = vi.fn(async () => credential)
    vi.stubGlobal('navigator', { credentials: { create, get } })
    vi.stubGlobal('PublicKeyCredential', MockPublicKeyCredential)

    const params = {
      rpName: 'Test vault',
      userName: 'user',
      userDisplayName: 'Test user',
      prfSalt: new Uint8Array(32).fill(1),
      hkdfSalt: new Uint8Array(32).fill(2),
      hkdfInfo: new TextEncoder().encode('test-vault'),
    }
    const registered = await registerPasskeyWithPrf(params)
    const restoredKey = await unlockWithPasskeyPrf({
      credentialId: registered.credentialId,
      prfSalt: params.prfSalt,
      hkdfSalt: params.hkdfSalt,
      hkdfInfo: params.hkdfInfo,
    })
    const envelope = await encryptPayload(registered.key, { value: 'same key material' })

    expect(registered.credentialId).toBe(toBase64Url(credentialIdBytes))
    expect(registered.key.extractable).toBe(false)
    expect(create).toHaveBeenCalledOnce()
    expect(get).toHaveBeenCalledTimes(2)
    await expect(decryptPayload(restoredKey, envelope)).resolves.toEqual({
      value: 'same key material',
    })
  })

  it('throws a clear error when the authenticator returns no PRF result', async () => {
    const credential = new MockPublicKeyCredential({ prf: { enabled: false } })
    vi.stubGlobal('navigator', { credentials: { get: vi.fn(async () => credential) } })
    vi.stubGlobal('PublicKeyCredential', MockPublicKeyCredential)

    await expect(unlockWithPasskeyPrf({
      credentialId: toBase64Url(credentialIdBytes),
      prfSalt: new Uint8Array(32),
      hkdfSalt: new Uint8Array(32),
      hkdfInfo: new Uint8Array(),
    })).rejects.toBeInstanceOf(PrfNotSupportedError)
  })

  it('uses the legacy capability fallback and rejects invalid WebAuthn credentials', async () => {
    vi.stubGlobal('window', { isSecureContext: true })
    vi.stubGlobal('navigator', { credentials: {} })
    vi.stubGlobal('PublicKeyCredential', class {})

    await expect(isWebAuthnPrfLikelySupported()).resolves.toBe(true)

    vi.stubGlobal('navigator', { credentials: { create: vi.fn(async () => ({ rawId: credentialIdBytes.buffer })) } })
    vi.stubGlobal('PublicKeyCredential', class {})

    await expect(registerPasskeyWithPrf({
      rpName: 'Test',
      userName: 'user',
      userDisplayName: 'User',
      prfSalt: new Uint8Array(32),
      hkdfSalt: new Uint8Array(32),
      hkdfInfo: new Uint8Array(),
    })).rejects.toThrow('não retornou uma credencial WebAuthn válida')
  })

  it('accepts a Uint8Array PRF result and supports a custom rpId', async () => {
    const credential = new MockPublicKeyCredential({
      prf: { enabled: true, results: { first: Uint8Array.from(prfBytes) } },
    })
    vi.stubGlobal('navigator', {
      credentials: {
        create: vi.fn(async () => credential),
        get: vi.fn(async () => credential),
      },
    })
    vi.stubGlobal('PublicKeyCredential', MockPublicKeyCredential)

    const params = {
      rpName: 'Test',
      rpId: 'localhost',
      userName: 'user',
      userDisplayName: 'User',
      prfSalt: new Uint8Array(32).fill(1),
      hkdfSalt: new Uint8Array(32).fill(2),
      hkdfInfo: new Uint8Array([1, 2, 3]),
    }
    const registered = await registerPasskeyWithPrf(params)
    const restoredKey = await unlockWithPasskeyPrf({
      credentialId: registered.credentialId,
      rpId: 'localhost',
      prfSalt: params.prfSalt,
      hkdfSalt: params.hkdfSalt,
      hkdfInfo: params.hkdfInfo,
    })
    expect(restoredKey).toBeDefined()
  })

  it('reports missing or unsupported capabilities correctly', async () => {
    vi.stubGlobal('window', undefined)
    await expect(isWebAuthnPrfLikelySupported()).resolves.toBe(false)

    vi.stubGlobal('window', { isSecureContext: true })
    vi.stubGlobal('navigator', undefined)
    vi.stubGlobal('PublicKeyCredential', undefined)
    await expect(isWebAuthnPrfLikelySupported()).resolves.toBe(false)
  })
})
