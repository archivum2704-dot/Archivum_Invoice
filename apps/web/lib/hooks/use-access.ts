import { useOrganization } from '@/lib/context/organization-context'
import { useMemberCompanyAccess } from '@/lib/hooks/use-members'
import { useBilling } from '@/lib/hooks/use-billing'
import type { AccessContext } from '@/lib/permissions'

/**
 * Builds the context the permission table is evaluated against.
 *
 * Admins reach every client by definition, so their per-client grants are never
 * fetched — the lookup only runs for members and viewers, where it decides
 * whether uploading is possible at all.
 */
export function useAccessContext(): { ctx: AccessContext; loading: boolean } {
  const { currentOrg, userProfile, isPlatformAdmin, isOrgAdmin, isViewer, loading } = useOrganization()

  const needsLookup = !isOrgAdmin && !isViewer
  const { access, loading: accessLoading } = useMemberCompanyAccess(
    needsLookup ? currentOrg?.id ?? null : null,
    needsLookup ? userProfile?.id ?? null : null,
  )

  // Plan modules: while the billing status loads, assume they are included so
  // nothing flashes locked for the plans that have them.
  const { billing } = useBilling(currentOrg?.id ?? null)

  return {
    ctx: {
      planHasOrders: isPlatformAdmin || billing?.hasOrders !== false,
      planHasInventory: isPlatformAdmin || billing?.hasInventory !== false,
      isPlatformAdmin,
      isOrgAdmin,
      isViewer,
      canUploadSomewhere: isOrgAdmin || access.some(a => a.can_upload),
    },
    loading: loading || (needsLookup && accessLoading),
  }
}
