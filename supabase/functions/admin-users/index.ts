import { createClient } from "https://esm.sh/@supabase/supabase-js@2"
const ALLOWED_ORIGINS = new Set([
  "https://www.koratalent.online",
  "https://koratalent.online",
  "https://kora-one-black.vercel.app",
  "https://localhost",
  "capacitor://localhost",
  "http://localhost",
  "http://localhost:5173",
  "http://localhost:4173",
  "http://127.0.0.1:5173",
])

function isAllowedOrigin(origin: string): boolean {
  if (ALLOWED_ORIGINS.has(origin)) return true

  // Allow only KORA project preview deployments in the linked Vercel team.
  return /^https:\/\/kora-[a-z0-9-]+-elviskienou0-2186s-projects\.vercel\.app$/.test(origin)
}

export function isAllowedCorsOrigin(request: Request): boolean {
  const origin = request.headers.get("Origin")
  // Native clients and server-to-server calls may not send Origin.
  return !origin || isAllowedOrigin(origin)
}

export function corsHeadersForRequest(request: Request): Record<string, string> {
  const origin = request.headers.get("Origin")
  const headers: Record<string, string> = {
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  }

  if (origin && isAllowedOrigin(origin)) {
    headers["Access-Control-Allow-Origin"] = origin
  }

  return headers
}

export function corsPreflightResponse(request: Request): Response {
  if (!isAllowedCorsOrigin(request)) {
    return new Response("Origin not allowed", {
      status: 403,
      headers: { "Vary": "Origin" },
    })
  }

  return new Response(null, {
    status: 204,
    headers: corsHeadersForRequest(request),
  })
}

type JsonRecord = Record<string, unknown>

function jsonResponse(body: JsonRecord, statusOrRequest: number | Request = 200, request?: Request) {
  const status = typeof statusOrRequest === "number" ? statusOrRequest : 200
  const currentRequest = statusOrRequest instanceof Request ? statusOrRequest : request
  if (!currentRequest) throw new Error("Request context required for CORS")
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeadersForRequest(currentRequest), "Content-Type": "application/json" },
  })
}



async function removePrefix(storage, bucket, prefix) {
  if (!prefix) return 0
  let removed = 0
  let offset = 0

  while (true) {
    const { data, error } = await storage
      .from(bucket)
      .list(prefix.replace(/\/$/, ""), { limit: 1000, offset })

    if (error) {
      if (/not found|does not exist/i.test(error.message || "")) return removed
      throw error
    }

    const items = data || []
    if (!items.length) break

    const files = []
    for (const item of items) {
      if (!item?.name) continue
      const path = prefix.endsWith("/") ? prefix + item.name : prefix + "/" + item.name
      if (item.id) {
        files.push(path)
      } else {
        removed += await removePrefix(storage, bucket, path + "/")
      }
    }

    if (files.length) {
      const { error: removeError } = await storage.from(bucket).remove(files)
      if (removeError) throw removeError
      removed += files.length
    }

    if (items.length < 1000) break
    offset += items.length
  }

  return removed
}

async function removeUserStorage(adminClient, userId, talentIds = []) {
  let removed = 0
  removed += await removePrefix(adminClient.storage, "avatars", `${userId}/`)
  removed += await removePrefix(adminClient.storage, "profile-media", `${userId}/`)
  removed += await removePrefix(adminClient.storage, "talent-profile-media", `${userId}/`)
  removed += await removePrefix(adminClient.storage, "payment-proofs", `${userId}/`)
  for (const talentId of talentIds) {
    removed += await removePrefix(adminClient.storage, "talent-portfolio", `${talentId}/`)
  }
  return removed
}

function normalizeAdminRole(role: unknown) {
  const value =
    typeof role === "string" ? role.trim().toLowerCase() : ""

  if (
    value === "superadmin" ||
    value === "super_admin" ||
    value === "super-admin"
  ) {
    return "superadmin"
  }

  if (value === "admin") return "admin"

  return value
}

