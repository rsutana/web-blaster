<script setup lang="ts">
import type { Row } from '~/types/api'
import type { Tone } from '~/utils/badges'

definePageMeta({ module: 'cal', level: 'own', title: 'Calendar' })
useHead({ title: 'Calendar · Blaster Pro Audio' })

const api = useApi()
const { notify, fail } = useNotify()
const { can, isCrew } = useAuthUser()

const month = ref(todayIso().slice(0, 7))
const today = ref(todayIso())
const entries = ref<Row[]>([])
const loading = ref(true)
const view = ref<'month' | 'timeline'>('month')
const show = ref('all')
/** Phones show a compact month and list the picked day's bookings under it. */
const picked = ref(1)
const open = ref(false)
const current = ref<Row | null>(null)
const expenses = ref<Row[]>([])
const meta = ref<Row | null>(null)
const exp = reactive({ type: 'transport', amount: '', label: '' })
const expError = ref('')
const newOpen = ref(false)

async function load() {
  loading.value = true
  try {
    const res = await api.get<{ data: Row[], meta: { month: string, today: string } }>('/calendar', { month: month.value })
    entries.value = res.data
    today.value = res.meta.today
    picked.value = todayDay.value ?? (Array.from({ length: dim.value }, (_, i) => i + 1).find(d => on(d).length) ?? 1)
  } finally {
    loading.value = false
  }
}
watch(month, load, { immediate: true })

const first = computed(() => new Date(month.value + '-01T00:00:00'))
const dim = computed(() => new Date(first.value.getFullYear(), first.value.getMonth() + 1, 0).getDate())
const monthLabel = computed(() => first.value.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }))
function shift(n: number) {
  const d = new Date(first.value.getFullYear(), first.value.getMonth() + n, 1)
  month.value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}
const iso = (day: number) => `${month.value}-${String(day).padStart(2, '0')}`
const cells = computed(() => {
  const lead = first.value.getDay()
  const out: (number | null)[] = Array.from({ length: lead }, () => null)
  for (let i = 1; i <= dim.value; i++) {
    out.push(i)
  }
  while (out.length % 7) {
    out.push(null)
  }
  return out
})
/**
 * A booking and its event are one entry. "Events" shows it with the event's own code, status and dates,
 * which can fall in a different month than the booking's.
 */
const byFilter = computed<Record<string, Row[]>>(() => {
  const inMonth = (e: Row) => e.start <= iso(dim.value) && e.end >= iso(1)
  return {
    all: entries.value.filter(inMonth),
    booking: entries.value.filter(e => e.booking_id && inMonth(e)),
    event: entries.value.filter(e => e.event).map(e => ({ ...e, ...e.event, is_event: true })).filter(inMonth)
  }
})
const visible = computed(() => byFilter.value[show.value]!)
const tabs = computed(() => [['all', 'All'], ['booking', 'Bookings'], ['event', 'Events']].map(([key, label]) => ({
  key: key!,
  label: label!,
  count: loading.value ? undefined : byFilter.value[key!]!.length
})))
const KIND = {
  booking: { label: 'Booking', icon: 'i-lucide-clipboard-list' },
  event: { label: 'Event', icon: 'i-lucide-calendar' }
}
const kindOf = (e: Row) => e.booking_id && !e.is_event ? KIND.booking : KIND.event
const copy = computed(() => {
  if (isCrew.value || show.value === 'event') {
    return { noun: 'event', empty: 'No events' }
  }
  return show.value === 'booking' ? { noun: 'booking', empty: 'No bookings' } : { noun: 'item', empty: 'Nothing' }
})
const legend = computed(() => [
  ['live', 'Ongoing'],
  ['conf', show.value === 'event' ? 'Upcoming' : 'Confirmed'],
  ['quote', show.value === 'event' ? 'Draft' : 'Quote / contract out'],
  ['done', 'Completed'],
  ['cancel', 'Cancelled']
] as [string, string][])
const on = (day: number) => visible.value.filter(e => e.start <= iso(day) && e.end >= iso(day))
const span = (e: Row) => {
  const s = Math.max(1, e.start.slice(0, 7) < month.value ? 1 : Number(e.start.slice(8)))
  const en = Math.min(dim.value, e.end.slice(0, 7) > month.value ? dim.value : Number(e.end.slice(8)))
  return { s, en }
}
const todayDay = computed(() => today.value.startsWith(month.value) ? Number(today.value.slice(8)) : null)
const pickedLabel = computed(() => new Date(iso(picked.value) + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }))
const dayLabel = (day: number) => new Date(iso(day) + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })

