<script setup lang="ts">
import type { Row } from '~/types/api'

const props = defineProps<{ event: Row }>()
const emit = defineEmits<{ cancelled: [event: Row, impact: Row] }>()
const open = defineModel<boolean>('open', { required: true })
const api = useApi()
const { fail } = useNotify()

const impact = ref<Row | null>(null)
const reason = ref('')
const note = ref('')
const tried = ref(false)
const busy = ref(false)
const loading = ref(false)

/** One row per thing the cancellation touches. Rows without text yet show a placeholder while the impact loads. */
const effects = computed(() => [
  { icon: 'i-lucide-speaker', label: 'Equipment', text: impact.value?.eq_line },
  { icon: 'i-lucide-users', label: 'Crew', text: impact.value?.crew_line },
  { icon: 'i-lucide-wallet', label: 'Payroll', text: impact.value?.pay_line },
  { icon: 'i-lucide-calendar-x', label: 'Event', text: 'Moves to Cancelled. Its history stays and you can undo right after.' }
].filter(e => e.text || loading.value))

watch(open, async (v) => {
  if (!v) {
    return
  }
  reason.value = ''
  note.value = ''
  tried.value = false
  impact.value = null
  loading.value = true
  try {
    impact.value = (await api.get<{ data: Row }>(`/events/${props.event.id}/cancellation`)).data
  } catch (e) {
    fail(e)
  } finally {
    loading.value = false
  }
}, { immediate: true })

async function confirm() {
  tried.value = true
  if (!reason.value) {
    return
  }
  busy.value = true
  try {
    const res = await api.post<{ data: Row }>(`/events/${props.event.id}/cancellation`, { reason: reason.value, note: note.value || null })
    open.value = false
    emit('cancelled', res.data, impact.value ?? {})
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
    icon="i-lucide-zap"
    :title="`Cancel ${event.label}?`"
    :subtitle="`${event.dates_label} · ${event.venue_name}`"
  >
    <section class="flex flex-col gap-2">
      <h3 class="m-0 text-xs font-bold tracking-[.06em] text-[#565B66] uppercase">
        What happens
      </h3>
      <ul
        class="m-0 flex list-none flex-col divide-y divide-[#EEF0F2] p-0"
        :aria-busy="loading"
      >
        <li
          v-for="e in effects"
          :key="e.label"
          class="flex items-start gap-3 py-2.5"
        >
          <UIcon
            :name="e.icon"
            class="size-5 flex-none text-[#3B3F47]"
          />
          <div class="min-w-0 flex-1">
            <div class="text-[15px] leading-tight font-bold">
              {{ e.label }}
            </div>
            <span
              v-if="!e.text"
              class="skel mt-1.5 block h-3.5 w-4/5"
            />
            <div
              v-else
              class="mt-0.5 text-sm text-[#3B3F47]"
            >
              {{ e.text }}
            </div>
          </div>
        </li>
      </ul>
    </section>
    <UiField
      label="Reason *"
      :error="tried && !reason ? 'Choose a reason to cancel this event.' : ''"
    >
      <select
        v-model="reason"
        class="ctl"
        :class="{ 'ctl-error': tried && !reason }"
      >
        <option value="">
          Choose a reason
        </option>
        <option value="client">
          Client cancelled
        </option>
        <option value="weather">
          Weather
        </option>
        <option value="venue">
          Venue issue
        </option>
        <option value="moved">
          Moved to another date (new event)
        </option>
        <option value="other">
          Other
        </option>
      </select>
    </UiField>
    <UiField
      label="Note"
      optional
    >
      <textarea
        v-model="note"
        rows="2"
        class="ctl"
        placeholder="e.g. Client will rebook for December"
      />
    </UiField>
    <template #footer>
      <button
        type="button"
        class="btn btn-secondary"
        @click="open = false"
      >
        Keep event
      </button>
      <button
        type="button"
        class="btn btn-danger"
        :disabled="busy"
        @click="confirm"
      >
        Cancel event
      </button>
    </template>
  </UiDialog>
</template>
