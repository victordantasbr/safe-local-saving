import { createPinia, setActivePinia } from 'pinia'
import { computed, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createInitialFinancialState, type FinancialState } from '../modules/financial/domain/model'
import { moneyFromCents } from '../modules/financial/domain/money'
import { createUuidV7 } from '../modules/financial/domain/uuid'
import { createEncryptedAppPayload, type EncryptedAppPayload } from '../modules/financial/domain/vaultPayload'
import { useFinancialStore } from './financial'
import { useFinancialPersistence } from './financialPersistence'
import { useSecureNotesStore } from './secureNotes'

function createVaultMock() {
  const isUnlocked = ref(false)
  const errorMessage = ref<string | null>(null)

  return {
    isUnlocked,
    isLocked: computed(() => !isUnlocked.value),
    isBusy: ref(false),
    hasPasskey: ref(false),
    errorMessage,
    registerPasskey: vi.fn(async (_userLabel: string, _payload: EncryptedAppPayload) => {
      isUnlocked.value = true
    }),
    unlock: vi.fn(async (): Promise<unknown> => createInitialFinancialState()),
    lock: vi.fn(() => {
      isUnlocked.value = false
    }),
    scheduleCommit: vi.fn(),
  }
}

describe('financial persistence', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.stubGlobal('useSafeStorage', vi.fn())
  })

  it('does not persist changes made while hydrating restored state', async () => {
    const vault = createVaultMock()
    const restored = createInitialFinancialState('2026-01-01')
    const accountId = createUuidV7()
    restored.accounts.push({
      id: accountId,
      name: 'Checking',
      initialBalance: moneyFromCents('0'),
      active: true,
    })
    restored.usedIds.push(accountId)
    vault.unlock.mockResolvedValue(restored)
    vi.stubGlobal('useSafeStorage', () => vault)

    const persistence = useFinancialPersistence()
    await persistence.unlock()

    expect(useFinancialStore().accounts).toEqual(restored.accounts)
    expect(vault.scheduleCommit).not.toHaveBeenCalled()
  })

  it('hydrates financial state and notes from the shared encrypted payload', async () => {
    const vault = createVaultMock()
    const restored = createInitialFinancialState('2026-01-01')
    const accountId = createUuidV7()
    restored.accounts.push({
      id: accountId,
      name: 'Checking',
      initialBalance: moneyFromCents('0'),
      active: true,
    })
    restored.usedIds.push(accountId)
    vault.unlock.mockResolvedValue(createEncryptedAppPayload(restored, [{ id: 'n1', text: 'Restored note' }]))
    vi.stubGlobal('useSafeStorage', () => vault)

    await useFinancialPersistence().unlock()

    expect(useFinancialStore().accounts).toEqual(restored.accounts)
    expect(useSecureNotesStore().notes).toEqual([{ id: 'n1', text: 'Restored note' }])
    expect(vault.scheduleCommit).not.toHaveBeenCalled()
  })

  it('locks the vault and clears financial data from memory', () => {
    const vault = createVaultMock()
    vault.isUnlocked.value = true
    vi.stubGlobal('useSafeStorage', () => vault)
    const persistence = useFinancialPersistence()
    const financial = useFinancialStore()
    const notes = useSecureNotesStore()
    financial.addAccount({ name: 'Checking', initialBalance: moneyFromCents('0') })
    notes.addNote('private')
    vault.scheduleCommit.mockClear()

    persistence.lock()

    expect(vault.lock).toHaveBeenCalledOnce()
    expect(financial.accounts).toEqual([])
    expect(notes.notes).toEqual([])
    expect(financial.version).toBe(1)
    expect(persistence.state.value).toBe('locked')
    expect(vault.scheduleCommit).not.toHaveBeenCalled()
  })

  it('subscribes only once when multiple finance pages connect to the store', () => {
    const vault = createVaultMock()
    vault.isUnlocked.value = true
    vi.stubGlobal('useSafeStorage', () => vault)

    useFinancialPersistence()
    useFinancialPersistence()
    useFinancialStore().addAccount({ name: 'Checking' })

    expect(vault.scheduleCommit).toHaveBeenCalledOnce()
  })

  it('rejects an incompatible restored version without retaining it in memory', async () => {
    const vault = createVaultMock()
    vault.isUnlocked.value = true
    vault.unlock.mockResolvedValue({
      ...createInitialFinancialState(),
      version: 2,
    } as unknown as FinancialState)
    vi.stubGlobal('useSafeStorage', () => vault)
    const persistence = useFinancialPersistence()
    const financial = useFinancialStore()
    financial.addAccount({ name: 'Checking', initialBalance: moneyFromCents('0') })

    await expect(persistence.unlock()).rejects.toThrow('Versão ou estrutura')

    expect(vault.lock).toHaveBeenCalledOnce()
    expect(financial.accounts).toEqual([])
    expect(persistence.errorMessage.value).toContain('Versão ou estrutura')
  })
})
