<script setup lang="ts">
import type { Row } from '~/types/api'

const props = defineProps<{ booking: Row }>()
const emit = defineEmits<{ cancelled: [booking: Row] }>()
const open = defineModel<boolean>('open', { required: true })
const api = useApi()
const { fail } = useNotify()

const note = ref('')
const busy = ref(false)

watch(open, (v) => {
  if (v) {
    note.value = ''
  }
}, { immediate: true })

async function confirm() {
  busy.value = true
  try {
    const res = await api.post<{ data: Row }>(`/bookings/${props.booking.id}/cancellation`, { note: note.value.trim() || null })
    open.value = false
    emit('cancelled', res.data)
  } catch (e) {
    fail(e)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <UiDialog
    v-model:open="open"
    tone="red"
    icon="i-lucide-circle-x"
    :title="`Cancel ${booking.name}?`"
    :subtitle="`${booking.client.name} · ${booking.code} · ${booking.dates_label}`"
  >
    <ul class="m-0 flex flex-col gap-1.5 pl-[18px] text-[15px]">
      <li>The booking moves to <b>Cancelled</b>, recorded as cancelled by the client. This can't be undone.</li>
      <li>Its draft event is cancelled too, and the date is released.</li>
    </ul>
    <UiField
      label="Note"
      optional
    >
      <textarea
        v-model="note"
        rows="2"
        maxlength="255"
        class="ctl"
        placeholder="e.g. Client chose another supplier"
      />
    </UiField>
    <template #footer>
      <button
        type="button"
        class="btn btn-secondary"
        @click="open = false"
      >
        Keep booking
      </button>
      <button
        type="button"
        class="btn btn-danger"
        :disabled="busy"
        @click="confirm"
      >
        Cancel booking
      </button>
    </template>
  </UiDialog>
</template>
