<script setup lang="ts">
import type { Row } from '~/types/api'

definePageMeta({ layout: 'crew', crewHome: true, title: 'Crew home' })
useHead({ title: 'Crew home · Blaster Pro Audio' })

const api = useApi()
const { notify, fail } = useNotify()
const { user } = useAuthUser()
const { logout } = useSanctumAuth()

const home = ref<Row | null>(null)
const clocking = ref(false)

async function load() {
  home.value = (await api.get<{ data: Row }>('/crew-home')).data
}
onMounted(load)

function position(): Promise<GeolocationPosition | null> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) {
      resolve(null)
      return
    }
    navigator.geolocation.getCurrentPosition(resolve, () => resolve(null), { enableHighAccuracy: true, timeout: 10000 })
  })
}

/** Daily-paid crew build up a long list, so only the latest runs show at first. */
const PAYOUTS_SHOWN = 3
const isAllPayouts = ref(false)
const payouts = computed<Row[]>(() => isAllPayouts.value ? home.value?.payouts ?? [] : (home.value?.payouts ?? []).slice(0, PAYOUTS_SHOWN))

/** Ticks so "on the clock 2h 05m" stays current while the page is open. */
const now = ref(Date.now())
let ticker: ReturnType<typeof setInterval> | undefined
onMounted(() => {
  ticker = setInterval(() => (now.value = Date.now()), 30000)
})
onBeforeUnmount(() => clearInterval(ticker))

const duration = (minutes: number) => minutes < 60 ? `${minutes}m` : `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, '0')}m`
const onClockMinutes = computed(() => {
  const t = home.value?.time
  const open = t?.since_at ? Math.max(0, Math.round((now.value - new Date(t.since_at).getTime()) / 60000)) : 0
  return (t?.worked_minutes ?? 0) + open
})

/** Time out asks first: a stray tap would end the day's record. */
const timeOutOpen = ref(false)

async function clock(type: 'in' | 'out') {
  clocking.value = true
  try {
    const pos = await position()
    const res = await api.post<{ data: Row }>('/time-logs', {
      type,
      event_id: home.value?.today?.event_id ?? null,
      latitude: pos?.coords.latitude ?? null,
      longitude: pos?.coords.longitude ?? null,
      accuracy: pos?.coords.accuracy ?? null,
      location_label: home.value?.today?.venue ?? null,
      is_on_site: !!pos
    })
    timeOutOpen.value = false
    await load()
    if (type === 'in') {
      notify(`Clocked in ${home.value?.time.since_label ?? ''}${pos ? ' with your location' : ' (location not shared)'}.`, () => undoClockIn(res.data.id))
    } else {
      notify(`Clocked out. ${duration(home.value?.time.worked_minutes ?? 0)} today. Thanks!`)
    }
  } catch (e) {
    fail(e)
  } finally {
    clocking.value = false
  }
}

/** Time in has no confirmation, so a mistaken tap can be taken back for a few minutes. */
async function undoClockIn(id: number) {
  try {
    await api.del(`/time-logs/${id}`)
    await load()
    notify('Clock-in removed.')
  } catch (e) {
    fail(e)
  }
}
</script>

