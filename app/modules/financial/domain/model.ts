import type { CyclePeriodicity } from './cycles'
import { parseIsoDate } from './cycles'
import { moneyFromCents, type Money } from './money'
import { assertUniqueUuidV7 } from './uuid'

export interface FinancialSettings {
  cycleStartDate: string
  /** @deprecated ciclos são sempre mensais; mantido apenas para compatibilidade binária. */
  periodicity?: CyclePeriodicity
}

export interface FinancialAccount {
  id: string
  name: string
  initialBalance: Money
  active: boolean
}

export interface FinancialCard {
  id: string
  name: string
  active: boolean
  availableLimit?: Money
  maximumLimit?: Money
}

export interface Forecast {
  id: string
  description: string
  amount: Money
  cycleStartDate: string
  frequency: 'once' | 'per-cycle'
  kind: 'income' | 'expense'
  expectedDate?: string
  paymentMethod?: 'cash' | 'card'
  accountId?: string
  cardId?: string
  active: boolean
  endCycleStartDate?: string
  cancelledOccurrences?: string[]
}

export interface FinancialOperation {
  id: string
  description: string
  amount: Money
  date: string
  cycleStartDate: string
  type: 'receipt' | 'payment' | 'card-purchase' | 'card-payment' | 'card-credit' | 'transfer' | 'adjustment'
  accountId?: string
  destinationAccountId?: string
  cardId?: string
  forecastId?: string
  purchaseId?: string
  status?: 'active' | 'cancelled'
  cancelledAt?: string
  cancellationReason?: string
  replacementId?: string
  invoiceCycleStartDate?: string
  liquidation?: 'partial' | 'complete'
}

export interface InstallmentPurchase {
  id: string
  description: string
  totalAmount: Money
  cardId: string
  firstCycleStartDate: string
  installments: Money[]
  paidInstallments: number
  status?: 'active' | 'cancelled'
  cancelledAt?: string
  cancellationReason?: string
}

export interface FinancialState {
  version: 2
  settings: FinancialSettings
  accounts: FinancialAccount[]
  cards: FinancialCard[]
  forecasts: Forecast[]
  operations: FinancialOperation[]
  purchases: InstallmentPurchase[]
  importedIds: string[]
  usedIds: string[]
}

export function createInitialFinancialState(today = new Date().toISOString().slice(0, 10)): FinancialState {
  return {
    version: 2,
    settings: { cycleStartDate: today },
    accounts: [],
    cards: [],
    forecasts: [],
    operations: [],
    purchases: [],
    importedIds: [],
    usedIds: [],
  }
}

