import { isNativeApp } from "@/lib/platform"

/** Vrai dans l'application Android / iOS uniquement. */
export function isAppMode() {
  if (typeof window !== "undefined") {
    // Ancien mode d'essai de l'app dans un navigateur (?app=1) : retiré.
    try { window.localStorage.removeItem("kora-app-preview") } catch { /* stockage indisponible */ }
  }
  return isNativeApp()
}
