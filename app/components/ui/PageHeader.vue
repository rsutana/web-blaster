<script setup lang="ts">
withDefaults(defineProps<{
  title: string
  subtitle?: string
  eyebrow?: string
  back?: { to: string, label: string }
  /** Keeps the actions at the top right, level with the title, however long the subtitle is. They go under it only when the header is narrow. */
  isActionsPinned?: boolean
}>(), { subtitle: undefined, eyebrow: undefined, back: undefined, isActionsPinned: false })
</script>

<template>
  <header
    class="flex flex-col gap-2"
    :class="{ '@container': isActionsPinned }"
  >
    <NuxtLink
      v-if="back"
      :to="back.to"
      class="text-sm font-semibold no-underline"
    >← {{ back.label }}</NuxtLink>
    <div
      class="flex gap-4"
      :class="isActionsPinned ? 'flex-col @md:flex-row @md:items-start @md:justify-between' : 'flex-wrap items-end justify-between'"
    >
      <div class="flex min-w-0 flex-col gap-1">
        <div
          v-if="eyebrow"
          class="text-sm font-semibold tracking-[.06em] text-[#565B66] uppercase"
        >
          {{ eyebrow }}
        </div>
        <h1 class="h-page m-0">
          {{ title }}
        </h1>
        <p
          v-if="subtitle"
          class="m-0 text-[15px] text-[#565B66]"
        >
          {{ subtitle }}
        </p>
        <slot name="below" />
      </div>
      <div
        v-if="$slots.actions"
        class="flex flex-wrap gap-2.5"
        :class="{ 'shrink-0': isActionsPinned }"
      >
        <slot name="actions" />
      </div>
    </div>
  </header>
</template>
