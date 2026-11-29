const UUID_V7_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export function isUuidV7(value: string): boolean {
  return UUID_V7_PATTERN.test(value)
}

export function createUuidV7(existingIds: ReadonlySet<string> = new Set()): string {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const bytes = new Uint8Array(16)
    crypto.getRandomValues(bytes)
    let timestamp = BigInt(Date.now())
    for (let index = 5; index >= 0; index -= 1) {
      bytes[index] = Number(timestamp & 0xffn)
      timestamp >>= 8n
    }
    bytes[6] = (bytes[6] & 0x0f) | 0x70
    bytes[8] = (bytes[8] & 0x3f) | 0x80
    const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('')
    const id = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
    if (![...existingIds].some((existingId) => existingId.toLowerCase() === id)) return id
  }
  throw new Error('Não foi possível gerar um UUIDv7 único após várias tentativas.')
}

export function assertUniqueUuidV7(id: string, existingIds: ReadonlySet<string>): void {
  if (!isUuidV7(id)) throw new Error('O identificador deve ser um UUIDv7 válido.')
  if ([...existingIds].some((existingId) => existingId.toLowerCase() === id.toLowerCase())) {
    throw new Error('O identificador já está sendo usado no cofre.')
  }
}
