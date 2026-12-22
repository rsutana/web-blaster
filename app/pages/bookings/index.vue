<script setup lang="ts">
import type { Row } from '~/types/api'

definePageMeta({ module: 'book', title: 'Bookings' })
useHead({ title: 'Bookings · Blaster Pro Audio' })

const api = useApi()
const route = useRoute()
const { can, canSeeRevenue } = useAuthUser()
const { notify } = useNotify()
const bookings = ref<Row[]>([])
const kpis = ref<Row>({})
const loading = ref(true)
const tab = ref('all')
const query = ref('')
/** Event-date filter: keeps bookings whose start–end range touches any day in from–to. */
const from = ref('')
const to = ref('')
const newOpen = ref(false)
const cancelling = ref<Row | null>(null)
const cancelOpen = ref(false)

async function load() {
  const res = await api.get<{ data: Row[], meta: { kpis: Row } }>('/bookings')
  bookings.value = res.data
  kpis.value = res.meta.kpis
  loading.value = false
}
onMounted(async () => {
  if (route.query.new) {
    newOpen.value = true
  }
  await load()
})

function askCancel(b: Row) {
  cancelling.value = b
  cancelOpen.value = true
}

async function onCancelled(b: Row) {
  notify(`${b.code} cancelled.`)
  await load()
}

const TABS = [
  { key: 'all', label: 'All', test: () => true },
  { key: 'quote', label: 'Quotes', test: (b: Row) => b.stage_key === 'quote' },
  { key: 'contract', label: 'Contracts', test: (b: Row) => b.stage_key === 'contract' },
  { key: 'confirmed', label: 'Confirmed', test: (b: Row) => ['confirmed', 'ongoing'].includes(b.stage_key) },
  { key: 'done', label: 'Completed', test: (b: Row) => b.stage_key === 'done' },
  { key: 'cancelled', label: 'Cancelled', test: (b: Row) => b.stage_key === 'cancelled' }
]
const match = (b: Row) => {
  const q = query.value.trim().toLowerCase()
  const isInRange = !from.value || !to.value || (b.start_date <= to.value && b.end_date >= from.value)
  return isInRange && (!q || `${b.client.name} ${b.code} ${b.name}`.toLowerCase().includes(q))
}
function clearFilters() {
  tab.value = 'all'
  query.value = ''
  from.value = ''
  to.value = ''
}
const rows = computed(() => bookings.value.filter(b => TABS.find(t => t.key === tab.value)!.test(b) && match(b)))
const tabs = computed(() => TABS.map(t => ({ key: t.key, label: t.label, count: bookings.value.filter(b => t.test(b) && match(b)).length })))
const sums = computed(() => ({
  total: rows.value.reduce((n, b) => n + b.total, 0),
  paid: rows.value.reduce((n, b) => n + b.paid, 0),
  balance: rows.value.reduce((n, b) => n + Math.max(0, b.balance), 0)
}))

function nextLink(b: Row): string {
  return b.next_step.target === 'invoice' ? `/bookings/${b.id}?tab=invoices` : `/bookings/${b.id}?tab=${b.next_step.target === 'quote' ? 'quote' : b.next_step.target}`
}
/** KPI click: switch the list to the matching tab and bring it into view. */
function showTab(key: string) {
  tab.value = key
  revealSection('bookings-list')
}
</script>

