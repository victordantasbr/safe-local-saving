<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import DateInput from '../../components/financial/DateInput.vue'
import FinancialNavigation from '../../components/financial/FinancialNavigation.vue'
import { cycleForDate, getCycle } from '../../modules/financial/domain/cycles'
import { isForecastOccurrence } from '../../modules/financial/domain/ledger'
import { addMoney, formatMoney, moneyFromDecimal, moneyFromCents, subtractMoney, type Money } from '../../modules/financial/domain/money'
import { useFinancialStore } from '../../stores/financial'
import { useFinancialPersistence } from '../../stores/financialPersistence'

const financial = useFinancialStore()
const vault = useFinancialPersistence()
const cycleIndex = ref(cycleForDate(
  financial.settings.cycleStartDate,
  financial.settings.periodicity,
  today(),
).index)
const cycle = computed(() => getCycle(financial.settings.cycleStartDate, financial.settings.periodicity, cycleIndex.value))
const activeAccounts = computed(() => financial.accounts.filter((account) => account.active))
const forecasts = computed(() => financial.forecasts.filter((forecast) =>
  forecast.active
  && forecast.kind === 'income'
  && isForecastOccurrence(forecast, cycle.value.startDate),
))
const forecastForm = reactive({
  description: '',
  amount: '',
  frequency: 'once' as 'once' | 'per-cycle',
  cycleStartDate: cycle.value.startDate,
  expectedDate: today(),
  accountId: '',
})
const formError = ref('')
const settlementError = ref('')
const settlementForecastId = ref('')
const editingForecastId = ref<string | null>(null)
const editDescription = ref('')
const editAmount = ref('')
const settlementForm = reactive({
  amount: '',
  date: today(),
  cycleStartDate: cycle.value.startDate,
  accountId: '',
})
const settlements = computed(() => {
  const operations = financial.operations
  return forecasts.value.map((forecast) => {
    const received = operations
      .filter((operation) => operation.forecastId === forecast.id
        && operation.cycleStartDate === cycle.value.startDate
        && operation.type === 'receipt')
      .reduce((total, operation) => addMoney(total, operation.amount), moneyFromCents('0'))
    const remaining = subtractMoney(forecast.amount, received)
    return {
      forecast,
      received,
      remaining,
      settled: BigInt(remaining) <= 0n,
    }
  })
})

watch([() => financial.settings.cycleStartDate, () => financial.settings.periodicity], () => {
  cycleIndex.value = cycleForDate(
    financial.settings.cycleStartDate,
    financial.settings.periodicity,
    today(),
  ).index
  forecastForm.cycleStartDate = cycle.value.startDate
})

function moveCycle(direction: -1 | 1) {
  cycleIndex.value += direction
  forecastForm.cycleStartDate = cycle.value.startDate
}

function createForecast() {
  formError.value = ''
  try {
    financial.addForecast({
      description: forecastForm.description,
      amount: moneyFromDecimal(forecastForm.amount),
      cycleStartDate: forecastForm.cycleStartDate,
      periodicity: financial.settings.periodicity,
      frequency: forecastForm.frequency,
      kind: 'income',
      expectedDate: forecastForm.expectedDate,
      accountId: forecastForm.accountId,
    })
    forecastForm.description = ''
    forecastForm.amount = ''
  } catch (error) {
    formError.value = messageFor(error, 'Não foi possível criar a previsão.')
  }
}

function startReceipt(forecast: (typeof forecasts.value)[number], remaining: Money) {
  settlementError.value = ''
  settlementForecastId.value = forecast.id
  settlementForm.amount = decimalFromMoney(remaining)
  settlementForm.date = today()
  settlementForm.cycleStartDate = cycle.value.startDate
  settlementForm.accountId = activeAccounts.value.some((account) => account.id === forecast.accountId)
    ? forecast.accountId!
    : activeAccounts.value[0]?.id ?? ''
}

