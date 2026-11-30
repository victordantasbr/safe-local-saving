<script setup lang="ts">
import { toast } from 'vue-sonner'
import DateInput from '../../modules/financial/components/DateInput.vue'
import CycleSelector from '../../modules/financial/components/CycleSelector.vue'
import FinancialLockedPanel from '../../modules/financial/components/FinancialLockedPanel.vue'
import FinancialNavigation from '../../modules/financial/components/FinancialNavigation.vue'
import MoneyInput from '../../modules/financial/components/MoneyInput.vue'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '../../components/ui/alert-dialog'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../components/ui/dialog'
import { Button } from '../../components/ui/button'
import { Input } from '../../components/ui/input'
import { Label } from '../../components/ui/label'
import { NativeSelect } from '../../components/ui/native-select'
import { Card } from '../../components/ui/card'
import { Badge } from '../../components/ui/badge'
import { cycleForDate, cyclesAround, getCycle, monthlyCycleLabel, type CyclePeriodicity } from '../../modules/financial/domain/cycles'
import { cycleTotals, getPayables } from '../../modules/financial/domain/ledger'
import { formatMoney, moneyFromDecimal } from '../../modules/financial/domain/money'
import { formatPtBrDate } from '../../modules/financial/domain/ptBrDate'
import { parseAndValidateCsv, type CsvImportResult } from '../../modules/financial/import/csv'
import { useFinancialStore } from '../../stores/financial'
import { useFinancialPersistence } from '../../stores/financialPersistence'

const route = useRoute()
const section = computed(() => String(route.params.section ?? ''))
const financial = useFinancialStore()
const vault = useFinancialPersistence()
const userLabel = ref('Meu cofre')
const cycleIndex = ref(cycleForDate(
  financial.settings.cycleStartDate,
  'monthly',
  new Date().toISOString().slice(0, 10),
).index)
const cycle = computed(() => getCycle(financial.settings.cycleStartDate, 'monthly', cycleIndex.value))
const cycles = computed(() => cyclesAround(
  financial.settings.cycleStartDate,
  'monthly',
  cycleIndex.value - 2,
  5,
))
const payables = computed(() => getPayables(financial.$state, cycle.value.startDate))
const cycleStatus = ref<'all' | 'pending' | 'partial' | 'paid'>('all')
const selectedPayableId = ref('')
const paymentAmount = ref('')
const paymentDate = ref(new Date().toISOString().slice(0, 10))
const paymentMethod = ref<'cash' | 'card'>('cash')
const paymentAccountId = ref('')
const paymentCardId = ref('')
const errorMessage = ref('')
const operationType = ref('')
const operationAccountId = ref('')
const operationCardId = ref('')
const operationCycleStartDate = ref('')
const operationStatusFilter = ref<'all' | 'active' | 'cancelled'>('all')
const selectedOperationId = ref('')
const cancellationReason = ref('')
const cancellationOpen = ref(false)
const correctionOpen = ref(false)
const correctionBusy = ref(false)
const correctionError = ref('')
const correctionDescription = ref('')
const correctionAmount = ref('')
const correctionDate = ref(new Date().toISOString().slice(0, 10))
const correctionCycle = ref(cycle.value.startDate)
const correctionAccountId = ref('')
const correctionDestinationAccountId = ref('')
const correctionCardId = ref('')
const manualType = ref<'receipt' | 'payment' | 'transfer'>('receipt')
const manualDescription = ref('')
const manualAmount = ref('')
const manualDate = ref(new Date().toISOString().slice(0, 10))
const manualCycleStartDate = ref(cycle.value.startDate)
const manualMethod = ref<'cash' | 'card'>('cash')
const manualAccountId = ref('')
const manualDestinationAccountId = ref('')
const manualCardId = ref('')
const selectedFileName = ref('')
const csvResult = ref<CsvImportResult | null>(null)
const csvImportError = ref('')
const csvContractPrompt = `Gere um CSV UTF-8 para importar dados financeiros no aplicativo. Responda somente com o conteúdo CSV, sem blocos Markdown ou explicações.

Use exatamente este cabeçalho, nesta ordem:
id,tipo,descricao,valor,data_operacao,ciclo_inicio,frequencia,meio_pagamento,conta,conta_destino,cartao,parcelas,parcelas_pagas,referencia

Regras:
- Use vírgula como delimitador e o escaping CSV padrão para campos com vírgula ou aspas.
- Datas devem estar no formato YYYY-MM-DD. Valores devem ser positivos, com ponto decimal e até duas casas, sem símbolo monetário ou separador de milhar (ex.: 1234.56).
- Campos opcionais sem valor devem ficar vazios. Cada linha deve conter exatamente 14 campos; não inclua totais, subtotais ou fórmulas.
- id é opcional; se preenchido, deve ser um UUIDv7 único. referencia é opcional e deve apontar para o id de outra linha do arquivo ou já existente no cofre.
- tipo deve ser um destes: receita_prevista, despesa_prevista, recebimento, pagamento, compra_cartao, pagamento_fatura, transferencia, sincronizacao_saldo.
- receita_prevista exige descricao, valor, ciclo_inicio, frequencia (por_ciclo ou uma_vez) e conta.
- despesa_prevista exige descricao, valor, ciclo_inicio, frequencia (por_ciclo ou uma_vez), meio_pagamento (dinheiro ou cartao) e a conta ou cartão correspondente.
- recebimento exige descricao, valor, data_operacao e conta.
- pagamento exige descricao, valor, data_operacao, meio_pagamento (dinheiro ou cartao) e a conta ou cartão correspondente.
- compra_cartao exige descricao, valor total, data_operacao, ciclo_inicio e cartao; parcelas é um inteiro maior ou igual a 1 e parcelas_pagas é um inteiro entre zero e parcelas.
- pagamento_fatura exige descricao, valor integral da fatura, data_operacao, conta pagadora e cartao.
- transferencia exige descricao, valor, data_operacao, conta de origem e conta_destino diferentes.
- sincronizacao_saldo exige descricao, saldo observado em valor, data_operacao e exatamente um destino: conta ou cartao.
- Nomes de contas e cartões devem corresponder exatamente aos já cadastrados no cofre. Use o ciclo mensal configurado como ciclo_inicio; não invente nomes de contas, cartões ou datas de ciclo.

Dados para converter em CSV:
[descreva aqui os lançamentos e informe os nomes cadastrados das contas/cartões e a data inicial de ciclo válida]`
const sampleCsv = `id,tipo,descricao,valor,data_operacao,ciclo_inicio,frequencia,meio_pagamento,conta,conta_destino,cartao,parcelas,parcelas_pagas,referencia
,receita_prevista,Salário,11000.00,,2027-01-05,por_ciclo,,Conta principal,,,,,
,despesa_prevista,Aluguel,2100.00,,2027-01-05,por_ciclo,dinheiro,Conta principal,,,,,
,compra_cartao,Fone de ouvido,249.90,2027-01-12,2027-01-05,,,,,Cartão pessoal,1,0,`
const settingDate = ref(financial.settings.cycleStartDate)
const settingPeriodicity = ref<CyclePeriodicity>('monthly')

