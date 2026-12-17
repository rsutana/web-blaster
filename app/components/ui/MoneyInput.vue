<script setup lang="ts">
/**
 * A peso amount. Shows ₱ and adds thousands commas while typing; the form receives a plain number
 * as text ("12500.5"), or '' when empty. With `isPercent` the same field takes a percentage instead.
 */
defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<{
  modelValue?: string | number | null
  size?: 'xs' | 'sm' | 'md' | 'lg'
  error?: boolean
  isPercent?: boolean
  /** Unit shown inside the field after the amount, e.g. "/ hour". With `isPercent` it replaces the % sign, so pass it whole: "% of package / day". */
  suffix?: string
  /** Sizes the field; full width by default. */
  class?: string
}>(), { modelValue: '', class: 'w-full', size: 'md', error: false, isPercent: false, suffix: '' })
/** `commit` fires once the person leaves a changed field or presses Enter, for pages that save right away. */
const emit = defineEmits<{ 'update:modelValue': [value: string], 'commit': [value: string] }>()

const SIZE = {
  xs: 'min-h-9 text-sm',
  sm: 'min-h-10 text-sm',
  md: 'min-h-11 text-base',
  lg: 'min-h-12 text-lg font-bold'
}

/** Keeps digits and one decimal point with up to two places. */
function clean(value: string, keepZeros = false): string {
  const [whole = '', ...rest] = value.replace(/[^0-9.]/g, '').split('.')
  const digits = keepZeros ? whole : whole.replace(/^0+(?=\d)/, '')
  return rest.length ? `${digits || '0'}.${rest.join('').slice(0, 2)}` : digits
}
const withCommas = (value: string) => value.replace(/^\d+/, d => d.replace(/\B(?=(\d{3})+$)/g, ','))
const plain = (value: string) => clean(value).replace(/\.$/, '')

/** How an amount reads when nobody is typing in it: 2,500 or 2,500.50. */
function tidy(value: string | number | null): string {
  const text = plain(String(value ?? ''))
  const [whole = '', cents = ''] = text.split('.')
  if (!Number(cents)) {
    return withCommas(whole)
  }
  return withCommas(`${whole}.${props.isPercent ? cents : cents.padEnd(2, '0')}`)
}

const text = ref(tidy(props.modelValue))
watch(() => props.modelValue, (v) => {
  const next = plain(String(v ?? ''))
  const current = plain(text.value)
  if (!next !== !current || Number(next) !== Number(current)) {
    text.value = tidy(v)
  }
})

function onInput(e: Event) {
  const input = e.target as HTMLInputElement
  const type = (e as InputEvent).inputType ?? ''
  const isDelete = type.startsWith('delete')
  let raw = input.value
  let caret = input.selectionStart ?? raw.length
  /** Deleting a comma would only put it back, so take the digit next to it. */
  if (isDelete && raw.length === text.value.length - 1 && raw.replace(/,/g, '') === text.value.replace(/,/g, '')) {
    if (type === 'deleteContentForward') {
      raw = raw.slice(0, caret) + raw.slice(caret + 1)
    } else {
      raw = raw.slice(0, caret - 1) + raw.slice(caret)
      caret--
    }
  }
  const next = withCommas(clean(raw, isDelete))
  let left = clean(raw.slice(0, caret), isDelete).length
  let position = 0
  while (left > 0 && position < next.length) {
    if (next[position] !== ',') {
      left--
    }
    position++
  }
  text.value = next
  if (input.value !== next) {
    input.value = next
    input.setSelectionRange(position, position)
  }
  emit('update:modelValue', plain(next))
}

/** The browser's own change event can be skipped when a script rewrites the text, so compare with what was there on focus. */
let before = ''
function commit() {
  const value = plain(text.value)
  if (value !== before) {
    before = value
    emit('commit', value)
  }
}
function onBlur() {
  commit()
  text.value = tidy(text.value)
}

const after = computed(() => props.suffix || (props.isPercent ? '%' : ''))
/** Keeps typed digits clear of the unit, however long it is. */
const afterEl = ref<HTMLElement | null>(null)
const padRight = ref<string | undefined>()
watch([after, afterEl], async () => {
  await nextTick()
  padRight.value = afterEl.value ? `${afterEl.value.offsetWidth + 20}px` : undefined
}, { immediate: true })
</script>

<template>
  <span
    class="relative inline-flex items-center font-normal"
    :class="props.class"
  >
    <span
      v-if="!isPercent"
      aria-hidden="true"
      class="pointer-events-none absolute left-3 text-[#565B66]"
      :class="size === 'lg' ? 'text-lg' : size === 'md' ? 'text-base' : 'text-sm'"
    >₱</span>
    <input
      v-bind="$attrs"
      :value="text"
      type="text"
      inputmode="decimal"
      autocomplete="off"
      class="ctl tabular-nums"
      :class="[SIZE[size], isPercent ? 'pr-8' : 'pl-7', { 'ctl-error': error }]"
      :style="padRight ? { paddingRight: padRight } : undefined"
      @input="onInput"
      @focus="before = plain(text)"
      @keydown.enter="commit"
      @blur="onBlur"
    >
    <span
      v-if="after"
      ref="afterEl"
      aria-hidden="true"
      class="pointer-events-none absolute right-3 whitespace-nowrap text-[#565B66]"
      :class="size === 'lg' ? 'text-lg' : size === 'md' ? 'text-base' : 'text-sm'"
    >{{ after }}</span>
  </span>
</template>
