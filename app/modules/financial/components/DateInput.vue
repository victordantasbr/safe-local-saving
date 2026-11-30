<script setup lang="ts">
import { ref, useAttrs, watch } from 'vue'
import Input from '../../../components/ui/input/Input.vue'
import { formatPtBrDate, parsePtBrDate } from '../domain/ptBrDate'

defineOptions({ inheritAttrs: false })

const props = defineProps<{ modelValue: string }>()
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()
const attrs = useAttrs()
const displayValue = ref(formatPtBrDate(props.modelValue))
const pickerValue = ref(props.modelValue)
const datePicker = ref<HTMLInputElement | null>(null)

watch(() => props.modelValue, (value) => {
  displayValue.value = formatPtBrDate(value)
  pickerValue.value = value
})

let pickerOpening = false

function openDatePicker(event: Event) {
  if (pickerOpening) return

  const picker = datePicker.value
  if (!picker) return

  pickerOpening = true
  window.setTimeout(() => {
    pickerOpening = false
  }, 0)

  try {
    if (typeof picker.showPicker === 'function') {
      picker.showPicker()
    } else {
      picker.click()
    }
  } catch (error) {
    pickerOpening = false
    if (event.type === 'focus' && error instanceof DOMException && error.name === 'NotAllowedError') {
      return
    }

    throw error
  }
}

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

function updateFromPicker(event: Event) {
  const input = event.target
  if (!(input instanceof HTMLInputElement)) return

  pickerValue.value = input.value
  displayValue.value = formatPtBrDate(input.value)
  emit('update:modelValue', input.value)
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
    v-bind="attrs"
    :model-value="displayValue"
    type="text"
    inputmode="numeric"
    autocomplete="off"
    maxlength="10"
    placeholder="DD/MM/AAAA"
    @update:model-value="updateValue"
    @input="validateInput"
    @focus="openDatePicker"
    @click="openDatePicker"
  />
  <input
    ref="datePicker"
    v-model="pickerValue"
    class="date-picker"
    type="date"
    tabindex="-1"
    aria-hidden="true"
    @change="updateFromPicker"
  >
</template>

<style scoped>
.date-picker {
  position: fixed;
  width: 1px;
  height: 1px;
  opacity: 0;
  pointer-events: none;
}
</style>
