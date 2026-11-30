import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { getPayables } from '../modules/financial/domain/ledger'
import { moneyFromDecimal, moneyToCents } from '../modules/financial/domain/money'
import { useFinancialStore } from './financial'

describe('financial store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('creates stable account/card records and retains history when deactivated', () => {
    const store = useFinancialStore()
    const account = store.addAccount({ name: 'Conta principal' })
    const card = store.addCard({ name: 'Cartão' })
    store.addCardPurchase({
      description: 'Compra',
      amount: moneyFromDecimal('25.00'),
      date: '2025-01-03',
      cycleStartDate: '2025-01-01',
      cardId: card.id,
    })

    store.deactivateAccount(account.id)
    store.deactivateCard(card.id)

    expect(store.accounts[0].active).toBe(false)
    expect(store.cards[0].active).toBe(false)
    expect(store.operations).toHaveLength(1)
  })

  it('reconciles partial payments and prevents overpayment', () => {
    const store = useFinancialStore()
    const account = store.addAccount({ name: 'Conta', initialBalance: moneyFromDecimal('100.00') })
    const forecast = store.addForecast({
      description: 'Aluguel',
      amount: moneyFromDecimal('80.00'),
      cycleStartDate: '2025-01-01',
      frequency: 'once',
      kind: 'expense',
      paymentMethod: 'cash',
      accountId: account.id,
    })

    store.recordPayment({
      description: 'Parcial',
      amount: moneyFromDecimal('30.00'),
      date: '2025-01-05',
      cycleStartDate: '2025-01-01',
      method: 'cash',
      accountId: account.id,
      forecastId: forecast.id,
    })
    expect(getPayables(store.$state, '2025-01-01')[0]).toMatchObject({ status: 'partial' })
    expect(moneyToCents(store.accountBalanceProjected(account.id, '2025-01-01'))).toBe(20_00n)
    expect(() => store.recordPayment({
      description: 'Excesso',
      amount: moneyFromDecimal('60.00'),
      date: '2025-01-06',
      cycleStartDate: '2025-01-01',
      method: 'cash',
      accountId: account.id,
      forecastId: forecast.id,
    })).toThrow(/exceder/)
  })

  it('keeps transfers out of consolidated balance and synchronizes by delta', () => {
    const store = useFinancialStore()
    const source = store.addAccount({ name: 'Origem', initialBalance: moneyFromDecimal('100.00') })
    const destination = store.addAccount({ name: 'Destino', initialBalance: moneyFromDecimal('20.00') })
    store.transfer({
      description: 'Transferência',
      amount: moneyFromDecimal('25.00'),
      date: '2025-01-05',
      cycleStartDate: '2025-01-01',
      accountId: source.id,
      destinationAccountId: destination.id,
    })
    expect(moneyToCents(store.accountBalance(source.id, '2025-01-01'))).toBe(75_00n)
    expect(moneyToCents(store.accountBalance(destination.id, '2025-01-01'))).toBe(45_00n)
    store.synchronizeAccount({
      accountId: source.id,
      observedBalance: moneyFromDecimal('70.00'),
      date: '2025-01-06',
      cycleStartDate: '2025-01-01',
    })
    expect(moneyToCents(store.accountBalance(source.id, '2025-01-01'))).toBe(70_00n)
  })

  it('distributes installment centavos across cycles without floating point', () => {
    const store = useFinancialStore()
    const card = store.addCard({ name: 'Cartão' })
    const purchase = store.addCardPurchase({
      description: 'Compra parcelada',
      amount: moneyFromDecimal('100.00'),
      date: '2025-01-01',
      cycleStartDate: '2025-01-01',
      cardId: card.id,
      installments: 3,
    })
    expect('installments' in purchase ? purchase.installments.map(moneyToCents) : []).toEqual([3334n, 3333n, 3333n])
    expect(moneyToCents(store.cardObligation(card.id, '2025-03-01'))).toBe(10_000n)
  })

  it('preserves the original recurring and installment anchors across shortened months', () => {
    const store = useFinancialStore()
    store.setCycleSettings({ cycleStartDate: '2025-01-31', periodicity: 'monthly' })
    const account = store.addAccount({ name: 'Conta' })
    const card = store.addCard({ name: 'Cartão' })
    store.addForecast({
      description: 'Receita recorrente',
      amount: moneyFromDecimal('10.00'),
      cycleStartDate: '2025-01-31',
      frequency: 'per-cycle',
      kind: 'income',
      accountId: account.id,
    })
    const purchase = store.addCardPurchase({
      description: 'Parcelada',
      amount: moneyFromDecimal('9.99'),
      date: '2025-01-31',
      cycleStartDate: '2025-01-31',
      cardId: card.id,
      installments: 3,
    })

    expect(moneyToCents(store.accountBalanceProjected(account.id, '2025-05-31'))).toBe(50_00n)
    expect(moneyToCents(store.cardObligation(card.id, '2025-02-28'))).toBe(666n)
    store.setCycleSettings({ cycleStartDate: '2025-03-01', periodicity: 'monthly' })
    expect(moneyToCents(store.cardObligation(card.id, '2025-03-31'))).toBe(999n)
    expect('periodicity' in purchase ? purchase.periodicity : null).toBe(null)
  })

  it('cancels consolidated operations without deleting history and restores a pending forecast', () => {
    const store = useFinancialStore()
    const account = store.addAccount({ name: 'Conta', initialBalance: moneyFromDecimal('100.00') })
    const forecast = store.addForecast({
      description: 'Aluguel',
      amount: moneyFromDecimal('80.00'),
      cycleStartDate: '2025-01-01',
      frequency: 'once',
      kind: 'expense',
      paymentMethod: 'cash',
      accountId: account.id,
    })
    const operation = store.recordPayment({
      description: 'Aluguel pago',
      amount: moneyFromDecimal('80.00'),
      date: '2025-01-05',
      cycleStartDate: '2025-01-01',
      method: 'cash',
      accountId: account.id,
      forecastId: forecast.id,
    })

    store.cancelOperation(operation.id, 'Lançamento incorreto')

    expect(store.operations).toHaveLength(1)
    expect(store.operations[0].status).toBe('cancelled')
    expect(store.operations[0].cancellationReason).toBe('Lançamento incorreto')
    expect(moneyToCents(store.accountBalance(account.id, '2025-01-01'))).toBe(100_00n)
    expect(getPayables(store.$state, '2025-01-01')[0].status).toBe('pending')
  })

  it('ends a recurring forecast inclusively and preserves consolidated history', () => {
    const store = useFinancialStore()
    const account = store.addAccount({ name: 'Conta' })
    const forecast = store.addForecast({
      description: 'Aluguel',
      amount: moneyFromDecimal('80.00'),
      cycleStartDate: '2025-01-01',
      frequency: 'per-cycle',
      kind: 'expense',
      paymentMethod: 'cash',
      accountId: account.id,
    })
    const consolidated = store.recordPayment({
      description: 'Aluguel',
      amount: moneyFromDecimal('80.00'),
      date: '2025-01-05',
      cycleStartDate: '2025-01-01',
      method: 'cash',
      accountId: account.id,
      forecastId: forecast.id,
    })

    store.endForecast(forecast.id, '2025-02-01')

    expect(forecast.endCycleStartDate).toBe('2025-02-01')
    expect(store.operations.some((operation) => operation.id === consolidated.id)).toBe(true)
  })

  it('cancels duplicate operations and corrects operations atomically', () => {
    const store = useFinancialStore()
    const account = store.addAccount({ name: 'Conta A', initialBalance: moneyFromDecimal('100.00') })
    const destination = store.addAccount({ name: 'Conta B', initialBalance: moneyFromDecimal('0.00') })
    const original = store.transfer({
      description: 'Transferência incorreta',
      amount: moneyFromDecimal('25.00'),
      date: '2025-01-05',
      cycleStartDate: '2025-01-01',
      accountId: account.id,
      destinationAccountId: destination.id,
    })

    expect(() => store.cancelOperation(original.id)).not.toThrow()
    expect(() => store.cancelOperation(original.id)).toThrow(/já está cancelada/)

    const active = store.recordReceipt({
      description: 'Recebimento incorreto',
      amount: moneyFromDecimal('10.00'),
      date: '2025-01-06',
      cycleStartDate: '2025-01-01',
      accountId: account.id,
    })
    const replacement = store.correctOperation(active.id, {
      description: 'Recebimento correto',
      amount: active.amount,
      date: '2025-01-07',
      cycleStartDate: '2025-01-01',
      accountId: destination.id,
      type: 'receipt',
    })

    expect(active.status).toBe('cancelled')
    expect(active.replacementId).toBe(replacement.id)
    expect(replacement.replacementId).toBe(active.id)
  })

  it('cancels installment purchases while preserving their records', () => {
    const store = useFinancialStore()
    const card = store.addCard({ name: 'Cartão', maximumLimit: moneyFromDecimal('1000.00') })
    const purchase = store.addCardPurchase({
      description: 'Compra parcelada',
      amount: moneyFromDecimal('300.00'),
      date: '2025-01-03',
      cycleStartDate: '2025-01-01',
      cardId: card.id,
      installments: 3,
    })

    expect('id' in purchase).toBe(true)
    if (!('installments' in purchase)) throw new Error('Compra parcelada esperada.')
    store.cancelPurchase(purchase.id, 'Compra lançada por engano')

    expect(purchase.status).toBe('cancelled')
    expect(purchase.cancellationReason).toBe('Compra lançada por engano')
    expect(moneyToCents(store.cardAvailableLimit(card.id, '2025-03-01'))).toBe(100_000n)
  })
})
