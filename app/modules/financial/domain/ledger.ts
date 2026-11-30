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
      .filter((operation) => operation.status !== 'cancelled' && operation.forecastId === forecast.id && operation.cycleStartDate === forecast.cycleStartDate && isExpenseSettlement(operation))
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
    if (operation.status === 'cancelled') continue
    if (operation.cycleStartDate > cycleStartDate) continue
    balance = addMoney(balance, accountMovement(operation, accountId))
  }
  return balance
}

export function accountBalanceProjectedAt(state: FinancialState, accountId: string, cycleStartDate: string): Money {
  let balance = accountBalanceAt(state, accountId, cycleStartDate)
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
    if (operation.status === 'cancelled') continue
    if (operation.cycleStartDate > cycleStartDate || operation.cardId !== cardId) continue
    if (operation.type === 'card-purchase') balance = addMoney(balance, operation.amount)
    if (operation.type === 'card-payment') balance = subtractMoney(balance, operation.amount)
    if (operation.type === 'card-credit') balance = subtractMoney(balance, operation.amount)
    if (operation.type === 'adjustment') balance = addMoney(balance, operation.amount)
  }
  for (const forecast of state.forecasts) {
    if (
      forecast.active
      && forecast.kind === 'expense'
      && forecast.paymentMethod === 'card'
      && forecast.cardId === cardId
      && forecast.cycleStartDate <= cycleStartDate
      && (!forecast.endCycleStartDate || cycleStartDate <= forecast.endCycleStartDate)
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
    if (purchase.cardId !== cardId || purchase.status === 'cancelled') continue
    purchase.installments.forEach((amount, index) => {
      const cycleDate = cycleDateForPurchase(purchase, index)
      if (cycleDate <= cycleStartDate && index >= purchase.paidInstallments) {
        balance = addMoney(balance, amount)
      }
    })
  }
  return balance
}

export function cardAvailableLimitRealizedAt(state: FinancialState, cardId: string, cycleStartDate: string): Money {
  const card = requireCard(state.cards, cardId)
  if (card.availableLimit === undefined) {
    if (card.maximumLimit === undefined) return moneyFromCents('0')
    return subtractMoney(card.maximumLimit, cardEffectiveInvoiceAt(state, cardId, cycleStartDate))
  }
  let available = card.availableLimit
  for (const operation of state.operations) {
    if (operation.status === 'cancelled' || operation.cardId !== cardId || operation.cycleStartDate > cycleStartDate) continue
    if (operation.type === 'card-purchase') available = subtractMoney(available, operation.amount)
    if (operation.type === 'card-payment' || operation.type === 'card-credit') available = addMoney(available, operation.amount)
  }
  for (const purchase of state.purchases) {
    if (purchase.cardId === cardId && purchase.status !== 'cancelled'
      && purchase.firstCycleStartDate <= cycleStartDate) {
      available = subtractMoney(available, purchase.totalAmount)
    }
  }
  return available
}

export function cardAvailableLimitProjectedAt(state: FinancialState, cardId: string, cycleStartDate: string): Money {
  const realized = cardAvailableLimitRealizedAt(state, cardId, cycleStartDate)
  let projected = realized
  for (const forecast of state.forecasts) {
    if (
      forecast.active
      && forecast.kind === 'expense'
      && forecast.paymentMethod === 'card'
      && forecast.cardId === cardId
      && forecast.cycleStartDate <= cycleStartDate
      && (!forecast.endCycleStartDate || cycleStartDate <= forecast.endCycleStartDate)
      && !forecast.cancelledOccurrences?.includes(cycleStartDate)
    ) {
      const remaining = subtractMoney(forecast.amount, settledThrough(state, forecast, cycleStartDate))
      if (compareMoney(remaining, moneyFromCents('0')) > 0) projected = subtractMoney(projected, remaining)
    }
  }
  return projected
}

export function cardEffectiveInvoiceAt(state: FinancialState, cardId: string, cycleStartDate: string): Money {
  let total = moneyFromCents('0')
  for (const operation of state.operations) {
    if (
      operation.status !== 'cancelled'
      && operation.cardId === cardId
      && operation.type === 'card-purchase'
      && operation.cycleStartDate === cycleStartDate
    ) total = addMoney(total, operation.amount)
  }
  for (const purchase of state.purchases) {
    if (purchase.cardId !== cardId || purchase.status === 'cancelled') continue
    purchase.installments.forEach((amount, index) => {
      if (cycleDateForPurchase(purchase, index) === cycleStartDate) total = addMoney(total, amount)
    })
  }
  return total
}

