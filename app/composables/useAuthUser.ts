import type { AuthUser, Level } from '~/types/api'

const RANK: Record<Level, number> = { none: 0, own: 1, view: 2, edit: 3, full: 4 }
const ROLE_RANK: Record<string, number> = { owner: 4, admin: 3, manager: 2, crew: 1 }

export function useAuthUser() {
  const user = useSanctumUser<AuthUser>()

  function can(module: string, level: Level = 'view'): boolean {
    const u = user.value
    if (!u) {
      return false
    }
    if (u.role === 'owner') {
      return true
    }
    return RANK[u.permissions[module] ?? 'none'] >= RANK[level]
  }

  /** Mirrors the API: only the Owner is unrestricted; others manage lower-ranked users only, plus their own details. */
  function canManageUser(target: { id: number, role: string }): boolean {
    const u = user.value
    if (!u) {
      return false
    }
    return u.role === 'owner' || target.id === u.id || (ROLE_RANK[target.role] ?? 0) < (ROLE_RANK[u.role] ?? 0)
  }

  /** Roles this user may hand out; nobody but the Owner changes their own role. */
  function canAssignRole(role: string, target?: { id: number, role: string } | null): boolean {
    const u = user.value
    if (!u) {
      return false
    }
    if (u.role === 'owner') {
      return true
    }
    if (target?.id === u.id) {
      return role === u.role
    }
    return (ROLE_RANK[role] ?? 0) < (ROLE_RANK[u.role] ?? 0)
  }

  return {
    user,
    can,
    canManageUser,
    canAssignRole,
    canSeeRates: computed(() => user.value?.can_see_rates ?? false),
    canSeeRevenue: computed(() => user.value?.can_see_revenue ?? false),
    isCrew: computed(() => user.value?.role === 'crew'),
    isOwner: computed(() => user.value?.role === 'owner'),
    isAdminish: computed(() => user.value?.role === 'owner' || user.value?.role === 'admin')
  }
}
