import { useEffect } from "react"
import { Capacitor, registerPlugin } from "@capacitor/core"
import { toast } from "sonner"

// Plugin natif défini dans android/app/src/main/java/online/koratalent/app/KoraUpdaterPlugin.java
const KoraUpdater = registerPlugin("KoraUpdater")

export const BUNDLE_VERSION = Number(import.meta.env.VITE_KORA_BUNDLE_VERSION || 0)
const CHECK_EVERY_MS = 6 * 60 * 60 * 1000
const LAST_CHECK_KEY = "kora-live-update-check"
const APK_URL = "https://github.com/elviskienou0-cloud/Kora/releases/download/app-android/KORA.apk"
const PLAY_URL = "https://play.google.com/store/apps/details?id=online.koratalent.app"

function available() {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android" && Capacitor.isPluginAvailable("KoraUpdater")
}

function readLastCheck() {
  try { return Number(localStorage.getItem(LAST_CHECK_KEY) || 0) } catch { return 0 }
}

function writeLastCheck(value) {
  try { localStorage.setItem(LAST_CHECK_KEY, String(value)) } catch { /* stockage indisponible */ }
}

export async function checkForUpdate(tx, { force = false, manual = false } = {}) {
  if (!force && Date.now() - readLastCheck() < CHECK_EVERY_MS) return
  writeLastCheck(Date.now())
  let result
  try {
    result = await KoraUpdater.check()
  } catch {
    if (manual) toast.error(tx("Vérification impossible. Réessaie plus tard.", "Could not check. Try again later."))
    return
  }
  if (result?.status === "ready") {
    toast(tx("Mise à jour de KORA prête", "KORA update ready"), {
      description: tx("Elle s'appliquera au prochain démarrage.", "It will apply on next launch."),
      duration: 12000,
      action: { label: tx("Redémarrer", "Restart"), onClick: () => KoraUpdater.applyNow().catch(() => {}) },
    })
  } else if (result?.status === "native_required") {
    const { channel } = await KoraUpdater.getState().catch(() => ({}))
    toast(tx("Nouvelle version de l'app disponible", "New app version available"), {
      description: tx("Installe-la pour continuer à recevoir les nouveautés.", "Install it to keep getting new features."),
      duration: 15000,
      action: { label: tx("Télécharger", "Download"), onClick: () => window.open(channel === "play" ? PLAY_URL : APK_URL, "_blank", "noopener,noreferrer") },
    })
  } else if (manual) {
    toast(result?.status === "up_to_date" ? tx("KORA est à jour.", "KORA is up to date.") : tx("Vérification impossible. Réessaie plus tard.", "Could not check. Try again later."))
  }
}

export const liveUpdatesAvailable = available

/** Date de la version web affichée, tirée de son numéro (horodatage UTC de construction). */
export function bundleLabel(language = "fr") {
  if (!BUNDLE_VERSION) return ""
  return new Intl.DateTimeFormat(language === "en" ? "en-GB" : "fr-FR", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(BUNDLE_VERSION * 1000))
}

/**
 * Confirme au démarrage que cette version fonctionne (sinon l'app revient à la
 * précédente), puis cherche une mise à jour au lancement et au retour dans l'app.
 */
export function useLiveUpdates(tx) {
  useEffect(() => {
    if (!available()) return undefined
    KoraUpdater.notifyReady({ version: BUNDLE_VERSION }).catch(() => {})
    const first = setTimeout(() => checkForUpdate(tx, { force: true }), 4000)
    const onVisible = () => { if (document.visibilityState === "visible") checkForUpdate(tx) }
    document.addEventListener("visibilitychange", onVisible)
    return () => {
      clearTimeout(first)
      document.removeEventListener("visibilitychange", onVisible)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps -- un seul démarrage par lancement
}
