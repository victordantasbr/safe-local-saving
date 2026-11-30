<script setup lang="ts">
import { toast } from 'vue-sonner'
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
const purchaseCancelOpen = ref(false)
const purchaseCancelId = ref('')
const purchaseCancelReason = ref('')
const creditOpen = ref(false)
const creditPurchaseId = ref('')
const creditAmount = ref('')
const creditDate = ref(todayLocal())
const creditCycle = ref('')
const creditError = ref('')
const cycleIndex = ref(cycleForDate(
  financial.settings.cycleStartDate,
  'monthly',
  todayLocal(),
).index)
const cycle = computed(() => getCycle(financial.settings.cycleStartDate, 'monthly', cycleIndex.value))
const cards = computed(() => financial.cards.map((card) => {
  const obligation = financial.cardObligation(card.id, cycle.value.startDate)
  return {
    ...card,
    obligation,
    inactiveLabel: 'desativado',
    details: [
      `Total projetado no cartão: ${formatMoney(obligation)}`,
      ...financial.purchases
        .filter((purchase) => purchase.cardId === card.id)
        .map((purchase) => `${purchase.description} · ${purchase.installments.length} parcelas · ${formatMoney(purchase.totalAmount)}`),
    ],
  }
}))
const activeCards = computed(() => financial.cards.filter((card) => card.active))
const activeAccounts = computed(() => financial.accounts.filter((account) => account.active))
const invoiceObligation = computed(() => invoiceCardId.value
  ? financial.cardObligation(invoiceCardId.value, invoiceCycleStartDate.value || cycle.value.startDate)
  : null)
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
    errorMessage.value = messageFor(error, 'Não foi possível sincronizar o limite disponível.')
  }
}

