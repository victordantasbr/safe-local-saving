<script setup lang="ts">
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
  <nav class="finance-nav" aria-label="Navegação financeira">
    <Button v-for="item in items" :key="item.path" as-child variant="ghost" size="sm">
      <NuxtLink :to="item.path" exact-active-class="active">
        {{ item.label }}
      </NuxtLink>
    </Button>
  </nav>
</template>

<style scoped>
.finance-nav {
  display: flex;
  gap: var(--space-2);
  overflow-x: auto;
  padding: var(--space-2) 0 var(--space-4);
  scrollbar-width: thin;
}

.finance-nav :deep(a) {
  flex: 0 0 auto;
  padding: var(--space-2-5) var(--space-3-5);
  border: 1px solid var(--border);
  border-radius: 999px;
  color: var(--muted-foreground);
  text-decoration: none;
}

.finance-nav :deep(a.active) {
  border-color: var(--primary);
  background: var(--accent);
  color: var(--accent-foreground);
}

.finance-nav :deep(a:focus-visible) {
  outline: 2px solid var(--primary);
  outline-offset: 2px;
}
</style>
