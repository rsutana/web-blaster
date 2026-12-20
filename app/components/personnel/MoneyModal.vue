<script setup lang="ts">
import type { Row } from '~/types/api'

const props = defineProps<{ person: Row, kind: 'advance' | 'deduction' }>()
const emit = defineEmits<{ saved: [] }>()
const open = defineModel<boolean>('open', { required: true })
const api = useApi()
const { notify, fail } = useNotify()

const form = reactive({ amount: '', installment_amount: '', given_on: todayIso(), reason: '', deduction_type_id: undefined as number | undefined, note: '', deducted_on: todayIso() })
const errors = ref<Record<string, string>>({})
const busy = ref(false)

watch(open, (v) => {
  if (v) {
    Object.assign(form, { amount: '', installment_amount: '', given_on: todayIso(), reason: '', deduction_type_id: undefined as number | undefined, note: '', deducted_on: todayIso() })
    errors.value = {}
    if (props.kind === 'deduction') {
      loadTypes()
    }
  }
})

const types = ref<Row[]>([])
const loadingTypes = ref(false)
const typeOptions = computed(() => types.value.map(t => ({ label: t.label as string, value: t.id as number, icon: t.icon as string })))
const typeIcon = computed(() => typeOptions.value.find(t => t.value === form.deduction_type_id)?.icon ?? DEFAULT_DEDUCTION_ICON)

async function loadTypes() {
  types.value = []
  loadingTypes.value = true
  try {
    types.value = (await api.get<{ data: Row[] }>('/deduction-types')).data.filter(t => t.is_active)
    form.deduction_type_id = (types.value.find(t => t.slug === 'late_absence') ?? types.value[0])?.id
    if (!types.value.length) {
      errors.value.deduction_type_id = 'No deduction types are turned on. Turn one on under Settings → Deduction types.'
    }
  } catch (e) {
    errors.value.deduction_type_id = errorMessage(e, 'Could not load the deduction types. Close this and try again.')
  } finally {
    loadingTypes.value = false
  }
}

const installments = computed(() => {
  const a = Number(form.amount)
  const i = Number(form.installment_amount)
  return a > 0 && i > 0 ? Math.ceil(a / i) : 0
})

async function save() {
  busy.value = true
  errors.value = {}
  try {
    if (props.kind === 'advance') {
      await api.post(`/personnel/${props.person.id}/advances`, { amount: Number(form.amount), installment_amount: Number(form.installment_amount), given_on: form.given_on, reason: form.reason || null })
      notify(`${peso(Number(form.amount))} advance recorded for ${props.person.full_name}.`)
    } else {
      await api.post(`/personnel/${props.person.id}/deductions`, { deduction_type_id: form.deduction_type_id, note: form.note, amount: Number(form.amount), deducted_on: form.deducted_on })
      notify(`${peso(Number(form.amount))} deduction added. It comes off ${props.person.first_name}'s next payroll run.`)
    }
    open.value = false
    emit('saved')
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
  <UiDialog
    v-model:open="open"
    :title="kind === 'advance' ? 'Record advance' : 'Add deduction'"
    :subtitle="`${person.full_name} · paid ${person.pay_schedule_label.toLowerCase()}`"
  >
    <template v-if="kind === 'advance'">
      <UiField
        label="Amount given *"
        :error="errors.amount"
      >
        <UiMoneyInput
          v-model="form.amount"
          size="lg"
          :error="!!errors.amount"
        />
      </UiField>
      <UiField
        label="Repay per payroll *"
        :error="errors.installment_amount"
        :help="installments ? `${plural(installments, 'installment')}, taken off each payroll run until it's paid.` : 'Taken off each payroll run until the advance is paid.'"
      >
        <UiMoneyInput
          v-model="form.installment_amount"
          :error="!!errors.installment_amount"
        />
      </UiField>
      <div class="grid grid-cols-2 gap-3">
        <UiField label="Given on">
          <UiDatePicker
            v-model="form.given_on"
            aria-label="Given on"
          />
        </UiField>
        <UiField
          label="Reason"
          optional
        >
          <input
            v-model="form.reason"
            type="text"
            class="ctl"
          >
        </UiField>
      </div>
    </template>
    <template v-else>
      <UiField
        label="Type *"
        :error="errors.deduction_type_id"
      >
        <USelect
          v-model="form.deduction_type_id"
          :items="typeOptions"
          value-key="value"
          :icon="typeIcon"
          :placeholder="loadingTypes ? 'Loading types…' : 'Pick a type'"
          :loading="loadingTypes"
          :disabled="!typeOptions.length"
          :color="errors.deduction_type_id ? 'error' : 'primary'"
          :highlight="!!errors.deduction_type_id"
          size="lg"
          class="min-h-11 w-full font-normal md:text-base"
          aria-label="Deduction type"
        />
      </UiField>
      <UiField
        label="What for *"
        :error="errors.note"
      >
        <input
          v-model="form.note"
          type="text"
          class="ctl"
          placeholder="e.g. late call time, Oct 11"
        >
      </UiField>
      <div class="grid grid-cols-2 gap-3">
        <UiField
          label="Amount *"
          :error="errors.amount"
        >
          <UiMoneyInput
            v-model="form.amount"
            :error="!!errors.amount"
          />
        </UiField>
        <UiField
          label="Date"
          help="Comes off the run that covers this date."
        >
          <UiDatePicker
            v-model="form.deducted_on"
            aria-label="Deduction date"
          />
        </UiField>
      </div>
    </template>
    <p class="m-0 text-[13px] text-[#565B66]">
      Recorded with your name and the time. Corrections are a new entry.
    </p>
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
        :disabled="busy || (kind === 'deduction' && !form.deduction_type_id)"
        @click="save"
      >
        {{ kind === 'advance' ? 'Record advance' : 'Add deduction' }}
      </button>
    </template>
  </UiDialog>
</template>
