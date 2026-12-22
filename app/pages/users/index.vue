<script setup lang="ts">
import type { Row } from '~/types/api'
import type { Tone } from '~/utils/badges'

definePageMeta({ module: 'users', title: 'Users & roles' })
useHead({ title: 'Users & roles · Blaster Pro Audio' })

const api = useApi()
const { notify, fail } = useNotify()
const { can, canManageUser, user: me } = useAuthUser()

const users = ref<Row[]>([])
const loading = ref(true)
const tab = ref('all')
const query = ref('')
const panelOpen = ref(false)
const editing = ref<Row | null>(null)
const credOpen = ref(false)
const credKind = ref<'reset' | 'disable' | 'enable'>('reset')
const credUser = ref<Row | null>(null)

async function loadUsers() {
  users.value = (await api.get<{ data: Row[] }>('/users')).data
  loading.value = false
}
onMounted(() => loadUsers().catch(fail))

const TABS = [
  { key: 'all', label: 'All', test: () => true },
  { key: 'admins', label: 'Owner & admins', test: (u: Row) => ['owner', 'admin'].includes(u.role) },
  { key: 'managers', label: 'Managers', test: (u: Row) => u.role === 'manager' },
  { key: 'crew', label: 'Crew', test: (u: Row) => u.role === 'crew' },
  { key: 'attention', label: 'Locked / new', test: (u: Row) => ['locked', 'temp', 'temppw'].includes(u.status) },
  { key: 'disabled', label: 'Disabled', test: (u: Row) => u.status === 'disabled' }
]
const match = (u: Row) => {
  const q = query.value.trim().toLowerCase()
  return !q || `${u.name} ${u.email} ${u.mobile} ${u.personnel?.name}`.toLowerCase().includes(q)
}
const rows = computed(() => users.value.filter(u => TABS.find(t => t.key === tab.value)!.test(u) && match(u)))
const tabs = computed(() => TABS.map(t => ({ key: t.key, label: t.label, count: users.value.filter(u => t.test(u) && match(u)).length })))
const ROLE_TONE: Record<string, Tone> = { owner: TONES.live, admin: TONES.black, manager: TONES.blueTint, crew: TONES.blue }
const STATUS_TONE: Record<string, Tone> = { active: TONES.green, locked: TONES.live, temp: TONES.amber, temppw: TONES.amber, disabled: TONES.grey }

function openAdd() {
  editing.value = null
  panelOpen.value = true
}
function openEdit(u: Row) {
  editing.value = u
  panelOpen.value = true
}
function openCred(u: Row, kind: 'reset' | 'disable' | 'enable') {
  credUser.value = u
  credKind.value = kind
  credOpen.value = true
}

async function unlock(u: Row) {
  try {
    await api.del(`/users/${u.id}/lock`)
    await loadUsers()
    notify(`${u.name} is unlocked and can sign in with their current ${u.credential_word}.`)
  } catch (e) {
    fail(e)
  }
}

async function onCred(result: Row) {
  const u = credUser.value!
  await loadUsers()
  if (credKind.value === 'disable') {
    notify(`${u.name}'s login is disabled.`, async () => {
      await api.del(`/users/${u.id}/disablement`)
      await loadUsers()
    })
  } else {
    notify(`Temporary ${u.credential_word} ${result.display} set for ${u.name}. Hand it over in person.`)
  }
}

async function onSaved(result: Row, isNew: boolean, previousRole?: string) {
  await loadUsers()
  const u = result.user
  if (isNew) {
    notify(`${u.name} can sign in with temporary ${u.credential_word} ${result.display}. Hand it over in person.`)
    return
  }
  if (previousRole && previousRole !== u.role) {
    notify(`${u.name} is now ${u.role === 'admin' ? 'an Admin' : u.role === 'manager' ? 'a Manager' : 'Crew'}${result.credential ? ` with a temporary ${u.credential_word} ${result.display}` : ''}.`)
  } else {
    notify(`Saved changes to ${u.name}.`)
  }
}
</script>

