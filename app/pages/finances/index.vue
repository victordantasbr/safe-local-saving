<script setup lang="ts">
import CycleSelector from '../../modules/financial/components/CycleSelector.vue'
import FinancialComparisonCard from '../../modules/financial/components/FinancialComparisonCard.vue'
import FinancialLockedPanel from '../../modules/financial/components/FinancialLockedPanel.vue'
import FinancialNavigation from '../../modules/financial/components/FinancialNavigation.vue'
import FinancialResourceList from '../../modules/financial/components/FinancialResourceList.vue'
import { cycleForDate, getCycle, monthlyCycleLabel } from '../../modules/financial/domain/cycles'
import { cycleTotals, accountBalanceAt, accountBalanceProjectedAt, cardAvailableLimitRealizedAt, cardAvailableLimitProjectedAt } from '../../modules/financial/domain/ledger'
import { formatMoney } from '../../modules/financial/domain/money'
import { formatPtBrDate } from '../../modules/financial/domain/ptBrDate'
import { useFinancialStore } from '../../stores/financial'
import { useFinancialPersistence } from '../../stores/financialPersistence'

const financial = useFinancialStore()
const vault = useFinancialPersistence()
const cycleIndex = ref(cycleForDate(
  financial.settings.cycleStartDate,
  'monthly',
  new Date().toISOString().slice(0, 10),
).index)
const cycle = computed(() => getCycle(financial.settings.cycleStartDate, 'monthly', cycleIndex.value))
const totals = computed(() => cycleTotals(financial.$state, cycle.value.startDate))
const accountBalances = computed(() => financial.accounts.map((account) => {
  const realized = accountBalanceAt(financial.$state, account.id, cycle.value.startDate)
  const projected = accountBalanceProjectedAt(financial.$state, account.id, cycle.value.startDate)
  return {
    ...account,
    realized,
    projected,
    inactiveLabel: 'desativada',
    negative: projected.startsWith('-'),
    details: [`Efetivo ${formatMoney(realized)} · Projetado ${formatMoney(projected)}`],
  }
}))
const cardBalances = computed(() => financial.cards.map((card) => {
  const realized = cardAvailableLimitRealizedAt(financial.$state, card.id, cycle.value.startDate)
  const projected = cardAvailableLimitProjectedAt(financial.$state, card.id, cycle.value.startDate)
  return {
    ...card,
    realized,
    projected,
    inactiveLabel: 'desativado',
    details: [`Efetivo ${formatMoney(realized)} · Projetado ${formatMoney(projected)}`],
  }
}))
const hasNegativeBalance = computed(() => accountBalances.value.some((account) => account.projected.startsWith('-')))

watch(() => financial.settings.cycleStartDate, () => {
  cycleIndex.value = cycleForDate(
    financial.settings.cycleStartDate,
    'monthly',
    new Date().toISOString().slice(0, 10),
  ).index
})

</script>

<template>
  <main class="finance-page">
    <PageHeader
      module-name="financeiro"
      title="Resumo financeiro"
      description="Receitas, gastos e saldos por ciclo. Ciclos futuros são estimativas."
    />

    <FinancialNavigation />

    <FinancialLockedPanel
      v-if="!vault.isUnlocked.value"
      description="Acesse as configurações para desbloquear o cofre e consultar seu resumo financeiro."
      return-label="Ir para configurações"
    />

    <template v-if="vault.isUnlocked.value">
      <CycleSelector
        :label="monthlyCycleLabel(cycle.startDate)"
        :date-range="`${formatPtBrDate(cycle.startDate)} — ${formatPtBrDate(cycle.endDate)}`"
        :estimated="cycle.estimated"
        @change="cycleIndex += $event"
      />

      <section class="summary-grid" aria-label="Totais do ciclo">
        <FinancialComparisonCard
          title="Entradas do ciclo"
          :expected="formatMoney(totals.expectedIncome)"
          :effective="formatMoney(totals.received)"
          description="Inclui recebimentos registrados; transferências entre contas não são entradas."
        />
        <FinancialComparisonCard
          title="Gastos do ciclo"
          :expected="formatMoney(totals.expectedExpenses)"
          :effective="formatMoney(totals.realizedExpenses)"
          description="Inclui pagamentos e compras no cartão; pagar a fatura não conta novamente."
        />
      </section>

      <Card as="section" v-if="hasNegativeBalance" class="risk-panel" role="status">
        <strong>Há saldo projetado negativo</strong>
        <p>Revise as contas e os gastos previstos deste ciclo.</p>
      </Card>

      <div class="balance-columns">
        <Card as="section" class="data-panel">
          <FinancialResourceList
            title="Saldos por conta"
            empty-message="Cadastre uma conta e sincronize o saldo observado."
            :items="accountBalances"
            manage-href="/finances/accounts"
            manage-label="Gerenciar contas"
          />
        </Card>
        <Card as="section" class="data-panel">
          <FinancialResourceList
            title="Limite disponível por cartão"
            empty-message="Cadastre um cartão para acompanhar compras e faturas."
            :items="cardBalances"
            manage-href="/finances/cards"
            manage-label="Gerenciar cartões"
          />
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

.hint { color: var(--muted-foreground); }
.data-panel, .risk-panel {
  border: 1px solid var(--border);
  border-radius: var(--space-4);
  background: var(--card);
}
.hint { font-size: var(--font-size-sm); line-height: 1.5; }
.summary-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-4); margin: var(--space-4) 0; }
.balance-columns { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-4); }
.data-panel { padding: var(--space-5); }
.risk-panel { margin: var(--space-4) 0; padding: var(--space-4); border-color: var(--warning); background: var(--risk-surface); }
.risk-panel p { margin-bottom: 0; }
.estimate-note { text-align: center; }
@media (max-width: 650px) {
  .summary-grid, .balance-columns { grid-template-columns: 1fr; }
}
</style>
