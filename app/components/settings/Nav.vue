<script setup lang="ts">
const { can } = useAuthUser()
/** Each page needs edit access to its module; the rest stay off the menu. */
const GROUPS = [
  {
    heading: 'Events',
    items: [
      { to: '/settings/event-types', label: 'Event types', icon: 'i-lucide-tags', module: 'events' }
    ]
  },
  {
    heading: 'Quotations',
    items: [
      { to: '/settings/surcharges', label: 'Add-ons & surcharges', icon: 'i-lucide-badge-plus', module: 'book' }
    ]
  },
  {
    heading: 'Payroll',
    items: [
      { to: '/settings/deduction-types', label: 'Deduction types', icon: 'i-lucide-receipt-text', module: 'payroll' }
    ]
  }
]
const groups = computed(() => GROUPS.map(g => ({ ...g, items: g.items.filter(i => can(i.module, 'edit')) })).filter(g => g.items.length))
</script>

<template>
  <UiSideNav
    label="Settings"
    :groups="groups"
  />
</template>
