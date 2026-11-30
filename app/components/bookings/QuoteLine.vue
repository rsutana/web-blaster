<script setup lang="ts">
import type { Row } from '~/types/api'

/** One quote line. A package line expands to show what it includes, straight from the rate card. */
const props = withDefaults(defineProps<{
  line: Row
  card: Row | null
  editable?: boolean
  /** Lets the office type a rate other than the rate card's. */
  rateEditable?: boolean
}>(), { editable: true, rateEditable: false })
/** `rate` fires on every keystroke; `rateCommit` once the office leaves the field or resets it, for pages that save. */
const emit = defineEmits<{ qty: [delta: number], remove: [], rate: [value: string], rateCommit: [] }>()

const l = computed(() => props.line)
const showRateInput = computed(() => props.editable && props.rateEditable)
const cardRate = computed(() => cardRateFor(l.value, props.card))
const isRateChanged = computed(() => cardRate.value != null && lineRate(l.value, props.card) !== cardRate.value)
/** A blank or non-numeric rate goes back to the rate card once the office leaves the field. */
function commitRate(e: Event) {
  const v = (e.target as HTMLInputElement).value.trim()
  if (v === '' || !Number.isFinite(Number(v)) || Number(v) < 0) {
    emit('rate', String(cardRate.value ?? 0))
  }
  emit('rateCommit')
}
function resetRate() {
  emit('rate', String(cardRate.value))
  emit('rateCommit')
}
const expanded = ref(true)
const items = computed<Row[]>(() => l.value.package_id ? (props.card?.packages.find((p: Row) => p.id === l.value.package_id)?.items ?? []) : [])
const itemCount = computed(() => items.value.filter(i => i.type !== 'crew').reduce((n, i) => n + Number(i.count), 0))
const crewCount = computed(() => items.value.filter(i => i.type === 'crew').reduce((n, i) => n + Number(i.count), 0))
const itemKey = (i: Row): string => `${i.type}:${i.equipment_class_id ?? i.case_kind_id ?? i.vehicle_type ?? i.crew_role}`
/** Case items the office has collapsed. Cases start open. */
const closedCases = ref<Record<string, boolean>>({})
const isCaseOpen = (i: Row): boolean => !closedCases.value[itemKey(i)]
function toggleCase(i: Row) {
  closedCases.value[itemKey(i)] = isCaseOpen(i)
}
</script>

