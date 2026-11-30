<script setup lang="ts">
defineProps<{
  moduleName?: string
  eyebrow?: string
  title: string
  description?: string
  variant?: 'page' | 'hero'
}>()

defineSlots<{
  supplement?(): unknown
}>()
</script>

<template>
  <header class="page-header" :class="`page-header--${variant ?? 'page'}`">
    <p v-if="eyebrow" class="eyebrow">{{ eyebrow }}</p>
    <p v-else class="eyebrow">Módulo {{ moduleName }}</p>
    <h1>{{ title }}</h1>
    <p v-if="description" class="page-description">{{ description }}</p>
    <slot name="supplement" />
  </header>
</template>

<style scoped>
.page-header { margin-bottom: var(--space-6); }
.page-header h1 { margin: var(--space-1-5) 0; font-size: var(--font-size-display); }
.eyebrow { color: var(--primary); font-size: var(--font-size-xs); font-weight: 800; letter-spacing: var(--tracking-wide); text-transform: uppercase; }
.page-description { color: var(--muted-foreground); }
.page-header--hero { margin-bottom: var(--space-8); }
.page-header--hero h1 { margin: var(--space-2) 0; font-size: var(--font-size-hero); letter-spacing: -0.05em; }
.page-header--hero .eyebrow { letter-spacing: var(--tracking-wider); }
.page-header--hero .page-description { line-height: var(--line-height-relaxed); }
</style>
