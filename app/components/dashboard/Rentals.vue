<script setup lang="ts">
import type { Row } from '~/types/api'

/** `rentals` is the dashboard's list of gear out or reserved, overdue first. The card shows the first ten; the rest open in a dialog. */
const props = defineProps<{ rentals: Row[] }>()
const LIMIT = 10
const open = ref(false)

const shown = computed(() => props.rentals.slice(0, LIMIT))
const groups = computed(() => [
  { key: 'overdue', label: 'Overdue', dot: '#C4141C', items: props.rentals.filter(r => r.is_overdue) },
  { key: 'progress', label: 'In progress', dot: '#2F5596', items: props.rentals.filter(r => !r.is_overdue) }
].filter(g => g.items.length))
</script>

<template>
  <div class="flex flex-col">
    <h3 class="h-section mt-1 mb-0 text-base">
      Rentals in progress
    </h3>
    <ul
      class="m-0 grid list-none gap-x-6 p-0"
      style="grid-template-columns: repeat(auto-fit, minmax(min(220px, 100%), 1fr))"
    >
      <li
        v-for="(r, i) in shown"
        :key="i"
        class="flex min-w-0 flex-col border-b border-[#EEF0F2] py-2 text-sm"
      >
        <NuxtLink
          :to="`/events/${r.event_id}`"
          class="truncate font-semibold"
          :class="r.is_overdue ? 'text-[#B4121A]' : 'text-[#0B0B0C]'"
          :title="r.label"
        >{{ r.label }}</NuxtLink>
        <span
          class="text-[13px]"
          :class="r.is_overdue ? 'text-[#B4121A]' : 'text-[#565B66]'"
        >{{ r.note }}</span>
      </li>
      <li
        v-if="!rentals.length"
        class="col-span-full py-2 text-sm text-[#565B66]"
      >
        Nothing out right now.
      </li>
    </ul>
    <button
      v-if="rentals.length > LIMIT"
      type="button"
      aria-haspopup="dialog"
      class="mt-2 inline-flex cursor-pointer items-center gap-1 self-start border-0 bg-transparent p-0 text-sm font-semibold text-[#2F5596]"
      @click="open = true"
    >
      View all {{ rentals.length }} rentals · {{ rentals.length - LIMIT }} more<UIcon
        name="i-lucide-arrow-right"
        class="size-4"
      />
    </button>

    <UiDialog
      v-model:open="open"
      title="Rentals in progress"
      :subtitle="`${plural(rentals.length, 'rental')}, overdue first`"
      icon="i-lucide-truck"
      :width="720"
    >
      <section
        v-for="g in groups"
        :key="g.key"
        :aria-labelledby="`rentals-${g.key}`"
      >
        <h3
          :id="`rentals-${g.key}`"
          class="h-section m-0 flex items-center gap-2 border-b border-[#DADDE3] pb-2 text-lg"
        >
          <span
            aria-hidden="true"
            class="size-2.5 flex-none rounded-sm"
            :style="{ background: g.dot }"
          />{{ g.label }}
          <UiBadge
            :tone="TONES.grey"
            :label="String(g.items.length)"
          />
        </h3>
        <ul class="m-0 flex list-none flex-col p-0">
          <li
            v-for="(r, i) in g.items"
            :key="i"
            class="flex flex-col gap-2 border-b border-[#EEF0F2] py-3 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-4"
          >
            <div class="min-w-0">
              <div class="text-[15px] font-bold">
                {{ r.label }}
              </div>
              <div
                :class="r.is_overdue ? 'font-semibold text-[#B4121A]' : 'text-[#565B66]'"
              >
                {{ r.note }}
              </div>
            </div>
            <NuxtLink
              :to="`/events/${r.event_id}`"
              class="btn btn-secondary btn-sm flex-none self-start sm:self-center"
              :aria-label="`Open ${r.label}`"
            >Open</NuxtLink>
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
  </div>
</template>
