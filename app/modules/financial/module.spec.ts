import { describe, expect, it } from 'vitest'
import { financialModule } from './module'

describe('financial module metadata', () => {
  it('declares its route base and persisted state version', () => {
    expect(financialModule).toEqual({
      name: 'financial',
      basePath: '/finances',
      stateVersion: 1,
    })
  })
})
