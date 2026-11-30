<script setup lang="ts">
import FinancialTabs from './FinancialTabs.vue'

const items = [
  { path: '/finances', label: 'Resumo' },
  { path: '/finances/cycles', label: 'Ciclos' },
  { path: '/finances/payables', label: 'A pagar' },
  { path: '/finances/income', label: 'Receitas' },
  { path: '/finances/expenses', label: 'Despesas' },
  { path: '/finances/accounts', label: 'Contas' },
  { path: '/finances/cards', label: 'Cartões' },
  { path: '/finances/operations', label: 'Operações' },
  { path: '/finances/import', label: 'Importar CSV' },
  { path: '/finances/settings', label: 'Configurações' },
]
</script>

<template>
  <FinancialTabs :items="items" label="Navegação financeira" />
</template>
