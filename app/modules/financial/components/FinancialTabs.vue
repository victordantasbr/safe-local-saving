<script setup lang="ts">
import type { Component } from 'vue'
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import Button from '../../../components/ui/button/Button.vue'

defineProps<{
  items: Array<{ path: string; label: string; icon?: Component }>
  label: string
}>()

const route = useRoute()
const navigation = ref<HTMLElement | null>(null)
const canScrollLeft = ref(false)
const canScrollRight = ref(false)

function updateScrollIndicators() {
  const container = navigation.value
  if (!container) return

  canScrollLeft.value = container.scrollLeft > 1
  canScrollRight.value = container.scrollLeft + container.clientWidth < container.scrollWidth - 1
}

function revealActiveTab() {
  const container = navigation.value
  const tabs = container?.querySelectorAll<HTMLAnchorElement>('a')
  const activeTab = container?.querySelector<HTMLAnchorElement>('a.active')
  if (!container || !activeTab) return

  const containerBounds = container.getBoundingClientRect()
  const tabBounds = activeTab.getBoundingClientRect()
  const edgePadding = 8
  const activeIndex = Array.from(tabs ?? []).indexOf(activeTab)
  const hasNextTab = activeIndex >= 0 && activeIndex < (tabs?.length ?? 0) - 1
  const rightPadding = hasNextTab ? 48 : edgePadding

  if (tabBounds.left < containerBounds.left + edgePadding) {
    const offset = tabBounds.left - containerBounds.left - edgePadding
    container.scrollTo({ left: container.scrollLeft + offset, behavior: 'smooth' })
  } else if (tabBounds.right > containerBounds.right - rightPadding) {
    const offset = tabBounds.right - containerBounds.right + rightPadding
    container.scrollTo({ left: container.scrollLeft + offset, behavior: 'smooth' })
  }
}

function refreshNavigation() {
  revealActiveTab()
  updateScrollIndicators()
}

onMounted(() => {
  window.addEventListener('resize', refreshNavigation)
  void nextTick(refreshNavigation)
})

watch(() => route.fullPath, () => {
  void nextTick(refreshNavigation)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', refreshNavigation)
})
</script>

<template>
  <div class="financial-tabs-shell">
    <nav
      ref="navigation"
      class="financial-tabs"
      :aria-label="label"
      @scroll.passive="updateScrollIndicators"
    >
      <Button v-for="item in items" :key="item.path" as-child variant="ghost" size="sm">
        <NuxtLink :to="item.path" exact-active-class="active">
          <component :is="item.icon" v-if="item.icon" :size="14" aria-hidden="true" />
          {{ item.label }}
        </NuxtLink>
      </Button>
    </nav>
    <span v-if="canScrollLeft" class="scroll-indicator left" aria-hidden="true">←</span>
    <span v-if="canScrollRight" class="scroll-indicator right" aria-hidden="true">→</span>
  </div>
</template>

<style scoped>
.financial-tabs-shell { position: relative; }

.financial-tabs {
  display: flex;
  gap: var(--space-2);
  overflow-x: auto;
  padding: var(--space-2) var(--space-2) var(--space-4) 0;
  padding-right: var(--space-2);
  scrollbar-width: none;
}

.financial-tabs::-webkit-scrollbar { display: none; }

.scroll-indicator {
  position: absolute;
  top: var(--space-2);
  bottom: var(--space-4);
  z-index: 1;
  display: grid;
  width: 2rem;
  place-items: center;
  color: var(--foreground);
  font-size: var(--font-size-lg);
  font-weight: 800;
  pointer-events: none;
}

.scroll-indicator.left {
  left: 0;
  background: linear-gradient(90deg, var(--background) 45%, transparent);
}

.scroll-indicator.right {
  right: 0;
  background: linear-gradient(270deg, var(--background) 45%, transparent);
}

.financial-tabs :deep(a) {
  flex: 0 0 auto;
  padding: var(--space-2-5) var(--space-3-5);
  border: 1px solid var(--border);
  border-radius: 999px;
  color: var(--muted-foreground);
  text-decoration: none;
}

.financial-tabs :deep(a.active) {
  border-color: var(--primary);
  background: var(--accent);
  color: var(--accent-foreground);
}

.financial-tabs :deep(a:focus-visible) {
  outline: 2px solid var(--primary);
  outline-offset: 2px;
}
</style>