function recordReceipt() {
  settlementError.value = ''
  const forecast = financial.forecasts.find((item) => item.id === settlementForecastId.value)
  if (!forecast) {
    settlementError.value = 'A previsão selecionada não está mais disponível.'
    return
  }
  try {
    financial.recordReceipt({
      description: forecast.description,
      amount: moneyFromDecimal(settlementForm.amount),
      date: settlementForm.date,
      cycleStartDate: settlementForm.cycleStartDate,
      accountId: settlementForm.accountId,
      forecastId: forecast.id,
    })
    settlementForecastId.value = ''
  } catch (error) {
    settlementError.value = messageFor(error, 'Não foi possível registrar o recebimento.')
  }
}

function startEditing(forecast: (typeof forecasts.value)[number]) {
  editingForecastId.value = forecast.id
  editDescription.value = forecast.description
  editAmount.value = decimalFromMoney(forecast.amount)
  formError.value = ''
}

function saveForecastEdit() {
  const forecast = financial.forecasts.find((item) => item.id === editingForecastId.value)
  if (!forecast) return
  formError.value = ''
  try {
    financial.updateForecast(forecast.id, {
      description: editDescription.value,
      amount: moneyFromDecimal(editAmount.value),
      cycleStartDate: forecast.cycleStartDate,
      periodicity: forecast.periodicity,
      frequency: forecast.frequency,
      kind: forecast.kind,
      expectedDate: forecast.expectedDate,
      accountId: forecast.accountId,
    })
    editingForecastId.value = null
  } catch (error) {
    formError.value = messageFor(error, 'Não foi possível atualizar a previsão.')
  }
}

function decimalFromMoney(value: Money): string {
  const cents = BigInt(value)
  const sign = cents < 0n ? '-' : ''
  const absolute = cents < 0n ? -cents : cents
  return `${sign}${absolute / 100n},${(absolute % 100n).toString().padStart(2, '0')}`
}

