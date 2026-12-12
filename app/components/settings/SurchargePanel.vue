<script setup lang="ts">
import type { Row } from '~/types/api'
import type { SurchargePricing } from '~/utils/surcharge'

/** Adds an add-on, or edits `item` when given. */
const props = defineProps<{ item: Row | null }>()
const emit = defineEmits<{ saved: [surcharge: Row] }>()
const open = defineModel<boolean>('open', { required: true })
const api = useApi()
const { fail } = useNotify()

const form = reactive({ label: '', note: '', pricing: 'flat' as SurchargePricing, rate: '', default_quantity: '1' })
const errors = ref<Record<string, string>>({})
const busy = ref(false)
const pricing = computed(() => surchargePricing(form.pricing))

watch(open, (v) => {
  if (v) {
    const s = props.item
    Object.assign(form, { label: s?.label ?? '', note: s?.note ?? '', pricing: s?.pricing ?? 'flat', rate: s ? String(s.rate) : '', default_quantity: String(s?.default_quantity ?? 1) })
    errors.value = {}
  }
}, { immediate: true })

async function save() {
  busy.value = true
  errors.value = {}
  const body = { label: form.label.trim(), note: form.note.trim() || null, pricing: form.pricing, rate: moneyInput(form.rate), default_quantity: pricing.value.qty ? Number(form.default_quantity) || 1 : 1 }
  try {
    const res = props.item
      ? await api.patch<{ data: Row }>(`/surcharges/${props.item.id}`, body)
      : await api.post<{ data: Row }>('/surcharges', body)
    open.value = false
    emit('saved', res.data)
  } catch (e) {
    errors.value = fieldErrors(e)
    if (!Object.keys(errors.value).length) {
      fail(e)
    }
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <UiSlidePanel
    v-model:open="open"
    :title="item ? 'Edit add-on' : 'Add add-on'"
    :subtitle="item ? 'Applies to bookings that tick it from now on. Bookings that already have it keep their price.' : 'It is offered on every booking\'s quotation, unticked.'"
  >
    <UiField
      label="Name *"
      :error="errors.label"
    >
      <input
        v-model="form.label"
        type="text"
        maxlength="60"
        class="ctl"
        :class="{ 'ctl-error': errors.label }"
        placeholder="e.g. Generator"
      >
    </UiField>
    <UiField
      label="Description"
      optional
      help="Shown under the name on the quotation."
      :error="errors.note"
    >
      <input
        v-model="form.note"
        type="text"
        maxlength="255"
        class="ctl"
        :class="{ 'ctl-error': errors.note }"
        placeholder="e.g. 30 kVA, fuel included"
      >
    </UiField>
    <fieldset class="m-0 border-0 p-0">
      <legend class="mb-1.5 text-sm font-semibold">
        How it is charged
      </legend>
      <div class="grid gap-2 sm:grid-cols-2">
        <label
          v-for="o in SURCHARGE_PRICING"
          :key="o.value"
          class="flex min-h-16 cursor-pointer items-start gap-2.5 rounded-lg border-2 p-3 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-[#2F5596]"
          :class="form.pricing === o.value ? 'border-[#2F5596] bg-[#F3F6FB]' : 'border-[#DADDE3] bg-white hover:border-[#9AA0AB]'"
        >
          <input
            v-model="form.pricing"
            type="radio"
            name="surcharge-pricing"
            :value="o.value"
            class="sr-only"
          >
          <span
            aria-hidden="true"
            class="flex size-9 flex-none items-center justify-center rounded-full border"
            :class="form.pricing === o.value ? 'border-[#2F5596] bg-[#2F5596] text-white' : 'border-[#DADDE3] text-[#3B3F47]'"
          >
            <UIcon
              :name="o.icon"
              class="size-[18px]"
            />
          </span>
          <span class="flex min-w-0 flex-1 flex-col gap-0.5">
            <b class="text-[15px] leading-tight">{{ o.label }}</b>
            <span class="text-xs leading-snug text-[#565B66]">{{ o.hint }}</span>
          </span>
          <span
            aria-hidden="true"
            class="size-[18px] flex-none rounded-full bg-white"
            :class="form.pricing === o.value ? 'border-[5px] border-[#2F5596]' : 'border-2 border-[#B9BEC7]'"
          />
        </label>
      </div>
      <p
        v-if="errors.pricing"
        role="alert"
        class="err mt-1.5 mb-0"
      >
        {{ errors.pricing }}
      </p>
    </fieldset>
    <div class="grid grid-cols-2 gap-3">
      <UiField
        :label="form.pricing === 'package_pct' ? 'Percent of package rate *' : `Price (₱) ${pricing.unit} *`"
        :error="errors.rate"
      >
        <input
          v-model="form.rate"
          inputmode="decimal"
          class="ctl"
          :class="{ 'ctl-error': errors.rate }"
          :placeholder="form.pricing === 'package_pct' ? '50' : '5,000'"
        >
      </UiField>
      <UiField
        v-if="pricing.qty"
        :label="`Usual ${pricing.qty.toLowerCase()}`"
        :error="errors.default_quantity"
      >
        <input
          v-model="form.default_quantity"
          inputmode="decimal"
          class="ctl"
          :class="{ 'ctl-error': errors.default_quantity }"
        >
      </UiField>
    </div>
    <template #footer>
      <button
        type="button"
        class="btn btn-secondary"
        @click="open = false"
      >
        Cancel
      </button>
      <button
        type="button"
        class="btn btn-primary"
        :disabled="busy"
        @click="save"
      >
        {{ item ? 'Save changes' : 'Save add-on' }}
      </button>
    </template>
  </UiSlidePanel>
</template>
