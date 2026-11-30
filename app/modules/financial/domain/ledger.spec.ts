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
    store.recordReceipt({
      description: 'Renda extra',
      amount: moneyFromDecimal('7.00'),
      date: '2025-03-10',
      cycleStartDate: '2025-03-01',
      accountId: first.id,
    })

    expect(moneyToCents(store.accountBalanceProjected(first.id, '2025-03-01'))).toBe(157_00n)
    expect(moneyToCents(store.accountBalanceProjected(second.id, '2025-03-01'))).toBe(10_00n)
    expect(cycleTotals(store.$state, '2025-03-01')).toMatchObject({
      expectedIncome: moneyFromDecimal('20.00'),
      expectedExpenses: moneyFromDecimal('0.00'),
      received: moneyFromDecimal('7.00'),
    })
  })

  it('compares all forecast expenses with realized cash and card spending without counting invoice payment twice', () => {
    const store = useFinancialStore()
    const account = store.addAccount({ name: 'Conta', initialBalance: moneyFromDecimal('100.00') })
    const card = store.addCard({ name: 'Cartão' })
    const cashForecast = store.addForecast({
      description: 'Conta de luz',
      amount: moneyFromDecimal('10.00'),
      cycleStartDate: '2025-01-01',
      frequency: 'once',
      kind: 'expense',
      paymentMethod: 'cash',
      accountId: account.id,
    })
    const cardForecast = store.addForecast({
      description: 'Plano',
      amount: moneyFromDecimal('20.00'),
      cycleStartDate: '2025-01-01',
      frequency: 'once',
      kind: 'expense',
      paymentMethod: 'card',
      cardId: card.id,
    })
    store.recordPayment({
      description: 'Conta de luz',
      amount: moneyFromDecimal('10.00'),
      date: '2025-01-05',
      cycleStartDate: '2025-01-01',
      method: 'cash',
      accountId: account.id,
      forecastId: cashForecast.id,
    })
    store.recordPayment({
      description: 'Plano',
      amount: moneyFromDecimal('20.00'),
      date: '2025-01-06',
      cycleStartDate: '2025-01-01',
      method: 'card',
      cardId: card.id,
      forecastId: cardForecast.id,
    })
    store.addCardPurchase({
      description: 'Compra avulsa',
      amount: moneyFromDecimal('5.00'),
      date: '2025-01-07',
      cycleStartDate: '2025-01-01',
      cardId: card.id,
    })
    store.addCardPurchase({
      description: 'Compra parcelada',
      amount: moneyFromDecimal('24.00'),
      date: '2025-01-08',
      cycleStartDate: '2025-01-01',
      cardId: card.id,
      installments: 4,
      paidInstallments: 1,
    })
    store.payCardInvoice({
      description: 'Pagamento da fatura',
      amount: moneyFromDecimal('25.00'),
      date: '2025-01-20',
      cycleStartDate: '2025-01-01',
      accountId: account.id,
      cardId: card.id,
    })

    expect(cycleTotals(store.$state, '2025-01-01')).toMatchObject({
      expectedExpenses: moneyFromDecimal('30.00'),
      realizedExpenses: moneyFromDecimal('41.00'),
    })
  })
})