export function cardInvoiceProjectionAt(state: FinancialState, cardId: string, cycleStartDate: string): Money {
  let total = cardEffectiveInvoiceAt(state, cardId, cycleStartDate)
  for (const forecast of state.forecasts) {
    if (
      forecast.active
      && forecast.kind === 'expense'
      && forecast.paymentMethod === 'card'
      && forecast.cardId === cardId
      && occurrenceAt(forecast, cycleStartDate)
      && (!forecast.endCycleStartDate || cycleStartDate <= forecast.endCycleStartDate)
      && !forecast.cancelledOccurrences?.includes(cycleStartDate)
    ) {
      const settled = settledAmount(state, forecast, cycleStartDate)
      total = addMoney(total, subtractMoney(forecast.amount, settled))
    }
  }
  return total
}

export const accountBalanceProjected = accountBalanceProjectedAt
export const cardAvailableLimitAt = cardAvailableLimitRealizedAt

export function cycleTotals(state: FinancialState, cycleStartDate: string) {
  let expectedIncome = moneyFromCents('0')
  let expectedExpenses = moneyFromCents('0')
  let received = moneyFromCents('0')
  let realizedExpenses = moneyFromCents('0')
  for (const forecast of state.forecasts) {
    if (!forecast.active || !occurrenceAt(forecast, cycleStartDate)) continue
    if (forecast.kind === 'income') {
      expectedIncome = addMoney(expectedIncome, forecast.amount)
    } else {
      expectedExpenses = addMoney(expectedExpenses, forecast.amount)
    }
  }
  for (const operation of state.operations) {
    if (operation.status === 'cancelled' || operation.cycleStartDate !== cycleStartDate) continue
    if (operation.type === 'receipt') {
      received = addMoney(received, operation.amount)
    } else if (operation.type === 'payment' || operation.type === 'card-purchase') {
      realizedExpenses = addMoney(realizedExpenses, operation.amount)
    } else if (operation.type === 'card-credit') {
      realizedExpenses = subtractMoney(realizedExpenses, operation.amount)
    }
  }
  for (const purchase of state.purchases) {
    if (purchase.status === 'cancelled') continue
    purchase.installments.forEach((amount, index) => {
      if (index < purchase.paidInstallments && cycleDateForPurchase(purchase, index) === cycleStartDate) {
        realizedExpenses = addMoney(realizedExpenses, amount)
      }
    })
  }
  return { expectedIncome, expectedExpenses, received, realizedExpenses }
}

function settledAmount(state: FinancialState, forecast: Forecast, cycleDate: string): Money {
  return state.operations
    .filter((operation) => operation.status !== 'cancelled' && operation.forecastId === forecast.id && operation.cycleStartDate === cycleDate)
    .reduce((total, operation) => addMoney(total, operation.amount), moneyFromCents('0'))
}

function settledThrough(state: FinancialState, forecast: Forecast, targetDate: string): Money {
  return state.operations
    .filter((operation) =>
      operation.status !== 'cancelled'
      && operation.forecastId === forecast.id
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
  return cycleStartDate(purchase.firstCycleStartDate, 'monthly', offset)
}

function occurrenceAt(forecast: Forecast, cycleDate?: string): boolean {
  if (!cycleDate) return true
  if (forecast.cancelledOccurrences?.includes(cycleDate)) return false
  if (forecast.endCycleStartDate && cycleDate > forecast.endCycleStartDate) return false
  if (forecast.frequency === 'once') return cycleDate === forecast.cycleStartDate
  if (cycleDate < forecast.cycleStartDate) return false
  const index = cycleIndex(forecast.cycleStartDate, 'monthly', cycleDate)
  return cycleStartDate(forecast.cycleStartDate, 'monthly', index) === cycleDate
}

function occurrenceCount(forecast: Forecast, targetDate: string): number {
  if (forecast.frequency === 'once') return forecast.cycleStartDate <= targetDate ? 1 : 0
  if (forecast.cycleStartDate > targetDate) return 0
  let count = 0
  let cycle = forecast.cycleStartDate
  for (let index = 0; cycle <= targetDate; index++) {
    if ((!forecast.endCycleStartDate || cycle <= forecast.endCycleStartDate)
      && !forecast.cancelledOccurrences?.includes(cycle)) count++
    cycle = cycleStartDate(forecast.cycleStartDate, 'monthly', index + 1)
  }
  return count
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