const selectedPayable = computed(() => payables.value.find((item) => item.id === selectedPayableId.value))
const selectedOperation = computed(() => financial.operations.find((item) => item.id === selectedOperationId.value))
const displayedPayables = computed(() => payables.value.filter((item) =>
  cycleStatus.value === 'all' || item.status === cycleStatus.value,
))
const history = computed(() => financial.operations
  .filter((operation) => !operationType.value || operation.type === operationType.value)
  .filter((operation) => !operationAccountId.value || operation.accountId === operationAccountId.value || operation.destinationAccountId === operationAccountId.value)
  .filter((operation) => !operationCardId.value || operation.cardId === operationCardId.value)
  .filter((operation) => !operationCycleStartDate.value || operation.cycleStartDate === operationCycleStartDate.value)
  .filter((operation) => operationStatusFilter.value === 'all' || (operation.status ?? 'active') === operationStatusFilter.value)
  .sort((left, right) => right.date.localeCompare(left.date) || right.id.localeCompare(left.id)))
const totals = computed(() => cycleTotals(financial.$state, cycle.value.startDate))

const periodicityOptions: { value: CyclePeriodicity, label: string }[] = [
  { value: 'weekly', label: 'Semanal' },
  { value: 'biweekly', label: 'Quinzenal' },
  { value: 'monthly', label: 'Mensal' },
  { value: 'bimonthly', label: 'Bimestral' },
  { value: 'quarterly', label: 'Trimestral' },
  { value: 'semiannual', label: 'Semestral' },
  { value: 'annual', label: 'Anual' },
]

watch(() => financial.settings.cycleStartDate, () => {
  settingDate.value = financial.settings.cycleStartDate
  settingPeriodicity.value = 'monthly'
  cycleIndex.value = cycleForDate(
    financial.settings.cycleStartDate,
    'monthly',
    new Date().toISOString().slice(0, 10),
  ).index
})
watch(selectedPayable, (payable) => {
  if (!payable) return
  paymentMethod.value = payable.paymentMethod
  paymentAccountId.value = payable.accountId ?? ''
  paymentCardId.value = payable.cardId ?? ''
})

function openPayment(payableId: string) {
  selectedPayableId.value = payableId
  paymentAmount.value = ''
  errorMessage.value = ''
}

function openCancellation(operationId: string) {
  selectedOperationId.value = operationId
  cancellationReason.value = ''
  cancellationOpen.value = true
  errorMessage.value = ''
}

function confirmCancellation() {
  if (!selectedOperation.value) return
  try {
    financial.cancelOperation(selectedOperation.value.id, cancellationReason.value)
    toast.success('Lançamento cancelado.')
    cancellationOpen.value = false
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : 'Não foi possível cancelar o lançamento.'
  }
}

