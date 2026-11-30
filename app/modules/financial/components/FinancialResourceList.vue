<script setup lang="ts">
import { PencilIcon, Trash2Icon } from '@lucide/vue'
import { NuxtLink } from '#components'
import Button from '../../../components/ui/button/Button.vue'

type ResourceItem = {
  id: string
  name: string
  active: boolean
  details: string[]
  inactiveLabel?: string
  negative?: boolean
}

withDefaults(defineProps<{
  title: string
  emptyMessage: string
  items: ResourceItem[]
  manageHref?: string
  manageLabel?: string
  editingId?: string | null
  showActions?: boolean
}>(), {
  manageHref: undefined,
  manageLabel: undefined,
  editingId: null,
  showActions: false,
})

const emit = defineEmits<{
  edit: [item: ResourceItem]
  deactivate: [id: string]
}>()

defineSlots<{
  editor(props: { item: ResourceItem }): unknown
}>()
</script>

<template>
  <div class="resource-list">
    <h2>{{ title }}</h2>
    <p v-if="items.length === 0" class="empty-message">{{ emptyMessage }}</p>
    <ul v-else>
      <li v-for="item in items" :key="item.id">
        <slot v-if="editingId === item.id" name="editor" :item="item" />
        <template v-else>
          <div class="resource-details">
            <h3>
              {{ item.name }}
              <small v-if="!item.active">· {{ item.inactiveLabel ?? 'desativado' }}</small>
            </h3>
            <p v-for="detail in item.details" :key="detail" :class="{ negative: item.negative }">{{ detail }}</p>
          </div>
          <div v-if="showActions" class="resource-actions">
            <Button
              type="button"
              variant="secondary"
              :aria-label="`Editar ${item.name}`"
              @click="emit('edit', item)"
            >
              <PencilIcon :size="14" aria-hidden="true" />
              Editar
            </Button>
            <Button
              v-if="item.active"
              type="button"
              variant="destructive"
              :aria-label="`Desativar ${item.name}`"
              @click="emit('deactivate', item.id)"
            >
              <Trash2Icon :size="14" aria-hidden="true" />
              Desativar
            </Button>
          </div>
        </template>
      </li>
    </ul>
    <NuxtLink v-if="manageHref && manageLabel" :to="manageHref">{{ manageLabel }}</NuxtLink>
  </div>
</template>

<style scoped>
.resource-list h2 { margin-top: 0; }
.resource-list .empty-message { color: var(--muted-foreground); }
.resource-list ul { display: grid; gap: var(--space-3); padding: 0; list-style: none; }
.resource-list li { display: flex; justify-content: space-between; gap: var(--space-4); padding-bottom: var(--space-2); border-bottom: 1px solid var(--border); }
.resource-details { min-width: 0; }
.resource-details h3, .resource-details p { margin: 0.2rem 0; }
.resource-details small { color: var(--muted-foreground); font-weight: 400; }
.resource-details p.negative { color: var(--destructive); }
.resource-actions { display: flex; flex-wrap: wrap; gap: var(--space-2); }
.resource-list > a { color: var(--primary); }
@media (max-width: 700px) {
  .resource-list li { align-items: flex-start; flex-direction: column; }
  .resource-actions { width: 100%; }
}
</style>