function createPurchase() {
  errorMessage.value = ''
  try {
    financial.addCardPurchase({
      description: purchaseDescription.value,
      amount: moneyFromDecimal(purchaseAmount.value),
      date: purchaseDate.value,
      cycleStartDate: purchaseCycleStartDate.value || cycle.value.startDate,
      cardId: purchaseCardId.value,
      installments: installmentCount.value,
      paidInstallments: paidInstallments.value,
    })
    toast.success('Compra registrada.')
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
  try {
    if (!invoiceCardId.value || !invoiceAccountId.value) throw new Error('Selecione uma conta e um cartão.')
    financial.payCardInvoice({
      description: 'Pagamento integral da fatura',
      amount: moneyFromDecimal(invoiceAmount.value),
      date: invoiceDate.value,
      cycleStartDate: invoiceCycleStartDate.value || cycle.value.startDate,
      accountId: invoiceAccountId.value,
      cardId: invoiceCardId.value,
    })
    toast.success('Fatura paga integralmente.')
    invoiceAmount.value = ''
  } catch (error) {
    errorMessage.value = messageFor(error, 'Não foi possível pagar a fatura.')
  }
}

function openPurchaseCancellation(purchaseId: string) {
  purchaseCancelId.value = purchaseId
  purchaseCancelReason.value = ''
  purchaseCancelOpen.value = true
  errorMessage.value = ''
}

function confirmPurchaseCancellation() {
  try {
    financial.cancelPurchase(purchaseCancelId.value, purchaseCancelReason.value)
    toast.success('Compra cancelada.')
    purchaseCancelOpen.value = false
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : 'Não foi possível cancelar a compra.'
  }
}

function openCredit(purchaseId: string) {
  const purchase = financial.purchases.find((item) => item.id === purchaseId)
  if (!purchase) return
  creditPurchaseId.value = purchaseId
  creditAmount.value = ''
  creditDate.value = todayLocal()
  creditCycle.value = cycle.value.startDate
  creditError.value = ''
  creditOpen.value = true
}

function confirmCredit() {
  const purchase = financial.purchases.find((item) => item.id === creditPurchaseId.value)
  if (!purchase) return
  creditError.value = ''
  try {
    financial.registerCardCredit({
      description: `Estorno: ${purchase.description}`,
      amount: moneyFromDecimal(creditAmount.value),
      date: creditDate.value,
      cycleStartDate: creditCycle.value,
      cardId: purchase.cardId,
      purchaseId: purchase.id,
    })
    toast.success('Estorno registrado.')
    creditOpen.value = false
  } catch (error) {
    creditError.value = error instanceof Error ? error.message : 'Não foi possível registrar o estorno.'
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
      title="Cartões"
      description="Gerencie cartões e acompanhe compras, faturas e limites disponíveis."
    />

    <FinancialNavigation />

    <FinancialLockedPanel
      v-if="!vault.isUnlocked.value"
      description="Desbloqueie o cofre para acessar e gerenciar seus cartões."
      return-label="Acessar configurações do cofre"
      :error-message="vault.errorMessage.value"
    />

    <template v-else>
      <p v-if="errorMessage || vault.errorMessage.value" class="error" role="alert">
        {{ errorMessage || vault.errorMessage.value }}
      </p>
      <CycleSelector
        :label="monthlyCycleLabel(cycle.startDate)"
        :date-range="`${formatPtBrDate(cycle.startDate)} — ${formatPtBrDate(cycle.endDate)}`"
        :estimated="cycle.estimated"
        @change="moveCycle"
      />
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
          <h2>Sincronizar limite disponível observado</h2>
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
              Limite disponível observado (R$)
              <MoneyInput v-model="observedObligation" required />
            </Label>
            <Label class="form-label">
              Data da observação
              <DateInput v-model="observationDate" required />
            </Label>
            <p class="hint">A diferença para o limite projetado será registrada como ajuste, sem apagar operações.</p>
            <Button type="submit" :disabled="!financial.cards.some((card) => card.active)">Sincronizar limite</Button>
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
              <MoneyInput v-model="purchaseAmount" required />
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
            <p class="hint">Total projetado da fatura: {{ invoiceObligation ? formatMoney(invoiceObligation) : 'Selecione um cartão' }}</p>
            <Label class="form-label">
              Valor integral pago (R$)
              <MoneyInput v-model="invoiceAmount" required />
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
        <h2>Compras parceladas</h2>
        <p v-if="!financial.purchases.length" class="hint">Nenhuma compra parcelada registrada.</p>
        <ul v-else class="purchase-list">
          <li v-for="purchase in financial.purchases" :key="purchase.id" class="purchase-item">
            <div>
              <strong>{{ purchase.description }}</strong>
              <p>{{ formatMoney(purchase.totalAmount) }} · {{ purchase.installments.length }} parcelas · {{ purchase.status === 'cancelled' ? 'Cancelada' : 'Ativa' }}</p>
              <p v-if="purchase.status === 'cancelled'" class="hint">
                Motivo: {{ purchase.cancellationReason || 'Não informado' }}
              </p>
            </div>
            <div v-if="purchase.status !== 'cancelled'" class="purchase-actions">
              <Button type="button" variant="outline" @click="openCredit(purchase.id)">Registrar estorno/crédito</Button>
              <Button type="button" variant="destructive" @click="openPurchaseCancellation(purchase.id)">Cancelar compra</Button>
            </div>
          </li>
        </ul>
      </Card>

      <Card as="section" class="panel card-panel">
        <FinancialResourceList
          title="Cartões cadastrados"
          empty-message="Nenhum cartão cadastrado."
          :items="cards"
          :editing-id="editingCardId"
          show-actions
          @edit="beginEdit($event.id, $event.name)"
          @deactivate="deactivateCard"
        >
          <template #editor="{ item }">
            <form class="edit-form" @submit.prevent="saveEdit(item.id)">
              <Label :for="`card-name-${item.id}`" class="form-label">Nome do cartão</Label>
              <Input :id="`card-name-${item.id}`" v-model="editingName" maxlength="120" required />
              <Button type="submit">Salvar nome</Button>
              <Button type="button" @click="editingCardId = null" variant="secondary">Cancelar</Button>
            </form>
          </template>
        </FinancialResourceList>
      </Card>
    </template>

    <AlertDialog v-model:open="purchaseCancelOpen">
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Cancelar compra parcelada</AlertDialogTitle>
          <AlertDialogDescription>
            A compra será mantida no histórico como cancelada e suas parcelas futuras deixarão de compor o limite e as faturas.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <Label class="form-label">Motivo (opcional)<Input v-model="purchaseCancelReason" maxlength="240" /></Label>
        <p v-if="errorMessage" class="error" role="alert">{{ errorMessage }}</p>
        <AlertDialogFooter>
          <AlertDialogCancel as-child><Button type="button" variant="secondary">Voltar</Button></AlertDialogCancel>
          <AlertDialogAction as-child><Button type="button" variant="destructive" @click="confirmPurchaseCancellation">Confirmar cancelamento</Button></AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>

    <Dialog v-model:open="creditOpen">
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Registrar estorno/crédito</DialogTitle>
          <DialogDescription>A compra original permanece ativa e o crédito será aplicado ao ciclo informado.</DialogDescription>
        </DialogHeader>
        <div class="form-grid">
          <Label class="form-label">Valor devolvido (R$)<MoneyInput v-model="creditAmount" required /></Label>
          <Label class="form-label">Data efetiva<DateInput v-model="creditDate" required /></Label>
          <Label class="form-label">Ciclo do crédito<DateInput v-model="creditCycle" required /></Label>
        </div>
        <p v-if="creditError" class="error" role="alert">{{ creditError }}</p>
        <DialogFooter>
          <DialogClose as-child><Button type="button" variant="secondary">Cancelar</Button></DialogClose>
          <Button type="button" @click="confirmCredit">Registrar estorno</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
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
.success { color: var(--success); }
.card-panel { margin-top: var(--space-4); }
.edit-form { display: flex; align-items: center; flex-wrap: wrap; gap: var(--space-2); }
.edit-form label { flex-basis: 100%; }
.edit-form input { min-width: 12rem; }
button:focus-visible, input:focus-visible, select:focus-visible, a:focus-visible { outline: 2px solid var(--primary); outline-offset: 2px; }
@media (max-width: 700px) {
  .content-grid { grid-template-columns: 1fr; }
}
</style>
