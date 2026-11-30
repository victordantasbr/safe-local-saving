<script setup lang="ts">
import { InfoIcon } from '@lucide/vue'
import FinancialNavigation from '../../components/financial/FinancialNavigation.vue'
import { cycleForDate, getCycle, monthlyCycleLabel } from '../../modules/financial/domain/cycles'
import { cycleTotals, accountBalanceAt, accountBalanceProjectedAt, cardAvailableLimitRealizedAt, cardAvailableLimitProjectedAt } from '../../modules/financial/domain/ledger'
import { formatMoney } from '../../modules/financial/domain/money'
import { useFinancialStore } from '../../stores/financial'
import { useFinancialPersistence } from '../../stores/financialPersistence'

const financial = useFinancialStore()
const vault = useFinancialPersistence()
const cycleIndex = ref(cycleForDate(
  financial.settings.cycleStartDate,
  'monthly',
  new Date().toISOString().slice(0, 10),
).index)
const userLabel = ref('Meu cofre')
const cycle = computed(() => getCycle(financial.settings.cycleStartDate, 'monthly', cycleIndex.value))
const totals = computed(() => cycleTotals(financial.$state, cycle.value.startDate))
const accountBalances = computed(() => financial.accounts.map((account) => ({
  ...account,
  realized: accountBalanceAt(financial.$state, account.id, cycle.value.startDate),
  projected: accountBalanceProjectedAt(financial.$state, account.id, cycle.value.startDate),
})))
const cardBalances = computed(() => financial.cards.map((card) => ({
  ...card,
  realized: cardAvailableLimitRealizedAt(financial.$state, card.id, cycle.value.startDate),
  projected: cardAvailableLimitProjectedAt(financial.$state, card.id, cycle.value.startDate),
})))
const hasNegativeBalance = computed(() => accountBalances.value.some((account) => account.projected.startsWith('-')))

watch(() => financial.settings.cycleStartDate, () => {
  cycleIndex.value = cycleForDate(
    financial.settings.cycleStartDate,
    'monthly',
    new Date().toISOString().slice(0, 10),
  ).index
})

async function registerVault() {
  try {
    await vault.register(userLabel.value)
  } catch {
    // The persistence composable exposes the error in the status panel.
  }
}

async function unlockVault() {
  try {
    await vault.unlock()
  } catch {
    // The persistence composable exposes the error in the status panel.
  }
}
</script>

<template>
  <main class="finance-page">
    <header class="page-header">
      <p class="eyebrow">Módulo financeiro · armazenamento local cifrado</p>
      <h1>Resumo financeiro</h1>
      <p>Receitas, gastos e saldos por ciclo. Ciclos futuros são estimativas.</p>
    </header>

    <FinancialNavigation />

    <Card as="section" class="vault-panel" aria-live="polite">
      <div class="vault-status">
        <span class="status-dot" :class="{ active: vault.isUnlocked.value }" />
        <strong>{{ vault.isUnlocked.value ? 'Cofre desbloqueado' : 'Cofre bloqueado' }}</strong>
        <Button v-if="vault.isUnlocked.value" @click="vault.lock" variant="secondary">Bloquear</Button>
      </div>
      <p v-if="vault.errorMessage.value" class="error" role="alert">{{ vault.errorMessage.value }}</p>
      <p v-if="vault.hasPendingCommit.value" class="warning">Alterações financeiras aguardando gravação cifrada.</p>
      <p v-else-if="vault.lastSavedAt.value" class="saved-state">Cifrado e salvo às {{ new Date(vault.lastSavedAt.value).toLocaleTimeString() }}</p>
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

    <template v-if="vault.isUnlocked.value">
      <Card as="section" class="cycle-panel">
        <Button aria-label="Ciclo anterior" @click="cycleIndex--" variant="secondary">←</Button>
        <div>
          <p class="eyebrow">{{ cycle.estimated ? 'Estimativa' : 'Ciclo configurado' }}</p>
          <h2>{{ monthlyCycleLabel(cycle.startDate) }} <small>{{ cycle.startDate }} — {{ cycle.endDate }}</small></h2>
        </div>
        <Button aria-label="Próximo ciclo" @click="cycleIndex++" variant="secondary">→</Button>
      </Card>

      <section class="summary-grid" aria-label="Totais do ciclo">
        <Card as="article" class="summary-card">
          <span>Entradas do ciclo</span>
          <div class="expense-comparison">
            <div>
              <small>Previstas</small>
              <strong>{{ formatMoney(totals.expectedIncome) }}</strong>
            </div>
            <div>
              <small>Recebidas</small>
              <strong>{{ formatMoney(totals.received) }}</strong>
            </div>
          </div>
          <small class="summary-caption">
            <InfoIcon :size="14" aria-hidden="true" />
            <span>Inclui recebimentos registrados; transferências entre contas não são entradas.</span>
          </small>
        </Card>
        <Card as="article" class="summary-card">
          <span>Gastos do ciclo</span>
          <div class="expense-comparison">
            <div>
              <small>Previstos</small>
              <strong>{{ formatMoney(totals.expectedExpenses) }}</strong>
            </div>
            <div>
              <small>Realizados</small>
              <strong>{{ formatMoney(totals.realizedExpenses) }}</strong>
            </div>
          </div>
          <small class="summary-caption">
            <InfoIcon :size="14" aria-hidden="true" />
            <span>Inclui pagamentos e compras no cartão; pagar a fatura não conta novamente.</span>
          </small>
        </Card>
      </section>

      <Card as="section" v-if="hasNegativeBalance" class="risk-panel" role="status">
        <strong>Há saldo projetado negativo</strong>
        <p>Revise as contas e os gastos previstos deste ciclo.</p>
      </Card>

      <div class="balance-columns">
        <Card as="section" class="data-panel">
          <h2>Saldos por conta</h2>
          <p v-if="!accountBalances.length" class="hint">Cadastre uma conta e sincronize o saldo observado.</p>
          <ul v-else>
            <li v-for="account in accountBalances" :key="account.id">
              <span>{{ account.name }}<small v-if="!account.active"> · desativada</small></span>
              <strong :class="{ negative: account.projected.startsWith('-') }">
                Realizado {{ formatMoney(account.realized) }} · Projetado {{ formatMoney(account.projected) }}
              </strong>
            </li>
          </ul>
          <NuxtLink to="/finances/accounts">Gerenciar contas</NuxtLink>
        </Card>
        <Card as="section" class="data-panel">
          <h2>Limite disponível por cartão</h2>
          <p v-if="!cardBalances.length" class="hint">Cadastre um cartão para acompanhar compras e faturas.</p>
          <ul v-else>
            <li v-for="card in cardBalances" :key="card.id">
              <span>{{ card.name }}<small v-if="!card.active"> · desativado</small></span>
              <strong>
                Realizado {{ formatMoney(card.realized) }} · Projetado {{ formatMoney(card.projected) }}
              </strong>
            </li>
          </ul>
          <NuxtLink to="/finances/cards">Gerenciar cartões</NuxtLink>
        </Card>
      </div>

      <p v-if="cycle.estimated" class="hint estimate-note">Os valores exibidos para este ciclo são estimativas.</p>
    </template>
  </main>
