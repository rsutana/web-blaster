<script setup lang="ts">
export interface SideNavItem {
  to: string
  label: string
  icon: string
  /** Active only on this exact path, not on paths below it. */
  exact?: boolean
}
export interface SideNavGroup {
  heading: string
  items: SideNavItem[]
}

defineProps<{ label: string, groups: SideNavGroup[] }>()

const route = useRoute()
const active = (t: SideNavItem) => route.path === t.to || (!t.exact && route.path.startsWith(t.to + '/'))
</script>

<template>
  <nav
    :aria-label="label"
    class="flex flex-col gap-5 rounded-xl bg-white p-3.5 ring-1 ring-[#DADDE3]"
  >
    <div
      v-for="g in groups"
      :key="g.heading"
      class="flex flex-col gap-1"
    >
      <div class="px-3.5 pb-1 text-xs font-semibold tracking-[.08em] text-[#565B66] uppercase">
        {{ g.heading }}
      </div>
      <NuxtLink
        v-for="t in g.items"
        :key="t.to"
        :to="t.to"
        :aria-current="active(t) ? 'page' : undefined"
        class="flex min-h-10 items-center gap-2.5 rounded-lg px-3.5 text-[15px] no-underline"
        :class="active(t) ? 'bg-[#E8EEF7] font-semibold text-[#2F5596] hover:text-[#2F5596]' : 'font-medium text-[#3A3E46] hover:bg-[#F2F3F5] hover:text-[#0B0B0C]'"
      >
        <UIcon
          :name="t.icon"
          class="size-[18px] shrink-0"
        />{{ t.label }}
      </NuxtLink>
    </div>
  </nav>
</template>
