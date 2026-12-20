<script setup lang="ts">
import type { Ref } from 'vue'
import type { Row } from '~/types/api'

definePageMeta({ module: 'book', level: 'edit', title: 'Add-ons & surcharges' })
useHead({ title: 'Add-ons & surcharges · Blaster Pro Audio' })

const api = useApi()
const { notify, fail } = useNotify()

const rows = ref<Row[]>([])
const loading = ref(true)
const busy = ref(false)
const panelOpen = ref(false)
const editing = ref<Row | null>(null)
const deleting = ref<Row | null>(null)
const deleteOpen = computed({
  get: () => deleting.value !== null,
  set: (v) => {
    if (!v) {
      deleting.value = null
    }
  }
})

async function load() {
  rows.value = (await api.get<{ data: Row[] }>('/surcharges')).data
  loading.value = false
}
onMounted(() => load().catch(fail))

function edit(s: Row | null) {
  editing.value = s
  panelOpen.value = true
}

/** Saves one change. False means it failed and the list was reloaded. */
async function patch(s: Row, body: Row): Promise<boolean> {
  try {
    Object.assign(s, (await api.patch<{ data: Row }>(`/surcharges/${s.id}`, body)).data)
    return true
  } catch (e) {
    fail(e)
    await load()
    return false
  }
}

/** Saves the new position of every row that moved, stopping at the first failure. */
async function saveOrder(): Promise<boolean> {
  busy.value = true
  try {
    for (const [i, s] of rows.value.entries()) {
      if (s.sort !== i + 1 && !(await patch(s, { sort: i + 1 }))) {
        return false
      }
    }
    return true
  } finally {
    busy.value = false
  }
}
const { row, step, announcement } = useSortableRows(rows as Ref<(Row & { id: number })[]>, saveOrder, () => busy.value)

function onSaved(s: Row) {
  const row = rows.value.find(x => x.id === s.id)
  if (row) {
    Object.assign(row, s)
  } else {
    rows.value.push(s)
  }
  notify(`${s.label} saved`)
}

async function remove() {
  const s = deleting.value!
  busy.value = true
  try {
    await api.del(`/surcharges/${s.id}`)
    rows.value = rows.value.filter(x => x.id !== s.id)
    notify(`${s.label} deleted`)
  } catch (e) {
    fail(e)
  } finally {
    deleting.value = null
    busy.value = false
  }
}
</script>

<template>
  <div class="flex flex-wrap items-start gap-6">
    <SettingsNav class="flex-[1_1_220px] min-[901px]:sticky min-[901px]:top-8 min-[901px]:max-w-[260px]" />
    <div class="flex min-w-0 flex-[999_1_480px] flex-col gap-6">
      <UiPageHeader
        title="Add-ons & surcharges"
        subtitle="Offered on every booking's quotation, in this order. Drag a row to move it. Changes apply to bookings that tick them from now on; bookings that already have one keep their price."
        is-actions-pinned
      >
        <template #actions>
          <button
            type="button"
            class="btn btn-primary"
            aria-haspopup="dialog"
            @click="edit(null)"
          >
            <UIcon
              name="i-lucide-plus"
              class="size-[18px]"
            />Add add-on
          </button>
        </template>
      </UiPageHeader>

      <section
        aria-label="Add-ons & surcharges"
        class="card flex flex-col"
      >
        <UiSkeletonTable
          v-if="loading"
          :cols="5"
          :rows="5"
        />
        <UiEmpty
          v-else-if="!rows.length"
          text="No add-ons yet."
          action="Add add-on"
          @action="edit(null)"
        />
        <div
          v-else
          class="tbl-wrap"
        >
          <table
            class="tbl"
            style="min-width: 720px"
          >
            <thead>
              <tr>
                <th class="w-16">
                  Order
                </th>
                <th>Name</th>
                <th>Price</th>
                <th>Shown on quotes</th>
                <th>Used by</th>
                <th><span class="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="(s, i) in rows"
                :key="s.id"
                v-bind="row(i)"
                :class="{ 'opacity-60': !s.is_active }"
              >
                <td
                  data-cell="select"
                  class="w-16"
                >
                  <SettingsDragHandle
                    :label="s.label"
                    :position="i + 1"
                    @step="(dir, handle) => step(i, dir, handle)"
                  />
                </td>
                <td data-cell="title">
                  <b>{{ s.label }}</b>
                  <span class="block text-[13px] font-normal text-[#565B66]">{{ s.note }}</span>
                </td>
                <td
                  data-label="Price"
                  class="whitespace-nowrap"
                >
                  {{ surchargeRate(s) }}
                </td>
                <td data-label="Shown on quotes">
                  <USwitch
                    :model-value="s.is_active"
                    :label="s.is_active ? 'On' : 'Off'"
                    :aria-label="`Show ${s.label} on quotes`"
                    :title="s.is_active ? 'Offered on quotations' : 'Hidden from bookings that don\'t use it'"
                    class="min-h-10 items-center"
                    @update:model-value="patch(s, { is_active: $event })"
                  />
                </td>
                <td data-label="Used by">
                  {{ plural(s.bookings_count ?? 0, 'booking') }}
                </td>
                <td
                  data-cell="actions"
                  class="text-right"
                >
                  <div class="inline-flex gap-1.5">
                    <button
                      type="button"
                      class="btn btn-secondary btn-sm px-2"
                      :disabled="busy"
                      :aria-label="`Edit ${s.label}`"
                      title="Edit"
                      @click="edit(s)"
                    >
                      <UIcon
                        name="i-lucide-pencil"
                        class="size-4"
                      />
                    </button>
                    <button
                      type="button"
                      class="btn btn-secondary btn-sm px-2"
                      :disabled="busy || s.bookings_count > 0"
                      :title="s.bookings_count > 0 ? `Used by ${plural(s.bookings_count, 'booking')}. Turn it off instead.` : 'Delete'"
                      :aria-label="`Delete ${s.label}`"
                      @click="deleting = s"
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
    <SettingsSurchargePanel
      v-model:open="panelOpen"
      :item="editing"
      @saved="onSaved"
    />
    <UiDialog
      v-model:open="deleteOpen"
      tone="red"
      icon="i-lucide-trash-2"
      :title="`Delete ${deleting?.label ?? 'add-on'}?`"
    >
      <p class="m-0 text-[15px]">
        It will no longer be offered on quotations. No booking uses it. To hide it for now, turn it off instead.
      </p>
      <template #footer>
        <button
          type="button"
          class="btn btn-secondary"
          @click="deleting = null"
        >
          Keep
        </button>
        <button
          type="button"
          class="btn btn-danger"
          :disabled="busy"
          @click="remove"
        >
          Delete
        </button>
      </template>
    </UiDialog>
  </div>
</template>
