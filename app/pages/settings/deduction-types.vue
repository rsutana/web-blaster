<script setup lang="ts">
import type { Ref } from 'vue'
import type { Row } from '~/types/api'

definePageMeta({ module: 'payroll', level: 'edit', title: 'Deduction types' })
useHead({ title: 'Deduction types · Blaster Pro Audio' })

const api = useApi()
const { notify, fail } = useNotify()

const types = ref<Row[]>([])
const loading = ref(true)
const busy = ref(false)
const addOpen = ref(false)
/** The row whose icon is being changed. */
const iconFor = ref<number | null>(null)

async function load() {
  types.value = (await api.get<{ data: Row[] }>('/deduction-types')).data
  loading.value = false
}
onMounted(() => load().catch(fail))

/** Saves one change. False means it failed and the list was reloaded. */
async function patch(t: Row, body: Row): Promise<boolean> {
  try {
    Object.assign(t, (await api.patch<{ data: Row }>(`/deduction-types/${t.id}`, body)).data)
    return true
  } catch (e) {
    fail(e)
    await load()
    return false
  }
}

function rename(t: Row, e: Event) {
  const input = e.target as HTMLInputElement
  const label = input.value.trim()
  if (!label || label === t.label) {
    input.value = t.label
    return
  }
  patch(t, { label })
}

/** Saves the new position of every row that moved, stopping at the first failure. */
async function saveOrder(): Promise<boolean> {
  busy.value = true
  try {
    for (const [i, t] of types.value.entries()) {
      if (t.sort !== i + 1 && !(await patch(t, { sort: i + 1 }))) {
        return false
      }
    }
    return true
  } finally {
    busy.value = false
  }
}
const { row, step, announcement } = useSortableRows(types as Ref<(Row & { id: number })[]>, saveOrder, () => busy.value)

function onAdded(t: Row) {
  types.value.push(t)
  notify(`${t.label} added`)
}

/** Why a type can't be deleted, or '' when it can. */
function lockReason(t: Row): string {
  if (t.is_system) {
    return 'Used when broken or lost gear is charged to crew. Turn it off instead.'
  }
  return t.deductions_count > 0 ? `Used by ${plural(t.deductions_count, 'deduction')}. Turn it off instead.` : ''
}

async function remove(t: Row) {
  busy.value = true
  try {
    await api.del(`/deduction-types/${t.id}`)
    types.value = types.value.filter(x => x.id !== t.id)
    notify(`${t.label} deleted`)
  } catch (e) {
    fail(e)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="flex flex-wrap items-start gap-6">
    <SettingsNav class="flex-[1_1_220px] min-[901px]:sticky min-[901px]:top-8 min-[901px]:max-w-[260px]" />
    <div class="flex min-w-0 flex-[999_1_480px] flex-col gap-6">
      <UiPageHeader
        title="Deduction types"
        subtitle="The choices when you add a deduction to someone's pay, in this order. Drag a row to move it. Turn one off to hide it from new deductions; deductions that use it keep it."
        is-actions-pinned
      >
        <template #actions>
          <button
            type="button"
            class="btn btn-primary"
            aria-haspopup="dialog"
            @click="addOpen = true"
          >
            <UIcon
              name="i-lucide-plus"
              class="size-[18px]"
            />Add deduction type
          </button>
        </template>
      </UiPageHeader>

      <section
        aria-label="Deduction types"
        class="card flex flex-col"
      >
        <UiSkeletonTable
          v-if="loading"
          :cols="5"
          :rows="4"
        />
        <UiEmpty
          v-else-if="!types.length"
          text="No deduction types yet."
          action="Add deduction type"
          @action="addOpen = true"
        />
        <div
          v-else
          class="tbl-wrap"
        >
          <table
            class="tbl"
            style="min-width: 640px"
          >
            <thead>
              <tr>
                <th class="w-16">
                  Order
                </th>
                <th>Name</th>
                <th>Shown in form</th>
                <th>Used by</th>
                <th><span class="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="(t, i) in types"
                :key="t.id"
                v-bind="row(i)"
                :class="{ 'opacity-60': !t.is_active }"
              >
                <td
                  data-cell="select"
                  class="w-16"
                >
                  <SettingsDragHandle
                    :label="t.label"
                    :position="i + 1"
                    @step="(dir, handle) => step(i, dir, handle)"
                  />
                </td>
                <td data-cell="title">
                  <div class="flex gap-2">
                    <UPopover
                      :open="iconFor === t.id"
                      :content="{ align: 'start', sideOffset: 6 }"
                      @update:open="iconFor = $event ? t.id : null"
                    >
                      <button
                        type="button"
                        class="btn btn-secondary w-11 flex-none px-0"
                        :aria-label="`Change icon of ${t.label}`"
                        title="Change icon"
                      >
                        <UIcon
                          :name="t.icon"
                          class="size-5"
                        />
                      </button>
                      <template #content>
                        <div class="w-[min(336px,calc(100vw-32px))] p-3">
                          <SettingsIconPicker
                            :model-value="t.icon"
                            :name="`icon-${t.id}`"
                            @update:model-value="patch(t, { icon: $event })"
                            @pick="iconFor = null"
                          />
                        </div>
                      </template>
                    </UPopover>
                    <input
                      :value="t.label"
                      type="text"
                      maxlength="60"
                      class="ctl w-full min-w-0"
                      :aria-label="`Name of ${t.label}`"
                      @change="rename(t, $event)"
                    >
                  </div>
                </td>
                <td data-label="Shown in form">
                  <USwitch
                    :model-value="t.is_active"
                    :label="t.is_active ? 'On' : 'Off'"
                    :aria-label="`Show ${t.label} in the deduction form`"
                    :title="t.is_active ? 'Shown in the deduction form' : 'Hidden from new deductions'"
                    class="min-h-10 items-center"
                    @update:model-value="patch(t, { is_active: $event })"
                  />
                </td>
                <td data-label="Used by">
                  {{ plural(t.deductions_count ?? 0, 'deduction') }}
                </td>
                <td
                  data-cell="actions"
                  class="text-right"
                >
                  <div class="inline-flex gap-1.5">
                    <button
                      type="button"
                      class="btn btn-secondary btn-sm px-2"
                      :disabled="busy || !!lockReason(t)"
                      :title="lockReason(t) || 'Delete'"
                      :aria-label="`Delete ${t.label}`"
                      @click="remove(t)"
                    >
                      <UIcon
                        name="i-lucide-trash-2"
                        class="size-4"
                      />
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
          <p
            class="sr-only"
            aria-live="polite"
          >
            {{ announcement }}
          </p>
        </div>
      </section>
    </div>
    <SettingsDeductionTypePanel
      v-model:open="addOpen"
      @saved="onAdded"
    />
  </div>
</template>