async function openEntry(e: Row) {
  current.value = e
  open.value = true
  expenses.value = []
  meta.value = null
  exp.type = 'transport'
  exp.amount = ''
  exp.label = ''
  expError.value = ''
  if (e.event_id && can('cal')) {
    const res = await api.get<{ data: Row[], meta: Row }>(`/events/${e.event_id}/expenses`)
    expenses.value = res.data
    meta.value = res.meta
  }
}

async function addExpense() {
  expError.value = ''
  const amount = Number(exp.amount)
  if (!(amount > 0)) {
    expError.value = 'Enter an amount.'
    return
  }
  try {
    await api.post(`/events/${current.value!.event_id}/expenses`, { type: exp.type, amount, label: exp.label || null })
    exp.amount = ''
    exp.label = ''
    await openEntry(current.value!)
    notify('Expense added.')
  } catch (e) {
    fail(e)
  }
}

async function removeExpense(x: Row) {
  try {
    await api.del(`/expenses/${x.id}`)
    await openEntry(current.value!)
  } catch (e) {
    fail(e)
  }
}

const TYPE: Record<string, { label: string, tone: Tone }> = {
  crew: { label: 'Crew', tone: TONES.blueTint },
  transport: { label: 'Transport', tone: TONES.amber },
  other: { label: 'Other', tone: TONES.grey }
}
</script>