<template>
  <div class="flex flex-wrap items-start gap-6">
    <UsersNav class="flex-[1_1_220px] min-[901px]:sticky min-[901px]:top-8 min-[901px]:max-w-[260px]" />
    <div class="flex min-w-0 flex-[999_1_480px] flex-col gap-6">
      <UiPageHeader
        title="Users & roles"
        subtitle="Who can sign in, and what each role is allowed to do."
        is-actions-pinned
      >
        <template
          v-if="can('users', 'edit')"
          #actions
        >
          <button
            type="button"
            class="btn btn-primary"
            @click="openAdd"
          >
            <UIcon
              name="i-lucide-plus"
              class="size-[18px]"
            />Add user
          </button>
        </template>
      </UiPageHeader>

      <section class="card flex flex-col">
        <div class="card-head">
          <h2 class="h-section m-0">
            Users ({{ users.length }})
          </h2>
        </div>
        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-[#DADDE3] p-4">
          <UiFilterTabs
            v-model="tab"
            :items="tabs"
            label="Filter users"
          />
          <UiSearchBox
            v-model="query"
            label="Search users"
            placeholder="Name, email or mobile"
            :width="240"
          />
        </div>
        <UiSkeletonTable
          v-if="loading"
          :cols="7"
        />
        <div
          v-else
          class="tbl-wrap"
        >
          <table
            class="tbl"
            style="min-width: 1000px"
          >
            <thead>
              <tr>
                <th>User</th><th>Role</th><th>Linked personnel</th><th>Sign-in</th><th>Last active</th><th>Status</th><th><span class="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="u in rows"
                :key="u.id"
              >
                <td data-cell="title">
                  <span
                    class="text-[15px] font-bold"
                    :class="u.status === 'disabled' ? 'text-[#565B66]' : ''"
                  >{{ u.name }}</span>
                  <div class="sub">
                    {{ u.role === 'crew' ? phone(u.mobile) : (u.email ?? phone(u.mobile)) }}
                  </div>
                </td>
                <td data-label="Role">
                  <UiBadge
                    :tone="u.status === 'disabled' ? TONES.grey : ROLE_TONE[u.role]!"
                    :label="u.role_label"
                  />
                  <span
                    v-if="u.is_owner"
                    class="ml-1.5 text-[13px] text-[#565B66]"
                  >superadmin</span>
                </td>
                <td data-label="Linked personnel">
                  <NuxtLink
                    v-if="u.personnel"
                    :to="`/personnel/${u.personnel.id}`"
                  >{{ u.personnel.name }}</NuxtLink>
                  <span
                    v-else
                    class="text-[#565B66]"
                  >—</span>
                </td>
                <td data-label="Sign-in">
                  {{ u.sign_in }}
                </td>
                <td
                  data-label="Last active"
                  :class="u.status === 'temp' || u.status === 'temppw' ? 'text-[#565B66]' : ''"
                >
                  {{ u.last_active }}
                </td>
                <td data-label="Status">
                  <UiBadge
                    :tone="STATUS_TONE[u.status]!"
                    :label="u.status_label"
                  />
                </td>
                <td
                  data-cell="actions"
                  class="text-right whitespace-nowrap"
                >
                  <span
                    v-if="u.is_owner"
                    class="text-[13px] text-[#565B66]"
                  >Owner can't be removed</span>
                  <div
                    v-else-if="can('users', 'edit') && canManageUser(u as { id: number, role: string })"
                    class="inline-flex justify-end gap-1.5"
                  >
                    <button
                      v-if="u.status !== 'disabled'"
                      type="button"
                      class="btn btn-secondary btn-sm"
                      @click="openEdit(u)"
                    >
                      Edit
                    </button>
                    <button
                      v-if="u.status === 'locked'"
                      type="button"
                      class="btn btn-primary btn-sm"
                      @click="unlock(u)"
                    >
                      Unlock
                    </button>
                    <button
                      v-if="u.status !== 'disabled'"
                      type="button"
                      class="btn btn-secondary btn-sm"
                      @click="openCred(u, 'reset')"
                    >
                      Reset {{ u.credential_word === 'PIN' ? 'PIN' : 'password' }}
                    </button>
                    <button
                      v-if="u.status !== 'disabled' && u.id !== me?.id"
                      type="button"
                      class="btn btn-red-text btn-sm"
                      @click="openCred(u, 'disable')"
                    >
                      Disable
                    </button>
                    <button
                      v-else
                      type="button"
                      class="btn btn-primary btn-sm"
                      @click="openCred(u, 'enable')"
                    >
                      Re-enable
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="border-t border-[#DADDE3] px-4 py-3 text-[13px] text-[#565B66]">
          Showing {{ rows.length }} of {{ users.length }} users. Personnel without a login are still in Crew and get paid; an admin records their attendance.
        </div>
      </section>
    </div>

    <UsersUserPanel
      v-model:open="panelOpen"
      :user="editing"
      @saved="onSaved"
    />
    <UsersCredentialModal
      v-if="credUser"
      v-model:open="credOpen"
      :user="credUser"
      :kind="credKind"
      @done="onCred"
    />
  </div>
</template>
