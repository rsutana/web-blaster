<script setup lang="ts">
/** Grip for a row sorted with `useSortableRows`: drag it, or focus it and press the up and down arrow keys. */
defineProps<{ label: string, position: number }>()
const emit = defineEmits<{ step: [dir: -1 | 1, handle: HTMLElement] }>()
</script>

<template>
  <button
    type="button"
    data-drag-handle
    class="inline-flex min-h-10 cursor-[inherit] touch-none items-center gap-1.5 rounded-md border-0 bg-transparent px-1.5 font-mono text-[13px] text-[#565B66] hover:bg-[#F2F3F5] hover:text-[#0B0B0C]"
    :aria-label="`Reorder ${label}, position ${position}. Press the up or down arrow key to move it.`"
    title="Drag to reorder"
    @keydown.up.prevent="emit('step', -1, $event.currentTarget as HTMLElement)"
    @keydown.down.prevent="emit('step', 1, $event.currentTarget as HTMLElement)"
  >
    <UIcon
      name="i-lucide-grip-vertical"
      class="size-[18px]"
    />{{ position }}
  </button>
</template>
