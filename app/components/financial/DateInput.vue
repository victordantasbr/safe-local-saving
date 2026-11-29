<script setup lang="ts">
import { ref, watch } from 'vue'
import Input from '../ui/input/Input.vue'
import { formatPtBrDate, parsePtBrDate } from '../../modules/financial/domain/ptBrDate'

const props = defineProps<{ modelValue: string }>()
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()
const displayValue = ref(formatPtBrDate(props.modelValue))

watch(() => props.modelValue, (value) => {
  displayValue.value = formatPtBrDate(value)
})

function updateValue(value: string | number) {
  displayValue.value = String(value)
  if (!displayValue.value) {
    emit('update:modelValue', '')
    return
  }

  try {
    emit('update:modelValue', parsePtBrDate(displayValue.value))
  } catch {
    // Keep incomplete or invalid input local until it forms a valid date.
  }
}

function validateInput(event: Event) {
  const input = event.target
  if (!(input instanceof HTMLInputElement)) return

  if (!input.value) {
    input.setCustomValidity('')
    return
  }

  try {
    parsePtBrDate(input.value)
    input.setCustomValidity('')
  } catch {
    input.setCustomValidity('Informe uma data válida no formato DD/MM/AAAA.')
  }
}
</script>

<template>
  <Input
    :model-value="displayValue"
    type="text"
    inputmode="numeric"
    autocomplete="off"
    maxlength="10"
    placeholder="DD/MM/AAAA"
    @update:model-value="updateValue"
    @input="validateInput"
  />
</template>
