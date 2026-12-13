<script setup lang="ts">
import type { Row } from '~/types/api'

definePageMeta({ module: 'book', title: 'Packages & rates' })
useHead({ title: 'Packages & rates · Blaster Pro Audio' })

const api = useApi()
const { notify, fail } = useNotify()
const { can } = useAuthUser()
const card = ref<Row | null>(null)
const dirty = ref(false)
const busy = ref(false)
const addOpen = ref(false)

async function load() {
  card.value = (await api.get<{ data: Row }>('/rate-card')).data
  dirty.value = false
}
onMounted(load)

const editable = computed(() => can('book', 'edit'))
const touch = () => {
  dirty.value = true
}

async function save() {
  busy.value = true
  try {
    card.value = (await api.put<{ data: Row }>('/rate-card', {
      classes: card.value!.classes.map((c: Row) => ({ id: c.id, daily_rate: Number(c.daily_rate) || 0 })),
      services: card.value!.services.map((s: Row) => ({ id: s.id, rate: Number(s.rate) || 0 })),
      packages: card.value!.packages.map((p: Row) => ({ id: p.id, name: p.name, price_per_day: Number(p.price_per_day) || 0, items: packageItemsPayload(p.items) }))
    })).data
    dirty.value = false
    notify('Prices saved. New quotes use them from now on.')
  } catch (e) {
    fail(e)
  } finally {
    busy.value = false
  }
}

/** Appends the new package rather than reloading, so unsaved prices on the page stay. */
function onAdded(p: Row) {
  card.value!.packages.push(p)
  notify(`${p.name} added. It can be picked on new quotes now.`)
}

async function removePackage(p: Row) {
  try {
    await api.del(`/packages/${p.id}`)
    await load()
  } catch (e) {
    fail(e)
  }
}
</script>

<template>
  <div class="contents">
    <UiPageHeader
      title="Packages & rates"
      subtitle="Prices used by every new quote. Changing a price never changes quotes already sent."
      :back="{ to: '/bookings', label: 'Bookings' }"
    >
      <template
        v-if="editable"
        #actions
      >
        <button
          type="button"
          class="btn btn-outline-blue"
          aria-haspopup="dialog"
          :disabled="!card"
          @click="addOpen = true"
        >
          <UIcon
            name="i-lucide-plus"
            class="size-[18px]"
          />Add package
        </button>
        <button
          type="button"
          class="btn btn-primary"
          :disabled="!dirty || busy"
          @click="save"
        >
          Save prices
        </button>
      </template>
    </UiPageHeader>

    <UiSkeletonPage
      v-if="!card"
      variant="packages"
    />
    <template v-else>
      <section class="flex flex-col gap-3">
        <div class="flex items-center gap-3">
          <h2 class="font-display m-0 text-[26px] font-extrabold uppercase">
            Packages
          </h2>
          <span
            v-if="dirty"
            class="badge bg-[#FFF1D6] text-[#6B4100]"
          >Unsaved changes</span>
        </div>
        <div
          class="grid gap-3"
          style="grid-template-columns: repeat(auto-fill, minmax(280px, 1fr))"
        >
          <article
            v-for="p in card.packages"
            :key="p.id"
            class="card flex flex-col gap-3 p-4"
            :style="{ borderTop: `6px solid ${p.accent_color}` }"
          >
            <div class="flex items-start justify-between gap-2">
              <input
                v-model="p.name"
                type="text"
                aria-label="Package name"
                class="font-display w-full border-0 bg-transparent p-0 text-[22px] font-extrabold uppercase"
                :disabled="!editable"
                @input="touch"
              >
              <span class="badge flex-none bg-[#ECEEF1] text-[#3B3F47]">{{ plural(p.usage_count, 'booking') }}</span>
            </div>
            <label class="flex items-center gap-2 text-sm">
              <UiMoneyInput
                v-model="p.price_per_day"
                aria-label="Price per day"
                :disabled="!editable"
                size="lg"
                class="w-40"
                @update:model-value="touch"
              /> per day
            </label>
            <BookingsPackageContents
              v-model="p.items"
              :card="card"
              :name="p.name"
              :editable="editable"
              @change="touch"
            />
            <p
              class="m-0 text-[13px] font-semibold"
              :class="dirty ? 'text-[#565B66]' : p.short_today?.length ? 'text-[#B4121A]' : 'text-[#1D6B3C]'"
            >
              {{ dirty ? 'Save prices to recheck what is free today' : p.short_today?.length ? `Short today: ${p.short_today.join(', ')} (sub-rent or wait for returns)` : 'Fully available today' }}
            </p>
            <button
              v-if="editable && !p.usage_count"
              type="button"
              class="self-start border-0 bg-transparent p-0 text-sm font-semibold text-[#B4121A] underline"
              @click="removePackage(p)"
            >
              Delete package
            </button>
          </article>
        </div>
      </section>

      <section class="card flex flex-col">
        <div class="card-head">
          <div>
            <h2 class="font-display m-0 text-[26px] font-extrabold uppercase">
              Rate card by class
            </h2>
            <p class="mt-0.5 mb-0 text-sm text-[#565B66]">
              Individual rental rates. Classes come from your equipment list. Add gear in Equipment to see it here.
            </p>
          </div>
        </div>
        <div class="tbl-wrap">
          <table
            class="tbl"
            style="min-width: 700px"
          >
            <thead>
              <tr>
                <th>Class</th><th>Category</th><th>Owned</th><th>Out today</th><th>Free today</th><th>Daily rate</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="c in card.classes"
                :key="c.id"
              >
                <td data-cell="title">
                  <NuxtLink
                    :to="{ path: '/equipment', query: { q: c.name } }"
                    class="font-bold text-inherit hover:underline"
                  >
                    {{ c.name }}
                  </NuxtLink>
                </td>
                <td data-label="Category">
                  {{ c.category_label }}
                </td>
                <td data-label="Owned">
                  {{ c.owned }}
                </td>
                <td data-label="Out today">
                  {{ c.out_today }}
                </td>
                <td
                  data-label="Free today"
                  class="font-bold"
                  :class="c.free_today === 0 ? 'text-[#B4121A]' : 'text-[#1D6B3C]'"
                >
                  {{ c.free_today }}
                </td>
                <td data-label="Daily rate">
                  <label class="flex items-center gap-1">
                    <UiMoneyInput
                      v-model="c.daily_rate"
                      :aria-label="`${c.name} daily rate`"
                      :disabled="!editable"
                      size="sm"
                      class="w-32"
                      @update:model-value="touch"
                    /></label>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section class="card flex flex-col">
        <div class="card-head">
          <h2 class="h-section m-0">
            Services
          </h2>
        </div>
        <div
          v-for="s in card.services"
          :key="s.id"
          class="flex flex-wrap items-center justify-between gap-3 border-b border-[#EEF0F2] px-5 py-3"
        >
          <span><b>{{ s.name }}</b><span class="block text-[13px] text-[#565B66]">{{ s.note }}</span></span>
          <label class="flex items-center gap-1">
            <UiMoneyInput
              v-model="s.rate"
              :aria-label="`${s.name} rate`"
              :disabled="!editable"
              size="sm"
              class="w-32"
              @update:model-value="touch"
            /></label>
        </div>
      </section>

      <BookingsPackagePanel
        v-model:open="addOpen"
        :card="card"
        @saved="onAdded"
      />
    </template>
  </div>
</template>