function openCorrection(operationId: string) {
  const operation = financial.operations.find((item) => item.id === operationId)
  if (!operation) return
  selectedOperationId.value = operationId
  correctionDescription.value = operation.description
  correctionAmount.value = decimalFromMoney(operation.amount)
  correctionDate.value = operation.date
  correctionCycle.value = operation.cycleStartDate
  correctionAccountId.value = operation.accountId ?? ''
  correctionDestinationAccountId.value = operation.destinationAccountId ?? ''
  correctionCardId.value = operation.cardId ?? ''
  correctionError.value = ''
  correctionOpen.value = true
}

async function confirmCorrection() {
  const operation = selectedOperation.value
  if (!operation) return
  correctionBusy.value = true
  correctionError.value = ''
  try {
    financial.correctOperation(operation.id, {
      description: correctionDescription.value,
      amount: moneyFromDecimal(correctionAmount.value),
      date: correctionDate.value,
      cycleStartDate: correctionCycle.value,
      type: operation.type,
      accountId: correctionAccountId.value || undefined,
      destinationAccountId: correctionDestinationAccountId.value || undefined,
      cardId: correctionCardId.value || undefined,
      forecastId: operation.forecastId,
      purchaseId: operation.purchaseId,
      invoiceCycleStartDate: operation.invoiceCycleStartDate,
      liquidation: operation.liquidation,
    })
    toast.success('Lançamento corrigido.')
    correctionOpen.value = false
  } catch (error) {
    correctionError.value = error instanceof Error ? error.message : 'Não foi possível corrigir o lançamento.'
  } finally {
    correctionBusy.value = false
  }
}

function savePayment() {
  const payable = selectedPayable.value
  if (!payable) return
  try {
    financial.recordPayment({
      description: payable.description,
      amount: moneyFromDecimal(paymentAmount.value),
      date: paymentDate.value,
      cycleStartDate: payable.cycleStartDate,
      method: paymentMethod.value,
      accountId: paymentMethod.value === 'cash' ? paymentAccountId.value : undefined,
      cardId: paymentMethod.value === 'card' ? paymentCardId.value : undefined,
      forecastId: payable.id,
    })
    toast.success('Pagamento registrado e conciliado.')
    selectedPayableId.value = ''
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : 'Não foi possível registrar o pagamento.'
  }
}

function saveManualOperation() {
  try {
    const amount = moneyFromDecimal(manualAmount.value)
    if (manualType.value === 'receipt') {
      financial.recordReceipt({
        description: manualDescription.value,
        amount,
        date: manualDate.value,
        cycleStartDate: manualCycleStartDate.value,
        accountId: manualAccountId.value,
      })
    } else if (manualType.value === 'payment') {
      financial.recordPayment({
        description: manualDescription.value,
        amount,
        date: manualDate.value,
        cycleStartDate: manualCycleStartDate.value,
        method: manualMethod.value,
        accountId: manualMethod.value === 'cash' ? manualAccountId.value : undefined,
        cardId: manualMethod.value === 'card' ? manualCardId.value : undefined,
      })
    } else {
      financial.transfer({
        description: manualDescription.value,
        amount,
        date: manualDate.value,
        cycleStartDate: manualCycleStartDate.value,
        accountId: manualAccountId.value,
        destinationAccountId: manualDestinationAccountId.value,
      })
    }
    toast.success('Operação registrada.')
    errorMessage.value = ''
    manualDescription.value = ''
    manualAmount.value = ''
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : 'Não foi possível registrar a operação.'
  }
}

function saveSettings() {
  try {
    financial.setCycleSettings({ cycleStartDate: settingDate.value, periodicity: settingPeriodicity.value })
    cycleIndex.value = cycleForDate(
      settingDate.value,
      settingPeriodicity.value,
      new Date().toISOString().slice(0, 10),
    ).index
    toast.success('Configurações de ciclo salvas.')
    errorMessage.value = ''
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : 'Configuração inválida.'
  }
}

async function registerVault() {
  try {
    await vault.register(userLabel.value)
  } catch {
    // The persistence composable exposes the error in the vault panel.
  }
}

async function unlockVault() {
  try {
    await vault.unlock()
  } catch {
    // The persistence composable exposes the error in the vault panel.
  }
}

async function readCsv(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  selectedFileName.value = file.name
  csvImportError.value = ''
  try {
    const text = await file.text()
    csvResult.value = parseAndValidateCsv(text, {
      accountNames: financial.accounts.map((item) => item.name),
      cardNames: financial.cards.map((item) => item.name),
      existingIds: financial.usedIds,
      cycleResolver: (date) => {
        const resolved = cycleForDate(financial.settings.cycleStartDate, 'monthly', date)
        return resolved.startDate === date
      },
    })
  } catch (error) {
    csvResult.value = null
    csvImportError.value = error instanceof Error ? error.message : 'Não foi possível ler o arquivo CSV.'
  }
}

