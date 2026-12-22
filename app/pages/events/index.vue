<script setup lang="ts">
import type { Row } from '~/types/api'

definePageMeta({ module: 'events', title: 'Events' })
useHead({ title: 'Events · Blaster Pro Audio' })

const api = useApi()
const { notify, fail } = useNotify()
const { can, canSeeRates } = useAuthUser()

const events = ref<Row[]>([])
const kpis = ref<Row>({})
const loading = ref(true)
const tab = ref('current')
const query = ref('')
const month = ref('all')
const editing = ref<Row | null>(null)
const editOpen = ref(false)
const cancelling = ref<Row | null>(null)
const cancelOpen = ref(false)

async function load() {
  const res = await api.get<{ data: Row[], meta: { kpis: Row } }>('/events')
  events.value = res.data
  kpis.value = res.meta.kpis
  loading.value = false
}
onMounted(load)

const TABS = [
  { key: 'current', label: 'Ongoing & upcoming', test: (s: string) => s === 'ongoing' || s === 'upcoming' },
  { key: 'completed', label: 'Completed', test: (s: string) => s === 'completed' },
  { key: 'draft', label: 'Drafts', test: (s: string) => s === 'draft' },
  { key: 'cancelled', label: 'Cancelled', test: (s: string) => s === 'cancelled' },
  { key: 'all', label: 'All', test: () => true }
]

