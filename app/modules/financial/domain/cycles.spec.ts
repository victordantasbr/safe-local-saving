import { describe, expect, it } from 'vitest'
import { cycleStartDate, getCycle } from './cycles'

describe('financial cycles', () => {
  it('preserves the original monthly day anchor through short months', () => {
    expect(cycleStartDate('2025-01-31', 'monthly', 1)).toBe('2025-02-28')
    expect(cycleStartDate('2025-01-31', 'monthly', 2)).toBe('2025-03-31')
    expect(cycleStartDate('2025-01-31', 'bimonthly', 1)).toBe('2025-03-31')
  })

  it('creates past, current and estimated future cycles', () => {
    expect(getCycle('2025-05-01', 'weekly', -1).startDate).toBe('2025-04-24')
    expect(getCycle('2025-05-01', 'weekly', 0, '2025-05-01').estimated).toBe(false)
    expect(getCycle('2025-05-01', 'weekly', 1, '2025-05-01').estimated).toBe(true)
  })
})
