const STORAGE_KEY = "kora.auth.returnTo"
const AUTH_PATHS = ["/login", "/register", "/auth/", "/forgot-password", "/reset-password"]

// Seuls les chemins internes à KORA sont acceptés (pas d'URL externe ni de
// boucle vers les écrans d'authentification).
function isSafeReturnPath(path) {
  if (typeof path !== "string" || !path.startsWith("/") || path.startsWith("//")) return false
  return !AUTH_PATHS.some((prefix) => path.startsWith(prefix))
}

export function setReturnTo(path) {
  if (typeof window === "undefined") return
  if (!isSafeReturnPath(path)) return
  try {
    sessionStorage.setItem(STORAGE_KEY, path)
  } catch (_) {
    /* ignore */
  }
}

export function getReturnTo(defaultPath = "/home") {
  if (typeof window === "undefined") return defaultPath
  try {
    const p = sessionStorage.getItem(STORAGE_KEY)
    sessionStorage.removeItem(STORAGE_KEY)
    return isSafeReturnPath(p) ? p : defaultPath
  } catch (_) {
    return defaultPath
  }
}
