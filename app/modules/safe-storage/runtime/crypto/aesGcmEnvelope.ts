import { fromBase64, randomBytes, toBase64 } from './passkeyPrf'

export interface EncryptedEnvelope {
  version: 1
  alg: 'AES-GCM'
  iv: string
  ciphertext: string
  updatedAt: string
}

const ADDITIONAL_DATA = new TextEncoder().encode('passkey-secure-vault:v1')

export async function encryptPayload<T>(
  key: CryptoKey,
  payload: T,
): Promise<EncryptedEnvelope> {
  const iv = randomBytes(12)
  const plaintext = new TextEncoder().encode(JSON.stringify(payload))
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: ADDITIONAL_DATA },
    key,
    plaintext,
  )

  return {
    version: 1,
    alg: 'AES-GCM',
    iv: toBase64(iv),
    ciphertext: toBase64(new Uint8Array(ciphertext)),
    updatedAt: new Date().toISOString(),
  }
}

export async function decryptPayload<T>(
  key: CryptoKey,
  envelope: EncryptedEnvelope,
): Promise<T> {
  if (envelope.version !== 1 || envelope.alg !== 'AES-GCM') {
    throw new Error('Versão ou algoritmo do envelope não suportado.')
  }
  const iv = fromBase64(envelope.iv)
  if (iv.byteLength !== 12) throw new Error('O IV persistido não tem 12 bytes.')

  const plaintext = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv, additionalData: ADDITIONAL_DATA },
    key,
    fromBase64(envelope.ciphertext),
  )
  return JSON.parse(new TextDecoder().decode(plaintext)) as T
}
