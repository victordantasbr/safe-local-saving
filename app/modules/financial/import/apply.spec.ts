import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { moneyFromDecimal, moneyToCents } from '../domain/money'
import { useFinancialStore } from '../../../stores/financial'
import { parseAndValidateCsv, CSV_HEADER } from './csv'

const forecastId = '0194b8ca-0000-7000-8000-000000000001'
const paymentId = '0194b8ca-0000-7000-8000-000000000002'

describe('atomic CSV application', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('creates forecasts and reconciles an imported partial payment in one state change', () => {
    const store = useFinancialStore()
    const account = store.addAccount({ name: 'Conta principal', initialBalance: moneyFromDecimal('100.00') })
    store.setCycleSettings({ cycleStartDate: '2027-01-05', periodicity: 'monthly' })
    const rows = [
      [forecastId, 'despesa_prevista', 'Aluguel', '10.00', '', '2027-01-05', 'uma_vez', 'D', 'Conta principal', '', '', '', '', ''],
      [paymentId, 'pagamento', 'Pagamento parcial', '4.00', '2027-01-10', '', '', 'D', 'Conta principal', '', '', '', '', forecastId],
    ].map((row) => row.join(','))
    const result = parseAndValidateCsv(`${CSV_HEADER.join(',')}\n${rows.join('\n')}`, {
      accountNames: [account.name],
      cycleResolver: (date) => date === '2027-01-05',
    })

    expect(result.accepted).toBe(true)
    store.importCsv(result)
    expect(store.forecasts).toHaveLength(1)
    expect(store.operations).toHaveLength(1)
    expect(store.usedIds).toEqual(expect.arrayContaining([forecastId, paymentId]))
    expect(moneyToCents(store.accountBalanceProjected(account.id, '2027-01-05'))).toBe(90_00n)
  })

  it('does not mutate the current state when application fails', () => {
    const store = useFinancialStore()
    const account = store.addAccount({ name: 'Conta principal' })
    const before = JSON.stringify(store.$state)
    const rows = [[
      paymentId, 'recebimento', 'Sem conta válida', '10.00', '2027-01-10', '',
      '', '', 'Conta ausente', '', '', '', '', '',
    ].join(',')]
    const result = parseAndValidateCsv(`${CSV_HEADER.join(',')}\n${rows.join('\n')}`, {
      accountNames: [account.name],
    })

    expect(result.accepted).toBe(false)
    expect(() => store.importCsv(result)).toThrow(/recusada/)
    expect(JSON.stringify(store.$state)).toBe(before)
  })
})
