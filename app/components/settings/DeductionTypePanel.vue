<script setup lang="ts">
import type { Row } from '~/types/api'

const emit = defineEmits<{ saved: [type: Row] }>()
const open = defineModel<boolean>('open', { required: true })
const api = useApi()
const { fail } = useNotify()

const label = ref('')
const icon = ref(DEFAULT_DEDUCTION_ICON)
const errors = ref<Record<string, string>>({})
const busy = ref(false)

watch(open, (v) => {
  if (v) {
    label.value = ''
    icon.value = DEFAULT_DEDUCTION_ICON
    errors.value = {}
  }
}, { immediate: true })

async function save() {
  errors.value = {}
  if (!label.value.trim()) {
    errors.value = { label: 'Enter the deduction type name.' }
    return
  }
  busy.value = true
  try {
    const res = await api.post<{ data: Row }>('/deduction-types', { label: label.value.trim(), icon: icon.value })
    open.value = false
    emit('saved', res.data)
  } catch (e) {
    errors.value = fieldErrors(e)
    if (!Object.keys(errors.value).length) {
      fail(e)
    }
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <UiSlidePanel
    v-model:open="open"
    title="Add deduction type"
    subtitle="It is added to the end of the list and shown in the deduction form."
  >
    <UiField
      label="Name *"
      :error="errors.label"
    >
      <input
        v-model="label"
        type="text"
        maxlength="60"
        class="ctl"
        :class="{ 'ctl-error': errors.label }"
        placeholder="e.g. Lost ID"
        @keydown.enter.prevent="save"
      >
    </UiField>
    <div class="field-label">
      <span>Icon</span>
      <SettingsIconPicker
        v-model="icon"
        name="new-deduction-type-icon"
      />
      <span
        v-if="errors.icon"
        role="alert"
        class="err"
      >{{ errors.icon }}</span>
      <span
        v-else
        class="help"
      >Shown beside the name when you add a deduction.</span>
    </div>
    <template #footer>
      <button
        type="button"
        class="btn btn-secondary"
        @click="open = false"
      >
        Cancel
      </button>
      <button
        type="button"
        class="btn btn-primary"
        :disabled="busy"
        @click="save"
      >
        Save deduction type
      </button>
    </template>
  </UiSlidePanel>
</template>