export function validateFinancialState(value: unknown): FinancialState {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Estado financeiro inválido.')
  }
  const state = value as Record<string, unknown>
  if (
    (state.version !== 1 && state.version !== 2)
    || !state.settings
    || typeof state.settings !== 'object'
    || Array.isArray(state.settings)
    || !Array.isArray(state.accounts)
    || !Array.isArray(state.cards)
    || !Array.isArray(state.forecasts)
    || !Array.isArray(state.operations)
    || !Array.isArray(state.purchases)
    || !Array.isArray(state.importedIds)
    || !Array.isArray(state.usedIds)
  ) {
    throw new Error('Versão ou estrutura do estado financeiro incompatível.')
  }
  const settings = state.settings as Record<string, unknown>
  if (typeof settings.cycleStartDate !== 'string') {
    throw new Error('Configuração de ciclos inválida.')
  }
  if (typeof settings.periodicity === 'string' && settings.periodicity !== 'monthly') {
    throw new Error('Periodicidade antiga incompatível; migração mensal obrigatória.')
  }
  parseIsoDate(settings.cycleStartDate)

  const ids = new Set<string>()
  for (const rawId of state.usedIds) {
    const id = typeof rawId === 'string' ? rawId.toLowerCase() : rawId
    if (typeof id !== 'string') throw new Error('Índice de identificadores inválido.')
    assertUniqueUuidV7(id, ids)
    ids.add(id)
  }
  const persistedIds = new Set<string>()
  const entityArrays = [state.accounts, state.cards, state.forecasts, state.operations, state.purchases]
  for (const collection of entityArrays) {
    for (const item of collection) {
      if (!isRecord(item) || typeof item.id !== 'string') throw new Error('Entidade financeira inválida.')
      const normalizedId = item.id.toLowerCase()
      if (!ids.has(normalizedId)) throw new Error('O estado não registra todos os identificadores persistidos.')
      if (persistedIds.has(normalizedId)) throw new Error('O identificador pertence a mais de uma entidade.')
      persistedIds.add(normalizedId)
    }
  }
  const importedIds = state.importedIds.map((id) => {
    if (typeof id !== 'string') throw new Error('Identificador de importação inválido.')
    return id.toLowerCase()
  })
  for (const id of importedIds) {
    if (!ids.has(id)) throw new Error('Identificador de importação inválido.')
  }
  if (new Set(importedIds).size !== importedIds.length) {
    throw new Error('O estado contém identificadores de importação repetidos.')
  }
  const accounts = validateAccounts(state.accounts)
  const cards = validateCards(state.cards)
  const forecasts = validateForecasts(state.forecasts)
  const operations = validateOperations(state.operations)
  const purchases = validatePurchases(state.purchases)
  const accountIds = new Set(accounts.map((account) => account.id))
  const cardIds = new Set(cards.map((card) => card.id))
  const forecastIds = new Set(forecasts.map((forecast) => forecast.id))
  const purchaseIds = new Set(purchases.map((purchase) => purchase.id))
  for (const forecast of forecasts) {
    if (forecast.accountId !== undefined && !accountIds.has(forecast.accountId)) {
      throw new Error('Previsão referencia uma conta inexistente.')
    }
    if (forecast.cardId !== undefined && !cardIds.has(forecast.cardId)) {
      throw new Error('Previsão referencia um cartão inexistente.')
    }
  }
  for (const operation of operations) {
    if (operation.accountId !== undefined && !accountIds.has(operation.accountId)) {
      throw new Error('Operação referencia uma conta inexistente.')
    }
    if (operation.destinationAccountId !== undefined && !accountIds.has(operation.destinationAccountId)) {
      throw new Error('Operação referencia uma conta de destino inexistente.')
    }
    if (operation.cardId !== undefined && !cardIds.has(operation.cardId)) {
      throw new Error('Operação referencia um cartão inexistente.')
    }
    if (operation.forecastId !== undefined && !forecastIds.has(operation.forecastId)) {
      throw new Error('Operação referencia uma previsão inexistente.')
    }
    if (operation.purchaseId !== undefined && !purchaseIds.has(operation.purchaseId)) {
      throw new Error('Operação referencia uma compra inexistente.')
    }
    if (operation.status === 'cancelled' && !operation.cancelledAt) {
      throw new Error('Operação cancelada sem data de cancelamento.')
    }
    if (operation.replacementId !== undefined && !operations.some((item) => item.id === operation.replacementId)) {
      throw new Error('Operação referencia uma substituição inexistente.')
    }
  }
  for (const operation of operations) {
    if (operation.replacementId === undefined) continue
    const replacement = operations.find((item) => item.id === operation.replacementId)
    if (!replacement || replacement.replacementId !== operation.id) {
      throw new Error('A substituição entre operações não é recíproca.')
    }
  }
  for (const purchase of purchases) {
    if (!cardIds.has(purchase.cardId)) throw new Error('Compra referencia um cartão inexistente.')
  }
  return {
    version: 2,
    settings: {
      cycleStartDate: settings.cycleStartDate,
    },
    accounts,
    cards,
    forecasts,
    operations,
    purchases,
    importedIds,
    usedIds: [...ids],
  }
}

function validateAccounts(values: unknown[]): FinancialAccount[] {
  return values.map((value) => {
    if (!isRecord(value) || !isString(value.id) || !isString(value.name) || !isBoolean(value.active) || !isString(value.initialBalance)) {
      throw new Error('Conta financeira inválida.')
    }
    return {
      id: value.id.toLowerCase(),
      name: value.name,
      initialBalance: moneyFromCents(value.initialBalance),
      active: value.active,
    }
  })
}

function validateCards(values: unknown[]): FinancialCard[] {
  return values.map((value) => {
    if (!isRecord(value) || !isString(value.id) || !isString(value.name) || !isBoolean(value.active)) {
      throw new Error('Cartão financeiro inválido.')
    }
    const availableLimit = value.availableLimit !== undefined
      ? (isString(value.availableLimit) ? moneyFromCents(value.availableLimit) : (() => { throw new Error('Limite disponível inválido.') })())
      : undefined
    const maximumLimit = value.maximumLimit !== undefined
      ? (isString(value.maximumLimit) ? moneyFromCents(value.maximumLimit) : (() => { throw new Error('Limite contratado inválido.') })())
      : undefined
    return {
      id: value.id.toLowerCase(),
      name: value.name,
      active: value.active,
      availableLimit,
      maximumLimit,
    }
  })
}

