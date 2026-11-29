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
const cardName = ref('')
const editingCardId = ref<string | null>(null)
const editingName = ref('')
const syncCardId = ref('')
const observedObligation = ref('')
const observationDate = ref(todayLocal())
const purchaseDescription = ref('')
const purchaseAmount = ref('')
const purchaseDate = ref(todayLocal())
const purchaseCycleStartDate = ref('')
const purchaseCardId = ref('')
const installmentCount = ref(1)
const paidInstallments = ref(0)
const invoiceCardId = ref('')
const invoiceAccountId = ref('')
const invoiceAmount = ref('')
const invoiceDate = ref(todayLocal())
const invoiceCycleStartDate = ref('')
const actionMessage = ref('')
const currentCycle = computed(() => cycleForDate(
  financial.settings.cycleStartDate,
  financial.settings.periodicity,
  todayLocal(),
))
const cards = computed(() => financial.cards.map((card) => ({
  ...card,
  obligation: financial.cardObligation(card.id, currentCycle.value.startDate),
})))
const activeCards = computed(() => financial.cards.filter((card) => card.active))
const activeAccounts = computed(() => financial.accounts.filter((account) => account.active))
const invoiceObligation = computed(() => invoiceCardId.value
  ? financial.cardObligation(invoiceCardId.value, invoiceCycleStartDate.value || currentCycle.value.startDate)
  : null)
const syncCycleStartDate = computed(() => cycleForDate(
  financial.settings.cycleStartDate,
  financial.settings.periodicity,
  observationDate.value,
).startDate)

function createCard() {
  errorMessage.value = ''
  try {
    financial.addCard({ name: cardName.value })
    cardName.value = ''
  } catch (error) {
    errorMessage.value = messageFor(error, 'Não foi possível criar o cartão.')
  }
}

function beginEdit(cardId: string, name: string) {
  editingCardId.value = cardId
  editingName.value = name
  errorMessage.value = ''
}

function saveEdit(cardId: string) {
  errorMessage.value = ''
  try {
    financial.updateCard(cardId, editingName.value)
    editingCardId.value = null
    editingName.value = ''
  } catch (error) {
    errorMessage.value = messageFor(error, 'Não foi possível atualizar o cartão.')
  }
}

function deactivateCard(cardId: string) {
  errorMessage.value = ''
  try {
    financial.deactivateCard(cardId)
    if (syncCardId.value === cardId) syncCardId.value = ''
  } catch (error) {
    errorMessage.value = messageFor(error, 'Não foi possível desativar o cartão.')
  }
}

function synchronizeCard() {
  errorMessage.value = ''
  try {
    if (!syncCardId.value) throw new Error('Selecione um cartão ativo.')
    financial.synchronizeCard({
      cardId: syncCardId.value,
      observedBalance: moneyFromDecimal(observedObligation.value),
      date: observationDate.value,
      cycleStartDate: syncCycleStartDate.value,
    })
    observedObligation.value = ''
  } catch (error) {
    errorMessage.value = messageFor(error, 'Não foi possível sincronizar a obrigação.')
  }
}

function createPurchase() {
  errorMessage.value = ''
  actionMessage.value = ''
  try {
    financial.addCardPurchase({
      description: purchaseDescription.value,
      amount: moneyFromDecimal(purchaseAmount.value),
      date: purchaseDate.value,
      cycleStartDate: purchaseCycleStartDate.value || currentCycle.value.startDate,
      cardId: purchaseCardId.value,
      installments: installmentCount.value,
      paidInstallments: paidInstallments.value,
    })
    actionMessage.value = 'Compra registrada.'
    purchaseDescription.value = ''
    purchaseAmount.value = ''
    paidInstallments.value = 0
    installmentCount.value = 1
  } catch (error) {
    errorMessage.value = messageFor(error, 'Não foi possível registrar a compra.')
  }
}

