<script setup lang="ts">
import type { Row } from '~/types/api'

/** What a package includes, read only: equipment, trucks and crew with counts. Cases open to show each piece inside. */
withDefaults(defineProps<{
  items: Row[]
  card?: Row | null
  /** How many of the package are booked; above 1, each line also shows its total. */
  qty?: number
}>(), { card: null, qty: 1 })

const itemKey = (i: Row): string => `${i.type}:${i.equipment_class_id ?? i.case_kind_id ?? i.vehicle_type ?? i.crew_role}`
/** Cases the reader has collapsed. Cases start open. */
const closedCases = ref<Record<string, boolean>>({})
const isCaseOpen = (i: Row): boolean => !closedCases.value[itemKey(i)]
function toggleCase(i: Row) {
  closedCases.value[itemKey(i)] = isCaseOpen(i)
}
</script>

<template>
  <ul class="m-0 flex list-none flex-col p-0">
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
        class="break-inside-avoid py-1 text-sm"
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
                  class="no-print size-3.5 flex-none"
                />
                {{ caseContents(i.contents) ? `Each holds ${caseContents(i.contents)}` : 'Nothing packed yet' }}
              </span>
            </span>
          </component>
          <span
            v-if="qty > 1"
            class="flex-none text-[13px] font-semibold text-ink-600"
          >{{ i.count * qty }} total</span>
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
              :name="rateItemIcon({ type: 'class', equipment_class_id: piece.equipment_class_id, name: piece.name }, card)"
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
</template>
