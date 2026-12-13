<script setup lang="ts">
import type { Row } from '~/types/api'

/** What a package holds: equipment, cases, trucks and crew with their counts, and the picker that adds more. */
const props = withDefaults(defineProps<{ card: Row, name: string, editable?: boolean }>(), { editable: true })
const emit = defineEmits<{ change: [] }>()
const items = defineModel<Row[]>({ required: true })

/** Key for a package line: its type plus the class, case type, truck type or crew role it points at. */
function lineKey(i: Row): string {
  return `${i.type ?? 'class'}:${i.equipment_class_id ?? i.case_kind_id ?? i.vehicle_type ?? i.crew_role}`
}

/** Case lines the office has collapsed, by line key. Cases start open. */
const closedCases = ref<Record<string, boolean>>({})
const isCaseOpen = (i: Row): boolean => !closedCases.value[lineKey(i)]
function toggleCase(i: Row) {
  closedCases.value[lineKey(i)] = isCaseOpen(i)
}

/** Everything a package can hold, grouped for the searchable picker. */
const addOptions = computed(() => {
  const groups = [
    [
      { type: 'label' as const, label: 'Equipment' },
      ...props.card.classes.map((c: Row) => ({ label: c.name, value: `class:${c.id}`, icon: gearIcon(c.name, c.category), description: `${c.category_label} · ${c.free_today} of ${c.owned} free today` }))
    ],
    [
      { type: 'label' as const, label: 'Cases & boxes' },
      ...(props.card.case_kinds ?? []).map((k: Row) => ({ label: k.name, value: `case:${k.id}`, icon: 'i-lucide-package', description: [caseContents(k.contents) ? `${caseContents(k.contents)} each` : 'Nothing packed yet', `${k.free_today} of ${k.owned} free`].join(' · ') }))
    ],
    [
      { type: 'label' as const, label: 'Trucks' },
      ...(props.card.vehicle_types ?? []).map((v: Row) => ({ label: v.label, value: `truck:${v.type}`, icon: 'i-lucide-truck', description: `${v.free_today} of ${v.owned} free today` }))
    ],
    [
      { type: 'label' as const, label: 'Crew' },
      ...(props.card.crew_roles ?? []).map((r: Row) => ({ label: r.label, value: `crew:${r.value}`, icon: 'i-lucide-hard-hat', description: 'A role to fill with a real person on the event' }))
    ]
  ]
  return groups.filter(g => g.length > 1)
})

/** The package line for a picker value like `class:12`. */
function lineFor(value: string): Row | null {
  const [type, id] = value.split(':')
  if (type === 'class') {
    const cls = props.card.classes.find((c: Row) => String(c.id) === id)
    return cls ? { type, equipment_class_id: cls.id, category: cls.category, name: cls.name } : null
  }
  if (type === 'case') {
    const kind = props.card.case_kinds.find((k: Row) => String(k.id) === id)
    return kind ? { type, case_kind_id: kind.id, name: kind.name, contents: kind.contents } : null
  }
  if (type === 'truck') {
    const vt = props.card.vehicle_types.find((v: Row) => v.type === id)
    return vt ? { type, vehicle_type: vt.type, name: vt.label } : null
  }
  const role = (props.card.crew_roles ?? []).find((r: Row) => r.value === id)
  return role ? { type, crew_role: role.value, name: role.label } : null
}

/** Adds a line, or bumps the count when the package already has it. */
function add(value: string | null) {
  const line = value ? lineFor(value) : null
  if (!line) {
    return
  }
  const existing = items.value.find(i => lineKey(i) === lineKey(line))
  if (existing) {
    existing.count++
  } else {
    items.value.push({ ...line, count: 1 })
  }
  emit('change')
}

function remove(i: Row) {
  items.value = items.value.filter(x => x !== i)
  emit('change')
}

/** An empty or invalid count goes back to 1. */
function fixCount(i: Row) {
  i.count = Math.max(1, Math.floor(Number(i.count) || 1))
}
</script>

