import { beforeAll, describe, expect, it } from 'vitest'
import {
  decryptPayload,
  encryptPayload,
  type EncryptedEnvelope,
} from './aesGcmEnvelope'
import { fromBase64, toBase64 } from './passkeyPrf'

describe('AES-GCM envelope', () => {
  let key: CryptoKey

  beforeAll(async () => {
    key = await crypto.subtle.generateKey(
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt'],
    )
  })

  it('encrypts and decrypts a JSON payload', async () => {
    const payload = { notes: [{ id: 'note-1', text: 'private text' }] }

    const envelope = await encryptPayload(key, payload)

    expect(envelope).toMatchObject({ version: 1, alg: 'AES-GCM' })
    expect(fromBase64(envelope.iv)).toHaveLength(12)
    expect(envelope.ciphertext).not.toContain('private text')
    await expect(decryptPayload(key, envelope)).resolves.toEqual(payload)
  })

  it('generates a different IV for every encryption', async () => {
    const first = await encryptPayload(key, { value: 'same payload' })
    const second = await encryptPayload(key, { value: 'same payload' })

    expect(first.iv).not.toBe(second.iv)
    expect(first.ciphertext).not.toBe(second.ciphertext)
  })

  it('rejects unsupported envelope versions and IV lengths', async () => {
    const envelope = await encryptPayload(key, { value: 1 })

    const unsupportedVersion = { ...envelope, version: 2 } as unknown as EncryptedEnvelope
    await expect(decryptPayload(key, unsupportedVersion))
      .rejects.toThrow('Versão ou algoritmo do envelope não suportado')
    await expect(
      decryptPayload(key, { ...envelope, iv: 'AQ==' }),
    ).rejects.toThrow('O IV persistido não tem 12 bytes')
  })

  it('rejects ciphertext altered after encryption', async () => {
    const envelope = await encryptPayload(key, { value: 'authenticated' })
    const tampered = {
      ...envelope,
      ciphertext: `${envelope.ciphertext.startsWith('A') ? 'B' : 'A'}${envelope.ciphertext.slice(1)}`,
    }

    await expect(decryptPayload(key, tampered)).rejects.toThrow()
  })

  it('rejects ciphertext that does not contain a valid JSON payload', async () => {
    const plaintext = new TextEncoder().encode('not-json')
    const envelope: EncryptedEnvelope = {
      version: 1,
      alg: 'AES-GCM',
      iv: toBase64(new Uint8Array(12)),
      ciphertext: toBase64(new Uint8Array(await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv: new Uint8Array(12) },
        key,
        plaintext,
      ))),
      updatedAt: new Date().toISOString(),
    }

    await expect(decryptPayload(key, envelope)).rejects.toThrow()
  })
})
