import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { moneyFromDecimal, moneyToCents } from './money'
import { cycleTotals, getPayables } from './ledger'
import { useFinancialStore } from '../../../stores/financial'

describe('financial projections and reconciliation', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('reconciles a card forecast with its effective purchase and invoice payment', () => {
    const store = useFinancialStore()
    const account = store.addAccount({ name: 'Conta', initialBalance: moneyFromDecimal('100.00') })
    const card = store.addCard({ name: 'Cartão' })
    const forecast = store.addForecast({
      description: 'Despesa no cartão',
      amount: moneyFromDecimal('50.00'),
      cycleStartDate: '2025-01-01',
      frequency: 'once',
      kind: 'expense',
      paymentMethod: 'card',
      cardId: card.id,
    })

    expect(moneyToCents(store.cardObligation(card.id, '2025-01-01'))).toBe(5_000n)
    store.recordPayment({
      description: forecast.description,
      amount: moneyFromDecimal('50.00'),
      date: '2025-01-05',
      cycleStartDate: '2025-01-01',
      method: 'card',
      cardId: card.id,
      forecastId: forecast.id,
    })
    expect(moneyToCents(store.cardObligation(card.id, '2025-01-01'))).toBe(5_000n)
    expect(getPayables(store.$state, '2025-01-01')[0].status).toBe('paid')

    store.payCardInvoice({
      description: 'Fatura',
      amount: moneyFromDecimal('50.00'),
      date: '2025-02-01',
      cycleStartDate: '2025-01-01',
      accountId: account.id,
      cardId: card.id,
    })
    expect(moneyToCents(store.cardObligation(card.id, '2025-01-01'))).toBe(0n)
    expect(moneyToCents(store.accountBalance(account.id, '2025-01-01'))).toBe(5_000n)
  })

  it('projects recurring forecasts without adding transfers to cycle totals', () => {
    const store = useFinancialStore()
    const first = store.addAccount({ name: 'Conta A', initialBalance: moneyFromDecimal('100.00') })
    const second = store.addAccount({ name: 'Conta B', initialBalance: moneyFromDecimal('0.00') })
    store.addForecast({
      description: 'Salário',
      amount: moneyFromDecimal('20.00'),
      cycleStartDate: '2025-01-01',
      frequency: 'per-cycle',
      kind: 'income',
      accountId: first.id,
    })
    store.transfer({
      description: 'Entre contas',
      amount: moneyFromDecimal('10.00'),
      date: '2025-01-10',
      cycleStartDate: '2025-01-01',
      accountId: first.id,
      destinationAccountId: second.id,
    })

    expect(moneyToCents(store.accountBalance(first.id, '2025-03-01'))).toBe(150_00n)
    expect(moneyToCents(store.accountBalance(second.id, '2025-03-01'))).toBe(10_00n)
    expect(cycleTotals(store.$state, '2025-03-01')).toMatchObject({
      expectedIncome: moneyFromDecimal('20.00'),
      expectedExpenses: moneyFromDecimal('0.00'),
    })
  })
})
