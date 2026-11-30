import { cycleForDate, parseIsoDate } from '../domain/cycles'
import { cardObligationAt, accountBalanceAt, isForecastOccurrence } from '../domain/ledger'
import { addMoney, compareMoney, moneyFromCents, subtractMoney } from '../domain/money'
import type {
  CsvForecastRecord,
  CsvImportRecord,
  CsvOperationRecord,
  CsvPurchaseRecord,
} from './csv'
import { assertUniqueUuidV7, createUuidV7 } from '../domain/uuid'
import type { FinancialOperation, FinancialState, Forecast } from '../domain/model'
import { validateFinancialState } from '../domain/model'

export function applyCsvImport(state: FinancialState, records: readonly CsvImportRecord[]): FinancialState {
  if (records.length === 0) throw new Error('O arquivo não contém registros para importar.')
  const draft: FinancialState = {
    ...state,
    settings: { ...state.settings },
    accounts: state.accounts.map((account) => ({ ...account })),
    cards: state.cards.map((card) => ({ ...card })),
    forecasts: state.forecasts.map((forecast) => ({ ...forecast })),
    operations: state.operations.map((operation) => ({ ...operation })),
    purchases: state.purchases.map((purchase) => ({ ...purchase, installments: [...purchase.installments] })),
    importedIds: [...state.importedIds],
    usedIds: [...state.usedIds],
  }
  const ids = new Set(draft.usedIds)
  const recordIds = new Map<CsvImportRecord, string>()

  for (const record of records) {
    const id = record.id
      ? (() => {
          assertUniqueUuidV7(record.id!, ids)
          return record.id!
        })()
      : createUuidV7(ids)
    ids.add(id)
    draft.usedIds.push(id)
    draft.importedIds.push(id)
    recordIds.set(record, id)
  }

  for (const record of records) {
    if (record.kind === 'forecast') addForecast(draft, record, recordIds.get(record)!)
    if (record.kind === 'purchase') addPurchase(draft, record, recordIds.get(record)!)
  }
  for (const record of records) {
    if (record.kind === 'operation') addOperation(draft, record, recordIds.get(record)!)
  }
  return validateFinancialState(draft)
}

function addForecast(state: FinancialState, record: CsvForecastRecord, id: string): void {
  const account = record.accountName ? requireAccount(state, record.accountName) : undefined
  const card = record.cardName ? requireCard(state, record.cardName) : undefined
  const forecast: Forecast = {
    id,
    description: record.description,
    amount: record.amount,
    cycleStartDate: record.cycleStartDate,
    frequency: record.frequency === 'por_ciclo' ? 'per-cycle' : 'once',
    kind: record.type === 'receita_prevista' ? 'income' : 'expense',
    expectedDate: record.date,
    paymentMethod: record.paymentMethod === 'dinheiro' ? 'cash' : record.paymentMethod === 'cartao' ? 'card' : undefined,
    accountId: account?.id,
    cardId: card?.id,
    active: true,
  }
  if (forecast.kind === 'income' && !forecast.accountId) throw new Error('A previsão de receita exige uma conta.')
  if (forecast.kind === 'expense' && forecast.paymentMethod === 'cash' && !forecast.accountId) {
    throw new Error('A previsão em dinheiro exige uma conta.')
  }
  if (forecast.kind === 'expense' && forecast.paymentMethod === 'card' && !forecast.cardId) {
    throw new Error('A previsão no cartão exige um cartão.')
  }
  state.forecasts.push(forecast)
}

function addPurchase(state: FinancialState, record: CsvPurchaseRecord, id: string): void {
  const card = requireCard(state, record.cardName)
  state.purchases.push({
    id,
    description: record.description,
    totalAmount: record.totalAmount,
    cardId: card.id,
    firstCycleStartDate: record.cycleStartDate,
    installments: [...record.installments],
    paidInstallments: record.paidInstallments,
  })
}

