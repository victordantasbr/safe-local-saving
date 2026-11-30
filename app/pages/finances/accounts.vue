<script setup lang="ts">
import { PlusIcon, RefreshCwIcon } from '@lucide/vue'
import CycleSelector from '../../modules/financial/components/CycleSelector.vue'
import DateInput from '../../modules/financial/components/DateInput.vue'
import FinancialLockedPanel from '../../modules/financial/components/FinancialLockedPanel.vue'
import FinancialNavigation from '../../modules/financial/components/FinancialNavigation.vue'
import FinancialResourceList from '../../modules/financial/components/FinancialResourceList.vue'
import MoneyInput from '../../modules/financial/components/MoneyInput.vue'
import { cycleForDate, getCycle, monthlyCycleLabel } from '../../modules/financial/domain/cycles'
import { formatMoney, moneyFromDecimal } from '../../modules/financial/domain/money'
import { formatPtBrDate } from '../../modules/financial/domain/ptBrDate'
import { useFinancialStore } from '../../stores/financial'
import { useFinancialPersistence } from '../../stores/financialPersistence'

const financial = useFinancialStore()
const vault = useFinancialPersistence()
const errorMessage = ref('')
const accountName = ref('')
const openingBalance = ref('0,00')
const editingAccountId = ref<string | null>(null)
const editingName = ref('')
const syncAccountId = ref('')
const observedBalance = ref('')
const observationDate = ref(todayLocal())
const cycleIndex = ref(cycleForDate(
  financial.settings.cycleStartDate,
  'monthly',
  todayLocal(),
).index)
const cycle = computed(() => getCycle(financial.settings.cycleStartDate, 'monthly', cycleIndex.value))
const accounts = computed(() => financial.accounts.map((account) => {
  const balance = financial.accountBalance(account.id, cycle.value.startDate)
  return {
    ...account,
    balance,
    inactiveLabel: 'desativada',
    details: [`Saldo no ciclo atual: ${formatMoney(balance)}`],
  }
}))
const syncCycleStartDate = computed(() => cycleForDate(
  financial.settings.cycleStartDate,
  'monthly',
  observationDate.value,
).startDate)

watch(() => financial.settings.cycleStartDate, () => {
  cycleIndex.value = cycleForDate(
    financial.settings.cycleStartDate,
    'monthly',
    todayLocal(),
  ).index
})

function moveCycle(direction: -1 | 1) {
  cycleIndex.value += direction
}

function createAccount() {
  errorMessage.value = ''
  try {
    financial.addAccount({ name: accountName.value, initialBalance: moneyFromDecimal(openingBalance.value) })
    accountName.value = ''
    openingBalance.value = '0,00'
  } catch (error) {
    errorMessage.value = messageFor(error, 'Não foi possível criar a conta.')
  }
}

function beginEdit(accountId: string, name: string) {
  editingAccountId.value = accountId
  editingName.value = name
  errorMessage.value = ''
}

function saveEdit(accountId: string) {
  errorMessage.value = ''
  try {
    financial.updateAccount(accountId, editingName.value)
    editingAccountId.value = null
    editingName.value = ''
  } catch (error) {
    errorMessage.value = messageFor(error, 'Não foi possível atualizar a conta.')
  }
}

function deactivateAccount(accountId: string) {
  errorMessage.value = ''
  try {
    financial.deactivateAccount(accountId)
    if (syncAccountId.value === accountId) syncAccountId.value = ''
  } catch (error) {
    errorMessage.value = messageFor(error, 'Não foi possível desativar a conta.')
  }
}

function synchronizeAccount() {
  errorMessage.value = ''
  try {
    if (!syncAccountId.value) throw new Error('Selecione uma conta ativa.')
    financial.synchronizeAccount({
      accountId: syncAccountId.value,
      observedBalance: moneyFromDecimal(observedBalance.value),
      date: observationDate.value,
      cycleStartDate: syncCycleStartDate.value,
    })
    observedBalance.value = ''
  } catch (error) {
    errorMessage.value = messageFor(error, 'Não foi possível sincronizar o saldo.')
  }
}

