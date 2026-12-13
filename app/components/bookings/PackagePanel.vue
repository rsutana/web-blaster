<script setup lang="ts">
import type { Row } from '~/types/api'

/** Adds a package with its price and contents. */
defineProps<{ card: Row }>()
const emit = defineEmits<{ saved: [pkg: Row] }>()
const open = defineModel<boolean>('open', { required: true })
const api = useApi()
const { fail } = useNotify()

const blank = () => ({ name: '', price_per_day: '', items: [] as Row[] })
const form = reactive(blank())
const errors = ref<Record<string, string>>({})
const busy = ref(false)
const itemsError = computed(() => Object.entries(errors.value).find(([key]) => key.startsWith('items'))?.[1])

watch(open, (v) => {
  if (v) {
    Object.assign(form, blank())
    errors.value = {}
  }
})

async function save() {
  busy.value = true
  errors.value = {}
  try {
    const res = await api.post<{ data: Row }>('/packages', { name: form.name.trim(), price_per_day: form.price_per_day, items: packageItemsPayload(form.items) })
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
    title="Add package"
    subtitle="A set of gear, trucks and crew sold at one price per day."
  >
    <UiField
      label="Package name *"
      :error="errors.name"
    >
      <input
        v-model="form.name"
        type="text"
        maxlength="255"
        class="ctl"
        :class="{ 'ctl-error': errors.name }"
        placeholder="e.g. Wedding Classic"
      >
    </UiField>
    <UiField
      label="Price per day *"
      :error="errors.price_per_day"
    >
      <UiMoneyInput
        v-model="form.price_per_day"
        size="lg"
        placeholder="25,000"
        :error="!!errors.price_per_day"
      />
    </UiField>
    <UiFormSection title="What's included">
      <BookingsPackageContents
        v-model="form.items"
        :card="card"
        :name="form.name || 'New package'"
      />
      <p
        v-if="itemsError"
        role="alert"
        class="err m-0"
      >
        {{ itemsError }}
      </p>
    </UiFormSection>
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
        :disabled="busy || !form.name.trim() || form.price_per_day === ''"
        @click="save"
      >
        Add package
      </button>
    </template>
  </UiSlidePanel>
</template>
