<script setup lang="ts">
import type { Row } from '~/types/api'

definePageMeta({ module: 'payroll', level: 'own', title: 'Payslip' })

const route = useRoute()
const router = useRouter()
const api = useApi()
const { fail } = useNotify()
const { can } = useAuthUser()
const slip = ref<Row | null>(null)
const logo = ref<HTMLImageElement | null>(null)

/** Crew can't open personnel profiles, so they go back to their own home. */
const back = computed(() => route.query.from === 'crew' || !can('crew') ? { to: '/crew', label: 'Crew home' } : { to: `/personnel/${slip.value?.person.id}`, label: slip.value?.person.name })

/** Browsers suggest the page title as the PDF's file name. */
const title = computed(() => slip.value ? `Payslip - ${slip.value.person.name} - ${slip.value.cutoff_label}` : 'Payslip')
useHead({ title })

/** The browser's print dialog saves the page as a PDF; print styles hide everything but the document. */
function download() {
  document.title = title.value
  window.print()
}

onMounted(async () => {
  try {
    slip.value = (await api.get<{ data: Row }>(`/payslips/${route.params.id}`)).data
  } catch (e) {
    fail(e)
    return
  }
  if (!route.query.print) {
    return
  }
  // Drop ?print first so a refresh or the back button doesn't open the dialog again.
  await router.replace({ query: { ...route.query, print: undefined } })
  await nextTick()
  await Promise.allSettled([logo.value?.decode(), document.fonts.ready])
  if (logo.value) {
    download()
  }
})
</script>

<template>
  <div class="contents">
    <UiSkeletonPage
      v-if="!slip"
      variant="document"
    />
    <template v-else>
      <div class="no-print flex flex-wrap items-center justify-between gap-3">
        <NuxtLink
          :to="back.to"
          class="inline-flex items-center gap-1.5 text-sm font-semibold"
        >
          <UIcon
            name="i-lucide-chevron-left"
            class="size-3.5"
          />{{ back.label }}
        </NuxtLink>
        <button
          type="button"
          class="btn btn-primary"
          @click="download"
        >
          <UIcon
            name="i-lucide-download"
            class="size-[18px]"
          />Download PDF
        </button>
      </div>

      <article class="[print-color-adjust:exact] mx-auto w-full max-w-[860px] overflow-hidden print:overflow-visible rounded-lg border border-[#DADDE3] bg-white shadow-[0_2px_8px_rgba(0,0,0,0.05)]">
        <header class="flex flex-wrap items-start justify-between gap-5 bg-[#0B0B0C] p-7 text-white">
          <div class="flex flex-col gap-2 text-[13px] text-[#C9CCD2]">
            <img
              ref="logo"
              src="/logo.png"
              alt="Blaster Pro Audio Touring Group"
              class="h-auto w-[220px]"
            >
            <span class="font-semibold text-white">{{ slip.company.name }}</span>
            <span v-if="slip.company.address">{{ slip.company.address }}</span>
            <span v-if="slip.company.tin">TIN {{ slip.company.tin }}</span>
            <span v-if="slip.company.phone || slip.company.billing_email">{{ [slip.company.phone, slip.company.billing_email].filter(Boolean).join(' · ') }}</span>
          </div>
          <div class="flex flex-col items-end gap-2">
            <h1 class="font-display m-0 text-[40px] leading-none font-extrabold">
              PAYSLIP
            </h1>
            <span class="text-[15px]">{{ slip.cutoff_label }}</span>
            <UiBadge
              :tone="slip.is_paid ? RUN_STATUS.paid! : RUN_STATUS.finalized!"
              :label="slip.is_paid ? 'Paid' : 'Ready to pay'"
            />
          </div>
        </header>
        <div class="flex h-1.5">
          <span class="flex-[3] bg-[#2F5596]" /><span class="flex-1 bg-[#ED1B24]" />
        </div>
        <div class="grid gap-5 p-7 text-sm md:grid-cols-3 print:grid-cols-3">
          <div class="flex flex-col gap-0.5">
            <span class="eyebrow mb-1 text-[#565B66]">Paid to</span><b>{{ slip.person.name }}</b><span>{{ slip.person.usual_role_label }}</span>
          </div>
          <div class="flex flex-col gap-0.5">
            <span class="eyebrow mb-1 text-[#565B66]">Pay period</span><b>{{ slip.cutoff_label }}</b><span>{{ slip.schedule_label }}</span><span>Payday {{ slip.payday_label }}</span>
          </div>
          <div class="flex flex-col gap-0.5">
            <span class="eyebrow mb-1 text-[#565B66]">Payout</span><b>{{ slip.person.payout_method_label }}</b><span v-if="slip.person.wallet_number">{{ phone(slip.person.wallet_number) }}</span><span>{{ slip.paid_on ? `Paid ${slip.paid_on}` : 'Not paid yet' }}</span>
          </div>
        </div>
        <div class="overflow-x-auto px-7 print:overflow-visible">
          <table class="w-full min-w-[540px] border-collapse text-sm">
            <thead>
              <tr class="border-b-2 border-[#0B0B0C] text-left text-xs tracking-[.06em] text-[#565B66] uppercase">
                <th class="py-2.5">
                  Event
                </th><th class="py-2.5 pl-4">
                  Rate
                </th><th class="py-2.5 pl-4">
                  Worked
                </th><th class="py-2.5 pl-4 text-right">
                  Amount
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="e in slip.events"
                :key="e.event_id"
                class="break-inside-avoid border-b border-[#EEF0F2] align-top"
              >
                <td class="py-2.5 pr-4">
                  <span class="font-semibold">{{ e.event_label }}</span>
                  <div class="text-[13px] text-[#565B66]">
                    {{ e.dates }} · {{ e.role }}
                  </div>
                </td><td class="py-2.5 pl-4">
                  {{ e.rate_label }}
                </td><td class="py-2.5 pl-4">
                  {{ e.worked_label }}
                  <div
                    v-if="e.extra_label"
                    class="text-[13px] text-[#565B66]"
                  >
                    {{ e.extra_label }}
                  </div>
                </td><td class="py-2.5 pl-4 text-right">
                  {{ peso(e.gross, true) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="flex break-inside-avoid justify-end p-7">
          <dl class="m-0 grid w-full max-w-[360px] grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 text-sm">
            <dt>Gross pay</dt><dd class="m-0 text-right">
              {{ peso(slip.gross, true) }}
            </dd>
            <template v-if="slip.advance_amount">
              <dt>
                Cash advance<div class="text-[13px] text-[#565B66]">
                  {{ peso(slip.advance_balance_after, true) }} left to repay
                </div>
              </dt><dd class="m-0 text-right">
                − {{ peso(slip.advance_amount, true) }}
              </dd>
            </template>
            <template v-if="slip.other_deductions">
              <dt>
                Other deductions<div
                  v-if="slip.deductions_note"
                  class="text-[13px] text-[#565B66]"
                >
                  {{ slip.deductions_note }}
                </div>
              </dt><dd class="m-0 text-right">
                − {{ peso(slip.other_deductions, true) }}
              </dd>
            </template>
            <div class="col-span-2 mt-2 flex items-baseline justify-between rounded-md bg-[#0B0B0C] px-4 py-3 text-white">
              <span class="eyebrow font-bold">Net pay</span><span class="figure text-[28px]">{{ peso(slip.net, true) }}</span>
            </div>
          </dl>
        </div>
      </article>
    </template>
  </div>
</template>
