<script setup lang="ts">
/** A grid of icons to pick one from. `pick` fires on a tap or click only, so arrow keys can move through the grid without closing it. */
defineProps<{ name: string }>()
const emit = defineEmits<{ pick: [] }>()
const model = defineModel<string>({ required: true })

const isPointer = ref(false)
function onChange() {
  if (isPointer.value) {
    emit('pick')
  }
}
</script>

<template>
  <div
    role="radiogroup"
    aria-label="Icon"
    class="grid grid-cols-[repeat(auto-fill,minmax(44px,1fr))] gap-2"
    @pointerdown="isPointer = true"
    @keydown="isPointer = false"
  >
    <label
      v-for="o in DEDUCTION_ICONS"
      :key="o.value"
      :title="o.label"
      class="relative flex h-11 cursor-pointer items-center justify-center rounded-lg border-2 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-[#2F5596]"
      :class="model === o.value ? 'border-[#2F5596] bg-[#2F5596] text-white' : 'border-[#DADDE3] bg-white text-[#3B3F47] hover:border-[#9AA0AB]'"
    >
      <input
        v-model="model"
        type="radio"
        :name="name"
        :value="o.value"
        :aria-label="o.label"
        class="sr-only"
        @change="onChange"
      >
      <UIcon
        :name="o.value"
        class="size-5"
      />
    </label>
  </div>
</template>
