import { addMoney, compareMoney, moneyFromCents, moneyToCents, multiplyMoney, subtractMoney, type Money } from './money'
import { cycleStartDate, type CyclePeriodicity } from './cycles'
import type { FinancialAccount, FinancialCard, FinancialOperation, FinancialState, Forecast } from './model'

export interface PayableView {
  id: string
  description: string
  amount: Money
  paidAmount: Money
  remainingAmount: Money
  cycleStartDate: string
  paymentMethod: 'cash' | 'card'
  accountId?: string
  cardId?: string
  status: 'pending' | 'partial' | 'paid'
}

export function getPayables(state: FinancialState, cycleStartDate?: string): PayableView[] {
  const expenses = state.forecasts
    .filter((item) => item.active && item.kind === 'expense')
    .flatMap((forecast) => occurrenceAt(forecast, cycleStartDate) ? [{
      ...forecast,
      cycleStartDate: cycleStartDate ?? forecast.cycleStartDate,
    }] : [])

  return expenses.map((forecast) => {
    const paidAmount = state.operations
      .filter((operation) => operation.forecastId === forecast.id && operation.cycleStartDate === forecast.cycleStartDate && isExpenseSettlement(operation))
      .reduce((total, operation) => addMoney(total, operation.amount), moneyFromCents('0'))
    const remainingAmount = subtractMoney(forecast.amount, paidAmount)
    const paid = compareMoney(remainingAmount, moneyFromCents('0')) <= 0
    return {
      id: forecast.id,
      description: forecast.description,
      amount: forecast.amount,
      paidAmount,
      remainingAmount: paid ? moneyFromCents('0') : remainingAmount,
      cycleStartDate: forecast.cycleStartDate,
      paymentMethod: forecast.paymentMethod ?? 'cash',
      accountId: forecast.accountId,
      cardId: forecast.cardId,
      status: paid ? 'paid' : compareMoney(paidAmount, moneyFromCents('0')) > 0 ? 'partial' : 'pending',
    }
  })
}

export function isForecastOccurrence(forecast: Forecast, cycleDate: string): boolean {
  return occurrenceAt(forecast, cycleDate)
}

export function accountBalanceAt(state: FinancialState, accountId: string, cycleStartDate: string): Money {
  const account = requireAccount(state.accounts, accountId)
  let balance = account.initialBalance
  for (const operation of state.operations) {
    if (operation.cycleStartDate > cycleStartDate) continue
    balance = addMoney(balance, accountMovement(operation, accountId))
  }
  for (const forecast of state.forecasts) {
    if (!forecast.active || forecast.cycleStartDate > cycleStartDate) continue
    const count = occurrenceCount(forecast, cycleStartDate)
    const scheduled = multiplyMoney(forecast.amount, count)
    const settled = settledThrough(state, forecast, cycleStartDate)
    const remaining = subtractMoney(scheduled, settled)
    const movement = forecast.kind === 'income' && forecast.accountId === accountId
      ? remaining
      : forecast.kind === 'expense' && forecast.paymentMethod === 'cash' && forecast.accountId === accountId
        ? negateMoney(remaining)
        : moneyFromCents('0')
    balance = addMoney(balance, movement)
  }
  return balance
}

export function cardObligationAt(state: FinancialState, cardId: string, cycleStartDate: string): Money {
  requireCard(state.cards, cardId)
  let balance = moneyFromCents('0')
  for (const operation of state.operations) {
    if (operation.cycleStartDate > cycleStartDate || operation.cardId !== cardId) continue
    if (operation.type === 'card-purchase') balance = addMoney(balance, operation.amount)
    if (operation.type === 'card-payment') balance = subtractMoney(balance, operation.amount)
    if (operation.type === 'adjustment') balance = addMoney(balance, operation.amount)
  }
  for (const forecast of state.forecasts) {
    if (
      forecast.active
      && forecast.kind === 'expense'
      && forecast.paymentMethod === 'card'
      && forecast.cardId === cardId
      && forecast.cycleStartDate <= cycleStartDate
    ) {
      const count = occurrenceCount(forecast, cycleStartDate)
      const scheduled = multiplyMoney(forecast.amount, count)
      balance = addMoney(balance, subtractMoney(
        scheduled,
        settledThrough(state, forecast, cycleStartDate),
      ))
    }
  }
  for (const purchase of state.purchases) {
    if (purchase.cardId !== cardId) continue
    purchase.installments.forEach((amount, index) => {
      const cycleDate = cycleDateForPurchase(purchase, index)
      if (cycleDate <= cycleStartDate && index >= purchase.paidInstallments) {
        balance = addMoney(balance, amount)
      }
    })
  }
  return balance
}

