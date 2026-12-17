<script setup lang="ts">
import { parseDate, type DateValue } from '@internationalized/date'

/**
 * Single-day picker: a field-styled button that opens a Nuxt UI calendar. The model is an ISO date (YYYY-MM-DD).
 * In narrow columns the weekday and chevron are dropped so the full date still fits.
 */
const model = defineModel<string>({ default: '' })
const props = withDefaults(defineProps<{
  error?: boolean
  placeholder?: string
  /** Earliest and latest pickable days, as ISO dates. */
  min?: string
  max?: string
  /** Shows a Clear button. Leave off for required fields. */
  clearable?: boolean
  ariaLabel?: string
}>(), {
  error: false,
  placeholder: 'Pick a date',
  min: undefined,
  max: undefined,
  clearable: false,
  ariaLabel: undefined
})

const open = ref(false)

function toDate(iso: string | undefined) {
  try {
    return iso ? parseDate(iso) : undefined
  } catch {
    return undefined
  }
}

const value = computed(() => toDate(model.value))
const minValue = computed(() => toDate(props.min))
const maxValue = computed(() => toDate(props.max))

function pick(v: unknown) {
  const d = v as DateValue | undefined
  if (d) {
    model.value = d.toString()
  }
  open.value = false
}

function clear() {
  model.value = ''
  open.value = false
}

const weekdayFmt = new Intl.DateTimeFormat('en-PH', { weekday: 'short', timeZone: 'UTC' })
const dayFmt = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
const weekday = computed(() => (value.value ? weekdayFmt.format(value.value.toDate('UTC')) : ''))
const day = computed(() => (value.value ? dayFmt.format(value.value.toDate('UTC')) : ''))
const label = computed(() => (value.value ? `${weekday.value}, ${day.value}` : ''))
</script>

<template>
  <UPopover
    v-model:open="open"
    :content="{ align: 'start', sideOffset: 6 }"
  >
    <button
      type="button"
      class="ctl @container flex items-center text-left"
      :class="{ 'ctl-error': props.error }"
      :aria-label="ariaLabel ? `${ariaLabel}: ${label || placeholder}` : undefined"
    >
      <UIcon
        name="i-lucide-calendar"
        class="mr-2.5 size-5 shrink-0 text-ink-500"
      />
      <span
        class="min-w-0 flex-1 truncate"
        :class="{ 'text-ink-500': !label }"
      ><span
        v-if="label"
        class="hidden @[200px]:inline"
      >{{ weekday }}, </span>{{ day || placeholder }}</span>
      <UIcon
        name="i-lucide-chevron-down"
        class="ml-2.5 hidden size-4 shrink-0 text-ink-500 @[200px]:block"
      />
    </button>

    <template #content>
      <div class="p-3">
        <UCalendar
          :model-value="value"
          :min-value="minValue"
          :max-value="maxValue"
          fixed-weeks
          color="primary"
          @update:model-value="pick"
        />
        <div
          v-if="clearable"
          class="mt-2 flex justify-end border-t border-ink-200 pt-2"
        >
          <UButton
            label="Clear"
            color="neutral"
            variant="ghost"
            @click="clear"
          />
        </div>
      </div>
    </template>
  </UPopover>
</template>
