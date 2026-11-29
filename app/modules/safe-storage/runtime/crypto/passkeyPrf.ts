export class PrfNotSupportedError extends Error {
  constructor(message = 'Este autenticador não forneceu um resultado WebAuthn PRF. Use um autenticador compatível ou implemente explicitamente outro método de derivação de chave.') {
    super(message)
    this.name = 'PrfNotSupportedError'
  }
}

export function randomBytes(length: number): Uint8Array<ArrayBuffer> {
  return crypto.getRandomValues(new Uint8Array(length))
}

export function toBase64(bytes: Uint8Array<ArrayBuffer>): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}

export function fromBase64(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value)
  return Uint8Array.from(binary, (character) => character.charCodeAt(0))
}

export function toBase64Url(bytes: Uint8Array<ArrayBuffer>): string {
  return toBase64(bytes).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/u, '')
}

export function fromBase64Url(value: string): Uint8Array<ArrayBuffer> {
  const normalized = value.replaceAll('-', '+').replaceAll('_', '/')
  return fromBase64(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '='))
}

export async function isWebAuthnPrfLikelySupported(): Promise<boolean> {
  if (
    typeof window === 'undefined' ||
    !window.isSecureContext ||
    typeof PublicKeyCredential === 'undefined' ||
    !navigator.credentials
  ) {
    return false
  }

  const capabilities = PublicKeyCredential as typeof PublicKeyCredential & {
    getClientCapabilities?: () => Promise<Record<string, boolean>>
  }
  if (capabilities.getClientCapabilities) {
    const result = await capabilities.getClientCapabilities()
    return result.prf === true || result['extension:prf'] === true
  }

  return true
}

export async function registerPasskeyWithPrf(params: {
  rpName: string
  rpId?: string
  userName: string
  userDisplayName: string
  prfSalt: Uint8Array<ArrayBuffer>
  hkdfSalt: Uint8Array<ArrayBuffer>
  hkdfInfo: Uint8Array<ArrayBuffer>
}): Promise<{ credentialId: string; key: CryptoKey }> {
  const credential = await navigator.credentials.create({
    publicKey: {
      challenge: randomBytes(32),
      rp: {
        name: params.rpName,
        ...(params.rpId ? { id: params.rpId } : {}),
      },
      user: {
        id: randomBytes(32),
        name: params.userName,
        displayName: params.userDisplayName,
      },
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 },
        { type: 'public-key', alg: -257 },
      ],
      authenticatorSelection: {
        residentKey: 'preferred',
        userVerification: 'required',
      },
      attestation: 'none',
      extensions: {
        prf: { eval: { first: params.prfSalt } },
      },
    },
  })

  if (!(credential instanceof PublicKeyCredential)) {
    throw new Error('O navegador não retornou uma credencial WebAuthn válida.')
  }

  const credentialId = toBase64Url(new Uint8Array(credential.rawId))
  const prfResult = await evaluatePrf({
    credentialId,
    rpId: params.rpId,
    prfSalt: params.prfSalt,
  })
  const key = await deriveAesKey(prfResult, params.hkdfSalt, params.hkdfInfo)
  return { credentialId, key }
}

export async function unlockWithPasskeyPrf(params: {
  credentialId: string
  rpId?: string
  prfSalt: Uint8Array<ArrayBuffer>
  hkdfSalt: Uint8Array<ArrayBuffer>
  hkdfInfo: Uint8Array<ArrayBuffer>
}): Promise<CryptoKey> {
  const prfResult = await evaluatePrf(params)
  return deriveAesKey(prfResult, params.hkdfSalt, params.hkdfInfo)
}

async function evaluatePrf(params: {
  credentialId: string
  rpId?: string
  prfSalt: Uint8Array<ArrayBuffer>
}): Promise<ArrayBuffer> {
  const credential = await navigator.credentials.get({
    publicKey: {
      challenge: randomBytes(32),
      ...(params.rpId ? { rpId: params.rpId } : {}),
      allowCredentials: [
        {
          type: 'public-key',
          id: fromBase64Url(params.credentialId),
        },
      ],
      userVerification: 'required',
      extensions: {
        prf: { eval: { first: params.prfSalt } },
      },
    },
  })

  if (!(credential instanceof PublicKeyCredential)) {
    throw new Error('A autenticação não retornou uma credencial WebAuthn válida.')
  }

  const result = credential.getClientExtensionResults().prf?.results?.first
  if (!result) throw new PrfNotSupportedError()
  if (result instanceof ArrayBuffer) return result
  return new Uint8Array(result.buffer, result.byteOffset, result.byteLength).slice().buffer
}

async function deriveAesKey(
  prfResult: ArrayBuffer,
  hkdfSalt: Uint8Array<ArrayBuffer>,
  hkdfInfo: Uint8Array<ArrayBuffer>,
): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey('raw', prfResult, 'HKDF', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: hkdfSalt, info: hkdfInfo },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}