function validateForecasts(values: unknown[]): Forecast[] {
  return values.map((value) => {
    if (
      !isRecord(value)
      || !isString(value.id)
      || !isString(value.description)
      || !isString(value.amount)
      || !isString(value.cycleStartDate)
      || !isBoolean(value.active)
      || !['once', 'per-cycle'].includes(String(value.frequency))
      || !['income', 'expense'].includes(String(value.kind))
    ) throw new Error('Previsão financeira inválida.')
    parseIsoDate(value.cycleStartDate)
    if (value.kind === 'income' && !isString(value.accountId)) throw new Error('Receita sem conta associada.')
    if (value.expectedDate !== undefined) {
      if (!isString(value.expectedDate)) throw new Error('Data prevista inválida.')
      parseIsoDate(value.expectedDate)
    }
    if (value.paymentMethod !== undefined && !['cash', 'card'].includes(String(value.paymentMethod))) {
      throw new Error('Meio de pagamento inválido.')
    }
    if (value.accountId !== undefined && !isString(value.accountId)) throw new Error('Referência de conta inválida.')
    if (value.cardId !== undefined && !isString(value.cardId)) throw new Error('Referência de cartão inválida.')
    if (value.kind === 'expense' && value.paymentMethod === 'cash' && !isString(value.accountId)) {
      throw new Error('Despesa em dinheiro sem conta associada.')
    }
    if (value.kind === 'expense' && value.paymentMethod === 'card' && !isString(value.cardId)) {
      throw new Error('Despesa em cartão sem cartão associado.')
    }
    return {
      id: value.id.toLowerCase(),
      description: value.description,
      amount: moneyFromCents(value.amount),
      cycleStartDate: value.cycleStartDate,
      frequency: value.frequency as Forecast['frequency'],
      kind: value.kind as Forecast['kind'],
      expectedDate: value.expectedDate as string | undefined,
      paymentMethod: value.paymentMethod as Forecast['paymentMethod'],
      accountId: typeof value.accountId === 'string' ? value.accountId.toLowerCase() : undefined,
      cardId: typeof value.cardId === 'string' ? value.cardId.toLowerCase() : undefined,
      active: value.active,
      endCycleStartDate: typeof value.endCycleStartDate === 'string' ? value.endCycleStartDate : undefined,
      cancelledOccurrences: Array.isArray(value.cancelledOccurrences)
        ? value.cancelledOccurrences.filter((item): item is string => typeof item === 'string')
        : undefined,
    }
  })
}

function validateOperations(values: unknown[]): FinancialOperation[] {
  return values.map((value) => {
    if (
      !isRecord(value)
      || !isString(value.id)
      || !isString(value.description)
      || !isString(value.amount)
      || !isString(value.date)
      || !isString(value.cycleStartDate)
      || !['receipt', 'payment', 'card-purchase', 'card-payment', 'card-credit', 'transfer', 'adjustment'].includes(String(value.type))
    ) throw new Error('Operação financeira inválida.')
    parseIsoDate(value.date)
    parseIsoDate(value.cycleStartDate)
    if (['receipt', 'payment'].includes(String(value.type)) && !isString(value.accountId)) {
      throw new Error('Operação exige uma conta associada.')
    }
    if (value.type === 'card-purchase' && !isString(value.cardId)) throw new Error('Compra exige um cartão associado.')
    if (value.type === 'card-payment' && (!isString(value.accountId) || !isString(value.cardId))) {
      throw new Error('Pagamento de fatura exige uma conta e um cartão.')
    }
    if (value.type === 'transfer' && (!isString(value.accountId) || !isString(value.destinationAccountId))) {
      throw new Error('Transferência exige contas de origem e destino.')
    }
    if (value.type === 'adjustment' && Boolean(value.accountId) === Boolean(value.cardId)) {
      throw new Error('Ajuste deve estar associado a uma conta ou cartão.')
    }
    const amount = moneyFromCents(value.amount)
    if (value.type !== 'adjustment' && BigInt(amount) <= 0n) throw new Error('O valor da operação deve ser positivo.')
    const refs: Partial<Pick<FinancialOperation, 'accountId' | 'destinationAccountId' | 'cardId' | 'forecastId' | 'purchaseId' | 'replacementId'>> = {}
    if (value.accountId !== undefined) {
      if (!isString(value.accountId)) throw new Error('Referência de conta inválida.')
      refs.accountId = value.accountId.toLowerCase()
    }
    if (value.destinationAccountId !== undefined) {
      if (!isString(value.destinationAccountId)) throw new Error('Referência de destino inválida.')
      refs.destinationAccountId = value.destinationAccountId.toLowerCase()
    }
    if (value.cardId !== undefined) {
      if (!isString(value.cardId)) throw new Error('Referência de cartão inválida.')
      refs.cardId = value.cardId.toLowerCase()
    }
    if (value.forecastId !== undefined) {
      if (!isString(value.forecastId)) throw new Error('Referência de previsão inválida.')
      refs.forecastId = value.forecastId.toLowerCase()
    }
    if (value.purchaseId !== undefined) {
      if (!isString(value.purchaseId)) throw new Error('Referência de compra inválida.')
      refs.purchaseId = value.purchaseId.toLowerCase()
    }
    if (value.replacementId !== undefined) {
      if (!isString(value.replacementId)) throw new Error('Referência de substituição inválida.')
      refs.replacementId = value.replacementId.toLowerCase()
    }
    const status = value.status === undefined ? 'active' : value.status
    if (status !== 'active' && status !== 'cancelled') throw new Error('Situação da operação inválida.')
    if (status === 'cancelled' && !isString(value.cancelledAt)) throw new Error('Operação cancelada sem data de cancelamento.')
    if (value.cancelledAt !== undefined && !isString(value.cancelledAt)) throw new Error('Data de cancelamento inválida.')
    if (value.cancellationReason !== undefined && !isString(value.cancellationReason)) throw new Error('Motivo de cancelamento inválido.')
    if (value.invoiceCycleStartDate !== undefined) {
      if (!isString(value.invoiceCycleStartDate)) throw new Error('Ciclo da fatura inválido.')
      parseIsoDate(value.invoiceCycleStartDate)
    }
    if (value.liquidation !== undefined && value.liquidation !== 'partial' && value.liquidation !== 'complete') {
      throw new Error('Liquidação inválida.')
    }
    return {
      id: value.id.toLowerCase(),
      description: value.description,
      amount,
      date: value.date,
      cycleStartDate: value.cycleStartDate,
      type: value.type as FinancialOperation['type'],
      status: status as 'active' | 'cancelled',
      cancelledAt: typeof value.cancelledAt === 'string' ? value.cancelledAt : undefined,
      cancellationReason: typeof value.cancellationReason === 'string' ? value.cancellationReason : undefined,
      invoiceCycleStartDate: typeof value.invoiceCycleStartDate === 'string' ? value.invoiceCycleStartDate : undefined,
      liquidation: typeof value.liquidation === 'string' ? value.liquidation as 'partial' | 'complete' : undefined,
      ...refs,
    }
  })
}

