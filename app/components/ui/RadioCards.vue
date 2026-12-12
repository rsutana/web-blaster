<script setup lang="ts" generic="T extends string">
/**
 * Pick one of a few choices, each a card with an icon. Cards stack on phones.
 * `hint` adds a line under the label. `isTiles` puts all choices in one row, icon above label, on every screen.
 */
withDefaults(defineProps<{
  options: { value: T, label: string, icon: string, hint?: string }[]
  name: string
  isTiles?: boolean
}>(), { isTiles: false })
const model = defineModel<T>({ required: true })
</script>

<template>
  <div
    class="grid gap-2"
    :class="{ 'sm:grid-cols-2': !isTiles }"
    :style="isTiles ? { gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` } : undefined"
  >
    <label
      v-for="o in options"
      :key="o.value"
      class="relative flex min-h-16 cursor-pointer gap-2.5 rounded-lg border-2 p-3 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-[#2F5596]"
      :class="[
        isTiles ? 'flex-col items-start' : o.hint ? 'items-start' : 'items-center',
        model === o.value ? 'border-[#2F5596] bg-[#F3F6FB]' : 'border-[#DADDE3] bg-white hover:border-[#9AA0AB]'
      ]"
    >
      <input
        v-model="model"
        type="radio"
        :name="name"
        :value="o.value"
        class="sr-only"
      >
      <span
        aria-hidden="true"
        class="flex size-9 flex-none items-center justify-center rounded-full border"
        :class="model === o.value ? 'border-[#2F5596] bg-[#2F5596] text-white' : 'border-[#DADDE3] text-[#3B3F47]'"
      >
        <UIcon
          :name="o.icon"
          class="size-[18px]"
        />
      </span>
      <span class="flex min-w-0 flex-1 flex-col gap-0.5">
        <b class="text-[15px] leading-tight">{{ o.label }}</b>
        <span
          v-if="o.hint"
          class="text-xs leading-snug text-[#565B66]"
        >{{ o.hint }}</span>
      </span>
      <span
        aria-hidden="true"
        class="size-[18px] flex-none rounded-full bg-white"
        :class="[model === o.value ? 'border-[5px] border-[#2F5596]' : 'border-2 border-[#B9BEC7]', { 'absolute top-3 right-3': isTiles }]"
      />
    </label>
  </div>
</template>