<template>
  <li
    class="border-b border-[#EEF0F2] px-3 py-2 last:border-0"
    role="treeitem"
    :aria-expanded="items.length ? expanded : undefined"
  >
    <div class="flex items-center gap-2">
      <component
        :is="items.length ? 'button' : 'div'"
        :type="items.length ? 'button' : undefined"
        class="flex min-w-0 flex-1 items-start gap-2 border-0 bg-transparent p-0 text-left text-sm"
        :class="items.length ? 'cursor-pointer' : ''"
        @click="items.length && (expanded = !expanded)"
      >
        <UIcon
          :name="rateItemIcon(l, card)"
          class="mt-0.5 size-4 flex-none text-ink-500"
        />
        <span class="flex min-w-0 flex-col">
          <span class="flex flex-wrap items-center gap-x-2">
            <b>{{ l.description }}</b>
            <span
              v-if="items.length"
              class="text-[13px] text-ink-500"
            >{{ [itemCount ? plural(itemCount, 'item') : '', crewCount ? `${crewCount} crew` : ''].filter(Boolean).join(' · ') }}</span>
          </span>
          <span
            v-if="!showRateInput"
            class="text-[13px] text-ink-500"
          >
            {{ peso(l.unit_rate) }}<template v-if="!l.package_id && l.note"> · {{ l.note }}</template>
          </span>
          <span
            v-else-if="!l.package_id && l.note"
            class="text-[13px] text-ink-500"
          >{{ l.note }}</span>
          <span
            v-if="items.length"
            class="flex min-w-0 items-center gap-0.5 text-[12px] text-ink-500"
          >
            <UIcon
              :name="expanded ? 'i-lucide-chevron-down' : 'i-lucide-chevron-right'"
              class="size-3.5 flex-none"
            />
            <span class="truncate">{{ expanded ? 'Hide contents' : `Includes ${items.map(i => `${i.count} ${i.name}`).join(', ')}` }}</span>
          </span>
        </span>
      </component>
      <div class="flex flex-none items-center gap-1">
        <button
          v-if="editable"
          type="button"
          :aria-label="`Fewer ${l.description}`"
          class="size-8 cursor-pointer rounded border border-[#B9BEC7] bg-white font-bold"
          @click="emit('qty', -1)"
        >
          −
        </button>
        <span class="min-w-6 text-center font-semibold">{{ l.qty }}</span>
        <button
          v-if="editable"
          type="button"
          :aria-label="`More ${l.description}`"
          class="size-8 cursor-pointer rounded border border-[#B9BEC7] bg-white font-bold"
          @click="emit('qty', 1)"
        >
          +
        </button>
      </div>
      <span class="w-20 flex-none text-right text-sm font-bold">{{ peso(lineRate(l, card) * l.qty) }}</span>
      <button
        v-if="editable"
        type="button"
        :aria-label="`Remove ${l.description}`"
        class="inline-flex size-8 flex-none cursor-pointer items-center justify-center rounded border border-[#DADDE3] bg-white text-[#B4121A]"
        @click="emit('remove')"
      >
        <UIcon
          name="i-lucide-x"
          class="size-4"
        />
      </button>
    </div>
    <div
      v-if="showRateInput"
      class="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 pl-6 text-[13px] text-ink-500"
    >
      <label class="inline-flex items-center gap-1">
        <span>Rate ₱</span>
        <input
          :value="l.unit_rate"
          inputmode="decimal"
          :aria-label="`Rate for ${l.description}`"
          class="ctl ctl-sm"
          style="width: 104px; min-height: 32px"
          @input="emit('rate', ($event.target as HTMLInputElement).value)"
          @change="commitRate"
        >
      </label>
      <template v-if="isRateChanged">
        <span>Rate card {{ peso(cardRate) }}</span>
        <button
          type="button"
          class="cursor-pointer border-0 bg-transparent p-0 font-semibold text-blaster-500 underline"
          @click="resetRate"
        >
          Reset
        </button>
      </template>
    </div>
    <ul
      v-if="items.length && expanded"
      role="group"
      class="m-0 mt-1 ml-[7px] flex list-none flex-col border-l-2 border-dashed border-[#DADDE3] p-0 pl-4"
    >
      <template
        v-for="g in groupPackageItems(items)"
        :key="g.key"
      >
        <li
          role="none"
          class="pt-4 pb-1 text-[11px] font-bold tracking-wide text-ink-500 uppercase first:pt-1"
        >
          {{ g.label }}
        </li>
        <li
          v-for="i in g.items"
          :key="itemKey(i)"
          role="treeitem"
          :aria-expanded="i.type === 'case' ? isCaseOpen(i) : undefined"
          class="py-1 text-sm"
        >
          <div class="flex items-start justify-between gap-3">
            <component
              :is="i.type === 'case' ? 'button' : 'span'"
              :type="i.type === 'case' ? 'button' : undefined"
              class="flex min-w-0 items-start gap-2 border-0 bg-transparent p-0 text-left text-sm"
              :class="i.type === 'case' ? 'cursor-pointer' : ''"
              @click="i.type === 'case' && toggleCase(i)"
            >
              <UIcon
                :name="rateItemIcon(i, card)"
                class="mt-0.5 size-4 flex-none text-ink-500"
              />
              <span class="flex min-w-0 flex-col">
                <span>
                  <span :class="i.type === 'case' ? 'font-semibold' : ''">{{ i.name }}</span>
                  <span class="text-[13px] text-ink-500"> ×{{ i.count }}</span>
                </span>
                <span
                  v-if="i.type === 'case'"
                  class="flex items-center gap-0.5 text-[12px] text-ink-500"
                >
                  <UIcon
                    :name="isCaseOpen(i) ? 'i-lucide-chevron-down' : 'i-lucide-chevron-right'"
                    class="size-3.5 flex-none"
                  />
                  {{ caseContents(i.contents) ? `Each holds ${caseContents(i.contents)}` : 'Nothing packed yet' }}
                </span>
              </span>
            </component>
            <span
              v-if="l.qty > 1"
              class="flex-none text-[13px] font-semibold text-ink-600"
            >{{ i.count * l.qty }} total</span>
          </div>
          <ul
            v-if="i.type === 'case' && isCaseOpen(i)"
            role="group"
            class="m-0 mt-1 ml-[30px] flex list-none flex-col border-l-2 border-dashed border-[#DADDE3] p-0 pl-4"
          >
            <li
              v-for="piece in casePieces(i.contents)"
              :key="piece.key"
              role="treeitem"
              class="flex min-w-0 items-center gap-2 py-1 text-sm"
            >
              <UIcon
                :name="rateItemIcon({ type: 'class', equipment_class_id: piece.equipment_class_id }, card)"
                class="size-4 flex-none text-ink-500"
              />
              <span>{{ piece.name }}</span>
            </li>
            <li
              v-if="!casePieces(i.contents).length"
              class="py-1 text-sm text-ink-500"
            >
              No cases of this type are packed yet.
            </li>
          </ul>
        </li>
      </template>
    </ul>
  </li>
</template>
