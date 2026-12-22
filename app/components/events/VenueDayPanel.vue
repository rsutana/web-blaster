<script setup lang="ts">
import type { Row } from '~/types/api'

/**
 * Several bookings at one venue on one day: the host event owns the trucks and the gear,
 * linked events keep their own client, crew, sign-offs and money.
 */
const props = defineProps<{ event: Row }>()
const emit = defineEmits<{ changed: [] }>()

const api = useApi()
const { notify, fail } = useNotify()
const { can } = useAuthUser()

const candidates = ref<Row[]>([])
const pickOpen = ref(false)
const picked = ref<number | null>(null)
const busy = ref(false)

const isOpen = computed(() => !['completed', 'cancelled'].includes(props.event.status))
const editable = computed(() => can('events', 'edit') && isOpen.value)
const linked = computed<Row[]>(() => props.event.linked_events ?? [])
const canLinkHere = computed(() => editable.value && !props.event.is_linked && linked.value.length === 0)
const isVisible = computed(() => props.event.is_linked || linked.value.length > 0 || (canLinkHere.value && candidates.value.length > 0))

async function loadCandidates() {
  if (!canLinkHere.value) {
    candidates.value = []
    return
  }
  try {
    candidates.value = (await api.get<{ data: Row[] }>(`/events/${props.event.id}/host-candidates`)).data
  } catch {
    candidates.value = []
  }
}
onMounted(loadCandidates)
watch(() => props.event, loadCandidates)

function openPicker() {
  picked.value = candidates.value[0]?.id ?? null
  pickOpen.value = true
}

async function setHost(hostId: number | null) {
  busy.value = true
  try {
    await api.put(`/events/${props.event.id}/host`, { host_event_id: hostId })
    pickOpen.value = false
    const host = candidates.value.find(c => c.id === hostId)
    notify(hostId === null ? `Unlinked from Event ${props.event.host?.code}. Plan this event's own trucks and gear.` : `Linked to Event ${host?.code}. This event now uses its trucks and gear.`)
    emit('changed')
  } catch (e) {
    fail(e)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section
    v-if="isVisible"
    aria-labelledby="venue-day-h"
    class="card flex flex-col"
  >
    <div class="card-head">
      <div>
        <h2
          id="venue-day-h"
          class="h-section m-0"
        >
          Shared venue day
        </h2>
        <p class="mt-0.5 mb-0 text-sm text-[#565B66]">
          Bookings at the same venue share one truck run and one set of gear. Each keeps its own client, crew, sign-offs and pay.
        </p>
      </div>
      <button
        v-if="canLinkHere"
        type="button"
        class="btn btn-secondary btn-sm"
        aria-haspopup="dialog"
        @click="openPicker"
      >
        <UIcon
          name="i-lucide-link"
          class="size-4"
        />Share trucks &amp; gear
      </button>
    </div>

    <div
      v-if="event.is_linked && event.host"
      class="flex flex-wrap items-center gap-3 px-5 py-4"
    >
      <UIcon
        name="i-lucide-link"
        class="size-5 flex-none text-[#2F5596]"
        aria-hidden="true"
      />
      <p class="m-0 flex-[1_1_320px] text-[15px]">
        Uses the trucks and gear of host <NuxtLink
          :to="`/events/${event.host.id}`"
          class="font-bold"
        >Event {{ event.host.code }} · {{ event.host.name }}</NuxtLink><template v-if="event.host.call_label">
          (call {{ event.host.call_label }})
        </template>. Plan trips and check gear back in on that event.
      </p>
      <button
        v-if="editable"
        type="button"
        class="btn btn-red-text btn-sm"
        :disabled="busy"
        @click="setHost(null)"
      >
        Unlink
      </button>
    </div>

    <template v-else-if="linked.length">
      <p class="m-0 px-5 pt-4 text-[15px]">
        <b>This event is the host.</b> Its trucks and gear also serve:
      </p>
      <ul class="m-0 flex list-none flex-col gap-2 px-5 py-3">
        <li
          v-for="l in linked"
          :key="l.id"
          class="flex flex-wrap items-center gap-2 rounded-md border border-[#DADDE3] px-3 py-2 text-sm"
        >
          <NuxtLink
            :to="`/events/${l.id}`"
            class="font-bold"
          >Event {{ l.code }} · {{ l.name }}</NuxtLink>
          <span
            v-if="l.client"
            class="text-[#565B66]"
          >· {{ l.client }}</span>
          <span
            v-if="l.call_label"
            class="text-[#565B66]"
          >· call {{ l.call_label }}<template v-if="l.egress_label">, egress {{ l.egress_label }}</template></span>
          <UiBadge
            class="ml-auto"
            :tone="EVENT_STATUS[l.display_status]?.tone ?? TONES.grey"
            :label="EVENT_STATUS[l.display_status]?.label ?? l.display_status"
          />
        </li>
      </ul>
      <p class="m-0 border-t border-[#DADDE3] px-5 py-3 text-[13px] text-[#565B66]">
        Close these events before closing this one, then bring the gear back on this event's return trip.
      </p>
    </template>

    <p
      v-else
      class="m-0 px-5 py-4 text-[15px]"
    >
      {{ plural(candidates.length, 'other event') }} at {{ event.venue_name }} on these dates. Link this event to one of them if the same truck and gear cover both.
    </p>

    <UiDialog
      v-model:open="pickOpen"
      title="Share trucks & gear"
      subtitle="Pick the host event. It keeps the trips and gear; this event uses them."
      icon="i-lucide-link"
    >
      <fieldset class="m-0 flex flex-col gap-2 border-0 p-0">
        <legend class="sr-only">
          Host event
        </legend>
        <label
          v-for="c in candidates"
          :key="c.id"
          class="flex cursor-pointer items-start gap-3 rounded-md border px-3 py-2.5 text-sm"
          :class="picked === c.id ? 'border-[#2F5596] bg-[#E6ECF6]' : 'border-[#DADDE3]'"
        >
          <input
            v-model="picked"
            type="radio"
            name="host-event"
            :value="c.id"
            class="mt-1"
          >
          <span>
            <b>Event {{ c.code }} · {{ c.name }}</b>
            <span class="block text-[#565B66]">{{ [c.client?.name, c.short_dates, c.call_label ? `call ${c.call_label}` : null].filter(Boolean).join(' · ') }}</span>
          </span>
        </label>
      </fieldset>
      <template #footer>
        <button
          type="button"
          class="btn btn-secondary"
          @click="pickOpen = false"
        >
          Cancel
        </button>
        <button
          type="button"
          class="btn btn-primary"
          :disabled="busy || picked === null"
          @click="setHost(picked)"
        >
          Link to this event
        </button>
      </template>
    </UiDialog>
  </section>
</template>