const months = computed(() => {
  const set = new Map<string, string>()
  for (const e of [...events.value].sort((a, b) => a.start_date.localeCompare(b.start_date))) {
    set.set(e.month, new Date(e.start_date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', year: 'numeric' }))
  }
  return [...set.entries()]
})

const matchQ = (e: Row) => {
  const q = query.value.trim().toLowerCase()
  return !q || `${e.name} ${e.label} ${e.client?.name} ${e.venue_name} ${e.city}`.toLowerCase().includes(q)
}
const matchM = (e: Row) => month.value === 'all' || e.month === month.value
const tabTest = computed(() => TABS.find(t => t.key === tab.value)!.test)

type SortKey = 'date' | 'status'
type Sort = { key: SortKey, dir: 'asc' | 'desc' }
const DEFAULT_SORT: Sort = { key: 'date', dir: 'desc' }
const sort = ref<Sort>({ ...DEFAULT_SORT })

/** Switching column starts dates newest-first and status in lifecycle order; same column flips direction. */
function toggleSort(key: SortKey) {
  if (sort.value.key !== key) sort.value = { key, dir: key === 'date' ? 'desc' : 'asc' }
  else sort.value = { key, dir: sort.value.dir === 'asc' ? 'desc' : 'asc' }
}

const LIFECYCLE = ['draft', 'upcoming', 'ongoing', 'completed', 'cancelled']

function compare(a: Row, b: Row) {
  const s = sort.value
  const sign = s.dir === 'asc' ? 1 : -1
  if (s.key === 'date') {
    return sign * (a.start_date.localeCompare(b.start_date) || (a.end_date ?? '').localeCompare(b.end_date ?? '')) || String(a.label).localeCompare(String(b.label))
  }
  return sign * (LIFECYCLE.indexOf(a.display_status) - LIFECYCLE.indexOf(b.display_status)) || a.start_date.localeCompare(b.start_date)
}

const rows = computed(() => events.value
  .filter(e => tabTest.value(e.display_status) && matchM(e) && matchQ(e))
  .sort(compare))
const tabs = computed(() => TABS.map(t => ({ key: t.key, label: t.label, count: events.value.filter(e => t.test(e.display_status) && matchM(e) && matchQ(e)).length })))
const isDefaultSort = computed(() => sort.value.key === DEFAULT_SORT.key && sort.value.dir === DEFAULT_SORT.dir)
const hasFilters = computed(() => !(tab.value === 'current' && month.value === 'all' && !query.value.trim() && isDefaultSort.value))

function clear() {
  tab.value = 'all'
  month.value = 'all'
  query.value = ''
  sort.value = { ...DEFAULT_SORT }
}

function shiftIso(iso: string, days: number) {
  const d = new Date(iso + 'T00:00:00')
  d.setDate(d.getDate() + days)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Today / Tomorrow / Yesterday flag shown above an event's dates. A multi-day event covering today counts as today. */
function dayFlag(e: Row): { label: string, tone: Tone } | null {
  if (e.display_status === 'cancelled') return null
  const today = todayIso()
  const end = e.end_date ?? e.start_date
  if (e.start_date <= today && today <= end) return { label: 'Today', tone: TONES.live }
  if (e.start_date === shiftIso(today, 1)) return { label: 'Tomorrow', tone: TONES.blueTint }
  if (end === shiftIso(today, -1)) return { label: 'Yesterday', tone: TONES.grey }
  return null
}
const flags = computed(() => new Map(rows.value.map(e => [e.id, dayFlag(e)])))

function edit(e: Row) {
  editing.value = e
  editOpen.value = true
}

function cancel(e: Row) {
  cancelling.value = e
  cancelOpen.value = true
}

async function onSaved(e: Row) {
  notify(`Saved ${e.label}.`)
  await load()
}

async function onCancelled(e: Row, impact: Row) {
  await load()
  notify(`${e.name} cancelled · ${impact.short ?? ''}`, async () => {
    try {
      await api.del(`/events/${e.id}/cancellation`)
      await load()
    } catch (err) {
      fail(err)
    }
  })
}
/** KPI click: switch the list to the matching tab and bring it into view. */
function showTab(key: string) {
  tab.value = key
  revealSection('events-list')
}
</script>

<template>
  <div class="contents">
    <UiPageHeader
      title="Events"
      subtitle="Current and upcoming events with their equipment, location, crew and pay. New events start from a booking."
    >
      <template #actions>
        <NuxtLink
          v-if="can('book', 'edit')"
          to="/bookings?new=1"
          class="btn btn-primary"
        >
          <UIcon
            name="i-lucide-plus"
            class="size-[18px]"
          />New booking
        </NuxtLink>
      </template>
    </UiPageHeader>

    <section
      aria-label="Overview"
      class="grid gap-3"
      style="grid-template-columns: repeat(auto-fit, minmax(min(190px, 100%), 1fr))"
    >
      <UiStatCard
        :loading="loading"
        variant="dark"
        label="Ongoing now"
        icon="i-lucide-radio"
        aria-label="Show ongoing and upcoming events"
        dot="#ED1B24"
        :value="kpis.ongoing ?? '—'"
        :sub="kpis.ongoing_note"
        value-class="text-5xl"
        @click="showTab('current')"
      />
      <UiStatCard
        :loading="loading"
        variant="blue"
        label="Upcoming · 30 days"
        icon="i-lucide-calendar-range"
        to="/calendar"
        :value="kpis.upcoming ?? '—'"
        :sub="kpis.upcoming_note"
        value-class="text-5xl"
      />
      <UiStatCard
        :loading="loading"
        label="Equipment deployed"
        icon="i-lucide-speaker"
      >
        <div class="flex items-baseline gap-1.5">
          <span class="figure text-5xl">{{ kpis.deployed ?? '—' }}</span><span class="text-[15px] text-[#565B66]">of {{ kpis.total_items }} items</span>
        </div>
        <template #sub>
          <NuxtLink
            v-if="kpis.not_returned"
            to="/equipment?tab=deployed"
            class="text-sm font-semibold text-[#B4121A]"
          >{{ kpis.not_returned_note }}</NuxtLink>
          <span
            v-else
            class="text-sm text-[#565B66]"
          >All returned on time</span>
        </template>
      </UiStatCard>
      <UiStatCard
        :loading="loading"
        label="Repair · retired"
        icon="i-lucide-wrench"
      >
        <div class="figure text-5xl">
          {{ kpis.repair ?? 0 }} <span class="text-[#9EA3AD]">·</span> {{ kpis.retired ?? 0 }}
        </div>
        <template #sub>
          <NuxtLink
            to="/equipment"
            class="text-sm font-semibold"
          >See equipment</NuxtLink>
        </template>
      </UiStatCard>
      <UiStatCard
        v-if="kpis.payroll"
        :loading="loading"
        :label="`Next payroll · ${kpis.payroll.label}`"
        icon="i-lucide-wallet"
      >
        <div class="figure text-5xl">
          {{ peso(kpis.payroll.net) }}
        </div>
        <template #sub>
          <NuxtLink
            to="/payroll"
            class="text-sm font-semibold"
          >Review payroll</NuxtLink>
        </template>
      </UiStatCard>
    </section>

    <section
      id="events-list"
      aria-label="Event list"
      class="card flex flex-col scroll-mt-4"
    >
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-[#DADDE3] p-4">
        <UiFilterTabs
          v-model="tab"
          :items="tabs"
          label="Filter by status"
        />
        <div class="flex flex-wrap items-center gap-2">
          <UiSearchBox
            v-model="query"
            label="Search events"
            placeholder="Search event, client, venue"
          />
          <label class="flex items-center gap-2 text-sm text-[#565B66]">Month
            <select
              v-model="month"
              class="ctl ctl-sm"
              style="width: auto"
            >
              <option value="all">All dates</option>
              <option
                v-for="[v, l] in months"
                :key="v"
                :value="v"
              >{{ l }}</option>
            </select>
          </label>
          <button
            v-if="hasFilters"
            type="button"
            class="min-h-10 cursor-pointer border-0 bg-transparent px-2.5 text-sm font-semibold text-[#2F5596] underline"
            @click="clear"
          >
            Clear filters
          </button>
        </div>
      </div>

      <UiSkeletonTable
        v-if="loading"
        :cols="7"
      />
      <div
        v-else
        class="tbl-wrap"
      >
        <table
          class="tbl"
          style="min-width: 1100px"
        >
          <thead>
            <tr>
              <th scope="col">
                Event
              </th>
              <UiSortHeader
                label="Dates"
                :active="sort.key === 'date'"
                :dir="sort.dir"
                @toggle="toggleSort('date')"
              />
              <th scope="col">
                Location
              </th>
              <th scope="col">
                Equipment
              </th>
              <th scope="col">
                Crew
              </th>
              <th
                v-if="canSeeRates"
                scope="col"
                class="text-right"
              >
                Compensation
              </th>
              <UiSortHeader
                label="Status"
                :active="sort.key === 'status'"
                :dir="sort.dir"
                @toggle="toggleSort('status')"
              />
              <th scope="col">
                <span class="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="e in rows"
              :key="e.id"
              :style="{ opacity: e.display_status === 'cancelled' ? .85 : 1 }"
            >
              <td data-cell="title">
                <NuxtLink
                  :to="`/events/${e.id}`"
                  class="text-[15px] font-bold text-[#0B0B0C] no-underline hover:underline"
                >{{ e.label }}</NuxtLink>
                <div class="sub">
                  {{ e.client?.name }}
                </div>
              </td>
              <td
                data-label="Dates"
                class="whitespace-nowrap"
              >
                <div
                  v-if="flags.get(e.id)"
                  class="mb-1"
                >
                  <UiBadge
                    :tone="flags.get(e.id)!.tone"
                    :label="flags.get(e.id)!.label"
                  />
                </div>
                {{ e.dates_label }}<div class="sub">
                  {{ e.duration_label }}
                </div>
              </td>
              <td data-label="Location">
                {{ e.venue_name }}<div class="sub">
                  {{ e.city }}
                </div>
              </td>
              <td data-label="Equipment">
                {{ e.summary.equipment.text }}<div
                  class="mt-0.5"
                  :class="e.summary.equipment.is_warning ? 'font-semibold text-[#B4121A]' : 'text-[#565B66]'"
                >
                  {{ e.summary.equipment.note }}
                </div>
              </td>
              <td data-label="Crew">
                {{ e.summary.crew.text }}<div
                  class="mt-0.5"
                  :class="e.summary.crew.is_warning ? 'font-semibold text-[#B4121A]' : 'text-[#565B66]'"
                >
                  {{ e.summary.crew.note }}
                </div>
              </td>
              <td
                v-if="canSeeRates"
                data-label="Compensation"
                class="text-right"
              >
                <span class="font-display text-xl font-bold">{{ e.summary.compensation.total > 0 ? peso(e.summary.compensation.total) : (e.display_status === 'cancelled' ? '₱0' : '—') }}</span>
                <div class="sub">
                  {{ e.summary.compensation.total > 0 || e.display_status === 'cancelled' ? e.summary.compensation.note : '' }}
                </div>
              </td>
              <td data-label="Status">
                <UiBadge
                  :tone="EVENT_STATUS[e.display_status]!.tone"
                  :label="EVENT_STATUS[e.display_status]!.label"
                />
                <div class="mt-1 max-w-[180px] text-[13px] text-[#565B66]">
                  {{ e.summary.status_note }}
                </div>
              </td>
              <td
                data-cell="actions"
                class="text-right whitespace-nowrap"
                style="padding-top: 10px"
              >
                <div class="inline-flex gap-1.5">
                  <NuxtLink
                    :to="`/events/${e.id}`"
                    class="btn btn-secondary btn-sm"
                  >View</NuxtLink>
                  <button
                    v-if="e.can_edit && can('events', 'edit')"
                    type="button"
                    class="btn btn-secondary btn-sm"
                    aria-haspopup="dialog"
                    @click="edit(e)"
                  >
                    Edit
                  </button>
                  <button
                    v-if="e.can_cancel && can('events', 'edit')"
                    type="button"
                    class="btn btn-red-text btn-sm"
                    aria-haspopup="dialog"
                    @click="cancel(e)"
                  >
                    Cancel
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <UiEmpty
        v-if="!loading && rows.length === 0"
        text="No events match these filters."
        action="Clear filters"
        @action="clear"
      />
      <div
        aria-live="polite"
        class="border-t border-[#DADDE3] px-4 py-3 text-[13px] text-[#565B66]"
      >
        Showing {{ rows.length }} of {{ events.length }} events
      </div>
    </section>

    <EventsEventPanel
      v-if="editing"
      v-model:open="editOpen"
      :event="editing"
      @saved="onSaved"
      @cancelled="onCancelled"
    />
    <EventsCancelEventModal
      v-if="cancelling"
      v-model:open="cancelOpen"
      :event="cancelling"
      @cancelled="onCancelled"
    />
  </div>
</template>