<template>
  <div class="contents">
    <UiPageHeader
      title="Calendar"
      :subtitle="isCrew ? 'Your events by date.' : 'Every booking and event by date. Pick one to see its details and expenses.'"
    >
      <template
        v-if="can('book', 'edit')"
        #actions
      >
        <button
          type="button"
          class="btn btn-primary"
          @click="newOpen = true"
        >
          <UIcon
            name="i-lucide-plus"
            class="size-[18px]"
          />New booking
        </button>
      </template>
    </UiPageHeader>

    <section class="card @container flex flex-col">
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-[#DADDE3] px-4 py-3.5">
        <div class="flex items-center gap-2">
          <button
            type="button"
            aria-label="Previous month"
            class="inline-flex size-10 cursor-pointer items-center justify-center rounded-md border border-[#B9BEC7] bg-white"
            @click="shift(-1)"
          >
            <UIcon
              name="i-lucide-chevron-left"
              class="size-5"
            />
          </button>
          <button
            type="button"
            aria-label="Next month"
            class="inline-flex size-10 cursor-pointer items-center justify-center rounded-md border border-[#B9BEC7] bg-white"
            @click="shift(1)"
          >
            <UIcon
              name="i-lucide-chevron-right"
              class="size-5"
            />
          </button>
          <h2 class="font-display m-0 text-[22px] font-extrabold uppercase @md:min-w-[190px] @md:text-[26px]">
            {{ monthLabel }}
          </h2>
        </div>
        <UiFilterTabs
          v-if="!isCrew"
          v-model="show"
          :items="tabs"
          label="Show bookings or events"
        />
        <div class="w-full @md:w-[220px]">
          <UiSegmented
            v-model="view"
            name="view"
            size="sm"
            :options="[{ value: 'month', label: 'Month' }, { value: 'timeline', label: 'Timeline' }]"
          />
        </div>
      </div>

      <div
        v-if="view === 'month'"
        class="flex flex-col"
      >
        <div class="flex flex-col @2xl:hidden">
          <div class="grid grid-cols-7 gap-y-0.5 px-2 pt-2 pb-1">
            <span
              v-for="(dn, i) in ['S', 'M', 'T', 'W', 'T', 'F', 'S']"
              :key="i"
              aria-hidden="true"
              class="py-1.5 text-center text-xs font-bold text-[#565B66]"
            >{{ dn }}</span>
            <template
              v-for="(day, i) in cells"
              :key="`m${i}`"
            >
              <span v-if="!day" />
              <button
                v-else
                type="button"
                class="flex min-h-12 cursor-pointer flex-col items-center gap-1 rounded-md border-0 py-1"
                :class="day === picked ? 'bg-[#E6ECF6]' : 'bg-transparent'"
                :aria-pressed="day === picked"
                :aria-label="`${dayLabel(day)}${loading ? '' : `, ${plural(on(day).length, copy.noun)}`}`"
                @click="picked = day"
              >
                <span
                  class="inline-flex size-7 items-center justify-center rounded-full text-sm font-bold"
                  :class="day === todayDay ? 'bg-[#ED1B24] text-white' : day === picked ? 'text-[#244677]' : ''"
                >{{ day }}</span>
                <span
                  aria-hidden="true"
                  class="flex h-2 items-center gap-0.5"
                >
                  <span
                    v-for="e in loading ? [] : on(day).slice(0, 3)"
                    :key="e.key"
                    class="size-2 rounded-full border"
                    :style="{ background: CAL_STYLE[e.status]!.bg, borderColor: CAL_STYLE[e.status]!.bd }"
                  />
                  <span
                    v-if="!loading && on(day).length > 3"
                    class="text-[10px] leading-none font-bold text-[#565B66]"
                  >+</span>
                </span>
              </button>
            </template>
          </div>
          <div class="flex flex-col gap-2 border-t border-[#EEF0F2] px-4 py-3">
            <h3 class="m-0 text-sm font-bold">
              {{ pickedLabel }}
            </h3>
            <template v-if="loading">
              <span
                v-for="n in 2"
                :key="n"
                aria-hidden="true"
                class="skel h-16 w-full"
              />
            </template>
            <ul
              v-else-if="on(picked).length"
              class="m-0 flex list-none flex-col gap-2 p-0"
            >
              <li
                v-for="e in on(picked)"
                :key="e.key"
              >
                <button
                  type="button"
                  class="flex w-full cursor-pointer items-stretch gap-3 overflow-hidden rounded-md border border-[#DADDE3] bg-white p-0 text-left"
                  @click="openEntry(e)"
                >
                  <span
                    aria-hidden="true"
                    class="w-1.5 flex-none"
                    :style="{ background: CAL_STYLE[e.status]!.bd }"
                  />
                  <span class="flex min-w-0 flex-1 flex-col gap-0.5 py-2.5">
                    <span class="flex min-w-0 items-center gap-1.5">
                      <UIcon
                        :name="kindOf(e).icon"
                        class="size-4 flex-none text-[#565B66]"
                      />
                      <span class="sr-only">{{ kindOf(e).label }}:</span>
                      <b class="truncate text-sm">{{ e.name }}</b>
                    </span>
                    <span class="truncate text-[13px] text-[#565B66]">{{ e.client }} · {{ e.code }}</span>
                    <span class="text-[13px] text-[#565B66]">{{ e.dates_label }} · {{ e.stage_label }}</span>
                  </span>
                  <UIcon
                    name="i-lucide-chevron-right"
                    class="mr-3 size-5 flex-none self-center text-[#9AA0AB]"
                  />
                </button>
              </li>
            </ul>
            <p
              v-else
              class="m-0 text-sm text-[#565B66]"
            >
              {{ copy.empty }} on this day.
            </p>
          </div>
        </div>
        <div class="hidden grid-cols-7 @2xl:grid">
          <div
            v-for="dn in ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']"
            :key="dn"
            class="border-b border-[#EEF0F2] px-2 py-2 text-xs font-bold tracking-[.06em] text-[#565B66] uppercase"
          >
            {{ dn }}
          </div>
          <div
            v-for="(day, i) in cells"
            :key="i"
            class="flex min-h-[118px] flex-col gap-1 border-r border-b border-[#EEF0F2] p-1.5"
            :class="day ? '' : 'bg-[#FAFAFB]'"
          >
            <template v-if="day">
              <span
                class="inline-flex size-[26px] items-center justify-center rounded-full text-sm font-bold"
                :class="day === todayDay ? 'bg-[#ED1B24] text-white' : ''"
              >{{ day }}</span>
              <template v-if="loading">
                <span
                  v-if="(day * 7) % 5 < 2"
                  aria-hidden="true"
                  class="skel h-[26px] w-full"
                />
              </template>
              <button
                v-for="e in loading ? [] : on(day)"
                :key="e.key"
                type="button"
                class="flex min-w-0 cursor-pointer items-center gap-1 rounded border px-1.5 py-1 text-left text-xs font-bold"
                :title="`${kindOf(e).label}: ${e.name} · ${e.stage_label}`"
                :aria-label="`${kindOf(e).label}: ${e.name} · ${e.stage_label}`"
                :style="{ background: CAL_STYLE[e.status]!.bg, color: CAL_STYLE[e.status]!.fg, borderColor: CAL_STYLE[e.status]!.bd }"
                @click="openEntry(e)"
              >
                <UIcon
                  :name="kindOf(e).icon"
                  class="size-3.5 flex-none"
                />
                <span class="truncate">{{ e.name }}</span>
              </button>
            </template>
          </div>
        </div>
      </div>

      <div
        v-else
        class="p-3 @2xl:p-4"
      >
        <div class="flex flex-col gap-3 @2xl:gap-2">
          <div class="grid grid-cols-1 @2xl:grid-cols-[220px_1fr]">
            <span class="hidden @2xl:block" />
            <div
              class="grid text-[11px] text-[#565B66]"
              :style="{ gridTemplateColumns: `repeat(${dim}, minmax(0, 1fr))` }"
            >
              <span
                v-for="n in dim"
                :key="n"
                class="text-center"
                :class="[n === todayDay ? 'font-extrabold text-[#B4121A]' : '', n === todayDay || ((n === 1 || n % 5 === 0) && (todayDay === null || Math.abs(n - todayDay) > 1)) ? '' : 'invisible @4xl:visible']"
              >{{ n }}</span>
            </div>
          </div>
          <template v-if="loading">
            <div
              v-for="n in 5"
              :key="n"
              aria-hidden="true"
              class="grid grid-cols-1 items-center gap-y-1 @2xl:grid-cols-[220px_1fr]"
            >
              <div class="flex flex-col gap-1.5 pr-2">
                <span class="skel h-3.5 w-36" />
                <span class="skel h-3 w-24" />
              </div>
              <div class="relative h-[34px] rounded bg-[#F2F3F5]">
                <span
                  class="skel absolute top-1 bottom-1 h-auto"
                  :style="{ left: `${(n * 17) % 60}%`, width: `${12 + (n * 7) % 20}%` }"
                />
              </div>
            </div>
          </template>
          <div
            v-for="e in loading ? [] : visible"
            :key="e.key"
            class="grid grid-cols-1 items-center gap-y-1 @2xl:grid-cols-[220px_1fr]"
          >
            <button
              type="button"
              class="min-w-0 cursor-pointer truncate border-0 bg-transparent p-0 pr-2 text-left"
              @click="openEntry(e)"
            >
              <UIcon
                :name="kindOf(e).icon"
                class="mr-1.5 size-4 align-[-3px] text-[#565B66]"
              /><span class="sr-only">{{ kindOf(e).label }}: </span><b class="text-sm">{{ e.name }}</b><span class="block truncate text-xs text-[#565B66]">{{ e.client }} · {{ e.code }}</span><span class="block truncate text-xs text-[#565B66] @2xl:hidden">{{ e.dates_label }} · {{ e.stage_label }}</span>
            </button>
            <div class="relative h-[34px] rounded bg-[#F2F3F5]">
              <span
                v-if="todayDay"
                class="absolute top-0 bottom-0 w-0.5 bg-[#ED1B24]"
                :style="{ left: ((todayDay - 0.5) / dim * 100) + '%' }"
              />
              <button
                type="button"
                class="absolute top-1 bottom-1 cursor-pointer truncate rounded border px-1.5 text-left text-xs font-bold"
                :style="{ left: ((span(e).s - 1) / dim * 100) + '%', width: ((span(e).en - span(e).s + 1) / dim * 100) + '%', background: CAL_STYLE[e.status]!.bg, color: CAL_STYLE[e.status]!.fg, borderColor: CAL_STYLE[e.status]!.bd }"
                :aria-label="`${kindOf(e).label}: ${e.name} · ${e.stage_label}`"
                @click="openEntry(e)"
              >
                <span class="hidden @2xl:inline">{{ e.stage_label }}</span>
              </button>
            </div>
          </div>
          <p
            v-if="!loading && !visible.length"
            class="m-0 py-6 text-center text-sm text-[#565B66]"
          >
            {{ copy.empty }} this month.
          </p>
        </div>
      </div>

      <div class="flex flex-wrap gap-x-4 gap-y-2 border-t border-[#DADDE3] px-4 py-3 text-[13px] text-[#565B66]">
        <span
          v-for="[k, l] in legend"
          :key="k"
          class="flex items-center gap-1.5"
        ><span
          class="h-2.5 w-4 rounded-sm border"
          :style="{ background: CAL_STYLE[k]!.bg, borderColor: CAL_STYLE[k]!.bd }"
        />{{ l }}</span>
        <template v-if="!isCrew">
          <span
            v-for="k in KIND"
            :key="k.label"
            class="flex items-center gap-1.5"
          ><UIcon
            :name="k.icon"
            class="size-4"
          />{{ k.label }}</span>
        </template>
      </div>
    </section>

    <USlideover
      v-model:open="open"
      side="right"
      :title="current?.name ?? 'Booking'"
      :description="current?.client ?? ''"
    >
      <template #content>
        <div
          v-if="current"
          class="flex h-full flex-col overflow-y-auto bg-white font-sans text-[#0B0B0C]"
        >
          <header
            class="sticky top-0 z-[2] flex items-start justify-between gap-3 px-5 py-[18px] text-white"
            :style="{ background: CAL_STYLE[current.status]!.head }"
          >
            <div>
              <div class="text-[13px] font-semibold tracking-[.04em] uppercase opacity-90">
                {{ current.stage_label }} · {{ current.code }}
              </div>
              <h2 class="font-display m-0 text-[28px] leading-none font-extrabold uppercase">
                {{ current.name }}
              </h2>
              <div class="mt-1 text-sm opacity-90">
                {{ current.client }}
              </div>
            </div>
            <button
              type="button"
              aria-label="Close"
              class="inline-flex size-11 flex-none cursor-pointer items-center justify-center rounded-md border border-white/35 bg-transparent text-white"
              @click="open = false"
            >
              <UIcon
                name="i-lucide-x"
                class="size-[18px]"
              />
            </button>
          </header>
          <div class="flex flex-col gap-4 p-5">
            <dl class="m-0 grid grid-cols-[110px_1fr] gap-x-3 gap-y-2 text-[15px]">
              <dt class="text-[#565B66]">
                Dates
              </dt><dd class="m-0">
                {{ current.dates_label }}
              </dd>
              <dt class="text-[#565B66]">
                Venue
              </dt><dd class="m-0">
                {{ current.venue || '—' }}
              </dd>
              <dt class="text-[#565B66]">
                Load in / out
              </dt><dd class="m-0">
                {{ current.load }}
              </dd>
              <dt class="text-[#565B66]">
                Crew
              </dt><dd class="m-0">
                {{ current.crew }}
              </dd>
              <template v-if="current.value !== null">
                <dt class="text-[#565B66]">
                  Contract value
                </dt><dd class="m-0">
                  {{ current.value ? peso(current.value) + ' incl. VAT' : '—' }}
                </dd>
              </template>
            </dl>
            <div class="flex flex-wrap gap-2">
              <NuxtLink
                v-if="current.event_id && (can('events') || isCrew)"
                :to="isCrew ? '/crew' : `/events/${current.event_id}`"
                class="btn btn-secondary btn-sm"
              >Event detail</NuxtLink>
              <NuxtLink
                v-if="current.booking_id && can('book')"
                :to="`/bookings/${current.booking_id}`"
                class="btn btn-dark btn-sm"
              >Booking &amp; contract</NuxtLink>
            </div>

            <template v-if="meta">
              <h3 class="h-section m-0 text-lg">
                Event expenses
              </h3>
              <ul class="m-0 flex list-none flex-col p-0">
                <li
                  v-if="meta.crew_fee.amount > 0"
                  class="flex items-center gap-2.5 border-b border-[#EEF0F2] py-2.5"
                >
                  <UiBadge
                    :tone="TYPE.crew!.tone"
                    label="Crew"
                  />
                  <span class="flex-1 text-sm"><b>Crew fees</b><span class="block text-[13px] text-[#565B66]">{{ meta.crew_fee.note }}</span></span>
                  <span class="font-semibold">{{ peso(meta.crew_fee.amount) }}</span>
                </li>
                <li
                  v-for="x in expenses"
                  :key="x.id"
                  class="flex items-center gap-2.5 border-b border-[#EEF0F2] py-2.5"
                >
                  <UiBadge
                    :tone="TYPE[x.type]!.tone"
                    :label="TYPE[x.type]!.label"
                  />
                  <span class="flex-1 text-sm"><b>{{ x.label }}</b><span class="block text-[13px] text-[#565B66]">{{ x.note }}</span></span>
                  <span class="font-semibold">{{ peso(x.amount) }}</span>
                  <button
                    v-if="can('cal', 'edit')"
                    type="button"
                    aria-label="Remove expense"
                    class="inline-flex size-8 cursor-pointer items-center justify-center rounded border border-[#DADDE3] bg-white text-[#B4121A]"
                    @click="removeExpense(x)"
                  >
                    <UIcon
                      name="i-lucide-x"
                      class="size-4"
                    />
                  </button>
                </li>
                <li
                  v-if="!expenses.length && !meta.crew_fee.amount"
                  class="py-2.5 text-sm text-[#565B66]"
                >
                  No expenses yet.
                </li>
              </ul>
              <div class="flex flex-col gap-1.5 rounded-lg bg-[#0B0B0C] p-4 text-sm text-white">
                <div
                  v-for="[l, v] in [['Crew fees', meta.totals.crew], ['Transportation', meta.totals.transport], ['Other', meta.totals.other]]"
                  :key="l"
                  class="flex justify-between"
                >
                  <span class="text-[#C9CCD2]">{{ l }}</span><span>{{ peso(v) }}</span>
                </div>
                <div class="flex items-baseline justify-between border-t border-[#3B3F47] pt-2">
                  <b class="uppercase">Total expenses</b><span class="figure text-[26px]">{{ peso(meta.totals.total) }}</span>
                </div>
                <div
                  v-if="current.value !== null"
                  class="flex justify-between"
                >
                  <span class="text-[#C9CCD2]">Est. profit before tax</span><span :class="meta.profit < 0 ? 'text-[#FF8A8F]' : ''">{{ meta.profit === null ? '—' : peso(meta.profit) }}</span>
                </div>
              </div>
              <p class="m-0 text-[13px] text-[#565B66]">
                Crew fees come from the event's personnel pay and update with attendance.
              </p>
              <form
                v-if="can('cal', 'edit')"
                class="flex flex-col gap-3 rounded-lg bg-[#F2F3F5] p-3.5"
                @submit.prevent="addExpense"
              >
                <h4 class="m-0 text-sm font-bold">
                  Add an expense
                </h4>
                <div class="grid grid-cols-2 gap-3">
                  <UiField label="Type">
                    <select
                      v-model="exp.type"
                      class="ctl"
                    >
                      <option value="transport">
                        Transportation
                      </option><option value="other">
                        Other
                      </option><option value="crew">
                        Crew fee (extra)
                      </option>
                    </select>
                  </UiField>
                  <UiField
                    label="Amount *"
                    :error="expError"
                  >
                    <UiMoneyInput
                      v-model="exp.amount"
                      :error="!!expError"
                    />
                  </UiField>
                </div>
                <UiField label="What for">
                  <input
                    v-model="exp.label"
                    type="text"
                    class="ctl"
                    placeholder="e.g. Toll fees, gaffer tape, ice for crew"
                  >
                </UiField>
                <button
                  type="submit"
                  class="btn btn-primary self-start"
                >
                  Add expense
                </button>
                <span class="help">Receipts can be attached later. Logged with your name and the time.</span>
              </form>
            </template>
            <p
              v-else-if="!current.event_id && !isCrew"
              class="m-0 text-sm text-[#565B66]"
            >
              Expenses can be added once this booking has an event.
            </p>
          </div>
        </div>
      </template>
    </USlideover>
    <BookingsNewBookingPanel v-model:open="newOpen" />
  </div>
</template>