function validatePurchases(values: unknown[]): InstallmentPurchase[] {
  return values.map((value) => {
    if (
      !isRecord(value)
      || !isString(value.description)
      || !isString(value.totalAmount)
      || !isString(value.cardId)
      || !isString(value.firstCycleStartDate)
      || !Array.isArray(value.installments)
      || !Number.isSafeInteger(value.paidInstallments)
      || Number(value.paidInstallments) < 0
      || Number(value.paidInstallments) > value.installments.length
    ) throw new Error('Compra parcelada inválida.')
    parseIsoDate(value.firstCycleStartDate)
    const totalAmount = moneyFromCents(value.totalAmount)
    const installments = value.installments.map((amount) => {
      if (!isString(amount)) throw new Error('Parcela inválida.')
      return moneyFromCents(amount)
    })
    if (installments.reduce((total, amount) => total + BigInt(amount), 0n) !== BigInt(totalAmount)) {
      throw new Error('A soma das parcelas não corresponde ao total da compra.')
    }
    const status = value.status === undefined ? 'active' : value.status
    if (status !== 'active' && status !== 'cancelled') throw new Error('Situação da compra inválida.')
    if (status === 'cancelled' && !isString(value.cancelledAt)) throw new Error('Compra cancelada sem data de cancelamento.')
    if (value.cancellationReason !== undefined && !isString(value.cancellationReason)) throw new Error('Motivo da compra inválido.')
    return {
      id: (value.id as string).toLowerCase(),
      description: value.description,
      totalAmount,
      cardId: value.cardId.toLowerCase(),
      firstCycleStartDate: value.firstCycleStartDate,
      installments,
      paidInstallments: value.paidInstallments as number,
      status: value.status === 'cancelled' ? 'cancelled' : 'active',
      cancelledAt: typeof value.cancelledAt === 'string' ? value.cancelledAt : undefined,
      cancellationReason: typeof value.cancellationReason === 'string' ? value.cancellationReason : undefined,
    }
  })
}

function parsePeriodicity(value: unknown): CyclePeriodicity {
  const periodicities: CyclePeriodicity[] = ['weekly', 'biweekly', 'monthly', 'bimonthly', 'quarterly', 'semiannual', 'annual']
  if (typeof value !== 'string' || !periodicities.includes(value as CyclePeriodicity)) {
    throw new Error('Periodicidade persistida inválida.')
  }
  return value as CyclePeriodicity
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function isString(value: unknown): value is string {
  return typeof value === 'string'
}

function isBoolean(value: unknown): value is boolean {
  return typeof value === 'boolean'
}
