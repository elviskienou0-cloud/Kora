import { isNativeApp } from "@/lib/platform"

const FORCE_KEY = "kora-app-preview"

/**
 * Vrai dans l'application Android / iOS.
 * Sur un aperçu web, ?app=1 active l'interface de l'app (et ?app=0 la retire),
 * pour pouvoir la tester depuis un navigateur de téléphone.
 */
export function isAppMode() {
  if (isNativeApp()) return true
  if (typeof window === "undefined") return false
  try {
    const flag = new URLSearchParams(window.location.search).get("app")
    if (flag === "1") window.localStorage.setItem(FORCE_KEY, "1")
    if (flag === "0") window.localStorage.removeItem(FORCE_KEY)
    return window.localStorage.getItem(FORCE_KEY) === "1"
  } catch {
    return false
  }
}
