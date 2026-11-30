<script setup lang="ts">
import { nextTick } from 'vue'
import Input from '../../../components/ui/input/Input.vue'
import { formatMoneyInput } from '../domain/money'

const props = withDefaults(defineProps<{
  modelValue: string
  placeholder?: string
}>(), {
  placeholder: '0,00',
})

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

function updateValue(event: Event) {
  const input = event.target
  if (!(input instanceof HTMLInputElement)) return

  const value = formatMoneyInput(input.value)
  input.value = value
  emit('update:modelValue', value)
  void nextTick(() => input.setSelectionRange(value.length, value.length))
}
</script>

<template>
  <Input
    :model-value="props.modelValue"
    type="text"
    inputmode="decimal"
    autocomplete="off"
    :placeholder="props.placeholder"
    @input="updateValue"
  />
</template>