function payInvoice() {
  errorMessage.value = ''
  actionMessage.value = ''
  try {
    if (!invoiceCardId.value || !invoiceAccountId.value) throw new Error('Selecione uma conta e um cartão.')
    financial.payCardInvoice({
      description: 'Pagamento integral da fatura',
      amount: moneyFromDecimal(invoiceAmount.value),
      date: invoiceDate.value,
      cycleStartDate: invoiceCycleStartDate.value || currentCycle.value.startDate,
      accountId: invoiceAccountId.value,
      cardId: invoiceCardId.value,
    })
    actionMessage.value = 'Fatura paga integralmente.'
    invoiceAmount.value = ''
  } catch (error) {
    errorMessage.value = messageFor(error, 'Não foi possível pagar a fatura.')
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
      <h1>Cartões</h1>
      <p>Gerencie cartões e acompanhe as obrigações projetadas sem perder o histórico.</p>
    </header>

    <FinancialNavigation />

    <Card as="section" v-if="!vault.isUnlocked.value" class="locked-panel">
      <h2>Cofre bloqueado</h2>
      <p>Desbloqueie o cofre para acessar e gerenciar seus cartões.</p>
      <NuxtLink to="/finances">Voltar ao resumo para desbloquear</NuxtLink>
      <p v-if="vault.errorMessage.value" class="error" role="alert">{{ vault.errorMessage.value }}</p>
    </Card>

    <template v-else>
      <p v-if="errorMessage || vault.errorMessage.value" class="error" role="alert">
        {{ errorMessage || vault.errorMessage.value }}
      </p>
      <p v-if="actionMessage" class="success" role="status">{{ actionMessage }}</p>

      <div class="content-grid">
        <Card as="section" class="panel">
          <h2>Novo cartão</h2>
          <form class="form-grid" @submit.prevent="createCard">
            <Label class="form-label">
              Nome do cartão
              <Input v-model="cardName" autocomplete="off" maxlength="120" required />
            </Label>
            <Button type="submit">Criar cartão</Button>
          </form>
        </Card>

        <Card as="section" class="panel">
          <h2>Sincronizar obrigação observada</h2>
          <form class="form-grid" @submit.prevent="synchronizeCard">
            <Label class="form-label">
              Cartão ativo
              <NativeSelect v-model="syncCardId" required :disabled="!financial.cards.some((card) => card.active)" class="w-full">
                <option value="" disabled>Selecione um cartão</option>
                <option v-for="card in financial.cards.filter((item) => item.active)" :key="card.id" :value="card.id">
                  {{ card.name }}
                </option>
              </NativeSelect>
            </Label>
            <Label class="form-label">
              Obrigação observada (R$)
              <Input v-model="observedObligation" type="text" inputmode="decimal" placeholder="0,00" required />
            </Label>
            <Label class="form-label">
              Data da observação
              <DateInput v-model="observationDate" required />
            </Label>
            <p class="hint">A diferença para a obrigação projetada será registrada como ajuste, sem apagar operações.</p>
            <Button type="submit" :disabled="!financial.cards.some((card) => card.active)">Sincronizar obrigação</Button>
          </form>
        </Card>
      </div>

      <div class="content-grid">
        <Card as="section" class="panel">
          <h2>Nova compra no cartão</h2>
          <form class="form-grid" @submit.prevent="createPurchase">
            <Label class="form-label">
              Descrição
              <Input v-model="purchaseDescription" maxlength="160" required />
            </Label>
            <Label class="form-label">
              Valor total (R$)
              <Input v-model="purchaseAmount" type="text" inputmode="decimal" placeholder="0,00" required />
            </Label>
            <Label class="form-label">
              Cartão
              <NativeSelect v-model="purchaseCardId" required class="w-full">
                <option value="" disabled>Selecione um cartão</option>
                <option v-for="card in activeCards" :key="card.id" :value="card.id">{{ card.name }}</option>
              </NativeSelect>
            </Label>
            <Label class="form-label">
              Data efetiva
              <DateInput v-model="purchaseDate" required />
            </Label>
            <Label class="form-label">
              Ciclo da primeira parcela
              <DateInput v-model="purchaseCycleStartDate" />
            </Label>
            <Label class="form-label">
              Número de parcelas
              <Input v-model.number="installmentCount" type="number" min="1" step="1" required />
            </Label>
            <Label class="form-label">
              Parcelas já pagas
              <Input v-model.number="paidInstallments" type="number" min="0" :max="installmentCount" step="1" required />
            </Label>
            <p class="hint">Centavos restantes são distribuídos pelas parcelas sem alterar o valor total.</p>
            <Button type="submit" :disabled="!activeCards.length">Registrar compra</Button>
          </form>
        </Card>

        <Card as="section" class="panel">
          <h2>Pagar fatura integralmente</h2>
          <form class="form-grid" @submit.prevent="payInvoice">
            <Label class="form-label">
              Cartão
              <NativeSelect v-model="invoiceCardId" required class="w-full">
                <option value="" disabled>Selecione um cartão</option>
                <option v-for="card in activeCards" :key="card.id" :value="card.id">{{ card.name }}</option>
              </NativeSelect>
            </Label>
            <Label class="form-label">
              Conta pagadora
              <NativeSelect v-model="invoiceAccountId" required class="w-full">
                <option value="" disabled>Selecione uma conta</option>
                <option v-for="account in activeAccounts" :key="account.id" :value="account.id">{{ account.name }}</option>
              </NativeSelect>
            </Label>
            <Label class="form-label">
              Ciclo da fatura
              <DateInput v-model="invoiceCycleStartDate" />
            </Label>
            <p class="hint">Obrigação projetada: {{ invoiceObligation ? formatMoney(invoiceObligation) : 'Selecione um cartão' }}</p>
            <Label class="form-label">
              Valor integral pago (R$)
              <Input v-model="invoiceAmount" type="text" inputmode="decimal" placeholder="0,00" required />
            </Label>
            <Label class="form-label">
              Data efetiva
              <DateInput v-model="invoiceDate" required />
            </Label>
            <Button type="submit" :disabled="!activeCards.length || !activeAccounts.length">Pagar fatura</Button>
          </form>
        </Card>
      </div>

      <Card as="section" class="panel card-panel">
        <h2>Cartões cadastrados</h2>
        <p v-if="cards.length === 0" class="hint">Nenhum cartão cadastrado.</p>
        <ul v-else class="card-list">
          <li v-for="card in cards" :key="card.id" class="card-item">
            <div class="card-details">
              <form v-if="editingCardId === card.id" class="edit-form" @submit.prevent="saveEdit(card.id)">
                <Label :for="`card-name-${card.id}`" class="form-label">Nome do cartão</Label>
                <Input :id="`card-name-${card.id}`" v-model="editingName" maxlength="120" required />
                <Button type="submit">Salvar nome</Button>
                <Button type="button" @click="editingCardId = null" variant="secondary">Cancelar</Button>
              </form>
              <template v-else>
                <h3>{{ card.name }} <small v-if="!card.active">(desativado)</small></h3>
                <p>Obrigação no ciclo atual: <strong>{{ formatMoney(card.obligation) }}</strong></p>
                <p v-for="purchase in financial.purchases.filter((item) => item.cardId === card.id)" :key="purchase.id">
                  {{ purchase.description }} · {{ purchase.installments.length }} parcelas · {{ formatMoney(purchase.totalAmount) }}
                </p>
              </template>
            </div>
            <div v-if="editingCardId !== card.id" class="actions">
              <Button type="button" :aria-label="`Editar ${card.name}`" @click="beginEdit(card.id, card.name)" variant="secondary">
                Editar
              </Button>
              <Button
                v-if="card.active"
                type="button"
               
                :aria-label="`Desativar ${card.name}`"
                @click="deactivateCard(card.id)"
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
.success { color: var(--success); }
.locked-panel a { color: var(--primary); }
.card-panel { margin-top: var(--space-4); }
.card-list { display: grid; gap: var(--space-3-5); margin: 0; padding: 0; list-style: none; }
.card-item { display: flex; align-items: center; justify-content: space-between; gap: var(--space-4); padding: var(--space-4) 0; border-top: 1px solid var(--border); }
.card-details { min-width: 0; }
.card-details h3, .card-details p { margin: 0.2rem 0; }
.card-details small { color: var(--muted-foreground); font-weight: 400; }
.card-details strong { overflow-wrap: anywhere; }
.actions, .edit-form { display: flex; align-items: center; flex-wrap: wrap; gap: var(--space-2); }
.edit-form label { flex-basis: 100%; }
.edit-form input { min-width: 12rem; }
button:focus-visible, input:focus-visible, select:focus-visible, a:focus-visible { outline: 2px solid var(--primary); outline-offset: 2px; }
@media (max-width: 700px) {
  .content-grid { grid-template-columns: 1fr; }
  .card-item { align-items: flex-start; flex-direction: column; }
  .actions { width: 100%; }
}
</style>