function today(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

function messageFor(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback
}
</script>

<template>
  <main class="finance-page">
    <header class="page-header">
      <p class="eyebrow">Módulo financeiro</p>
      <h1>Receitas</h1>
      <p>Cadastre previsões avulsas ou por ciclo e registre os recebimentos efetivos.</p>
    </header>

    <FinancialNavigation />

    <Card as="section" v-if="!vault.isUnlocked.value" class="locked-panel" aria-labelledby="locked-heading">
      <h2 id="locked-heading">Cofre bloqueado</h2>
      <p>As informações financeiras ficam ocultas enquanto o cofre estiver bloqueado.</p>
      <NuxtLink to="/finances">Voltar ao resumo para desbloquear o cofre</NuxtLink>
    </Card>

    <template v-else>
      <Card as="section" class="cycle-panel" aria-label="Ciclo selecionado">
        <Button aria-label="Ciclo anterior" @click="moveCycle(-1)" variant="secondary">←</Button>
        <div>
          <p class="eyebrow">{{ cycle.estimated ? 'Estimativa' : 'Ciclo configurado' }}</p>
          <h2>{{ cycle.startDate }} — {{ cycle.endDate }}</h2>
        </div>
        <Button aria-label="Próximo ciclo" @click="moveCycle(1)" variant="secondary">→</Button>
      </Card>

      <Card as="section" class="panel">
        <h2>Nova previsão de receita</h2>
        <p v-if="!activeAccounts.length" class="hint">
          Cadastre uma conta ativa antes de prever receitas.
          <NuxtLink to="/finances/accounts">Gerenciar contas</NuxtLink>
        </p>
        <form class="form-grid" @submit.prevent="createForecast">
          <Label class="wide form-label">
            Descrição
            <Input v-model="forecastForm.description" maxlength="160" required />
          </Label>
          <Label class="form-label">
            Valor previsto (R$)
            <Input v-model="forecastForm.amount" type="text" inputmode="decimal" placeholder="0,00" required />
          </Label>
          <Label class="form-label">
            Frequência
            <NativeSelect v-model="forecastForm.frequency" class="w-full">
              <option value="once">Uma vez</option>
              <option value="per-cycle">Uma vez por ciclo</option>
            </NativeSelect>
          </Label>
          <Label class="form-label">
            Ciclo inicial
            <DateInput v-model="forecastForm.cycleStartDate" required />
          </Label>
          <Label class="form-label">
            Data esperada
            <DateInput v-model="forecastForm.expectedDate" required />
          </Label>
          <Label class="wide form-label">
            Conta de destino
            <NativeSelect v-model="forecastForm.accountId" required class="w-full">
              <option disabled value="">Selecione uma conta</option>
              <option v-for="account in activeAccounts" :key="account.id" :value="account.id">{{ account.name }}</option>
            </NativeSelect>
          </Label>
          <p v-if="formError" class="error wide" role="alert">{{ formError }}</p>
          <Button class="wide" :disabled="!activeAccounts.length">Criar previsão</Button>
        </form>
      </Card>

      <Card as="section" class="panel">
        <h2>Previsões deste ciclo</h2>
        <p v-if="!forecasts.length" class="hint">Ainda não há receitas previstas para este ciclo.</p>
        <ul v-else class="forecast-list">
          <li v-for="item in settlements" :key="item.forecast.id" class="forecast-item">
            <div class="forecast-summary">
              <div>
                <h3>{{ item.forecast.description }}</h3>
                <p>
                  {{ item.forecast.frequency === 'per-cycle' ? 'Por ciclo' : 'Avulsa' }}
                  <span v-if="item.forecast.expectedDate"> · Esperada em {{ item.forecast.expectedDate }}</span>
                </p>
              </div>
              <div class="amounts">
                <strong>Previsto {{ formatMoney(item.forecast.amount) }}</strong>
                <span>Recebido {{ formatMoney(item.received) }}</span>
                <span>Restante {{ formatMoney(item.remaining) }}</span>
              </div>
            </div>
            <form v-if="editingForecastId === item.forecast.id" class="form-grid edit-form" @submit.prevent="saveForecastEdit">
              <Label class="form-label">
                Descrição
                <Input v-model="editDescription" maxlength="160" required />
              </Label>
              <Label class="form-label">
                Valor previsto (R$)
                <Input v-model="editAmount" type="text" inputmode="decimal" placeholder="0,00" required />
              </Label>
              <div class="form-actions wide">
                <Button>Salvar alteração</Button>
                <Button type="button" @click="editingForecastId = null" variant="secondary">Cancelar</Button>
              </div>
            </form>
            <form
              v-if="settlementForecastId === item.forecast.id"
              class="form-grid settlement-form"
              @submit.prevent="recordReceipt"
            >
              <Label class="form-label">
                Valor recebido (R$)
                <Input v-model="settlementForm.amount" type="text" inputmode="decimal" placeholder="0,00" required />
              </Label>
              <Label class="form-label">
                Data efetiva
                <DateInput v-model="settlementForm.date" required />
              </Label>
              <Label class="form-label">
                Ciclo do recebimento
                <DateInput v-model="settlementForm.cycleStartDate" required />
              </Label>
              <Label class="form-label">
                Conta de destino
                <NativeSelect v-model="settlementForm.accountId" required class="w-full">
                  <option disabled value="">Selecione uma conta</option>
                  <option v-for="account in activeAccounts" :key="account.id" :value="account.id">{{ account.name }}</option>
                </NativeSelect>
              </Label>
              <p v-if="settlementError" class="error wide" role="alert">{{ settlementError }}</p>
              <div class="form-actions wide">
                <Button :disabled="!activeAccounts.length">Registrar recebimento</Button>
                <Button type="button" @click="settlementForecastId = ''" variant="secondary">Cancelar</Button>
              </div>
            </form>
            <Button
              v-else-if="!item.settled"
             
              :disabled="!activeAccounts.length"
              @click="startReceipt(item.forecast, item.remaining)"
             variant="secondary" class="action-button">
              Registrar recebimento
            </Button>
            <span v-else class="status paid">Recebida</span>
            <div class="item-actions">
              <Button
                v-if="editingForecastId !== item.forecast.id"
               
                type="button"
                @click="startEditing(item.forecast)"
               variant="secondary">
                Editar previsão
              </Button>
              <Button
               
                type="button"
                @click="financial.deactivateForecast(item.forecast.id)"
               variant="destructive">
                Encerrar previsão
              </Button>
            </div>
          </li>
        </ul>
        <p v-if="settlementError && !settlementForecastId" class="error" role="alert">{{ settlementError }}</p>
      </Card>
    </template>
  </main>
</template>

<style scoped>
.finance-page { width: min(var(--content-width), calc(100% - var(--space-8))); margin: 0 auto; padding: var(--space-10) 0 var(--space-16); color: var(--foreground); }
.page-header { margin-bottom: var(--space-6); }
.page-header h1 { margin: var(--space-1-5) 0; font-size: var(--font-size-display); }
.page-header p, .hint, .forecast-summary p { color: var(--muted-foreground); }
.eyebrow { color: var(--primary) !important; font-size: var(--font-size-xs); font-weight: 800; letter-spacing: var(--tracking-wide); text-transform: uppercase; }
.panel, .cycle-panel, .locked-panel { margin: var(--space-4) 0; padding: var(--space-5); border: 1px solid var(--border); border-radius: var(--space-4); background: var(--card); }
.panel h2, .locked-panel h2 { margin-top: 0; }
.cycle-panel { display: flex; align-items: center; justify-content: space-between; gap: var(--space-4); text-align: center; }
.cycle-panel h2 { margin: 0; font-size: var(--font-size-xl); }
.cycle-panel p { margin: 0 0 var(--space-1-5); }
.form-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-4); align-items: end; }
label { display: grid; gap: var(--space-2); font-weight: 650; }
input, select { width: 100%; min-height: 2.75rem; padding: var(--space-3); border: 1px solid var(--border); border-radius: var(--space-2); background: var(--control-background); color: var(--foreground); font: inherit; }
button { min-height: 2.75rem; padding: var(--space-3) var(--space-4); border: 0; border-radius: var(--space-2-5); background: var(--primary); color: var(--primary-foreground); font: inherit; font-weight: 700; cursor: pointer; }
button:disabled { cursor: not-allowed; opacity: 0.5; }
button:focus-visible, input:focus-visible, select:focus-visible, a:focus-visible { outline: 2px solid var(--primary); outline-offset: 2px; }
.secondary { background: var(--border); color: var(--foreground); }
.danger { background: var(--destructive-surface); color: var(--destructive-foreground); }
.wide { grid-column: 1 / -1; }
.error { color: var(--destructive); overflow-wrap: anywhere; }
.hint { font-size: var(--font-size-sm); line-height: 1.5; }
a { color: var(--primary); }
.forecast-list { display: grid; gap: 0.85rem; margin: 0; padding: 0; list-style: none; }
.forecast-item { display: grid; gap: var(--space-3-5); padding: var(--space-4); border: 1px solid var(--border); border-radius: var(--space-3-5); }
.forecast-summary { display: flex; justify-content: space-between; gap: var(--space-4); }
.forecast-summary h3 { margin: 0; }
.forecast-summary p { margin: var(--space-1-5) 0 0; }
.amounts { display: grid; justify-items: end; gap: var(--space-1); text-align: right; }
.amounts span { color: var(--muted-foreground); }
.settlement-form { padding-top: var(--space-3-5); border-top: 1px solid var(--border); }
.form-actions { display: flex; flex-wrap: wrap; gap: var(--space-2-5); }
.item-actions { display: flex; flex-wrap: wrap; gap: var(--space-2-5); }
.edit-form { padding-top: var(--space-3-5); border-top: 1px solid var(--border); }
.action-button { justify-self: start; }
.status { color: var(--primary); font-weight: 700; }
.locked-panel a { display: inline-block; }
@media (max-width: 650px) {
  .form-grid { grid-template-columns: 1fr; }
  .wide { grid-column: auto; }
  .forecast-summary { align-items: flex-start; flex-direction: column; }
  .amounts { justify-items: start; text-align: left; }
  .cycle-panel { gap: var(--space-2); }
}
</style>
