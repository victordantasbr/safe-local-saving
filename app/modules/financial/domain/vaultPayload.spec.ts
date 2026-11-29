import { describe, expect, it } from 'vitest'
import { createInitialFinancialState } from './model'
import { createEncryptedAppPayload, restoreEncryptedAppPayload } from './vaultPayload'

describe('encrypted app payload', () => {
  it('round-trips both notes and validated financial state', () => {
    const state = createInitialFinancialState('2025-01-31')
    const payload = createEncryptedAppPayload(state, [{ id: 'note-1', text: 'Private note' }])

    expect(restoreEncryptedAppPayload(JSON.parse(JSON.stringify(payload)))).toEqual(payload)
  })

  it('migrates legacy note-only and financial-only payloads', () => {
    const notesOnly = restoreEncryptedAppPayload({ notes: [{ id: 'note-1', text: 'Legacy' }] })
    expect(notesOnly.notes).toEqual([{ id: 'note-1', text: 'Legacy' }])
    expect(notesOnly.financial.version).toBe(1)

    const financeOnly = restoreEncryptedAppPayload(createInitialFinancialState('2025-01-31'))
    expect(financeOnly.notes).toEqual([])
    expect(financeOnly.financial.settings.cycleStartDate).toBe('2025-01-31')
  })

  it('rejects invalid composite state rather than restoring partially', () => {
    expect(() => restoreEncryptedAppPayload({
      schema: 'encrypted-app-state',
      version: 1,
      notes: [],
      financial: { version: 2 },
    })).toThrow()
  })
})
