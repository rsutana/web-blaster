import type { Row } from '~/types/api'

export type SurchargePricing = 'flat' | 'per_hour' | 'per_day' | 'package_pct'

/** How an add-on can be charged, in form order. `unit` follows the price (`short` stands in for it inside a price field); `qty` names the quantity (one-time fees have none). */
export const SURCHARGE_PRICING: { value: SurchargePricing, label: string, hint: string, icon: string, unit: string, short?: string, qty?: string }[] = [
  { value: 'flat', label: 'One-time fee', hint: 'Charged once per booking', icon: 'i-lucide-banknote', unit: '' },
  { value: 'per_hour', label: 'Per hour', hint: 'Price × hours', icon: 'i-lucide-clock', unit: '/ hour', qty: 'Hours' },
  { value: 'per_day', label: 'Per day', hint: 'Price × days', icon: 'i-lucide-calendar-days', unit: '/ day', qty: 'Days' },
  { value: 'package_pct', label: '% of package', hint: 'Share of the package rate, per day', icon: 'i-lucide-percent', unit: '% of package / day', short: '% pkg / day', qty: 'Days' }
]

export const surchargePricing = (value: string) => SURCHARGE_PRICING.find(p => p.value === value) ?? SURCHARGE_PRICING[0]!

/** "₱5,000", "₱2,500 / hour", "50% of package / day". */
export function surchargeRate(s: Row): string {
  const { unit } = surchargePricing(s.pricing)
  return s.pricing === 'package_pct' ? `${num(s.rate)}${unit}` : `${peso(s.rate)} ${unit}`.trim()
}
