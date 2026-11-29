<script setup lang="ts">
import DateInput from '../../components/financial/DateInput.vue'
import FinancialNavigation from '../../components/financial/FinancialNavigation.vue'
import { cycleForDate, cyclesAround, getCycle, type CyclePeriodicity } from '../../modules/financial/domain/cycles'
import { cycleTotals, getPayables } from '../../modules/financial/domain/ledger'
import { formatMoney, moneyFromDecimal } from '../../modules/financial/domain/money'
import { parseAndValidateCsv, type CsvImportResult } from '../../modules/financial/import/csv'
import { useFinancialStore } from '../../stores/financial'
import { useFinancialPersistence } from '../../stores/financialPersistence'

const route = useRoute()
const section = computed(() => String(route.params.section ?? ''))
const financial = useFinancialStore()
const vault = useFinancialPersistence()
const cycleIndex = ref(cycleForDate(
  financial.settings.cycleStartDate,
  financial.settings.periodicity,
  new Date().toISOString().slice(0, 10),
).index)
const cycle = computed(() => getCycle(financial.settings.cycleStartDate, financial.settings.periodicity, cycleIndex.value))
const cycles = computed(() => cyclesAround(
  financial.settings.cycleStartDate,
  financial.settings.periodicity,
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
const message = ref('')
const errorMessage = ref('')
const operationType = ref('')
const operationAccountId = ref('')
const operationCardId = ref('')
const operationCycleStartDate = ref('')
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
const settingDate = ref(financial.settings.cycleStartDate)
const settingPeriodicity = ref<CyclePeriodicity>(financial.settings.periodicity)

const selectedPayable = computed(() => payables.value.find((item) => item.id === selectedPayableId.value))
const displayedPayables = computed(() => payables.value.filter((item) =>
  cycleStatus.value === 'all' || item.status === cycleStatus.value,
))
const history = computed(() => financial.operations
  .filter((operation) => !operationType.value || operation.type === operationType.value)
  .filter((operation) => !operationAccountId.value || operation.accountId === operationAccountId.value || operation.destinationAccountId === operationAccountId.value)
  .filter((operation) => !operationCardId.value || operation.cardId === operationCardId.value)
  .filter((operation) => !operationCycleStartDate.value || operation.cycleStartDate === operationCycleStartDate.value)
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

watch([() => financial.settings.cycleStartDate, () => financial.settings.periodicity], () => {
  settingDate.value = financial.settings.cycleStartDate
  settingPeriodicity.value = financial.settings.periodicity
  cycleIndex.value = cycleForDate(
    financial.settings.cycleStartDate,
    financial.settings.periodicity,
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
  message.value = ''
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
    message.value = 'Pagamento registrado e conciliado.'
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
    message.value = 'Operação registrada.'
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
    message.value = 'Configurações de ciclo salvas.'
    errorMessage.value = ''
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : 'Configuração inválida.'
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
        const resolved = cycleForDate(financial.settings.cycleStartDate, financial.settings.periodicity, date)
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
    message.value = `${csvResult.value.records.length} linhas importadas com sucesso.`
    csvResult.value = null
    selectedFileName.value = ''
    csvImportError.value = ''
  } catch (error) {
    csvImportError.value = error instanceof Error ? error.message : 'A importação não foi concluída.'
  }
}

const titles: Record<string, string> = {
  cycles: 'Ciclos',
  payables: 'Obrigações a pagar',
  operations: 'Histórico de operações',
  import: 'Importar CSV',
  settings: 'Configurações de ciclos',
}
</script>

<template>
  <main class="finance-page">
    <header class="page-header">
      <p class="eyebrow">Módulo financeiro</p>
      <h1>{{ titles[section] ?? 'Finanças' }}</h1>
      <p v-if="cycle.estimated" class="estimate-note">Este ciclo futuro contém valores estimados.</p>
    </header>
    <FinancialNavigation />

    <Card as="section" v-if="!vault.isUnlocked.value" class="panel">
      <h2>Cofre bloqueado</h2>
      <p>Desbloqueie o cofre para consultar ou alterar dados financeiros.</p>
      <NuxtLink to="/finances">Voltar ao resumo para desbloquear</NuxtLink>
    </Card>

    <template v-else>
      <p v-if="message" class="success" role="status">{{ message }}</p>
      <p v-if="errorMessage" class="error" role="alert">{{ errorMessage }}</p>

      <template v-if="section === 'cycles'">
        <Card as="section" class="cycle-controls panel">
          <Button aria-label="Ciclo anterior" @click="cycleIndex--" variant="secondary">←</Button>
          <h2>{{ cycle.startDate }} — {{ cycle.endDate }}</h2>
          <Button aria-label="Próximo ciclo" @click="cycleIndex++" variant="secondary">→</Button>
        </Card>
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
          <p>Obrigações previstas: {{ formatMoney(totals.expectedExpenses) }}</p>
        </Card>
      </template>

      <template v-else-if="section === 'payables'">
        <Card as="section" class="cycle-controls panel">
          <Button aria-label="Ciclo anterior" @click="cycleIndex--" variant="secondary">←</Button>
          <h2>{{ cycle.startDate }} — {{ cycle.endDate }}</h2>
          <Button aria-label="Próximo ciclo" @click="cycleIndex++" variant="secondary">→</Button>
        </Card>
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
          <h2>Nenhuma obrigação neste ciclo</h2>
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
            <Label class="form-label">Valor pago <Input v-model="paymentAmount" type="text" inputmode="decimal" placeholder="0,00" required /></Label>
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
          <Label class="form-label">Valor (R$) <Input v-model="manualAmount" type="text" inputmode="decimal" placeholder="0,00" required /></Label>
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
        </Card>
        <Card as="section" class="panel">
          <h2>Operações por data efetiva</h2>
          <p v-if="!history.length">Nenhuma operação corresponde aos filtros.</p>
          <ul v-else class="operation-list">
            <li v-for="operation in history" :key="operation.id">
              <div><strong>{{ operation.description }}</strong><small>{{ operation.date }} · Ciclo {{ operation.cycleStartDate }}</small></div>
              <strong>{{ formatMoney(operation.amount) }}</strong>
            </li>
          </ul>
        </Card>
      </template>

      <template v-else-if="section === 'settings'">
        <Card as="form" class="panel settings-form" @submit.prevent="saveSettings">
          <h2>Configurar ciclos financeiros</h2>
          <Label class="form-label">Data inicial do ciclo <DateInput v-model="settingDate" required /></Label>
          <Label class="form-label">Periodicidade
            <NativeSelect v-model="settingPeriodicity" class="w-full">
              <option v-for="option in periodicityOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
            </NativeSelect>
          </Label>
          <Button type="submit">Salvar configurações</Button>
          <p>O dia original da data inicial é preservado em ciclos mensais e maiores.</p>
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
      </template>

      <Card as="section" v-else class="panel">
        <h2>Página não encontrada</h2>
        <NuxtLink to="/finances">Voltar ao resumo</NuxtLink>
      </Card>
    </template>
  </main>
</template>

<style scoped>
.finance-page { width: min(var(--content-width), calc(100% - var(--space-8))); margin: 0 auto; padding: var(--space-8) 0 var(--space-16); color: var(--foreground); }
.page-header h1 { margin: 0.3rem 0; font-size: var(--font-size-display); }
.page-header p { color: var(--muted-foreground); }
.eyebrow { color: var(--primary) !important; font-size: var(--font-size-xs); font-weight: 800; letter-spacing: var(--tracking-wide); text-transform: uppercase; }
.panel { margin: var(--space-4) 0; padding: var(--space-5); border: 1px solid var(--border); border-radius: var(--space-4); background: var(--card); }
.panel h2 { margin-top: 0; }
.cycle-controls { display: flex; align-items: center; justify-content: space-between; gap: var(--space-4); text-align: center; }
.cycle-controls h2 { margin: 0; font-size: var(--font-size-lg); }
button { padding: var(--space-3) var(--space-4); border: 0; border-radius: var(--space-2-5); background: var(--primary); color: var(--primary-foreground); font: inherit; font-weight: 700; cursor: pointer; }
.secondary { background: var(--border); color: var(--foreground); }
input, select { width: 100%; padding: var(--space-3); border: 1px solid var(--border); border-radius: var(--space-2); background: var(--control-background); color: var(--foreground); font: inherit; }
label { display: grid; gap: var(--space-2); color: var(--foreground); }
.filter-label { max-width: 20rem; margin: var(--space-4) 0; }
.payment-form, .settings-form, .import-panel, .manual-operation { display: grid; gap: var(--space-4); }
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
}
</style>