function confirmCsvImport() {
  if (!csvResult.value) return
  try {
    financial.importCsv(csvResult.value)
    toast.success(`${csvResult.value.records.length} linhas importadas com sucesso.`)
    csvResult.value = null
    selectedFileName.value = ''
    csvImportError.value = ''
  } catch (error) {
    csvImportError.value = error instanceof Error ? error.message : 'A importação não foi concluída.'
  }
}

function decimalFromMoney(value: string): string {
  const cents = BigInt(value)
  const sign = cents < 0n ? '-' : ''
  const absolute = cents < 0n ? -cents : cents
  return `${sign}${absolute / 100n},${(absolute % 100n).toString().padStart(2, '0')}`
}

async function copyCsvContractPrompt() {
  try {
    await navigator.clipboard.writeText(csvContractPrompt)
    toast.success('Prompt do contrato copiado para a área de transferência.')
  } catch (error) {
    toast.error(error instanceof Error
      ? `Não foi possível copiar o prompt: ${error.message}`
      : 'Não foi possível copiar o prompt para a área de transferência.')
  }

}

function downloadSampleCsv() {
  try {
    const url = URL.createObjectURL(new Blob([`\uFEFF${sampleCsv}`], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'exemplo-importacao-financeira.csv'
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 0)
    toast.success('Download do CSV de exemplo iniciado.')
  } catch (error) {
    toast.error(error instanceof Error
      ? `Não foi possível baixar o CSV de exemplo: ${error.message}`
      : 'Não foi possível baixar o CSV de exemplo.')
  }
}

const titles: Record<string, string> = {
  cycles: 'Ciclos',
  payables: 'Despesas previstas',
  operations: 'Histórico de operações',
  import: 'Importar CSV',
  settings: 'Configurações financeiras',
}
const descriptions: Record<string, string> = {
  cycles: 'Navegue pelos ciclos financeiros e consulte os totais previstos de cada período.',
  payables: 'Acompanhe as despesas previstas deste ciclo, filtre por situação e registre pagamentos.',
  operations: 'Registre pagamentos, recebimentos e transferências; consulte o histórico com filtros.',
  import: 'Valide um arquivo CSV e revise os registros antes de confirmar a importação.',
  settings: 'Gerencie o acesso ao cofre e configure a data inicial dos ciclos financeiros.',
}
</script>

<template>
  <main class="finance-page">
    <PageHeader
      module-name="financeiro"
      :title="titles[section] ?? 'Finanças'"
      :description="descriptions[section]"
    >
      <template #supplement>
        <p v-if="cycle.estimated" class="estimate-note">Este ciclo futuro contém valores estimados.</p>
      </template>
    </PageHeader>
    <FinancialNavigation />

    <FinancialLockedPanel
      v-if="!vault.isUnlocked.value && section !== 'settings'"
      description="Desbloqueie o cofre para consultar ou alterar dados financeiros."
      return-label="Acessar configurações do cofre"
    />

    <template v-else>
      <p v-if="errorMessage" class="error" role="alert">{{ errorMessage }}</p>

      <template v-if="section === 'cycles'">
        <CycleSelector
          :label="monthlyCycleLabel(cycle.startDate)"
          :date-range="`${formatPtBrDate(cycle.startDate)} — ${formatPtBrDate(cycle.endDate)}`"
          :estimated="cycle.estimated"
          @change="cycleIndex += $event"
        />
        <Card as="section" class="panel">
          <h2>Navegação por ciclos</h2>
          <p>Os ciclos futuros são estimativas baseadas na data inicial e periodicidade configuradas.</p>
          <ul class="cycle-list">
            <li v-for="item in cycles" :key="item.id">
              <Button @click="cycleIndex = item.index" variant="link">
                {{ item.startDate }} — {{ item.endDate }}
                <span v-if="item.estimated"> · Estimativa</span>
              </Button>
            </li>
          </ul>
          <p>Entradas previstas: {{ formatMoney(totals.expectedIncome) }}</p>
          <p>Gastos previstos: {{ formatMoney(totals.expectedExpenses) }}</p>
        </Card>
      </template>

      <template v-else-if="section === 'payables'">
        <CycleSelector
          :label="monthlyCycleLabel(cycle.startDate)"
          :date-range="`${formatPtBrDate(cycle.startDate)} — ${formatPtBrDate(cycle.endDate)}`"
          :estimated="cycle.estimated"
          @change="cycleIndex += $event"
        />
        <Label class="filter-label form-label">
          Estado
          <NativeSelect v-model="cycleStatus" class="w-full">
            <option value="all">Todos</option>
            <option value="pending">Pendente</option>
            <option value="partial">Parcial</option>
            <option value="paid">Paga</option>
          </NativeSelect>
        </Label>
        <Card as="section" v-if="!displayedPayables.length" class="panel">
          <h2>Nenhuma despesa prevista neste ciclo</h2>
          <p>Cadastre uma despesa prevista para acompanhar pagamentos.</p>
          <NuxtLink to="/finances/expenses">Cadastrar despesa</NuxtLink>
        </Card>
        <Card as="section" v-for="payable in displayedPayables" :key="payable.id" class="panel payable">
          <div>
            <h2>{{ payable.description }}</h2>
            <p>{{ payable.status === 'paid' ? 'Paga' : payable.status === 'partial' ? 'Parcial' : 'Pendente' }} · {{ payable.cycleStartDate }}</p>
            <p>Previsto {{ formatMoney(payable.amount) }} · Liquidado {{ formatMoney(payable.paidAmount) }} · Restante {{ formatMoney(payable.remainingAmount) }}</p>
          </div>
          <Button v-if="payable.status !== 'paid'" @click="openPayment(payable.id)">Registrar pagamento</Button>
          <form v-if="selectedPayableId === payable.id" class="payment-form" @submit.prevent="savePayment">
            <Label class="form-label">Valor pago <MoneyInput v-model="paymentAmount" required /></Label>
            <Label class="form-label">Data efetiva <DateInput v-model="paymentDate" required /></Label>
            <Label class="form-label">Meio de pagamento
              <NativeSelect v-model="paymentMethod" class="w-full">
                <option value="cash">Dinheiro</option>
                <option value="card">Cartão</option>
              </NativeSelect>
            </Label>
            <Label v-if="paymentMethod === 'cash'" class="form-label">Conta
              <NativeSelect v-model="paymentAccountId" required class="w-full">
                <option value="" disabled>Selecione</option>
                <option v-for="account in financial.accounts.filter((item) => item.active)" :key="account.id" :value="account.id">{{ account.name }}</option>
              </NativeSelect>
            </Label>
            <Label v-else class="form-label">Cartão
              <NativeSelect v-model="paymentCardId" required class="w-full">
                <option value="" disabled>Selecione</option>
                <option v-for="card in financial.cards.filter((item) => item.active)" :key="card.id" :value="card.id">{{ card.name }}</option>
              </NativeSelect>
            </Label>
            <Button type="submit">Salvar pagamento</Button>
            <Button type="button" @click="selectedPayableId = ''" variant="secondary">Cancelar</Button>
          </form>
        </Card>
      </template>

      <template v-else-if="section === 'operations'">
        <Card as="form" class="panel manual-operation" @submit.prevent="saveManualOperation">
          <h2>Registrar operação</h2>
          <Label class="form-label">Tipo
            <NativeSelect v-model="manualType" class="w-full">
              <option value="receipt">Recebimento</option>
              <option value="payment">Pagamento</option>
              <option value="transfer">Transferência</option>
            </NativeSelect>
          </Label>
          <Label class="form-label">Descrição <Input v-model="manualDescription" maxlength="160" required /></Label>
          <Label class="form-label">Valor (R$) <MoneyInput v-model="manualAmount" required /></Label>
          <Label class="form-label">Data efetiva <DateInput v-model="manualDate" required /></Label>
          <Label class="form-label">Ciclo atribuído <DateInput v-model="manualCycleStartDate" required /></Label>
          <template v-if="manualType === 'transfer'">
            <Label class="form-label">Conta de origem
              <NativeSelect v-model="manualAccountId" required class="w-full">
                <option value="" disabled>Selecione</option>
                <option v-for="account in financial.accounts.filter((item) => item.active)" :key="account.id" :value="account.id">{{ account.name }}</option>
              </NativeSelect>
            </Label>
            <Label class="form-label">Conta de destino
              <NativeSelect v-model="manualDestinationAccountId" required class="w-full">
                <option value="" disabled>Selecione</option>
                <option v-for="account in financial.accounts.filter((item) => item.active)" :key="account.id" :value="account.id">{{ account.name }}</option>
              </NativeSelect>
            </Label>
          </template>
          <template v-else-if="manualType === 'receipt'">
            <Label class="form-label">Conta de destino
              <NativeSelect v-model="manualAccountId" required class="w-full">
                <option value="" disabled>Selecione</option>
                <option v-for="account in financial.accounts.filter((item) => item.active)" :key="account.id" :value="account.id">{{ account.name }}</option>
              </NativeSelect>
            </Label>
          </template>
          <template v-else>
            <Label class="form-label">Meio de pagamento
              <NativeSelect v-model="manualMethod" class="w-full">
                <option value="cash">Conta / dinheiro</option>
                <option value="card">Cartão</option>
              </NativeSelect>
            </Label>
            <Label v-if="manualMethod === 'cash'" class="form-label">Conta de saída
              <NativeSelect v-model="manualAccountId" required class="w-full">
                <option value="" disabled>Selecione</option>
                <option v-for="account in financial.accounts.filter((item) => item.active)" :key="account.id" :value="account.id">{{ account.name }}</option>
              </NativeSelect>
            </Label>
            <Label v-else class="form-label">Cartão
              <NativeSelect v-model="manualCardId" required class="w-full">
                <option value="" disabled>Selecione</option>
                <option v-for="card in financial.cards.filter((item) => item.active)" :key="card.id" :value="card.id">{{ card.name }}</option>
              </NativeSelect>
            </Label>
          </template>
          <Button type="submit">Salvar operação</Button>
        </Card>
        <Card as="section" class="filters panel">
          <Label class="form-label">Tipo
            <NativeSelect v-model="operationType" class="w-full">
              <option value="">Todos</option>
              <option value="receipt">Recebimento</option>
              <option value="payment">Pagamento</option>
              <option value="card-purchase">Compra no cartão</option>
              <option value="card-payment">Pagamento de fatura</option>
              <option value="transfer">Transferência</option>
              <option value="adjustment">Ajuste</option>
            </NativeSelect>
          </Label>
          <Label class="form-label">Conta
            <NativeSelect v-model="operationAccountId" class="w-full">
              <option value="">Todas</option>
              <option v-for="account in financial.accounts" :key="account.id" :value="account.id">{{ account.name }}</option>
            </NativeSelect>
          </Label>
          <Label class="form-label">Cartão
            <NativeSelect v-model="operationCardId" class="w-full">
              <option value="">Todos</option>
              <option v-for="card in financial.cards" :key="card.id" :value="card.id">{{ card.name }}</option>
            </NativeSelect>
          </Label>
          <Label class="form-label">Ciclo
            <NativeSelect v-model="operationCycleStartDate" class="w-full">
              <option value="">Todos</option>
              <option v-for="item in cycles" :key="item.id" :value="item.startDate">{{ item.startDate }}</option>
            </NativeSelect>
          </Label>
          <Label class="form-label">Situação
            <NativeSelect v-model="operationStatusFilter" class="w-full">
              <option value="all">Todas</option>
              <option value="active">Ativas</option>
              <option value="cancelled">Canceladas</option>
            </NativeSelect>
          </Label>
        </Card>
        <Card as="section" class="panel">
          <h2>Operações por data efetiva</h2>
          <p v-if="!history.length">Nenhuma operação corresponde aos filtros.</p>
          <ul v-else class="operation-list">
            <li v-for="operation in history" :key="operation.id">
              <div>
                <strong>{{ operation.description }}</strong>
                <small>{{ operation.date }} · Ciclo {{ operation.cycleStartDate }}</small>
                <Badge v-if="operation.status === 'cancelled'" variant="destructive">Cancelada</Badge>
                <p v-if="operation.status === 'cancelled'" class="cancelled-meta">
                  Motivo: {{ operation.cancellationReason || 'Não informado' }}
                  <span v-if="operation.cancelledAt"> · {{ new Date(operation.cancelledAt).toLocaleString() }}</span>
                </p>
              </div>
              <div class="operation-actions">
                <strong>{{ formatMoney(operation.amount) }}</strong>
                <template v-if="operation.status !== 'cancelled'">
                  <Button type="button" variant="outline" size="sm" @click="openCorrection(operation.id)">Corrigir lançamento</Button>
                  <Button type="button" variant="destructive" size="sm" @click="openCancellation(operation.id)">Cancelar lançamento</Button>
                </template>
              </div>
            </li>
          </ul>
        </Card>
      </template>

      <template v-else-if="section === 'settings'">
        <Card as="section" class="panel vault-panel" aria-live="polite">
          <div class="vault-status">
            <span class="status-dot" :class="{ active: vault.isUnlocked.value }" />
            <strong>{{ vault.isUnlocked.value ? 'Cofre desbloqueado' : 'Cofre bloqueado' }}</strong>
            <Button v-if="vault.isUnlocked.value" type="button" @click="vault.lock" variant="secondary">
              Bloquear
            </Button>
          </div>
          <p v-if="vault.errorMessage.value" class="error" role="alert">{{ vault.errorMessage.value }}</p>
          <p v-if="vault.hasPendingCommit.value" class="warning">Alterações financeiras aguardando gravação cifrada.</p>
          <p v-else-if="vault.lastSavedAt.value" class="saved-state">
            Cifrado e salvo às {{ new Date(vault.lastSavedAt.value).toLocaleTimeString() }}
          </p>
          <form v-if="!vault.isUnlocked.value && !vault.hasPasskey.value" class="vault-form" @submit.prevent="registerVault">
            <Label class="form-label">
              Nome do cofre
              <Input v-model="userLabel" autocomplete="name" maxlength="80" required />
            </Label>
            <Button :disabled="vault.isBusy.value">
              {{ vault.isBusy.value ? 'Criando…' : 'Criar cofre com Passkey' }}
            </Button>
          </form>
          <Button
            v-else-if="!vault.isUnlocked.value"
            :disabled="vault.isBusy.value || !vault.hasPasskey.value"
            @click="unlockVault"
          >
            {{ vault.isBusy.value ? 'Desbloqueando…' : 'Desbloquear com Passkey' }}
          </Button>
          <p v-if="!vault.isUnlocked.value" class="hint">
            Os dados financeiros ficam apenas no dispositivo e são persistidos no envelope cifrado do cofre.
          </p>
        </Card>
        <Card v-if="vault.isUnlocked.value" as="form" class="panel settings-form" @submit.prevent="saveSettings">
          <h2>Configurar ciclos financeiros</h2>
          <Label class="form-label">Data inicial do ciclo <DateInput v-model="settingDate" required /></Label>
          <Button type="submit">Salvar configurações</Button>
          <p>Os ciclos são mensais. O dia original da data inicial é preservado em meses curtos.</p>
        </Card>
      </template>

      <template v-else-if="section === 'import'">
        <Card as="section" class="panel import-panel">
          <h2>Validar arquivo CSV</h2>
          <p>Selecione um CSV UTF-8 no formato documentado. Nenhum dado será gravado antes da confirmação.</p>
          <Label class="form-label">Arquivo CSV
            <input type="file" accept=".csv,text/csv" @change="readCsv">
          </Label>
          <p v-if="selectedFileName">{{ selectedFileName }}</p>
          <p v-if="csvImportError" class="error" role="alert">{{ csvImportError }}</p>
          <template v-if="csvResult">
            <p :class="csvResult.accepted ? 'success' : 'error'" role="status">
              {{ csvResult.accepted ? `${csvResult.records.length} linhas prontas para importar.` : `${csvResult.errors.length} erros encontrados; arquivo recusado.` }}
            </p>
            <ul v-if="csvResult.errors.length" class="error-list">
              <li v-for="(error, index) in csvResult.errors" :key="`${error.row}-${error.column}-${index}`">
                {{ error.message }}
              </li>
            </ul>
            <div v-if="csvResult.accepted" class="preview">
              <h3>Prévia</h3>
              <ul>
                <li v-for="(record, index) in csvResult.records" :key="record.id ?? `${record.kind}-${index}`">
                  {{ record.description }} · {{ formatMoney(record.kind === 'purchase' ? record.totalAmount : record.amount) }}
                </li>
              </ul>
              <Button @click="confirmCsvImport">Confirmar importação</Button>
            </div>
          </template>
        </Card>
        <Card as="section" class="panel sample-csv-panel">
          <h2>CSV de exemplo</h2>
          <p>Baixe um arquivo com exemplos de previsão e compra. Antes de importar, substitua os nomes fictícios de conta e cartão e ajuste as datas de ciclo para as configuradas no seu cofre.</p>
          <div class="csv-contract">
            <p>Vai gerar os lançamentos com ajuda de uma IA? Copie as instruções do contrato para incluir no seu prompt.</p>
            <Button type="button" variant="outline" @click="copyCsvContractPrompt">Copiar prompt do contrato</Button>
          </div>
          <Button type="button" variant="outline" @click="downloadSampleCsv">Baixar CSV de exemplo</Button>
        </Card>
      </template>

      <Card as="section" v-else class="panel">
        <h2>Página não encontrada</h2>
        <NuxtLink to="/finances">Voltar ao resumo</NuxtLink>
      </Card>

      <AlertDialog v-model:open="cancellationOpen">
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancelar lançamento</AlertDialogTitle>
            <AlertDialogDescription>
              {{ selectedOperation?.description }} · {{ selectedOperation ? formatMoney(selectedOperation.amount) : '' }}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <Label class="form-label">Motivo (opcional)<Input v-model="cancellationReason" maxlength="240" /></Label>
          <p v-if="errorMessage" class="error" role="alert">{{ errorMessage }}</p>
          <AlertDialogFooter>
            <AlertDialogCancel as-child><Button type="button" variant="secondary">Voltar</Button></AlertDialogCancel>
            <AlertDialogAction as-child><Button type="button" variant="destructive" @click="confirmCancellation">Confirmar cancelamento</Button></AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog v-model:open="correctionOpen">
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Corrigir lançamento</DialogTitle>
            <DialogDescription>Os dados originais serão cancelados e a substituição será criada atomicamente.</DialogDescription>
          </DialogHeader>
          <div v-if="selectedOperation" class="correction-original">
            <strong>Original</strong>
            <p>{{ selectedOperation.description }} · {{ formatMoney(selectedOperation.amount) }}</p>
            <p>{{ selectedOperation.date }} · Ciclo {{ selectedOperation.cycleStartDate }}</p>
          </div>
          <div class="correction-form">
            <Label class="form-label">Nova descrição <Input v-model="correctionDescription" maxlength="160" required /></Label>
            <Label class="form-label">Novo valor (R$) <MoneyInput v-model="correctionAmount" required /></Label>
            <Label class="form-label">Nova data efetiva <DateInput v-model="correctionDate" required /></Label>
            <Label class="form-label">Novo ciclo <DateInput v-model="correctionCycle" required /></Label>
            <Label v-if="selectedOperation?.accountId" class="form-label">Conta
              <NativeSelect v-model="correctionAccountId" class="w-full">
                <option v-for="account in financial.accounts" :key="account.id" :value="account.id">{{ account.name }}</option>
              </NativeSelect>
            </Label>
            <Label v-if="selectedOperation?.destinationAccountId" class="form-label">Conta de destino
              <NativeSelect v-model="correctionDestinationAccountId" class="w-full">
                <option v-for="account in financial.accounts" :key="account.id" :value="account.id">{{ account.name }}</option>
              </NativeSelect>
            </Label>
            <Label v-if="selectedOperation?.cardId" class="form-label">Cartão
              <NativeSelect v-model="correctionCardId" class="w-full">
                <option v-for="card in financial.cards" :key="card.id" :value="card.id">{{ card.name }}</option>
              </NativeSelect>
            </Label>
          </div>
          <p v-if="correctionError" class="error" role="alert">{{ correctionError }}</p>
          <DialogFooter>
            <DialogClose as-child><Button type="button" variant="secondary" :disabled="correctionBusy">Cancelar correção</Button></DialogClose>
            <Button type="button" :disabled="correctionBusy" @click="confirmCorrection">Confirmar correção</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </template>
  </main>
</template>

<style scoped>
.finance-page { width: min(var(--content-width), calc(100% - var(--space-8))); margin: 0 auto; padding: var(--space-8) 0 var(--space-16); color: var(--foreground); }
.panel { margin: var(--space-4) 0; padding: var(--space-5); border: 1px solid var(--border); border-radius: var(--space-4); background: var(--card); }
.panel h2 { margin-top: 0; }
.vault-status { display: flex; align-items: center; gap: var(--space-2); }
.vault-status button { margin-left: auto; }
.status-dot { width: var(--space-3); height: var(--space-3); border-radius: 50%; background: var(--destructive); }
.status-dot.active { background: var(--primary); }
.vault-form { display: flex; align-items: end; gap: var(--space-3); margin-top: var(--space-4); }
.vault-form label { flex: 1; }
.warning { color: var(--warning); }
.saved-state { color: var(--success); font-size: var(--font-size-sm); }
button { padding: var(--space-3) var(--space-4); border: 0; border-radius: var(--space-2-5); background: var(--primary); color: var(--primary-foreground); font: inherit; font-weight: 700; cursor: pointer; }
.secondary { background: var(--border); color: var(--foreground); }
input, select { width: 100%; padding: var(--space-3); border: 1px solid var(--border); border-radius: var(--space-2); background: var(--control-background); color: var(--foreground); font: inherit; }
label { display: grid; gap: var(--space-2); color: var(--foreground); }
.filter-label { max-width: 20rem; margin: var(--space-4) 0; }
.payment-form, .settings-form, .import-panel, .manual-operation { display: grid; gap: var(--space-4); }
.csv-contract { display: grid; justify-items: start; gap: var(--space-3); padding: var(--space-4); border: 1px solid var(--border); border-radius: var(--space-3); background: var(--muted); }
.csv-contract p, .sample-csv-panel p { margin: 0; color: var(--muted-foreground); }
.payment-form { grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr)); margin-top: var(--space-4); padding-top: var(--space-4); border-top: 1px solid var(--border); }
.manual-operation { grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr)); }
.manual-operation h2 { grid-column: 1 / -1; }
.payment-form button { align-self: end; }
.payable { display: flex; flex-wrap: wrap; align-items: start; justify-content: space-between; gap: var(--space-4); }
.payable p { color: var(--muted-foreground); }
.cycle-list, .operation-list, .error-list, .preview ul { display: grid; gap: var(--space-2-5); padding-left: var(--space-5); }
.text-button { padding: 0; background: transparent; color: var(--primary); text-align: left; }
.operation-list { padding: 0; list-style: none; }
.operation-list li { display: flex; justify-content: space-between; gap: var(--space-4); padding-bottom: var(--space-3); border-bottom: 1px solid var(--border); }
.operation-list small { display: block; margin-top: var(--space-1); color: var(--muted-foreground); }
.filters { display: grid; grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr)); gap: var(--space-3); }
.success { color: var(--success); }
.error { color: var(--destructive); overflow-wrap: anywhere; }
.estimate-note { color: var(--warning) !important; }
.preview { padding-top: var(--space-3); border-top: 1px solid var(--border); }
.error-list { color: var(--destructive-foreground); }
a { color: var(--primary); }
@media (max-width: 650px) {
  .filters { grid-template-columns: 1fr; }
  .payable { display: block; }
  .vault-form { align-items: stretch; flex-direction: column; }
}
</style>
