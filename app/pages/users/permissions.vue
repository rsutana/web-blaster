<script setup lang="ts">
import type { Row } from '~/types/api'

definePageMeta({ module: 'users', title: 'Permissions by role' })
useHead({ title: 'Permissions by role · Blaster Pro Audio' })

const api = useApi()
const { notify, fail } = useNotify()

const perms = ref<Row | null>(null)
const draft = ref<Record<string, Record<string, string>>>({})
const saving = ref(false)

async function loadPerms() {
  perms.value = (await api.get<{ data: Row }>('/permissions')).data
  draft.value = JSON.parse(JSON.stringify(perms.value.grid))
}
onMounted(() => loadPerms().catch(fail))

const LEVEL: Record<string, { bg: string, fg: string }> = { none: { bg: '#F2F3F5', fg: '#565B66' }, own: { bg: '#FFF1D6', fg: '#6B4100' }, view: { bg: '#FFFFFF', fg: '#0B0B0C' }, edit: { bg: '#E6ECF6', fg: '#244677' }, full: { bg: '#0B0B0C', fg: '#FFFFFF' } }
const changes = computed(() => {
  if (!perms.value) {
    return 0
  }
  let n = 0
  for (const role of ['admin', 'manager', 'crew']) {
    for (const m of perms.value.modules) {
      if (draft.value[role]?.[m.key] !== perms.value.grid[role][m.key]) {
        n++
      }
    }
  }
  return n
})
const editableGrid = computed(() => perms.value?.is_editable ?? false)

async function savePerms() {
  saving.value = true
  const before = JSON.parse(JSON.stringify(perms.value!.grid))
  try {
    const res = await api.put<{ data: Row, meta: { changes: number } }>('/permissions', { grid: draft.value })
    perms.value = res.data
    draft.value = JSON.parse(JSON.stringify(res.data.grid))
    notify(`Permissions saved. ${plural(res.meta.changes, 'change')} logged.`, async () => {
      const undone = await api.put<{ data: Row }>('/permissions', { grid: before })
      perms.value = undone.data
      draft.value = JSON.parse(JSON.stringify(undone.data.grid))
    })
  } catch (e) {
    fail(e)
  } finally {
    saving.value = false
  }
}

function resetDefaults() {
  draft.value = JSON.parse(JSON.stringify(perms.value!.defaults))
}

onBeforeRouteLeave(() => {
  if (changes.value && !window.confirm(`You have ${plural(changes.value, 'unsaved change')}. Leave without saving?`)) {
    return false
  }
})
</script>

<template>
  <div class="flex flex-wrap items-start gap-6">
    <UsersNav class="flex-[1_1_220px] min-[901px]:sticky min-[901px]:top-8 min-[901px]:max-w-[260px]" />
    <div class="flex min-w-0 flex-[999_1_480px] flex-col gap-6">
      <UiPageHeader
        title="Permissions by role"
        subtitle="Only the Owner can change this grid. The Owner always has full access."
        is-actions-pinned
      >
        <template
          v-if="editableGrid"
          #actions
        >
          <span
            v-if="changes"
            class="badge self-center bg-[#FFF1D6] text-[#6B4100]"
          >{{ plural(changes, 'unsaved change') }}</span>
          <button
            type="button"
            class="btn btn-secondary"
            @click="resetDefaults"
          >
            Reset to defaults
          </button>
          <button
            type="button"
            class="btn btn-primary"
            :disabled="!changes || saving"
            @click="savePerms"
          >
            Save permissions
          </button>
        </template>
      </UiPageHeader>

      <section
        v-if="perms"
        aria-label="Permissions by role"
        class="card flex flex-col"
      >
        <div class="flex flex-wrap gap-x-5 gap-y-1.5 border-b border-[#DADDE3] px-5 py-3 text-[13px]">
          <span><b>No access</b> hidden from the menu</span>
          <span><b>Own only</b> their own events, time and pay</span>
          <span><b>View</b> read only</span>
          <span><b>Edit</b> add and change</span>
          <span><b>Full</b> edit, delete, approve, export</span>
        </div>
        <div class="overflow-x-auto">
          <table
            class="w-full border-collapse text-sm"
            style="min-width: 760px"
          >
            <thead>
              <tr class="text-left text-xs tracking-[.06em] uppercase">
                <th class="px-5 py-3 font-semibold text-[#565B66]">
                  Module
                </th>
                <th class="bg-[#C4141C] px-3 py-3 font-bold text-white">
                  Owner
                </th>
                <th class="bg-[#0B0B0C] px-3 py-3 font-bold text-white">
                  Admin
                </th>
                <th class="bg-[#244677] px-3 py-3 font-bold text-white">
                  Manager
                </th>
                <th class="bg-[#2F5596] px-3 py-3 font-bold text-white">
                  Crew
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="m in perms.modules"
                :key="m.key"
                class="border-t border-[#E6E8EC]"
              >
                <th
                  scope="row"
                  class="px-5 py-2.5 text-left font-semibold"
                >
                  {{ m.label }}<span class="block text-[13px] font-normal text-[#565B66]">{{ m.hint }}</span>
                </th>
                <td class="px-3 py-2.5 font-bold text-[#B4121A]">
                  Full
                </td>
                <td
                  v-for="role in ['admin', 'manager', 'crew']"
                  :key="role"
                  class="px-3 py-2.5"
                >
                  <select
                    v-model="draft[role]![m.key]"
                    :aria-label="`${m.label} for ${role}`"
                    :disabled="!editableGrid"
                    class="h-[38px] w-[120px] cursor-pointer rounded-md border-2 px-2 text-sm font-semibold disabled:cursor-default"
                    :style="{ background: LEVEL[draft[role]![m.key]!]!.bg, color: LEVEL[draft[role]![m.key]!]!.fg, borderColor: draft[role]![m.key] !== perms.grid[role][m.key] ? '#ED1B24' : '#B9BEC7' }"
                  >
                    <option
                      v-for="l in perms.levels"
                      :key="l.value"
                      :value="l.value"
                    >
                      {{ l.label }}
                    </option>
                  </select>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="border-t border-[#DADDE3] px-5 py-3 text-[13px] text-[#565B66]">
          Changes apply at each user's next page load. Every save is kept in the history log. See the <NuxtLink to="/users/access-map">access map</NuxtLink> for where each role lands after sign-in.
        </div>
      </section>
      <UiSkeletonCard
        v-else
        :rows="6"
        :cols="5"
      />
    </div>
  </div>
</template>