<template>
  <div class="contents">
    <header class="bg-[#0B0B0C] px-5 pt-4 pb-5 text-white">
      <div class="flex items-center justify-between">
        <img
          src="/logo.png"
          alt="Blaster Pro Audio Touring Group"
          class="h-auto w-[150px]"
        >
        <button
          type="button"
          class="min-h-11 cursor-pointer rounded-md border border-[#3B3F47] bg-transparent px-3.5 text-sm font-semibold text-white"
          @click="logout()"
        >
          Sign out
        </button>
      </div>
      <div class="mt-4 text-sm text-[#C9CCD2]">
        Crew · {{ home?.person?.role_label ?? user?.role_label }}
      </div>
      <h1 class="font-display m-0 text-[32px] leading-none font-extrabold uppercase">
        Hi, {{ home?.person?.first_name ?? user?.first_name }}
      </h1>
    </header>

    <UiSkeletonPage
      v-if="!home"
      variant="mobile"
    />
    <main
      v-else
      class="flex flex-col gap-3 p-4"
    >
      <NuxtLink
        v-for="t in home.trips ?? []"
        :key="t.id"
        :to="`/drive/${t.id}`"
        class="flex items-center gap-3 rounded-lg bg-[#0B0B0C] p-4 text-white no-underline hover:text-white"
      >
        <UIcon
          name="i-lucide-truck"
          class="size-7 flex-none"
        />
        <span class="min-w-0 flex-1">
          <span class="eyebrow block text-[#C9CCD2]">{{ t.is_driver ? 'You\'re driving' : 'You\'re riding along' }} · {{ t.status_label }}</span>
          <b class="block text-[17px]">{{ t.direction === 'return' ? 'Back to' : 'To' }} {{ t.destination?.name ?? '?' }}</b>
          <span class="block text-sm text-[#C9CCD2]">{{ t.event.name }}{{ t.to_event ? ` → ${t.to_event.name}` : '' }} · {{ t.vehicle?.name ?? 'truck not set' }}{{ t.scheduled_label && t.status === 'loading' ? ` · leaves ${t.scheduled_label}` : '' }}</span>
        </span>
        <UIcon
          name="i-lucide-chevron-right"
          class="size-5"
        />
      </NuxtLink>

      <section
        v-if="home.today"
        class="card flex flex-col gap-2.5 p-4"
      >
        <div class="flex items-center justify-between">
          <span class="eyebrow font-bold text-[#565B66]">Today</span>
          <span class="badge bg-[#C4141C] text-white"><span class="size-2 rounded-full bg-white" />{{ home.today.day_label }}</span>
        </div>
        <h2 class="font-display m-0 text-[26px] leading-none font-extrabold uppercase">
          {{ home.today.name }}
        </h2>
        <div class="text-[15px]">
          {{ home.today.venue }}
        </div>
        <div class="text-sm text-[#565B66]">
          {{ home.today.call }}{{ home.today.is_lead ? ' · You\'re the event lead' : '' }}
        </div>
        <div class="text-sm">
          Your rate here: <b>{{ home.today.rate_label }}</b>
        </div>
        <div
          v-if="home.today.host_label"
          class="text-sm text-[#565B66]"
        >
          {{ home.today.host_label }} · shared with the other bookings here
        </div>
        <div
          v-if="(home.today_slots ?? []).length > 1"
          class="flex flex-col gap-1.5 border-t border-[#DADDE3] pt-2.5"
        >
          <span class="text-sm font-semibold">You're on {{ home.today_slots.length }} bookings today, each paid separately:</span>
          <ul class="m-0 flex list-none flex-col gap-1 p-0 text-sm">
            <li
              v-for="slot in home.today_slots"
              :key="slot.event_id"
              class="flex flex-wrap justify-between gap-x-2"
            >
              <span><b>{{ slot.call_time ? slot.call.replace('Call ', '') : '—' }}</b> · {{ slot.name }}</span>
              <span class="text-[#565B66]">{{ slot.rate_label }}</span>
            </li>
          </ul>
        </div>
      </section>

      <section
        v-if="home.today"
        aria-labelledby="time-h"
        class="card flex flex-col gap-3 p-4"
      >
        <h2
          id="time-h"
          class="eyebrow m-0 font-bold text-[#565B66]"
        >
          My time
        </h2>
        <div class="flex items-center gap-3">
          <span
            aria-hidden="true"
            class="flex size-10 flex-none items-center justify-center rounded-full"
            :class="home.time.state === 'in' ? 'bg-[#E2F2E8] text-[#1D6B3C]' : home.time.state === 'out' ? 'bg-[#F2F3F5] text-[#3B3F47]' : 'bg-[#F2F3F5] text-[#9AA0AB]'"
          >
            <UIcon
              :name="home.time.state === 'in' ? 'i-lucide-clock' : home.time.state === 'out' ? 'i-lucide-circle-check' : 'i-lucide-circle-dashed'"
              class="size-5"
            />
          </span>
          <div class="min-w-0 flex-1">
            <b class="block text-[17px] leading-tight">{{ home.time.state === 'in' ? 'On the clock' : home.time.state === 'out' ? `Clocked out ${home.time.out_label}` : 'Not clocked in' }}</b>
            <span
              class="block text-sm"
              :class="home.time.state === 'in' ? 'text-[#1D6B3C]' : 'text-[#565B66]'"
            >{{ home.time.state === 'in' ? `Since ${home.time.since_label} · ${duration(onClockMinutes)}` : home.time.state === 'out' ? `${duration(home.time.worked_minutes)} today` : home.today.call }}</span>
          </div>
          <button
            v-if="home.time.state === 'in'"
            type="button"
            class="btn btn-secondary btn-sm flex-none"
            aria-haspopup="dialog"
            :disabled="clocking"
            @click="timeOutOpen = true"
          >
            <UIcon
              name="i-lucide-log-out"
              class="size-4"
            />Time out…
          </button>
          <button
            v-else
            type="button"
            class="btn btn-dark btn-sm flex-none"
            :disabled="clocking"
            @click="clock('in')"
          >
            <UIcon
              :name="clocking ? 'i-lucide-loader-circle' : 'i-lucide-log-in'"
              class="size-4"
              :class="{ 'animate-spin': clocking }"
            />{{ home.time.state === 'out' ? 'Time in again' : 'Time in' }}
          </button>
        </div>
      </section>

      <section
        v-if="home.today"
        aria-labelledby="gear-h"
        class="card flex flex-col gap-3 p-4"
      >
        <div class="flex items-center justify-between gap-2">
          <h2
            id="gear-h"
            class="eyebrow m-0 font-bold text-[#565B66]"
          >
            Equipment
          </h2>
          <span class="text-sm">{{ plural(home.today.items_total, 'item') }} on this event · <b>{{ home.today.items_out }} still out</b></span>
        </div>
        <NuxtLink
          v-if="home.today.is_scan_allowed"
          to="/scan"
          class="font-display flex min-h-16 items-center justify-center gap-2.5 rounded-md bg-[#2F5596] text-[22px] font-extrabold text-white uppercase no-underline hover:text-white"
        >
          <UIcon
            name="i-lucide-qr-code"
            class="size-6"
          />Scan equipment
        </NuxtLink>
        <p
          v-else
          class="m-0 rounded-md border border-[#DADDE3] px-3.5 py-2.5 text-sm text-[#565B66]"
        >
          Scanning is turned off for you on this event. Ask the office if you need it.
        </p>
      </section>

      <UiDialog
        v-if="home.today"
        v-model:open="timeOutOpen"
        title="Time out now?"
        :subtitle="home.today.name"
        icon="i-lucide-log-out"
      >
        <p class="m-0 text-[15px]">
          You've been on the clock since <b>{{ home.time.since_label }}</b> · <b>{{ duration(onClockMinutes) }}</b>.
        </p>
        <p class="m-0 text-sm text-[#565B66]">
          Only time out when you're done for the day. The office sees this on the event's attendance.
        </p>
        <template #footer>
          <button
            type="button"
            class="btn btn-secondary"
            @click="timeOutOpen = false"
          >
            Cancel
          </button>
          <button
            type="button"
            class="btn btn-dark"
            :disabled="clocking"
            @click="clock('out')"
          >
            <UIcon
              :name="clocking ? 'i-lucide-loader-circle' : 'i-lucide-log-out'"
              class="size-4"
              :class="{ 'animate-spin': clocking }"
            />Time out
          </button>
        </template>
      </UiDialog>
      <section
        v-else
        class="card flex flex-col gap-2.5 p-4"
      >
        <span class="eyebrow font-bold text-[#565B66]">Today</span>
        <p class="m-0 text-[15px]">
          No event today. Your next one is below.
        </p>
        <NuxtLink
          to="/scan"
          class="btn btn-primary btn-phone"
        >
          <UIcon
            name="i-lucide-qr-code"
            class="size-5"
          />Scan equipment
        </NuxtLink>
      </section>

      <section class="card flex flex-col gap-2 p-4">
        <h2 class="h-section m-0 text-lg">
          My pay · {{ home.pay.cutoff }}
        </h2>
        <div
          v-for="e in home.pay.events"
          :key="e.label"
          class="flex justify-between text-[15px]"
        >
          <span>{{ e.label.split(' · ')[1] ?? e.label }}{{ home.today ? ' (so far)' : '' }}</span><span>{{ peso(e.gross) }}</span>
        </div>
        <div
          v-if="home.pay.advance"
          class="flex justify-between text-[15px]"
        >
          <span>Cash advance installment</span><span class="text-[#B4121A]">− {{ peso(home.pay.advance) }}</span>
        </div>
        <div
          v-if="home.pay.deductions"
          class="flex justify-between text-[15px]"
        >
          <span>Other deductions</span><span class="text-[#B4121A]">− {{ peso(home.pay.deductions) }}</span>
        </div>
        <div class="flex items-baseline justify-between border-t-2 border-[#0B0B0C] pt-2">
          <span class="font-semibold">{{ home.pay.is_paid ? 'Paid' : home.pay.payslip_id ? 'Net pay' : 'Estimated net' }}</span>
          <span class="figure text-[30px] text-[#2F5596]">{{ peso(home.pay.net) }}</span>
        </div>
        <div class="text-[13px] text-[#565B66]">
          Payday {{ home.pay.payday }}<template v-if="home.pay.advance_left">
            · Advance left after: {{ peso(home.pay.advance_left) }}
          </template>
        </div>
        <NuxtLink
          v-if="home.pay.payslip_id"
          :to="`/payslips/${home.pay.payslip_id}?from=crew`"
          class="btn btn-secondary btn-sm"
          :aria-label="`View payslip for ${home.pay.cutoff}`"
        >
          <UIcon
            name="i-lucide-eye"
            class="size-4"
          />View payslip
        </NuxtLink>

        <template v-if="home.payouts?.length">
          <h3 class="eyebrow m-0 mt-2 border-t border-[#DADDE3] pt-3 font-bold text-[#565B66]">
            Past pay
          </h3>
          <ul class="m-0 flex list-none flex-col gap-3 p-0">
            <li
              v-for="r in payouts"
              :key="r.id"
              class="flex items-center gap-3"
            >
              <div class="min-w-0 flex-1">
                <div class="flex items-baseline justify-between gap-2 text-[15px]">
                  <span>{{ r.cutoff }}</span><b>{{ peso(r.net) }}</b>
                </div>
                <div class="text-[13px] text-[#565B66]">
                  {{ r.status_label }}
                </div>
              </div>
              <NuxtLink
                :to="`/payslips/${r.id}?from=crew`"
                class="btn btn-secondary btn-sm flex-none"
                :aria-label="`View payslip for ${r.cutoff}`"
              >
                <UIcon
                  name="i-lucide-eye"
                  class="size-4"
                />View
              </NuxtLink>
            </li>
          </ul>
          <button
            v-if="home.payouts.length > PAYOUTS_SHOWN"
            type="button"
            class="min-h-11 cursor-pointer border-0 bg-transparent p-0 text-sm font-semibold text-[#2F5596]"
            :aria-expanded="isAllPayouts"
            @click="isAllPayouts = !isAllPayouts"
          >
            {{ isAllPayouts ? 'Show fewer' : `Show all ${home.payouts.length}` }}
          </button>
        </template>
      </section>

      <section
        v-if="home.next"
        class="card flex items-center gap-3.5 p-4"
      >
        <div class="flex h-[52px] w-12 flex-none flex-col items-center justify-center rounded-md bg-[#0B0B0C] text-white">
          <span class="text-[11px] font-bold text-[#ED1B24]">{{ home.next.month }}</span>
          <span class="font-display text-2xl leading-none font-extrabold">{{ home.next.day }}</span>
        </div>
        <div class="flex-1">
          <div class="eyebrow text-[#565B66]">
            Next
          </div>
          <div class="font-semibold">
            {{ home.next.name }}
          </div>
          <div class="text-sm text-[#565B66]">
            {{ home.next.city }} · {{ home.next.rate_label }}
          </div>
        </div>
      </section>
      <NuxtLink
        to="/calendar"
        class="px-1 text-sm font-semibold"
      >See all my events &amp; past pay</NuxtLink>
    </main>
  </div>
</template>