function getPublishableKey(): string {
  const raw = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS")

  if (raw) {
    try {
      const keys = JSON.parse(raw)
      if (
        keys &&
        typeof keys === "object" &&
        typeof keys.default === "string" &&
        keys.default.trim()
      ) {
        return keys.default
      }
    } catch (error) {
      console.error("SUPABASE_PUBLISHABLE_KEYS invalide", error)
    }
  }

  // Backward-compatible fallback while legacy anon keys are still supported.
  return Deno.env.get("SUPABASE_ANON_KEY") || ""
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return corsPreflightResponse(req)
  if (!isAllowedCorsOrigin(req)) {
    return jsonResponse({ error: "Origine non autorisée." }, 403, req)
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Méthode non autorisée." },
      405, req)
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")
    const anonKey = getPublishableKey()
    // Supabase's current secret API keys are injected into Edge Functions
    // through SUPABASE_SECRET_KEYS as a JSON dictionary. Prefer the platform
    // managed secret key instead of duplicating it into a custom environment
    // variable. Keep the custom variable only as a backward-compatible fallback.
    const secretKeysRaw = Deno.env.get("SUPABASE_SECRET_KEYS")
    let platformSecretKey = ""

    if (secretKeysRaw) {
      try {
        const secretKeys = JSON.parse(secretKeysRaw)
        if (
          secretKeys &&
          typeof secretKeys === "object" &&
          typeof secretKeys.default === "string"
        ) {
          platformSecretKey = secretKeys.default
        }
      } catch (error) {
        console.error(
          "admin-users: SUPABASE_SECRET_KEYS invalide",
          error,
        )
      }
    }

    const serviceRoleKey =
      platformSecretKey ||
      Deno.env.get("KORA_SUPABASE_SECRET_KEY") ||
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ||
      ""

    if (!supabaseUrl || !anonKey || !serviceRoleKey) {
      return jsonResponse({
          error:
            "Variables Supabase Edge Function manquantes.",
        },
        500, req)
    }

    const authHeader =
      req.headers.get("Authorization") || ""

    const accessToken = authHeader
      .replace(/^Bearer\s+/i, "")
      .trim()

    if (!accessToken) {
      return jsonResponse({ error: "Authorization manquante." },
        401, req)
    }

    const callerClient = createClient(
      supabaseUrl,
      anonKey,
      {
        global: {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        },
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      },
    )

    const { data: callerData, error: callerError } =
      await callerClient.auth.getUser(accessToken)

    if (callerError || !callerData?.user) {
      return jsonResponse({ error: "Session invalide ou expirée." },
        401, req)
    }

    const callerId = callerData.user.id

    const adminClient = createClient(
      supabaseUrl,
      serviceRoleKey,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      },
    )

    const {
      data: callerProfile,
      error: profileError,
    } = await adminClient
      .from("profiles")
      .select(
        "id, name, role, is_suspended",
      )
      .eq("id", callerId)
      .maybeSingle()

    if (profileError) {
      throw profileError
    }

    const callerRole = normalizeAdminRole(
      callerProfile?.role,
    )

    if (
      !callerProfile ||
      !["admin", "superadmin"].includes(
        callerRole,
      )
    ) {
      return jsonResponse({
          error:
            "Accès administrateur requis.",
        },
        403, req)
    }

    if (callerProfile.is_suspended === true) {
      return jsonResponse({
          error:
            "Compte administrateur suspendu.",
        },
        403, req)
    }

    // Code à 6 chiffres : quand le verrou est activé, une session
    // « mot de passe seul » (aal1) ne peut rien faire ici non plus.
    const { data: mfaOk, error: mfaError } =
      await callerClient.rpc("admin_mfa_ok")

    if (mfaError && mfaError.code !== "PGRST202") {
      console.error("admin-users: vérification MFA impossible", mfaError)
      return jsonResponse({
          error:
            "Vérification de sécurité impossible.",
        },
        503, req)
    }

    if (!mfaError && mfaOk !== true) {
      return jsonResponse({
          error:
            "Code à 6 chiffres requis pour cette action.",
        },
        403, req)
    }

    let payload: JsonRecord

    try {
      payload = await req.json()
    } catch {
      return jsonResponse({
          error:
            "Corps de requête JSON invalide.",
        },
        400, req)
    }

    const action =
      typeof payload.action === "string"
        ? payload.action.trim().toLowerCase()
        : ""

    if (!action) {
      return jsonResponse({ error: "Action manquante." },
        400, req)
    }

    // ==========================================================
    // INVITATION ADMIN
    // ==========================================================

    if (action === "invite") {
      const email =
        typeof payload.email === "string"
          ? payload.email.trim().toLowerCase()
          : ""

      const message =
        typeof payload.message === "string"
          ? payload.message.trim()
          : ""

      const accessLevel =
        payload.access_level === "super_admin"
          ? "super_admin"
          : "associate"

      const permissions =
        payload.permissions &&
        typeof payload.permissions === "object"
          ? payload.permissions
          : {}

      const maxUsers =
        payload.max_users === null ||
        payload.max_users === undefined ||
        payload.max_users === ""
          ? null
          : Number(payload.max_users)

      const maxPaymentValidations =
        payload.max_payment_validations === null ||
        payload.max_payment_validations === undefined ||
        payload.max_payment_validations === ""
          ? null
          : Number(payload.max_payment_validations)

      const accessExpiresAt =
        typeof payload.access_expires_at ===
          "string" &&
        payload.access_expires_at
          ? payload.access_expires_at
          : null

      const redirectTo =
        typeof payload.redirect_to === "string" &&
        payload.redirect_to
          ? payload.redirect_to
          : undefined

      if (!email || !email.includes("@")) {
        return jsonResponse({
            error:
              "Adresse email invalide.",
          },
          400, req)
      }

      if (accessLevel === "super_admin") {
        return jsonResponse({
            error:
              "La création d'un Super Admin doit rester une action CEO protégée.",
          },
          403, req)
      }

      if (
        (!Number.isFinite(maxUsers ?? 0) &&
          maxUsers !== null)
      ) {
        return jsonResponse({
            error:
              "Limite utilisateurs invalide.",
          },
          400, req)
      }

      if (
        (!Number.isFinite(
          maxPaymentValidations ?? 0,
        ) &&
          maxPaymentValidations !== null)
      ) {
        return jsonResponse({
            error:
              "Limite de validations invalide.",
          },
          400, req)
      }

      if (callerRole !== "superadmin") {
        return jsonResponse({
            error:
              "Seul le Super Admin peut inviter un administrateur.",
          },
          403, req)
      }

      // Register a short-lived pending invitation record before Auth creates
      // the user. The database consent trigger trusts this server-created row,
      // not the client-controlled kora_admin_invitation metadata flag.
      const preflightInvitationId = crypto.randomUUID()
      const { error: preflightError } = await adminClient
        .from("admin_invitations")
        .insert({
          id: preflightInvitationId,
          email: email.toLowerCase(),
          invited_by: callerId,
          message: message || null,
          access_level: accessLevel,
          permissions: permissions || {},
          max_users: maxUsers,
          max_payment_validations: maxPaymentValidations,
          access_expires_at: accessExpiresAt,
          scope: {},
          status: "pending",
        })

      if (preflightError) {
        return jsonResponse({ error: "Impossible de préparer l'invitation administrateur." },
          400, req)
      }

      const {
        data: invitedUser,
        error: inviteError,
      } =
        await adminClient.auth.admin.inviteUserByEmail(
          email,
          {
            redirectTo,
            data: {
              kora_invitation_message: message,
              kora_admin_invitation: true,
            },
          },
        )

      if (
        inviteError &&
        (inviteError.code === "email_exists" ||
          inviteError.status === 422)
      ) {
        await adminClient.from("admin_invitations").delete().eq("id", preflightInvitationId)
        return jsonResponse({
            error:
              "Cette adresse email a déjà un compte KORA. Une invitation ne peut être envoyée qu'à une nouvelle adresse : utilisez un autre email.",
            code: "email_exists",
          },
          409, req)
      }

      if (
        inviteError ||
        !invitedUser?.user
      ) {
        await adminClient.from("admin_invitations").delete().eq("id", preflightInvitationId)
        return jsonResponse({
            error:
              "Impossible d'envoyer l'invitation. Vérifiez les informations et réessayez.",
          },
          400, req)
      }

      // The Auth trigger has already checked the pending invite row.
      // Remove the preflight row before the canonical invitation RPC creates
      // the fully configured record.
      const { error: preflightCleanupError } = await adminClient
        .from("admin_invitations")
        .delete()
        .eq("id", preflightInvitationId)
      if (preflightCleanupError) {
        await adminClient.auth.admin.deleteUser(invitedUser.user.id, true)
        return jsonResponse({ error: "Impossible de finaliser l'invitation en toute sécurité." },
          500, req)
      }

      const invitationId =
        crypto.randomUUID()

      const {
        data: invitation,
        error: registerError,
      } = await callerClient.rpc(
        "register_admin_invitation",
        {
          p_invitation_id: invitationId,
          p_invited_user_id:
            invitedUser.user.id,
          p_email: email,
          p_message: message || null,
          p_access_level: accessLevel,
          p_permissions: permissions,
          p_max_users: maxUsers,
          p_max_payment_validations:
            maxPaymentValidations,
          p_access_expires_at:
            accessExpiresAt,
          p_scope: {},
        },
      )

      if (registerError) {
        await adminClient.auth.admin.deleteUser(
          invitedUser.user.id,
          true,
        )

        return jsonResponse({
            error:
              "Impossible de finaliser l'invitation administrateur.",
            code: "ADMIN_INVITATION_FAILED",
          },
          400, req)
      }

      return jsonResponse({
        ok: true,
        action: "invite",
        invitation,
        invited_user_id:
          invitedUser.user.id,
        message:
          "Invitation administrateur envoyée.",
      }, req)
    }

    // ==========================================================
    // SUPPRESSION UTILISATEUR
    // ==========================================================

    const userId =
      typeof payload.user_id === "string"
        ? payload.user_id.trim()
        : ""

    if (!userId) {
      return jsonResponse({
          error:
            "Utilisateur manquant.",
        },
        400, req)
    }

    if (userId === callerId) {
      return jsonResponse({
          error:
            "Cette action n'est pas autorisée sur votre propre compte.",
        },
        409, req)
    }

    if (action !== "delete") {
      return jsonResponse({
          error:
            `Action inconnue : ${action}`,
        },
        400, req)
    }

    const {
      data: targetProfile,
      error: targetError,
    } = await adminClient
      .from("profiles")
      .select(
        "id, name, role, is_suspended, suspended_reason",
      )
      .eq("id", userId)
      .maybeSingle()

    if (targetError) {
      throw targetError
    }

    if (!targetProfile) {
      return jsonResponse({
          error:
            "Utilisateur introuvable.",
        },
        404, req)
    }

    const targetRole = normalizeAdminRole(
      targetProfile.role,
    )

    const isSuperAdmin =
      callerRole === "superadmin"

    const targetIsAdmin =
      targetRole === "admin"

    const targetIsSuperAdmin =
      targetRole === "superadmin"

    // Protection absolue du CEO
    if (targetIsSuperAdmin) {
      return jsonResponse({
          error:
            "Un Super Admin/CEO ne peut pas être supprimé depuis cette interface.",
        },
        403, req)
    }

    // Seul le CEO peut supprimer un autre admin
    if (
      targetIsAdmin &&
      !isSuperAdmin
    ) {
      return jsonResponse({
          error:
            "Seul le Super Admin (CEO) peut supprimer un autre administrateur.",
        },
        403, req)
    }

    // Les admins associés doivent avoir users.manage
    if (!isSuperAdmin) {
      const {
        data: canManageUsers,
        error: permissionError,
      } = await callerClient.rpc(
        "admin_has_permission",
        {
          p_permission:
            "users.manage",
        },
      )

      if (permissionError) {
        console.error(
          "admin-users: erreur users.manage",
          permissionError,
        )

        return jsonResponse({
            error:
              "Impossible de vérifier la permission users.manage.",
          },
          500, req)
      }

      if (canManageUsers !== true) {
        return jsonResponse({
            error:
              "Permission users.manage requise pour cet administrateur.",
            code:
              "MISSING_PERMISSION",
          },
          403, req)
      }
    }

    const { data: targetTalents, error: targetTalentsError } = await adminClient
      .from("talent_profiles")
      .select("id")
      .eq("managed_by", userId)

    if (targetTalentsError) {
      throw targetTalentsError
    }

    const talentIds = (targetTalents || []).map((row) => row.id).filter(Boolean)

    // Supabase Auth ne supprime pas un utilisateur tant que des objets
    // Storage lui appartiennent. On traite d'abord owner_id (tous les buckets),
    // puis les anciens chemins KORA créés via service role sans owner_id.
    // Storage schema is not guaranteed to be exposed through PostgREST.
    // Clean up the known user/talent path prefixes via the Storage API instead
    // of querying admin-only storage.objects through the REST data API.
    const deletedStorageObjects = await removeUserStorage(adminClient, userId, talentIds)

    // ==========================================================
    // AUDIT AVANT SUPPRESSION
    // ==========================================================

    const {
      error: auditError,
    } = await adminClient
      .from("admin_audit_logs")
      .insert({
        actor_id: callerId,
        action: "user.delete",
        entity_type: "profile",
        entity_id: userId,
        target_user_id: userId,
        metadata: {
          target_name:
            targetProfile.name,
          target_role:
            targetProfile.role,
          previous_status:
            targetProfile.is_suspended
              ? "suspended"
              : "active",
          source:
            "admin-users-edge-function",
          deletion_mode:
            "complete",
        },
      })

    if (auditError) {
      throw auditError
    }

    // ==========================================================
    // SUPPRESSION DES DONNÉES PUBLIQUES
    // ==========================================================

    const {
      data: cleanupData,
      error: cleanupError,
    } = await adminClient.rpc(
      "admin_delete_user_data",
      {
        p_user_id: userId,
      },
    )

    if (cleanupError) {
      throw new Error(
        `Nettoyage des données utilisateur impossible : ${cleanupError.message}`,
      )
    }

    if (!cleanupData?.ok) {
      throw new Error(
        cleanupData?.error ||
          "Le nettoyage des données utilisateur a échoué.",
      )
    }

    // ==========================================================
    // SUPPRESSION DU COMPTE AUTH
    // ==========================================================

    const {
      error: deleteError,
    } =
      await adminClient.auth.admin.deleteUser(
        userId,
        false,
      )

    if (deleteError) {
      throw new Error(
        `Données KORA nettoyées, mais le compte Auth n'a pas pu être supprimé : ${deleteError.message}`,
      )
    }

    return jsonResponse({
      ok: true,
      action: "delete",
      deleted_user_id: userId,
      deleted_rows:
        cleanupData.deleted_rows ?? 0,
      deleted_storage_objects: deletedStorageObjects,
      storage_cleanup: "effectué",
      message:
        "Utilisateur, profil, données liées et compte Auth supprimés avec succès.",
    }, req)
  } catch (error) {
    console.error(
      "Erreur Edge Function admin-users:",
      error,
    )

    return jsonResponse({
        ok: false,
        error: "Une erreur interne est survenue. Réessayez plus tard.",
        code: "ADMIN_USERS_INTERNAL_ERROR",
      },
      500, req)
  }
})