<script setup lang="ts">
/** Column header that toggles table sorting. Renders the whole `<th>` so it can carry `aria-sort`. */
const props = defineProps<{
  label: string
  active: boolean
  dir: 'asc' | 'desc'
}>()
defineEmits<{ toggle: [] }>()

const ariaSort = computed(() => props.active ? (props.dir === 'asc' ? 'ascending' : 'descending') : 'none')
const icon = computed(() => !props.active ? 'i-lucide-chevrons-up-down' : props.dir === 'asc' ? 'i-lucide-arrow-up' : 'i-lucide-arrow-down')
</script>

<template>
  <th
    scope="col"
    :aria-sort="ariaSort"
  >
    <button
      type="button"
      class="inline-flex cursor-pointer items-center gap-1 rounded border-0 bg-transparent p-0 font-[inherit] tracking-[inherit] uppercase focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F5596]"
      :class="active ? 'text-[#0B0B0C]' : 'text-inherit hover:text-[#0B0B0C]'"
      @click="$emit('toggle')"
    >
      {{ label }}
      <UIcon
        :name="icon"
        class="size-3.5"
        :class="active ? '' : 'text-[#9EA3AD]'"
        aria-hidden="true"
      />
    </button>
  </th>
</template>
