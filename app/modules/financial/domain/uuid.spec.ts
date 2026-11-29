import { describe, expect, it } from 'vitest'
import { assertUniqueUuidV7, createUuidV7, isUuidV7 } from './uuid'

describe('UUIDv7 identifiers', () => {
  it('generates a valid unique id and rejects malformed or duplicate ids', () => {
    const id = createUuidV7()
    expect(isUuidV7(id)).toBe(true)
    expect(createUuidV7(new Set([id]))).not.toBe(id)
    expect(() => assertUniqueUuidV7('not-an-id', new Set())).toThrow()
    expect(() => assertUniqueUuidV7(id, new Set([id]))).toThrow()
    expect(() => assertUniqueUuidV7(id.toUpperCase(), new Set([id]))).toThrow()
  })
})