export function cycleTotals(state: FinancialState, cycleStartDate: string) {
  let expectedIncome = moneyFromCents('0')
  let expectedExpenses = moneyFromCents('0')
  let received = moneyFromCents('0')
  let paid = moneyFromCents('0')
  for (const forecast of state.forecasts) {
    if (!forecast.active || !occurrenceAt(forecast, cycleStartDate)) continue
    const settled = settledAmount(state, forecast, cycleStartDate)
    if (forecast.kind === 'income') {
      expectedIncome = addMoney(expectedIncome, forecast.amount)
      received = addMoney(received, settled)
    } else {
      expectedExpenses = addMoney(expectedExpenses, forecast.amount)
      paid = addMoney(paid, settled)
    }
  }
  return { expectedIncome, expectedExpenses, received, paid }
}

function settledAmount(state: FinancialState, forecast: Forecast, cycleDate: string): Money {
  return state.operations
    .filter((operation) => operation.forecastId === forecast.id && operation.cycleStartDate === cycleDate)
    .reduce((total, operation) => addMoney(total, operation.amount), moneyFromCents('0'))
}

function settledThrough(state: FinancialState, forecast: Forecast, targetDate: string): Money {
  return state.operations
    .filter((operation) =>
      operation.forecastId === forecast.id
      && operation.cycleStartDate <= targetDate
      && occurrenceAt(forecast, operation.cycleStartDate),
    )
    .reduce((total, operation) => addMoney(total, operation.amount), moneyFromCents('0'))
}

function isExpenseSettlement(operation: FinancialOperation): boolean {
  return operation.type === 'payment' || operation.type === 'card-purchase'
}

function accountMovement(operation: FinancialOperation, accountId: string): Money {
  if (operation.type === 'receipt' && operation.accountId === accountId) return operation.amount
  if (
    (operation.type === 'payment' || operation.type === 'card-payment')
    && operation.accountId === accountId
  ) return negateMoney(operation.amount)
  if (operation.type === 'transfer') {
    if (operation.accountId === accountId) return negateMoney(operation.amount)
    if (operation.destinationAccountId === accountId) return operation.amount
  }
  if (operation.type === 'adjustment' && operation.accountId === accountId) return operation.amount
  return moneyFromCents('0')
}

function negateMoney(value: Money): Money {
  return moneyFromCents((-moneyToCents(value)).toString())
}

function requireAccount(accounts: FinancialAccount[], id: string): FinancialAccount {
  const account = accounts.find((item) => item.id === id)
  if (!account) throw new Error('Conta financeira inexistente.')
  return account
}

function requireCard(cards: FinancialCard[], id: string): FinancialCard {
  const card = cards.find((item) => item.id === id)
  if (!card) throw new Error('Cartão inexistente.')
  return card
}

function cycleDateForPurchase(purchase: FinancialState['purchases'][number], offset: number): string {
  return cycleStartDate(purchase.firstCycleStartDate, purchase.periodicity, offset)
}

function occurrenceAt(forecast: Forecast, cycleDate?: string): boolean {
  if (!cycleDate) return true
  if (forecast.frequency === 'once') return cycleDate === forecast.cycleStartDate
  if (cycleDate < forecast.cycleStartDate) return false
  const index = cycleIndex(forecast.cycleStartDate, forecast.periodicity, cycleDate)
  return cycleStartDate(forecast.cycleStartDate, forecast.periodicity, index) === cycleDate
}

function occurrenceCount(forecast: Forecast, targetDate: string): number {
  if (forecast.frequency === 'once') return forecast.cycleStartDate <= targetDate ? 1 : 0
  if (forecast.cycleStartDate > targetDate) return 0
  return cycleIndex(forecast.cycleStartDate, forecast.periodicity, targetDate) + 1
}

function cycleIndex(anchor: string, periodicity: CyclePeriodicity, target: string): number {
  const start = new Date(`${anchor}T00:00:00.000Z`)
  const end = new Date(`${target}T00:00:00.000Z`)
  if (periodicity === 'weekly' || periodicity === 'biweekly') {
    const periodDays = periodicity === 'weekly' ? 7 : 14
    const days = Math.floor((end.getTime() - start.getTime()) / 86_400_000)
    let index = Math.floor(days / periodDays)
    if (cycleStartDate(anchor, periodicity, index) > target) index -= 1
    return index
  }
  const monthsPerCycle = { monthly: 1, bimonthly: 2, quarterly: 3, semiannual: 6, annual: 12 }[periodicity]
  const monthDifference = (end.getUTCFullYear() - start.getUTCFullYear()) * 12 + end.getUTCMonth() - start.getUTCMonth()
  let index = Math.floor(monthDifference / monthsPerCycle)
  if (cycleStartDate(anchor, periodicity, index) > target) index -= 1
  return index
}
