<script setup lang="ts">
const props = withDefaults(defineProps<{
  label: string
  value?: string | number
  sub?: string
  variant?: 'dark' | 'blue' | 'white' | 'red'
  dot?: string
  /** Lucide icon name (`i-lucide-*`) shown in a tile in the top-right corner. */
  icon?: string
  to?: string
  valueClass?: string
  loading?: boolean
}>(), { variant: 'white', value: undefined, sub: undefined, dot: undefined, icon: undefined, to: undefined, valueClass: 'text-[44px]' })

const attrs = useAttrs()
const NuxtLink = resolveComponent('NuxtLink')

/** A card is a link when given `to`, a button when given a click listener, otherwise static. */
const tag = computed(() => props.to ? NuxtLink : attrs.onClick ? 'button' : 'div')
const interactive = computed(() => !!props.to || !!attrs.onClick)

const styles = computed(() => ({
  dark: { box: 'bg-[#0B0B0C] text-white', label: 'text-[#C9CCD2]', sub: 'text-[#C9CCD2]', bone: 'skel-dark', tile: 'bg-white/10 text-white', hover: 'hover:brightness-125' },
  blue: { box: 'bg-[#2F5596] text-white', label: 'text-[#DCE4F2]', sub: 'text-[#DCE4F2]', bone: 'skel-blue', tile: 'bg-white/15 text-white', hover: 'hover:brightness-110' },
  red: { box: 'bg-[#C4141C] text-white', label: 'text-[#FFE3E4]', sub: 'text-[#FFE3E4]', bone: 'skel-blue', tile: 'bg-white/15 text-white', hover: 'hover:brightness-110' },
  white: { box: 'bg-white border border-[#DADDE3] text-[#0B0B0C]', label: 'text-[#565B66]', sub: 'text-[#565B66]', bone: '', tile: 'bg-[#EEF2F8] text-[#2F5596]', hover: 'hover:border-[#9AA0AB]' }
}[props.variant]))
</script>

<template>
  <component
    :is="tag"
    :to="to"
    :type="tag === 'button' ? 'button' : undefined"
    class="flex min-h-[124px] flex-col gap-1.5 rounded-lg p-[18px] no-underline"
    :class="[styles.box, interactive && ['group cursor-pointer text-left font-sans transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F5596]', styles.hover], tag === 'button' && 'w-full']"
  >
    <div class="flex items-start justify-between gap-3">
      <div
        class="eyebrow flex min-w-0 items-center gap-2"
        :class="styles.label"
      >
        <span
          v-if="dot"
          aria-hidden="true"
          class="size-2.5 flex-none rounded-full"
          :style="{ background: dot }"
        />{{ label }}<UIcon
          v-if="interactive"
          name="i-lucide-arrow-right"
          aria-hidden="true"
          class="size-3.5 flex-none transition-transform group-hover:translate-x-0.5"
        />
      </div>
      <span
        v-if="icon"
        aria-hidden="true"
        class="grid size-9 flex-none place-items-center rounded-md"
        :class="styles.tile"
      >
        <UIcon
          :name="icon"
          class="size-5"
        />
      </span>
    </div>
    <template v-if="loading">
      <span
        aria-hidden="true"
        class="skel mt-1 h-10 w-20"
        :class="styles.bone"
      />
      <span
        aria-hidden="true"
        class="skel mt-auto h-3 w-32"
        :class="styles.bone"
      />
    </template>
    <slot v-else>
      <div
        class="figure"
        :class="valueClass"
      >
        {{ value }}
      </div>
    </slot>
    <slot
      v-if="!loading"
      name="sub"
    >
      <div
        v-if="sub"
        class="text-sm"
        :class="styles.sub"
      >
        {{ sub }}
      </div>
    </slot>
  </component>
</template>
