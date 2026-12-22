<script setup lang="ts">
import type { SideNavGroup } from '~/components/ui/SideNav.vue'

/** Every page here sits behind the users module, so nothing is filtered. */
const GROUPS: SideNavGroup[] = [
  {
    heading: 'Users & roles',
    items: [
      { to: '/users', label: 'Users', icon: 'i-lucide-users', exact: true },
      { to: '/users/permissions', label: 'Permissions by role', icon: 'i-lucide-shield-check' },
      { to: '/users/access-map', label: 'Access map', icon: 'i-lucide-map' }
    ]
  }
]
</script>

<template>
  <UiSideNav
    label="Users and roles"
    :groups="GROUPS"
  />
</template>
