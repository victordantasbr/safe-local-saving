import { computed, ref } from 'vue'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

let useSafeStorage: typeof import('./useSafeStorage').useSafeStorage

beforeAll(async () => {
  vi.stubGlobal('useState', (key: string, initial: () => unknown) => ref(initial()))
  vi.stubGlobal('computed', computed)
  vi.stubGlobal('useNuxtApp', () => ({
    $safeStorage: {
      registerPasskey: vi.fn(),
      unlock: vi.fn(),
      lock: vi.fn(),
      scheduleCommit: vi.fn(),
      readStoredEnvelope: vi.fn(),
    },
  }))
  ;({ useSafeStorage } = await import('./useSafeStorage'))
})

beforeEach(() => {
  vi.stubGlobal('useState', (key: string, initial: () => unknown) => ref(initial()))
  vi.stubGlobal('computed', computed)
  vi.stubGlobal('useNuxtApp', () => ({
    $safeStorage: {
      registerPasskey: vi.fn(),
      unlock: vi.fn(),
      lock: vi.fn(),
      scheduleCommit: vi.fn(),
      readStoredEnvelope: vi.fn(),
    },
  }))
})

describe('useSafeStorage', () => {
  it('creates independent state refs and exposes a locked computed state', () => {
    vi.stubGlobal('useState', (key: string, initial: () => unknown) => ref(initial()))
    vi.stubGlobal('computed', computed)

    const vault = useSafeStorage()

    expect(vault.isUnlocked.value).toBe(false)
    expect(vault.isLocked.value).toBe(true)
    expect(vault.hasPasskey.value).toBe(false)
    expect(vault.errorMessage.value).toBeNull()

    vault.isUnlocked.value = true
    expect(vault.isLocked.value).toBe(false)
  })

  it('rejects service methods in the SSR context', () => {
    const vault = useSafeStorage()

    expect(() => vault.lock()).toThrow('O cofre só está disponível no navegador')
  })
})
