import { describe, expect, it } from 'vitest'
import { formatPtBrDate, parsePtBrDate } from './ptBrDate'

describe('Brazilian date input', () => {
  it('converts between DD/MM/YYYY input and ISO storage', () => {
    expect(parsePtBrDate('7/3/2026')).toBe('2026-03-07')
    expect(formatPtBrDate('2026-03-07')).toBe('07/03/2026')
  })

  it('rejects invalid and incomplete dates', () => {
    expect(() => parsePtBrDate('31/02/2026')).toThrow()
    expect(() => parsePtBrDate('2026-02-31')).toThrow()
  })
})
