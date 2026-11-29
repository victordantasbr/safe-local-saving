<script setup lang="ts">
import DateInput from '../../components/financial/DateInput.vue'
import FinancialNavigation from '../../components/financial/FinancialNavigation.vue'
import { cycleForDate } from '../../modules/financial/domain/cycles'
import { formatMoney, moneyFromDecimal } from '../../modules/financial/domain/money'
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
const currentCycle = computed(() => cycleForDate(
  financial.settings.cycleStartDate,
  financial.settings.periodicity,
  todayLocal(),
))
const accounts = computed(() => financial.accounts.map((account) => ({
  ...account,
  balance: financial.accountBalance(account.id, currentCycle.value.startDate),
})))
const syncCycleStartDate = computed(() => cycleForDate(
  financial.settings.cycleStartDate,
  financial.settings.periodicity,
  observationDate.value,
).startDate)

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
    <header class="page-header">
      <p class="eyebrow">Módulo financeiro · armazenamento local cifrado</p>
      <h1>Contas</h1>
      <p>Cadastre contas, atualize seus saldos observados e mantenha o histórico ao desativá-las.</p>
    </header>

    <FinancialNavigation />

    <Card as="section" v-if="!vault.isUnlocked.value" class="locked-panel">
      <h2>Cofre bloqueado</h2>
      <p>Desbloqueie o cofre para acessar e gerenciar suas contas.</p>
      <NuxtLink to="/finances">Voltar ao resumo para desbloquear</NuxtLink>
      <p v-if="vault.errorMessage.value" class="error" role="alert">{{ vault.errorMessage.value }}</p>
    </Card>

    <template v-else>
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
              <Input v-model="openingBalance" type="text" inputmode="decimal" placeholder="0,00" required />
            </Label>
            <p class="hint">Este valor será registrado como saldo inicial da conta.</p>
            <Button type="submit">Criar conta</Button>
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
              <Input v-model="observedBalance" type="text" inputmode="decimal" placeholder="0,00" required />
            </Label>
            <Label class="form-label">
              Data da observação
              <DateInput v-model="observationDate" required />
            </Label>
            <p class="hint">A diferença para o saldo projetado será registrada como ajuste, sem apagar operações.</p>
            <Button type="submit" :disabled="!financial.accounts.some((account) => account.active)">Sincronizar saldo</Button>
          </form>
        </Card>
      </div>

      <Card as="section" class="panel account-panel">
        <h2>Contas cadastradas</h2>
        <p v-if="accounts.length === 0" class="hint">Nenhuma conta cadastrada.</p>
        <ul v-else class="account-list">
          <li v-for="account in accounts" :key="account.id" class="account-item">
            <div class="account-details">
              <form v-if="editingAccountId === account.id" class="edit-form" @submit.prevent="saveEdit(account.id)">
                <Label :for="`account-name-${account.id}`" class="form-label">Nome da conta</Label>
                <Input :id="`account-name-${account.id}`" v-model="editingName" maxlength="120" required />
                <Button type="submit">Salvar nome</Button>
                <Button type="button" @click="editingAccountId = null" variant="secondary">Cancelar</Button>
              </form>
              <template v-else>
                <h3>{{ account.name }} <small v-if="!account.active">(desativada)</small></h3>
                <p>Saldo no ciclo atual: <strong>{{ formatMoney(account.balance) }}</strong></p>
              </template>
            </div>
            <div v-if="editingAccountId !== account.id" class="actions">
              <Button type="button" :aria-label="`Editar ${account.name}`" @click="beginEdit(account.id, account.name)" variant="secondary">
                Editar
              </Button>
              <Button
                v-if="account.active"
                type="button"
               
                :aria-label="`Desativar ${account.name}`"
                @click="deactivateAccount(account.id)"
               variant="destructive">
                Desativar
              </Button>
            </div>
          </li>
        </ul>
      </Card>
    </template>
  </main>
</template>

<style scoped>
.finance-page { width: min(var(--content-width), calc(100% - var(--space-8))); margin: 0 auto; padding: var(--space-10) 0 var(--space-16); color: var(--foreground); }
.page-header { margin-bottom: var(--space-6); }
.page-header h1 { margin: var(--space-1-5) 0; font-size: var(--font-size-display); }
.page-header p, .hint { color: var(--muted-foreground); line-height: 1.5; }
.eyebrow { color: var(--primary) !important; font-size: var(--font-size-xs); font-weight: 800; letter-spacing: var(--tracking-wide); text-transform: uppercase; }
.content-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-4); }
.panel, .locked-panel { margin-top: var(--space-4); padding: var(--space-5); border: 1px solid var(--border); border-radius: var(--space-4); background: var(--card); }
.panel h2, .locked-panel h2 { margin-top: 0; }
.form-grid { display: grid; gap: var(--space-4); }
label { display: grid; gap: var(--space-2); font-weight: 600; }
input, select { width: 100%; padding: var(--space-3); border: 1px solid var(--border); border-radius: var(--space-2); background: var(--control-background); color: var(--foreground); font: inherit; }
button { padding: var(--space-3) var(--space-4); border: 0; border-radius: var(--space-2-5); background: var(--primary); color: var(--primary-foreground); font: inherit; font-weight: 700; cursor: pointer; }
button:disabled { cursor: not-allowed; opacity: 0.5; }
.secondary { background: var(--border); color: var(--foreground); }
.danger { background: var(--destructive-surface); color: var(--destructive-foreground); }
.hint { margin: 0; font-size: var(--font-size-sm); }
.error { color: var(--destructive); overflow-wrap: anywhere; }
.locked-panel a { color: var(--primary); }
.account-panel { margin-top: var(--space-4); }
.account-list { display: grid; gap: var(--space-3-5); margin: 0; padding: 0; list-style: none; }
.account-item { display: flex; align-items: center; justify-content: space-between; gap: var(--space-4); padding: var(--space-4) 0; border-top: 1px solid var(--border); }
.account-details { min-width: 0; }
.account-details h3, .account-details p { margin: 0.2rem 0; }
.account-details small { color: var(--muted-foreground); font-weight: 400; }
.account-details strong { overflow-wrap: anywhere; }
.actions, .edit-form { display: flex; align-items: center; flex-wrap: wrap; gap: var(--space-2); }
.edit-form label { flex-basis: 100%; }
.edit-form input { min-width: 12rem; }
button:focus-visible, input:focus-visible, select:focus-visible, a:focus-visible { outline: 2px solid var(--primary); outline-offset: 2px; }
@media (max-width: 700px) {
  .content-grid { grid-template-columns: 1fr; }
  .account-item { align-items: flex-start; flex-direction: column; }
  .actions { width: 100%; }
}
</style>