<template>
  <div class="contents">
    <UiPageHeader
      title="Bookings"
      subtitle="From first quote to final payment. A booking becomes an event once the contract is signed and any deposit is in."
    >
      <template #actions>
        <NuxtLink
          to="/bookings/packages"
          class="btn btn-strong"
        >
          Packages &amp; rates
        </NuxtLink>
        <button
          v-if="can('book', 'edit')"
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

    <section
      class="grid gap-3"
      style="grid-template-columns: repeat(auto-fit, minmax(min(190px, 100%), 1fr))"
    >
      <UiStatCard
        :loading="loading"
        label="Quotes out"
        icon="i-lucide-file-text"
        aria-label="Show quotes"
        :value="kpis.quotes_count"
        :sub="canSeeRevenue ? `${peso(kpis.quotes_total)} if all accepted` : undefined"
        value-class="text-[34px]"
        @click="showTab('quote')"
      />
      <UiStatCard
        :loading="loading"
        label="Awaiting signature"
        icon="i-lucide-pen-line"
        aria-label="Show contracts awaiting signature"
        :value="kpis.awaiting_count"
        :sub="kpis.awaiting_note"
        value-class="text-[34px]"
        @click="showTab('contract')"
      />
      <UiStatCard
        v-if="canSeeRevenue"
        :loading="loading"
        variant="blue"
        label="Confirmed & upcoming"
        icon="i-lucide-circle-check"
        aria-label="Show confirmed bookings"
        :value="peso(kpis.confirmed_total)"
        :sub="`${plural(kpis.confirmed_count ?? 0, 'booking')} · deposits in`"
        value-class="text-[34px]"
        @click="showTab('confirmed')"
      />
      <UiStatCard
        v-if="canSeeRevenue"
        :loading="loading"
        variant="dark"
        label="Outstanding balance"
        icon="i-lucide-hand-coins"
        :value="peso(kpis.outstanding)"
        :sub="kpis.overdue_note"
        value-class="text-[34px]"
      />
    </section>

    <section
      id="bookings-list"
      class="card flex flex-col scroll-mt-4"
    >
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-[#DADDE3] p-4">
        <UiFilterTabs
          v-model="tab"
          :items="tabs"
          label="Filter bookings"
        />
        <div class="flex flex-wrap items-center gap-2">
          <div
            class="w-[300px] max-w-full"
            role="group"
            aria-label="Filter by event date"
          >
            <UiDateRangePicker
              v-model:start="from"
              v-model:end="to"
              placeholder="Any event date"
            />
          </div>
          <UiSearchBox
            v-model="query"
            label="Search bookings"
            placeholder="Search client or BK number"
          />
        </div>
      </div>
      <UiSkeletonTable
        v-if="loading"
        :cols="8"
      />
      <div
        v-else
        class="tbl-wrap"
      >
        <table
          class="tbl"
          style="min-width: 1120px"
        >
          <thead>
            <tr>
              <th>Booking</th><th>Dates</th><th>Stage</th>
              <template v-if="canSeeRevenue">
                <th class="text-right">
                  Total
                </th><th class="text-right">
                  Paid
                </th><th class="text-right">
                  Balance
                </th><th>Payment</th>
              </template>
              <th>Next step</th>
              <th><span class="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="b in rows"
              :key="b.id"
            >
              <td data-cell="title">
                <NuxtLink
                  :to="`/bookings/${b.id}`"
                  class="text-[15px] font-bold text-[#0B0B0C]"
                >{{ b.name }}</NuxtLink>
                <div class="sub">
                  {{ b.client.name }} · <span class="font-mono text-xs">{{ b.code }}</span>
                </div>
              </td>
              <td
                data-label="Dates"
                class="whitespace-nowrap"
              >
                {{ b.dates_label }}
                <UTooltip
                  v-if="b.clash_level"
                  :text="clashList(b).join(' / ')"
                >
                  <NuxtLink
                    :to="`/bookings/${b.id}`"
                    class="badge mt-1 flex w-fit items-center gap-1 no-underline"
                    :style="{ background: BOOKING_CLASH[b.clash_level]!.tone.bg, color: BOOKING_CLASH[b.clash_level]!.tone.fg, border: `1px solid ${BOOKING_CLASH[b.clash_level]!.tone.bd}` }"
                    :aria-label="`${clashLabel(b)}: ${clashList(b).join('; ')}`"
                  >
                    <UIcon
                      :name="BOOKING_CLASH[b.clash_level]!.icon"
                      class="size-3.5 flex-none"
                      aria-hidden="true"
                    />{{ clashLabel(b) }}
                  </NuxtLink>
                </UTooltip>
              </td>
              <td data-label="Stage">
                <UiBadge
                  :tone="BOOKING_STAGE[b.stage_key]!"
                  :label="b.stage_label"
                />
              </td>
              <template v-if="canSeeRevenue">
                <td
                  data-label="Total"
                  class="text-right font-bold whitespace-nowrap"
                >
                  {{ b.total ? peso(b.total) : '—' }}
                </td>
                <td
                  data-label="Paid"
                  class="text-right whitespace-nowrap"
                >
                  {{ b.paid ? peso(b.paid) : '—' }}
                </td>
                <td
                  data-label="Balance"
                  class="text-right whitespace-nowrap"
                  :class="b.payment.key === 'overdue' ? 'font-semibold text-[#B4121A]' : ''"
                >
                  {{ b.balance > 0 && b.stage_key !== 'cancelled' ? peso(b.balance) : '—' }}
                </td>
                <td data-label="Payment">
                  <UiBadge
                    :tone="PAYMENT_STATUS[b.payment.key] ?? TONES.grey"
                    :label="b.payment.label"
                  />
                </td>
              </template>
              <td data-label="Next step">
                <NuxtLink
                  v-if="b.next_step.target !== 'none'"
                  :to="nextLink(b)"
                  class="font-semibold"
                >{{ b.next_step.text }}</NuxtLink>
                <span
                  v-else
                  class="text-[#565B66]"
                >None</span>
              </td>
              <td
                data-cell="actions"
                class="text-right whitespace-nowrap"
              >
                <button
                  v-if="b.can_cancel && can('book', 'edit')"
                  type="button"
                  class="btn btn-red-text btn-sm"
                  aria-haspopup="dialog"
                  :aria-label="`Cancel ${b.name}`"
                  @click="askCancel(b)"
                >
                  Cancel
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <UiEmpty
        v-if="!loading && !rows.length"
        text="No bookings match."
        action="Clear filters"
        @action="clearFilters"
      />
      <div class="flex flex-wrap justify-between gap-2 border-t border-[#DADDE3] px-4 py-3 text-[13px] text-[#565B66]">
        <span>{{ rows.length }} of {{ bookings.length }} bookings</span>
        <span v-if="canSeeRevenue">Shown: <b class="text-[#0B0B0C]">{{ peso(sums.total) }}</b> booked · <b class="text-[#1D6B3C]">{{ peso(sums.paid) }}</b> paid · <b class="text-[#B4121A]">{{ peso(sums.balance) }}</b> balance</span>
      </div>
    </section>
    <BookingsNewBookingPanel v-model:open="newOpen" />
    <BookingsCancelBookingModal
      v-if="cancelling"
      v-model:open="cancelOpen"
      :booking="cancelling"
      @cancelled="onCancelled"
    />
  </div>
</template>