function todayLocal() {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function messageFor(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback
}
</script>

<template>
  <main class="finance-page">
    <PageHeader
      module-name="financeiro"
      title="Contas"
      description="Cadastre contas, atualize seus saldos observados e mantenha o histórico ao desativá-las."
    />

    <FinancialNavigation />

    <FinancialLockedPanel
      v-if="!vault.isUnlocked.value"
      description="Desbloqueie o cofre para acessar e gerenciar suas contas."
      return-label="Acessar configurações do cofre"
      :error-message="vault.errorMessage.value"
    />

    <template v-else>
      <CycleSelector
        :label="monthlyCycleLabel(cycle.startDate)"
        :date-range="`${formatPtBrDate(cycle.startDate)} — ${formatPtBrDate(cycle.endDate)}`"
        :estimated="cycle.estimated"
        @change="moveCycle"
      />

      <p v-if="errorMessage || vault.errorMessage.value" class="error" role="alert">
        {{ errorMessage || vault.errorMessage.value }}
      </p>

      <div class="content-grid">
        <Card as="section" class="panel">
          <h2>Nova conta</h2>
          <form class="form-grid" @submit.prevent="createAccount">
            <Label class="form-label">
              Nome da conta
              <Input v-model="accountName" autocomplete="off" maxlength="120" required />
            </Label>
            <Label class="form-label">
              Saldo observado de abertura (R$)
              <MoneyInput v-model="openingBalance" required />
            </Label>
            <p class="hint">Este valor será registrado como saldo inicial da conta.</p>
            <Button type="submit">
              <PlusIcon :size="16" aria-hidden="true" />
              Criar conta
            </Button>
          </form>
        </Card>

        <Card as="section" class="panel">
          <h2>Sincronizar saldo observado</h2>
          <form class="form-grid" @submit.prevent="synchronizeAccount">
            <Label class="form-label">
              Conta ativa
              <NativeSelect v-model="syncAccountId" required :disabled="!financial.accounts.some((account) => account.active)" class="w-full">
                <option value="" disabled>Selecione uma conta</option>
                <option v-for="account in financial.accounts.filter((item) => item.active)" :key="account.id" :value="account.id">
                  {{ account.name }}
                </option>
              </NativeSelect>
            </Label>
            <Label class="form-label">
              Saldo observado (R$)
              <MoneyInput v-model="observedBalance" required />
            </Label>
            <Label class="form-label">
              Data da observação
              <DateInput v-model="observationDate" required />
            </Label>
            <p class="hint">A diferença para o saldo projetado será registrada como ajuste, sem apagar operações.</p>
            <Button type="submit" :disabled="!financial.accounts.some((account) => account.active)">
              <RefreshCwIcon :size="16" aria-hidden="true" />
              Sincronizar saldo
            </Button>
          </form>
        </Card>
      </div>

      <Card as="section" class="panel account-panel">
        <FinancialResourceList
          title="Contas cadastradas"
          empty-message="Nenhuma conta cadastrada."
          :items="accounts"
          :editing-id="editingAccountId"
          show-actions
          @edit="beginEdit($event.id, $event.name)"
          @deactivate="deactivateAccount"
        >
          <template #editor="{ item }">
            <form class="edit-form" @submit.prevent="saveEdit(item.id)">
              <Label :for="`account-name-${item.id}`" class="form-label">Nome da conta</Label>
              <Input :id="`account-name-${item.id}`" v-model="editingName" maxlength="120" required />
              <Button type="submit">Salvar nome</Button>
              <Button type="button" @click="editingAccountId = null" variant="secondary">Cancelar</Button>
            </form>
          </template>
        </FinancialResourceList>
      </Card>
    </template>
  </main>
</template>

<style scoped>
.finance-page { width: min(var(--content-width), calc(100% - var(--space-8))); margin: 0 auto; padding: var(--space-10) 0 var(--space-16); color: var(--foreground); }
.hint { color: var(--muted-foreground); line-height: 1.5; }
.content-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-4); }
.panel { margin-top: var(--space-4); padding: var(--space-5); border: 1px solid var(--border); border-radius: var(--space-4); background: var(--card); }
.panel h2 { margin-top: 0; }
.form-grid { display: grid; gap: var(--space-4); }
label { display: grid; gap: var(--space-2); font-weight: 600; }
input, select { width: 100%; padding: var(--space-3); border: 1px solid var(--border); border-radius: var(--space-2); background: var(--control-background); color: var(--foreground); font: inherit; }
button { padding: var(--space-3) var(--space-4); border: 0; border-radius: var(--space-2-5); background: var(--primary); color: var(--primary-foreground); font: inherit; font-weight: 700; cursor: pointer; }
button:disabled { cursor: not-allowed; opacity: 0.5; }
.secondary { background: var(--border); color: var(--foreground); }
.danger { background: var(--destructive-surface); color: var(--destructive-foreground); }
.hint { margin: 0; font-size: var(--font-size-sm); }
.error { color: var(--destructive); overflow-wrap: anywhere; }
.account-panel { margin-top: var(--space-4); }
.edit-form { display: flex; align-items: center; flex-wrap: wrap; gap: var(--space-2); }
.edit-form label { flex-basis: 100%; }
.edit-form input { min-width: 12rem; }
button:focus-visible, input:focus-visible, select:focus-visible, a:focus-visible { outline: 2px solid var(--primary); outline-offset: 2px; }
@media (max-width: 700px) {
  .content-grid { grid-template-columns: 1fr; }
}
</style>
