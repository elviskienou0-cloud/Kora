import { supabase } from "@/lib/supabase"

/** État MFA de la session en cours (code à 6 chiffres). */
export async function readMfaState() {
  const [{ data: aal, error: aalError }, { data: factors, error: factorsError }] = await Promise.all([
    supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
    supabase.auth.mfa.listFactors(),
  ])
  if (aalError) throw aalError
  if (factorsError) throw factorsError

  const totp = (factors?.all || []).filter((factor) => factor.factor_type === "totp")
  return {
    currentLevel: aal?.currentLevel || "aal1",
    verifiedFactors: totp.filter((factor) => factor.status === "verified"),
    unverifiedFactors: totp.filter((factor) => factor.status !== "verified"),
  }
}

/** Réglage côté base : le verrou est-il activé ? (false si la migration n'est pas encore en place) */
export async function readServerMfaStatus() {
  const { data, error } = await supabase.rpc("get_admin_mfa_status")
  if (error) return { required: false, available: false }
  return { required: Boolean(data?.required), available: true, hasVerifiedFactor: Boolean(data?.has_verified_factor) }
}

export function deviceLabel() {
  const ua = typeof navigator !== "undefined" ? navigator.userAgent : ""
  if (/android/i.test(ua)) return "Android"
  if (/iphone|ipad/i.test(ua)) return "iPhone"
  if (/windows/i.test(ua)) return "Windows"
  if (/mac os/i.test(ua)) return "Mac"
  return "Appareil"
}

export function describeMfaError(error) {
  const message = String(error?.message || error || "")
  if (/invalid.*code|invalid totp|expired/i.test(message)) return "Code incorrect ou expiré. Vérifiez l'heure de votre téléphone et réessayez."
  if (/aal2/i.test(message)) return "Validez d'abord votre code à 6 chiffres."
  if (/rate|too many/i.test(message)) return "Trop d'essais. Patientez une minute."
  return message || "Une erreur est survenue."
}
