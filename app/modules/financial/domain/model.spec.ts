import { describe, expect, it } from 'vitest'
import { createInitialFinancialState, validateFinancialState } from './model'
import { createUuidV7 } from './uuid'

describe('financial state', () => {
  it('creates a versioned empty state and restores it', () => {
    const state = createInitialFinancialState('2025-01-31')
    expect(validateFinancialState(state)).toEqual(state)
    expect(state.version).toBe(1)
  })

  it('rejects unsupported versions, malformed money and duplicated ids', () => {
    const state = createInitialFinancialState('2025-01-31')
    expect(() => validateFinancialState({ ...state, version: 2 })).toThrow(/incompatível/)

    const id = createUuidV7()
    const invalidMoney = {
      ...state,
      usedIds: [id],
      accounts: [{ id, name: 'Conta', initialBalance: '1.001', active: true }],
    }
    expect(() => validateFinancialState(invalidMoney)).toThrow()

    const duplicated = {
      ...state,
      usedIds: [id],
      accounts: [{ id, name: 'Conta 1', initialBalance: '0', active: true }],
      cards: [{ id, name: 'Cartão', active: true }],
    }
    expect(() => validateFinancialState(duplicated)).toThrow(/mais de uma entidade/)
  })

  it('normalizes UUID case and rejects case-insensitive duplicates', () => {
    const state = createInitialFinancialState('2025-01-31')
    const id = createUuidV7()
    const restored = validateFinancialState({
      ...state,
      usedIds: [id.toUpperCase()],
      accounts: [{ id: id.toUpperCase(), name: 'Conta', initialBalance: '0', active: true }],
    })
    expect(restored.accounts[0]?.id).toBe(id)
    expect(restored.usedIds).toEqual([id])

    expect(() => validateFinancialState({
      ...state,
      usedIds: [id],
      accounts: [{ id, name: 'Conta', initialBalance: '0', active: true }],
      cards: [{ id: id.toUpperCase(), name: 'Cartão', active: true }],
    })).toThrow(/mais de uma entidade/)
  })
})
