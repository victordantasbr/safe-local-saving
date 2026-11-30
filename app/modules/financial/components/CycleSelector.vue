<script setup lang="ts">
import { ChevronLeftIcon, ChevronRightIcon } from '@lucide/vue'
import Card from '../../../components/ui/card/Card.vue'
import Button from '../../../components/ui/button/Button.vue'

defineProps<{
  label: string
  dateRange?: string
  estimated: boolean
}>()

const emit = defineEmits<{
  change: [direction: -1 | 1]
}>()
</script>

<template>
  <Card as="section" class="cycle-selector" aria-label="Ciclo selecionado">
    <Button aria-label="Ciclo anterior" variant="secondary" size="icon" @click="emit('change', -1)">
      <ChevronLeftIcon :size="16" aria-hidden="true" />
    </Button>
    <div>
      <p class="eyebrow">{{ estimated ? 'Futuro' : 'Ciclo' }}</p>
      <h2>
        {{ label }} <br/>
        <small v-if="dateRange">{{ dateRange }}</small>
      </h2>
    </div>
    <Button aria-label="Próximo ciclo" variant="secondary" size="icon" @click="emit('change', 1)">
      <ChevronRightIcon :size="16" aria-hidden="true" />
    </Button>
  </Card>
</template>

<style scoped>
.cycle-selector {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  padding: var(--space-3-5) var(--space-4);
  border: 1px solid var(--border);
  border-radius: var(--space-4);
  background: var(--card);
  text-align: center;
}

.cycle-selector h2 {
  margin: 0;
  font-size: var(--font-size-xl);
}

.cycle-selector p {
  margin: 0 0 var(--space-1-5);
}

.eyebrow {
  color: var(--primary);
  font-size: var(--font-size-xs);
  font-weight: 800;
  letter-spacing: var(--tracking-wide);
  text-transform: uppercase;
}

@media (max-width: 650px) {
  .cycle-selector { gap: var(--space-2); }
}
</style>
