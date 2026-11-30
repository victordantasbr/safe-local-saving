<script setup lang="ts">
import {
  ArrowLeftRightIcon,
  BarChart3Icon,
  CalendarRangeIcon,
  CreditCardIcon,
  LandmarkIcon,
  ReceiptTextIcon,
  SettingsIcon,
  TrendingDownIcon,
  TrendingUpIcon,
  UploadIcon,
} from '@lucide/vue'
import FinancialTabs from './FinancialTabs.vue'

const items = [
  { path: '/finances', label: 'Resumo', icon: BarChart3Icon },
  { path: '/finances/cycles', label: 'Ciclos', icon: CalendarRangeIcon },
  { path: '/finances/payables', label: 'A pagar', icon: ReceiptTextIcon },
  { path: '/finances/income', label: 'Receitas', icon: TrendingUpIcon },
  { path: '/finances/expenses', label: 'Despesas', icon: TrendingDownIcon },
  { path: '/finances/accounts', label: 'Contas', icon: LandmarkIcon },
  { path: '/finances/cards', label: 'Cartões', icon: CreditCardIcon },
  { path: '/finances/operations', label: 'Operações', icon: ArrowLeftRightIcon },
  { path: '/finances/import', label: 'Importar CSV', icon: UploadIcon },
  { path: '/finances/settings', label: 'Configurações', icon: SettingsIcon },
]
</script>

<template>
  <FinancialTabs :items="items" label="Navegação financeira" />
</template>
