import { defineStore } from 'pinia'
import { addMoney, compareMoney, moneyFromCents, moneyToCents, subtractMoney, divideMoney, type Money } from '../modules/financial/domain/money'
import { parseIsoDate } from '../modules/financial/domain/cycles'
import type { CyclePeriodicity } from '../modules/financial/domain/cycles'
import { accountBalanceAt, cardObligationAt, isForecastOccurrence } from '../modules/financial/domain/ledger'
import { createInitialFinancialState, type FinancialState, validateFinancialState } from '../modules/financial/domain/model'
import { assertUniqueUuidV7, createUuidV7 } from '../modules/financial/domain/uuid'
import { applyCsvImport } from '../modules/financial/import/apply'
import type { CsvImportResult } from '../modules/financial/import/csv'

export const useFinancialStore = defineStore('financial', {
  state: (): FinancialState => createInitialFinancialState(),
  actions: {
    getAllIds(): Set<string> {
      return new Set([
        ...this.usedIds,
        ...this.accounts.map((item) => item.id),
        ...this.cards.map((item) => item.id),
        ...this.forecasts.map((item) => item.id),
        ...this.operations.map((item) => item.id),
        ...this.purchases.map((item) => item.id),
      ])
    },
    nextId(): string {
      return createUuidV7(this.getAllIds())
    },
    addAccount(input: { name: string, initialBalance?: Money }) {
      const account = {
        id: this.nextId(),
        name: requiredText(input.name, 'Informe o nome da conta.'),
        initialBalance: input.initialBalance ?? moneyFromCents('0'),
        active: true,
      }
      this.accounts.push(account)
      this.usedIds.push(account.id)
      return account
    },
    addCard(input: { name: string }) {
      const card = { id: this.nextId(), name: requiredText(input.name, 'Informe o nome do cartão.'), active: true }
      this.cards.push(card)
      this.usedIds.push(card.id)
      return card
    },
    deactivateAccount(id: string) {
      const account = this.accounts.find((item) => item.id === id)
      if (!account) throw new Error('Conta financeira inexistente.')
      account.active = false
    },
    updateAccount(id: string, name: string) {
      const account = this.accounts.find((item) => item.id === id)
      if (!account) throw new Error('Conta financeira inexistente.')
      account.name = requiredText(name, 'Informe o nome da conta.')
    },
    deactivateCard(id: string) {
      const card = this.cards.find((item) => item.id === id)
      if (!card) throw new Error('Cartão inexistente.')
      card.active = false
    },
    updateCard(id: string, name: string) {
      const card = this.cards.find((item) => item.id === id)
      if (!card) throw new Error('Cartão inexistente.')
      card.name = requiredText(name, 'Informe o nome do cartão.')
    },
    synchronizeCard(input: { cardId: string, observedBalance: Money, date: string, cycleStartDate: string }) {
      this.requireCard(input.cardId)
      const current = cardObligationAt(this.$state, input.cardId, input.cycleStartDate)
      return this.addOperation({
        description: 'Sincronização de saldo do cartão',
        amount: subtractMoney(input.observedBalance, current),
        date: input.date,
        cycleStartDate: input.cycleStartDate,
        cardId: input.cardId,
        type: 'adjustment',
      })
    },
    updateForecast(id: string, input: Omit<FinancialState['forecasts'][number], 'id' | 'active' | 'periodicity'> & { periodicity?: CyclePeriodicity }) {
      const forecast = this.forecasts.find((item) => item.id === id)
      if (!forecast) throw new Error('Previsão inexistente.')
      positiveAmount(input.amount)
      parseIsoDate(input.cycleStartDate)
      const updated = { ...input, periodicity: input.periodicity ?? this.settings.periodicity }
      this.requireDestinations(updated)
      Object.assign(forecast, updated)
    },
    deactivateForecast(id: string) {
      const forecast = this.forecasts.find((item) => item.id === id)
      if (!forecast) throw new Error('Previsão inexistente.')
      forecast.active = false
    },
    addForecast(input: Omit<FinancialState['forecasts'][number], 'id' | 'active' | 'periodicity'> & { periodicity?: CyclePeriodicity }) {
      const forecast = {
        ...input,
        id: this.nextId(),
        periodicity: input.periodicity ?? this.settings.periodicity,
        description: requiredText(input.description, 'Informe a descrição.'),
        active: true,
      }
      parseIsoDate(forecast.cycleStartDate)
      positiveAmount(forecast.amount)
      this.requireDestinations(forecast)
      this.forecasts.push(forecast)
      this.usedIds.push(forecast.id)
      return forecast
    },
    recordReceipt(input: { description: string, amount: Money, date: string, cycleStartDate: string, accountId: string, forecastId?: string }) {
      positiveAmount(input.amount)
      parseIsoDate(input.date)
      parseIsoDate(input.cycleStartDate)
      this.requireAccount(input.accountId)
      this.requireSettlement(input.forecastId, input.amount, input.cycleStartDate, 'income')
      return this.addOperation({
        ...input,
        type: 'receipt',
      })
    },
    recordPayment(input: { description: string, amount: Money, date: string, cycleStartDate: string, method: 'cash' | 'card', accountId?: string, cardId?: string, forecastId?: string }) {
      positiveAmount(input.amount)
      parseIsoDate(input.date)
      parseIsoDate(input.cycleStartDate)
      this.requireSettlement(input.forecastId, input.amount, input.cycleStartDate, 'expense')
      if (input.method === 'cash') {
        if (!input.accountId) throw new Error('Selecione uma conta para o pagamento em dinheiro.')
        this.requireAccount(input.accountId)
        const { method: _method, ...operation } = input
        return this.addOperation({ ...operation, type: 'payment' })
      }
      if (!input.cardId) throw new Error('Selecione um cartão para o pagamento.')
      this.requireCard(input.cardId)
      const { method: _method, ...operation } = input
      return this.addOperation({ ...operation, type: 'card-purchase' })
    },
    addCardPurchase(input: { description: string, amount: Money, date: string, cycleStartDate: string, cardId: string, installments?: number, paidInstallments?: number }) {
      positiveAmount(input.amount)
      parseIsoDate(input.date)
      parseIsoDate(input.cycleStartDate)
      this.requireCard(input.cardId)
      const count = input.installments ?? 1
      const paidInstallments = input.paidInstallments ?? 0
      if (!Number.isSafeInteger(paidInstallments) || paidInstallments < 0 || paidInstallments > count) {
        throw new Error('Quantidade de parcelas pagas inválida.')
      }
      if (count === 1 && paidInstallments === 0) {
        return this.addOperation({
          description: requiredText(input.description, 'Informe a descrição.'),
          amount: input.amount,
          date: input.date,
          cycleStartDate: input.cycleStartDate,
          cardId: input.cardId,
          type: 'card-purchase',
        })
      }
      const purchase = {
        id: this.nextId(),
        description: requiredText(input.description, 'Informe a descrição.'),
        totalAmount: input.amount,
        cardId: input.cardId,
        firstCycleStartDate: input.cycleStartDate,
        periodicity: this.settings.periodicity,
        installments: divideMoney(input.amount, count),
        paidInstallments,
      }
      this.purchases.push(purchase)
      this.usedIds.push(purchase.id)
      return purchase
    },
    payCardInvoice(input: { description: string, amount: Money, date: string, cycleStartDate: string, accountId: string, cardId: string }) {
      positiveAmount(input.amount)
      this.requireAccount(input.accountId)
      this.requireCard(input.cardId)
      const available = cardObligationAt(this.$state, input.cardId, input.cycleStartDate)
      if (compareMoney(available, input.amount) !== 0) throw new Error('A fatura deve ser paga integralmente pelo valor projetado do cartão.')
      return this.addOperation({ ...input, type: 'card-payment' })
    },
    transfer(input: { description: string, amount: Money, date: string, cycleStartDate: string, accountId: string, destinationAccountId: string }) {
      positiveAmount(input.amount)
      if (input.accountId === input.destinationAccountId) throw new Error('As contas de origem e destino devem ser diferentes.')
      this.requireAccount(input.accountId)
      this.requireAccount(input.destinationAccountId)
      return this.addOperation({ ...input, type: 'transfer' })
    },
    synchronizeAccount(input: { accountId: string, observedBalance: Money, date: string, cycleStartDate: string }) {
      this.requireAccount(input.accountId)
      const current = accountBalanceAt(this.$state, input.accountId, input.cycleStartDate)
      return this.addOperation({
        description: 'Sincronização de saldo',
        amount: subtractMoney(input.observedBalance, current),
        date: input.date,
        cycleStartDate: input.cycleStartDate,
        accountId: input.accountId,
        type: 'adjustment',
      })
    },
    accountBalance(accountId: string, cycleStartDate: string): Money {
      return accountBalanceAt(this.$state, accountId, cycleStartDate)
    },
    cardObligation(cardId: string, cycleStartDate: string): Money {
      return cardObligationAt(this.$state, cardId, cycleStartDate)
    },
    setCycleSettings(input: { cycleStartDate: string, periodicity: CyclePeriodicity }) {
      parseIsoDate(input.cycleStartDate)
      this.settings = { ...input }
    },
    importId(id: string) {
      assertUniqueUuidV7(id, this.getAllIds())
      this.usedIds.push(id.toLowerCase())
      this.importedIds.push(id.toLowerCase())
    },
    importCsv(result: CsvImportResult) {
      if (!result.accepted || result.errors.length > 0) {
        throw new Error('A importação foi recusada. Corrija todos os erros antes de confirmar.')
      }
      this.$state = applyCsvImport(this.$state, result.records)
    },
    addOperation(input: Omit<FinancialState['operations'][number], 'id'>) {
      const operation = {
        ...input,
        id: this.nextId(),
        description: requiredText(input.description, 'Informe a descrição.'),
      }
      if (operation.type !== 'adjustment') positiveAmount(operation.amount)
      this.requireOperationReferences(operation)
      parseIsoDate(operation.date)
      parseIsoDate(operation.cycleStartDate)
      this.operations.push(operation)
      this.usedIds.push(operation.id)
      return operation
    },
    requireDestinations(forecast: Pick<FinancialState['forecasts'][number], 'kind' | 'paymentMethod' | 'accountId' | 'cardId'>) {
      if (forecast.kind === 'income' && (!forecast.accountId || !this.accounts.some((item) => item.id === forecast.accountId))) {
        throw new Error('Selecione uma conta existente para a receita.')
      }
      if (forecast.kind === 'expense' && forecast.paymentMethod === 'cash' && (!forecast.accountId || !this.accounts.some((item) => item.id === forecast.accountId))) {
        throw new Error('Selecione uma conta existente para a despesa.')
      }
      if (forecast.kind === 'expense' && forecast.paymentMethod === 'card' && (!forecast.cardId || !this.cards.some((item) => item.id === forecast.cardId))) {
        throw new Error('Selecione um cartão existente para a despesa.')
      }
    },
    requireAccount(id: string) {
      if (!this.accounts.some((item) => item.id === id)) throw new Error('Conta financeira inexistente.')
    },
    requireCard(id: string) {
      if (!this.cards.some((item) => item.id === id)) throw new Error('Cartão inexistente.')
    },
    requireOperationReferences(operation: Omit<FinancialState['operations'][number], 'id'>) {
      if (operation.type === 'receipt' || operation.type === 'payment' || operation.type === 'card-payment') {
        if (!operation.accountId) throw new Error('A operação exige uma conta.')
        this.requireAccount(operation.accountId)
      }
      if (operation.type === 'card-purchase' || operation.type === 'card-payment') {
        if (!operation.cardId && operation.type === 'card-purchase') throw new Error('A compra exige um cartão.')
        if (operation.cardId) this.requireCard(operation.cardId)
      }
      if (operation.type === 'transfer') {
        if (!operation.accountId || !operation.destinationAccountId) throw new Error('A transferência exige contas de origem e destino.')
        this.requireAccount(operation.accountId)
        this.requireAccount(operation.destinationAccountId)
        if (operation.accountId === operation.destinationAccountId) throw new Error('As contas de origem e destino devem ser diferentes.')
      }
      if (operation.type === 'adjustment') {
        const hasAccount = Boolean(operation.accountId)
        const hasCard = Boolean(operation.cardId)
        if (hasAccount === hasCard) throw new Error('O ajuste deve estar associado a exatamente uma conta ou cartão.')
        if (operation.accountId) this.requireAccount(operation.accountId)
        if (operation.cardId) this.requireCard(operation.cardId)
      }
      if (operation.forecastId && !this.forecasts.some((item) => item.id === operation.forecastId)) {
        throw new Error('A previsão relacionada não existe.')
      }
      if (operation.purchaseId && !this.purchases.some((item) => item.id === operation.purchaseId)) {
        throw new Error('A compra relacionada não existe.')
      }
    },
    requireSettlement(forecastId: string | undefined, amount: Money, cycleStartDate: string, kind: 'income' | 'expense') {
      if (!forecastId) return
      const forecast = this.forecasts.find((item) => item.id === forecastId)
      if (!forecast || forecast.kind !== kind || !forecast.active) {
        throw new Error('A previsão relacionada não existe ou está inativa.')
      }
      if (!isForecastOccurrence(forecast, cycleStartDate)) {
        throw new Error('A operação deve pertencer ao ciclo da previsão selecionada.')
      }
      const alreadySettled = this.operations
        .filter((item) => item.forecastId === forecastId && item.cycleStartDate === cycleStartDate)
        .reduce((total, item) => addMoney(total, item.amount), moneyFromCents('0'))
      if (compareMoney(addMoney(alreadySettled, amount), forecast.amount) > 0) {
        throw new Error('O valor liquidado não pode exceder o valor previsto.')
      }
    },
    replaceState(state: FinancialState) {
      this.$state = validateFinancialState(state)
    },
    clear() {
      this.$state = createInitialFinancialState()
    },
  },
})

function positiveAmount(amount: Money): void {
  if (moneyToCents(amount) <= 0n) throw new Error('O valor deve ser positivo.')
}

function requiredText(value: string, message: string): string {
  const text = value.trim()
  if (!text) throw new Error(message)
  return text
}