</template>

<style scoped>
.finance-page {
  width: min(var(--content-width), calc(100% - var(--space-8)));
  margin: 0 auto;
  padding: var(--space-10) 0 var(--space-16);
  color: var(--foreground);
}

.page-header { margin-bottom: var(--space-6); }
.page-header h1 { margin: var(--space-1-5) 0; font-size: var(--font-size-display); }
.page-header p, .hint, .summary-card small { color: var(--muted-foreground); }
.eyebrow { color: var(--primary) !important; font-size: var(--font-size-xs); font-weight: 800; letter-spacing: var(--tracking-wide); text-transform: uppercase; }
.vault-panel, .cycle-panel, .summary-card, .data-panel, .risk-panel {
  border: 1px solid var(--border);
  border-radius: var(--space-4);
  background: var(--card);
}
.vault-panel { margin: var(--space-3) 0 1.25rem; padding: var(--space-5); }
.vault-status { display: flex; align-items: center; gap: var(--space-2); }
.vault-status button { margin-left: auto; }
.status-dot { width: var(--space-3); height: var(--space-3); border-radius: 50%; background: var(--destructive); }
.status-dot.active { background: var(--primary); }
.vault-form { display: flex; align-items: end; gap: var(--space-3); margin-top: var(--space-4); }
.vault-form label { display: grid; flex: 1; gap: var(--space-2); }
input { width: 100%; padding: var(--space-3); border: 1px solid var(--border); border-radius: var(--space-2); background: var(--control-background); color: var(--foreground); font: inherit; }
button { padding: var(--space-3) var(--space-4); border: 0; border-radius: var(--space-2-5); background: var(--primary); color: var(--primary-foreground); font: inherit; font-weight: 700; cursor: pointer; }
button:disabled { cursor: not-allowed; opacity: 0.5; }
.secondary { background: var(--border); color: var(--foreground); }
.hint { font-size: var(--font-size-sm); line-height: 1.5; }
.error { color: var(--destructive); overflow-wrap: anywhere; }
.warning { color: var(--warning); }
.saved-state { color: var(--success); font-size: var(--font-size-sm); }
.cycle-panel { display: flex; align-items: center; justify-content: space-between; gap: var(--space-4); padding: var(--space-3-5) var(--space-4); text-align: center; }
.cycle-panel h2 { margin: 0; font-size: var(--font-size-xl); }
.cycle-panel p { margin: 0 0 var(--space-1-5); }
.summary-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-4); margin: var(--space-4) 0; }
.summary-card { display: grid; gap: var(--space-2); padding: var(--space-5); }
.summary-card strong { font-size: var(--font-size-2xl); }
.expense-comparison { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-3); }
.expense-comparison > div { display: grid; gap: var(--space-1); }
.summary-caption { display: flex; align-items: flex-start; gap: var(--space-1-5); font-size: var(--font-size-sm); line-height: 1.5; }
.summary-caption svg { flex: none; margin-top: 2px; }
.balance-columns { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-4); }
.data-panel { padding: var(--space-5); }
.data-panel h2 { margin-top: 0; }
.data-panel ul { display: grid; gap: var(--space-3); padding: 0; list-style: none; }
.data-panel li { display: flex; justify-content: space-between; gap: var(--space-4); padding-bottom: var(--space-2); border-bottom: 1px solid var(--border); }
.data-panel li small { color: var(--muted-foreground); }
.data-panel a { color: var(--primary); }
.negative { color: var(--destructive); }
.risk-panel { margin: var(--space-4) 0; padding: var(--space-4); border-color: var(--warning); background: var(--risk-surface); }
.risk-panel p { margin-bottom: 0; }
.estimate-note { text-align: center; }
@media (max-width: 650px) {
  .summary-grid, .balance-columns { grid-template-columns: 1fr; }
  .vault-form { align-items: stretch; flex-direction: column; }
  .cycle-panel { gap: var(--space-2); }
}
</style>
