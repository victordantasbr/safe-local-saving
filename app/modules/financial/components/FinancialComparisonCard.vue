<script setup lang="ts">
import { InfoIcon } from '@lucide/vue'
import Card from '../../../components/ui/card/Card.vue'

defineProps<{
  title: string
  expected: string
  effective: string
  description: string
}>()
</script>

<template>
  <Card as="article" class="comparison-card">
    <span>{{ title }}</span>
    <div class="comparison-values">
      <div>
        <small>Previsto</small>
        <strong>{{ expected }}</strong>
      </div>
      <div>
        <small>Efetivado</small>
        <strong>{{ effective }}</strong>
      </div>
    </div>
    <small class="comparison-caption">
      <InfoIcon :size="14" aria-hidden="true" />
      <span>{{ description }}</span>
    </small>
  </Card>
</template>

<style scoped>
.comparison-card {
  display: grid;
  gap: var(--space-2);
  padding: var(--space-5);
  border: 1px solid var(--border);
  border-radius: var(--space-4);
  background: var(--card);
}

.comparison-card strong { font-size: var(--font-size-2xl); }
.comparison-card small { color: var(--muted-foreground); }
.comparison-values { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-3); }
.comparison-values > div { display: grid; gap: var(--space-1); }
.comparison-caption { display: flex; align-items: flex-start; gap: var(--space-1-5); font-size: var(--font-size-sm); line-height: 1.5; }
.comparison-caption svg { flex: none; margin-top: 2px; }
</style>
