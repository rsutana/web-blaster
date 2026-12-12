<script setup lang="ts">
import type { Row } from '~/types/api'

/** One add-on on a booking's quote. Once ticked, its price, quantity and description can be changed for this booking only. */
const props = defineProps<{ item: Row, editable: boolean, rateEditable: boolean }>()
const emit = defineEmits<{ change: [patch: Row] }>()
const pricing = computed(() => surchargePricing(props.item.pricing))

/** An empty or invalid number puts the saved one back. */
function setNumber(key: 'rate' | 'quantity', min: number, e: Event) {
  const input = e.target as HTMLInputElement
  const text = moneyInput(input.value)
  const value = Number(text)
  if (!text || Number.isNaN(value) || value < min) {
    input.value = String(props.item[key])
    return
  }
  emit('change', { [key]: value })
}
</script>

<template>
  <div class="flex flex-col gap-2">
    <label class="flex min-h-10 cursor-pointer items-start gap-2.5 text-sm">
      <input
        :checked="item.is_enabled"
        type="checkbox"
        class="mt-0.5 size-5 flex-none accent-[#2F5596]"
        :disabled="!editable"
        @change="emit('change', { is_enabled: ($event.target as HTMLInputElement).checked })"
      >
      <span class="min-w-0 flex-1"><b>{{ item.label }}</b><span
        v-if="!(item.is_enabled && editable && rateEditable)"
        class="block text-[13px] break-words text-[#565B66]"
      >{{ item.note }}</span></span>
      <span
        class="text-right"
        :class="item.is_enabled ? 'font-bold' : 'text-[#565B66]'"
      >{{ item.is_enabled ? peso(item.amount) : surchargeRate(item) }}</span>
    </label>
    <div
      v-if="item.is_enabled && editable"
      class="flex flex-col gap-2 pl-[30px] text-sm"
    >
      <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
        <label
          v-if="rateEditable"
          class="flex items-center gap-1.5"
        ><span v-if="item.pricing !== 'package_pct'">₱</span>
          <input
            :value="item.rate"
            inputmode="decimal"
            :aria-label="`${item.label} price`"
            class="ctl ctl-sm"
            style="width: 96px; min-height: 36px"
            @change="setNumber('rate', 0, $event)"
          >{{ pricing.unit }}</label>
        <span
          v-else
          class="text-[#565B66]"
        >{{ surchargeRate(item) }}</span>
        <label
          v-if="pricing.qty"
          class="flex items-center gap-1.5"
        >{{ pricing.qty }}
          <input
            :value="item.quantity"
            inputmode="decimal"
            :aria-label="`${item.label} ${pricing.qty.toLowerCase()}`"
            class="ctl ctl-sm"
            style="width: 60px; min-height: 36px"
            @change="setNumber('quantity', 0.5, $event)"
          >
        </label>
      </div>
      <input
        v-if="rateEditable"
        :value="item.note"
        type="text"
        maxlength="255"
        placeholder="Description on the quote"
        :aria-label="`${item.label} description`"
        class="ctl ctl-sm"
        style="min-height: 36px"
        @change="emit('change', { note: ($event.target as HTMLInputElement).value.trim() || null })"
      >
    </div>
  </div>
</template>