function addOperation(state: FinancialState, record: CsvOperationRecord, id: string): void {
  const account = record.accountName ? requireAccount(state, record.accountName) : undefined
  const destination = record.destinationAccountName ? requireAccount(state, record.destinationAccountName) : undefined
  const card = record.cardName ? requireCard(state, record.cardName) : undefined
  const cycleStartDate = record.cycleStartDate
    ?? cycleForDate(state.settings.cycleStartDate, 'monthly', record.date).startDate
  parseIsoDate(cycleStartDate)

  const forecast = record.reference ? state.forecasts.find((item) => item.id === record.reference) : undefined
  if (record.reference && !forecast) throw new Error('A referência deve apontar para uma previsão financeira.')
  if (forecast && !isForecastOccurrence(forecast, cycleStartDate)) {
    throw new Error('A previsão relacionada não ocorre no ciclo informado.')
  }

  const operation: FinancialOperation = {
    id,
    description: record.description,
    amount: record.amount,
    date: record.date,
    cycleStartDate,
    type: 'receipt',
    accountId: account?.id,
    destinationAccountId: destination?.id,
    cardId: card?.id,
    forecastId: forecast?.id,
    invoiceCycleStartDate: record.invoiceCycleStartDate,
    liquidation: record.liquidation === 'parcial' ? 'partial' : record.liquidation === 'completa' ? 'complete' : undefined,
  }

  switch (record.type) {
    case 'recebimento':
      if (!account) throw new Error('O recebimento exige uma conta.')
      if (forecast && forecast.kind !== 'income') throw new Error('O recebimento deve referenciar uma previsão de receita.')
      operation.type = 'receipt'
      break
    case 'pagamento':
      if (record.paymentMethod === 'dinheiro') {
        if (!account) throw new Error('O pagamento exige uma conta.')
        if (forecast && forecast.kind !== 'expense') throw new Error('O pagamento deve referenciar uma previsão de despesa.')
        operation.type = 'payment'
      } else {
        if (!card) throw new Error('O pagamento em cartão exige um cartão.')
        if (forecast && forecast.kind !== 'expense') throw new Error('O pagamento deve referenciar uma previsão de despesa.')
        operation.type = 'card-purchase'
      }
      break
    case 'pagamento_fatura':
      if (!account || !card) throw new Error('O pagamento de fatura exige uma conta e um cartão.')
      const invoiceCycle = record.invoiceCycleStartDate ?? cycleStartDate
      if (compareMoney(cardObligationAt(state, card.id, invoiceCycle), record.amount) !== 0) {
        throw new Error('O pagamento da fatura deve ser integral.')
      }
      operation.type = 'card-payment'
      break
    case 'transferencia':
      if (!account || !destination) throw new Error('A transferência exige origem e destino.')
      if (account.id === destination.id) throw new Error('As contas de origem e destino devem ser diferentes.')
      operation.type = 'transfer'
      break
    case 'sincronizacao_saldo':
      if (Boolean(account) === Boolean(card)) throw new Error('A sincronização exige exatamente uma conta ou cartão.')
      if (account) {
        operation.type = 'adjustment'
        operation.amount = subtractMoney(record.amount, accountBalanceAt(state, account.id, cycleStartDate))
      } else if (card) {
        operation.type = 'adjustment'
        operation.amount = subtractMoney(record.amount, cardObligationAt(state, card.id, cycleStartDate))
      }
      break
  }

  if (forecast) {
    const settled = state.operations
      .filter((item) => item.forecastId === forecast.id && item.cycleStartDate === cycleStartDate)
      .reduce((total, item) => addMoney(total, item.amount), moneyFromCents('0'))
    if (compareMoney(addMoney(settled, record.amount), forecast.amount) > 0) {
      throw new Error('O valor liquidado não pode exceder o valor previsto.')
    }
  }
  state.operations.push(operation)
}

function requireAccount(state: FinancialState, name: string) {
  const account = state.accounts.find((item) => item.name === name)
  if (!account) throw new Error(`A conta "${name}" não existe no cofre.`)
  return account
}

function requireCard(state: FinancialState, name: string) {
  const card = state.cards.find((item) => item.name === name)
  if (!card) throw new Error(`O cartão "${name}" não existe no cofre.`)
  return card
}
