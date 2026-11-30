import { describe, expect, it } from 'vitest'
import {
  addMoney,
  compareMoney,
  divideMoney,
  formatMoney,
  formatMoneyInput,
  moneyFromCents,
  moneyFromDecimal,
  moneyToCents,
  subtractMoney,
} from './money'

describe('Money', () => {
  it('parses exact decimal values and performs arithmetic in cents', () => {
    const one = moneyFromDecimal('0.10')
    const two = moneyFromDecimal('0.20')
    expect(moneyToCents(addMoney(one, two))).toBe(30n)
    expect(moneyToCents(subtractMoney(two, one))).toBe(10n)
    expect(compareMoney(one, two)).toBe(-1)
    expect(formatMoney(moneyFromDecimal('1234.56'))).toBe('R$ 1.234,56')
  })

  it('accepts Brazilian decimal commas and grouped thousands', () => {
    expect(moneyToCents(moneyFromDecimal('2056'))).toBe(205600n)
    expect(moneyToCents(moneyFromDecimal('2056,00'))).toBe(205600n)
    expect(moneyToCents(moneyFromDecimal('2.056,00'))).toBe(205600n)
    expect(moneyToCents(moneyFromDecimal('2.056'))).toBe(205600n)
  })

  it('formats each typed digit as cents and keeps two decimals while deleting', () => {
    expect(['1', '0,015', '0,0150', '1,502'].map(formatMoneyInput)).toEqual([
      '0,01',
      '0,15',
      '1,50',
      '15,02',
    ])
    expect(['15,02', '15,0', '1,5', '0,1', '0,0'].map(formatMoneyInput)).toEqual([
      '15,02',
      '1,50',
      '0,15',
      '0,01',
      '0,00',
    ])
  })

  it('rejects invalid precision and unsafe values', () => {
    expect(() => moneyFromDecimal('1,001')).toThrow()
    expect(() => moneyFromDecimal('01.00')).toThrow()
    expect(() => moneyFromCents('9007199254740992')).toThrow()
  })

  it('distributes all cents without a remainder loss', () => {
    const installments = divideMoney(moneyFromDecimal('10.00'), 3)
    expect(installments.map(moneyToCents)).toEqual([334n, 333n, 333n])
    expect(installments.reduce(addMoney, moneyFromCents('0'))).toBe('1000')
  })
})
