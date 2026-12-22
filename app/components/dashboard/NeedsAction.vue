<script setup lang="ts">
import type { Row } from '~/types/api'

/** `data` is the dashboard's `needs_action`: the total and the bookings and invoices behind it, grouped by what to do. */
defineProps<{ data: Row }>()
const { can } = useAuthUser()
const open = ref(false)

const DOT: Record<string, string> = { auto_cancel: '#C4141C', overdue_invoice: '#C4141C', to_collect: '#C98A1B', unsigned: '#2F5596', deposit_due: '#C98A1B' }
const AMOUNT_LABEL: Record<string, string> = { auto_cancel: 'Booking total', unsigned: 'Booking total' }
</script>

<template>
  <UiStatCard
    v-if="!data.count"
    label="Needs action"
    icon="i-lucide-list-checks"
    :value="0"
    :sub="data.text"
  />
  <button
    v-else
    type="button"
    aria-haspopup="dialog"
    class="flex min-h-[124px] cursor-pointer flex-col gap-2.5 rounded-lg border border-[#DADDE3] bg-white p-[18px] text-left font-sans text-[#0B0B0C] hover:border-[#9AA0AB] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F5596]"
    @click="open = true"
  >
    <span class="flex w-full items-start justify-between gap-3">
      <span class="eyebrow text-[#565B66]">Needs action</span>
      <span
        aria-hidden="true"
        class="grid size-9 flex-none place-items-center rounded-md bg-[#FDECEC] text-[#B4121A]"
      ><UIcon
        name="i-lucide-list-checks"
        class="size-5"
      /></span>
    </span>
    <span class="figure -mt-1.5 text-[44px] text-[#B4121A]">{{ data.count }}</span>
    <span
      role="list"
      class="flex w-full flex-col"
    >
      <span
        v-for="g in data.groups"
        :key="g.key"
        role="listitem"
        class="flex items-center justify-between gap-3 border-b border-[#EEF0F2] py-1.5 text-sm"
      >
        <span class="flex min-w-0 items-center gap-2"><span
          aria-hidden="true"
          class="size-2.5 flex-none rounded-sm"
          :style="{ background: DOT[g.key] }"
        />{{ g.label }}</span>
        <b>{{ g.count }}</b>
      </span>
    </span>
    <span class="mt-auto flex items-center gap-1 text-sm font-semibold text-[#2F5596]">View details<UIcon
      name="i-lucide-arrow-right"
      class="size-4"
    /></span>
  </button>

  <UiDialog
    v-model:open="open"
    title="Needs action"
    :subtitle="`${plural(data.count, 'item')} waiting on you, most urgent first`"
    icon="i-lucide-list-checks"
    :width="720"
  >
    <section
      v-for="g in data.groups"
      :key="g.key"
      :aria-labelledby="`needs-${g.key}`"
    >
      <h3
        :id="`needs-${g.key}`"
        class="h-section m-0 flex items-center gap-2 border-b border-[#DADDE3] pb-2 text-lg"
      >
        <span
          aria-hidden="true"
          class="size-2.5 flex-none rounded-sm"
          :style="{ background: DOT[g.key] }"
        />{{ g.label }}
        <UiBadge
          :tone="TONES.grey"
          :label="String(g.count)"
        />
      </h3>
      <ul class="m-0 flex list-none flex-col p-0">
        <li
          v-for="i in g.items"
          :key="i.id"
          class="flex flex-col gap-2 border-b border-[#EEF0F2] py-3 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-4"
        >
          <div class="min-w-0">
            <div class="text-[15px] font-bold">
              {{ i.name }}
            </div>
            <div class="text-[#565B66]">
              {{ i.client }} · {{ i.dates }}
            </div>
            <div class="font-mono text-[13px] text-[#565B66]">
              {{ i.code }}
            </div>
          </div>
          <div class="flex flex-none items-center justify-between gap-4">
            <div class="sm:text-right">
              <div
                class="font-semibold"
                :class="i.is_overdue || g.key === 'auto_cancel' ? 'text-[#B4121A]' : ''"
              >
                {{ i.note }}
              </div>
              <div
                v-if="i.amount !== null"
                class="text-[#565B66]"
              >
                {{ AMOUNT_LABEL[g.key] ?? 'To collect' }} <b class="text-[#0B0B0C]">{{ peso(i.amount) }}</b>
              </div>
            </div>
            <NuxtLink
              v-if="can('book')"
              :to="`/bookings/${i.booking_id}?tab=${i.tab}`"
              class="btn btn-secondary btn-sm"
              :aria-label="`Open ${i.name}, ${i.code}`"
            >Open</NuxtLink>
          </div>
        </li>
      </ul>
    </section>
    <template #footer>
      <button
        type="button"
        class="btn btn-secondary"
        @click="open = false"
      >
        Close
      </button>
    </template>
  </UiDialog>
</template>
