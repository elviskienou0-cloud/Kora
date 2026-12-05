import { Capacitor } from "@capacitor/core"

/** Adresse publique de KORA (liens partagés, e-mails, retours d'authentification). */
export const PUBLIC_SITE_URL = "https://koratalent.online"

/** true quand KORA tourne dans l'application Android ou iOS. */
export function isNativeApp() {
  try {
    return Capacitor.isNativePlatform()
  } catch {
    return false
  }
}

export function nativePlatform() {
  try {
    return Capacitor.getPlatform()
  } catch {
    return "web"
  }
}

/**
 * Origine à utiliser pour tout lien qui sort de l'appareil.
 * Dans l'app, window.location.origin vaut https://app.koratalent.online (interne) :
 * on renvoie toujours le vrai site.
 */
export function publicOrigin() {
  if (typeof window === "undefined" || isNativeApp()) return PUBLIC_SITE_URL
  return window.location.origin
}
