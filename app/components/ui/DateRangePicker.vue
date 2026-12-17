<script setup lang="ts">
import { getLocalTimeZone, parseDate, today, type DateValue } from '@internationalized/date'

type Range = { start: DateValue | undefined, end: DateValue | undefined }

const start = defineModel<string>('start', { default: '' })
const end = defineModel<string>('end', { default: '' })
const props = withDefaults(defineProps<{
  error?: boolean
  placeholder?: string
  /** Greys out days before today, e.g. when booking a new event. */
  disablePast?: boolean
}>(), {
  error: false,
  disablePast: false,
  placeholder: 'Pick start and end dates'
})

const open = ref(false)
/** Read when the calendar opens, so a panel left open past midnight still blocks yesterday. */
const minValue = shallowRef<DateValue | undefined>()
const wide = ref(false)
const draft = shallowRef<Range>({ start: undefined, end: undefined })

function toDate(iso: string) {
  try {
    return iso ? parseDate(iso) : undefined
  } catch {
    return undefined
  }
}

function syncDraft() {
  draft.value = { start: toDate(start.value), end: toDate(end.value) }
}

watch(open, (v) => {
  if (v) {
    minValue.value = props.disablePast ? today(getLocalTimeZone()) : undefined
    syncDraft()
  }
})

onMounted(() => {
  const mq = window.matchMedia('(min-width: 640px)')
  wide.value = mq.matches
  mq.addEventListener('change', e => (wide.value = e.matches))
})

function pick(value: unknown) {
  const r = (value ?? {}) as Partial<Range>
  draft.value = { start: r.start, end: r.end }
  if (r.start && r.end) {
    start.value = r.start.toString()
    end.value = r.end.toString()
    open.value = false
  }
}

function clear() {
  draft.value = { start: undefined, end: undefined }
  start.value = ''
  end.value = ''
}

const short = new Intl.DateTimeFormat('en-PH', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' })
const full = new Intl.DateTimeFormat('en-PH', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
const fmt = (d: DateValue, withYear: boolean) => (withYear ? full : short).format(d.toDate('UTC'))

const compactShort = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', timeZone: 'UTC' })
const compactFull = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
const compactFmt = (d: DateValue, withYear: boolean) => (withYear ? compactFull : compactShort).format(d.toDate('UTC'))

const s = computed(() => toDate(start.value))
const e = computed(() => toDate(end.value))
const days = computed(() => (s.value && e.value ? e.value.compare(s.value) + 1 : 0))
function rangeLabel(format: typeof fmt) {
  if (!s.value || !e.value) {
    return ''
  }
  if (days.value === 1) {
    return format(s.value, true)
  }
  return `${format(s.value, s.value.year !== e.value.year)} → ${format(e.value, true)}`
}
const label = computed(() => rangeLabel(fmt))
/** Without weekdays, so both dates stay readable on phones. */
const compactLabel = computed(() => rangeLabel(compactFmt))
const hint = computed(() => {
  if (draft.value.start && !draft.value.end) {
    return 'Now pick the last day (click the same day for a one-day event)'
  }
  return 'Pick the first day of the event'
})
</script>

<template>
  <UPopover
    v-model:open="open"
    :content="{ align: 'start', sideOffset: 6 }"
  >
    <button
      type="button"
      class="ctl @container flex items-center gap-2.5 text-left"
      :class="{ 'ctl-error': props.error }"
    >
      <UIcon
        name="i-lucide-calendar-range"
        class="size-5 shrink-0 text-ink-500"
      />
      <span
        class="min-w-0 flex-1 @[380px]:truncate"
        :class="{ 'text-ink-500': !label }"
      >
        <template v-if="label"><span class="@[380px]:hidden">{{ compactLabel }}</span><span class="hidden @[380px]:inline">{{ label }}</span></template>
        <template v-else>{{ props.placeholder }}</template>
      </span>
      <span
        v-if="days"
        class="shrink-0 rounded-full bg-[#EEF1F5] px-2 py-0.5 text-[13px] font-semibold text-ink-600"
      >{{ days }} {{ days === 1 ? 'day' : 'days' }}</span>
      <UIcon
        name="i-lucide-chevron-down"
        class="size-4 shrink-0 text-ink-500"
      />
    </button>

    <template #content>
      <div class="p-3">
        <p class="m-0 mb-2 px-1 text-[13px] font-semibold text-ink-600">
          {{ hint }}
        </p>
        <UCalendar
          :model-value="draft"
          range
          fixed-weeks
          :min-value="minValue"
          color="primary"
          :number-of-months="wide ? 2 : 1"
          @update:model-value="pick"
        />
        <div class="mt-2 flex items-center justify-end gap-2 border-t border-ink-200 pt-2">
          <UButton
            label="Clear"
            color="neutral"
            variant="ghost"
            @click="clear"
          />
          <UButton
            label="Done"
            @click="open = false"
          />
        </div>
      </div>
    </template>
  </UPopover>
</template>
