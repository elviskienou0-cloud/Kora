import { reactivateAdminUser, suspendAdminUser } from "@/lib/admin"
import { supabase } from "@/lib/supabase"

async function setActive(admin, isActive) {
  const { error } = await supabase.rpc("set_admin_access_profile", {
    p_user_id: admin.user_id, p_access_level: admin.access_level, p_permissions: admin.permissions || {},
    p_max_users: admin.max_users ?? null, p_max_payment_validations: admin.max_payment_validations ?? null,
    p_access_expires_at: admin.access_expires_at ?? null, p_scope: admin.scope || {}, p_is_active: isActive,
  })
  if (error) throw error
}

// La suspension passe en premier : elle retire tous les droits d'administration en
// base, alors qu'un accès seulement désactivé garde ceux qui dépendent du rôle.
export async function cutAdminAccess(admin) {
  await suspendAdminUser(admin.user_id, "Départ de l'équipe")
  await setActive(admin, false)
}

export async function restoreAdminAccess(admin) {
  await setActive(admin, true)
  await reactivateAdminUser(admin.user_id)
}
