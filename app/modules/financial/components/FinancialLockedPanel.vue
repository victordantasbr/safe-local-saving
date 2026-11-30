<script setup lang="ts">
import { NuxtLink } from '#components'
import Card from '../../../components/ui/card/Card.vue'

withDefaults(defineProps<{
  description: string
  returnHref?: string
  returnLabel?: string
  errorMessage?: string | null
}>(), {
  returnHref: '/finances/settings',
  returnLabel: 'Acessar configurações do cofre',
  errorMessage: '',
})
</script>

<template>
  <Card as="section" class="financial-locked-panel" aria-labelledby="locked-heading">
    <h2 id="locked-heading">Cofre bloqueado</h2>
    <p>{{ description }}</p>
    <NuxtLink :to="returnHref">{{ returnLabel }}</NuxtLink>
    <p v-if="errorMessage" class="error" role="alert">{{ errorMessage }}</p>
  </Card>
</template>

<style scoped>
.financial-locked-panel {
  margin: var(--space-4) 0;
  padding: var(--space-5);
  border: 1px solid var(--border);
  border-radius: var(--space-4);
  background: var(--card);
}

.financial-locked-panel h2 { margin-top: 0; }
.financial-locked-panel a { display: inline-block; color: var(--primary); }
.error { color: var(--destructive); overflow-wrap: anywhere; }
</style>