<template>
  <div class="flex flex-col gap-3">
    <ul
      class="m-0 flex list-none flex-col p-0 text-sm"
      role="tree"
      :aria-label="`${name} contents`"
    >
      <template
        v-for="g in groupPackageItems(items)"
        :key="g.key"
      >
        <li
          role="none"
          class="flex items-center gap-1.5 pt-6 pb-1.5 text-[12px] font-bold tracking-wide text-ink-500 uppercase first:pt-1"
        >
          {{ g.label }}
          <span class="font-semibold">· {{ g.items.reduce((n: number, i: Row) => n + Number(i.count || 0), 0) }}</span>
        </li>
        <li
          v-for="i in g.items"
          :key="lineKey(i)"
          class="border-b border-dashed border-[#DADDE3] py-1.5"
          role="treeitem"
          :aria-expanded="i.type === 'case' ? isCaseOpen(i) : undefined"
        >
          <div class="flex items-center justify-between gap-2">
            <component
              :is="i.type === 'case' ? 'button' : 'span'"
              :type="i.type === 'case' ? 'button' : undefined"
              class="flex min-w-0 items-start gap-2 border-0 bg-transparent p-0 text-left text-sm"
              :class="i.type === 'case' ? 'cursor-pointer' : ''"
              @click="i.type === 'case' && toggleCase(i)"
            >
              <UIcon
                :name="rateItemIcon(i, card)"
                class="mt-0.5 size-4 flex-none text-[#565B66]"
              />
              <span class="flex flex-col">
                <span class="flex flex-wrap items-center gap-x-2">
                  <span :class="i.type === 'case' ? 'font-semibold' : ''">{{ i.name }}</span>
                </span>
                <span
                  v-if="i.type === 'case'"
                  class="flex items-center gap-0.5 text-[12px] text-[#565B66]"
                >
                  <UIcon
                    :name="isCaseOpen(i) ? 'i-lucide-chevron-down' : 'i-lucide-chevron-right'"
                    class="size-3.5 flex-none"
                  />
                  {{ caseContents(i.contents) ? `Each holds ${caseContents(i.contents)}` : 'No cases of this type packed yet' }}
                </span>
              </span>
            </component>
            <span class="flex flex-none items-center gap-1">
              <b>×</b><input
                v-model.number="i.count"
                type="number"
                min="1"
                class="ctl ctl-sm"
                style="width: 64px; min-height: 32px"
                :aria-label="`${i.name} count`"
                :disabled="!editable"
                @input="emit('change')"
                @change="fixCount(i)"
              >
              <button
                v-if="editable"
                type="button"
                aria-label="Remove"
                class="inline-flex size-8 cursor-pointer items-center justify-center rounded border border-[#DADDE3] bg-white text-[#B4121A]"
                @click="remove(i)"
              >
                <UIcon
                  name="i-lucide-x"
                  class="size-3.5"
                />
              </button>
            </span>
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
                :name="rateItemIcon({ equipment_class_id: piece.equipment_class_id }, card)"
                class="size-4 flex-none text-[#565B66]"
              />
              <span>{{ piece.name }}</span>
            </li>
            <li
              v-if="!(i.contents ?? []).length"
              class="py-1 text-sm text-[#565B66]"
            >
              No cases of this type are packed yet.
            </li>
          </ul>
        </li>
      </template>
      <li
        v-if="!items.length"
        class="py-1.5 text-[#565B66]"
      >
        No contents yet. Add equipment, cases, trucks or crew below.
      </li>
    </ul>
    <USelectMenu
      v-if="editable"
      :model-value="null"
      :items="addOptions"
      value-key="value"
      :filter-fields="['label', 'description']"
      :search-input="{ placeholder: 'Search equipment, cases, trucks, crew…', icon: 'i-lucide-search' }"
      icon="i-lucide-plus"
      placeholder="Add equipment, case, truck or crew"
      size="lg"
      class="w-full"
      :content="{ align: 'start' }"
      :ui="{ content: 'min-w-72', itemDescription: 'text-xs' }"
      aria-label="Add to package"
      @update:model-value="add"
    >
      <template #empty>
        Nothing matches. Add gear in Equipment or a case in Logistics.
      </template>
    </USelectMenu>
  </div>
</template>
