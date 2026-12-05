// Vérifie si un mot de passe figure dans une fuite connue (Have I Been Pwned).
// Méthode « k-anonymity » : seuls les 5 premiers caractères de l'empreinte
// SHA-1 quittent l'appareil ; le mot de passe n'est jamais envoyé.
// Retourne le nombre d'apparitions (0 = jamais vu), ou null si la vérification
// n'a pas pu être faite (réseau) : dans ce cas on ne bloque pas l'utilisateur.
export async function countPasswordBreaches(password) {
  if (!password || typeof crypto === "undefined" || !crypto.subtle) return null

  try {
    const bytes = new TextEncoder().encode(password)
    const digest = await crypto.subtle.digest("SHA-1", bytes)
    const hash = Array.from(new Uint8Array(digest))
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase()
    const prefix = hash.slice(0, 5)
    const suffix = hash.slice(5)

    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 5000)
    const response = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, {
      headers: { "Add-Padding": "true" },
      signal: controller.signal,
    })
    clearTimeout(timer)
    if (!response.ok) return null

    const body = await response.text()
    for (const line of body.split("\n")) {
      const [candidate, count] = line.trim().split(":")
      if (candidate === suffix) return Number.parseInt(count, 10) || 0
    }
    return 0
  } catch {
    return null
  }
}

export const PWNED_PASSWORD_MESSAGE = {
  fr: "Ce mot de passe apparaît dans des fuites de données connues. Choisissez-en un autre.",
  en: "This password appears in known data breaches. Please choose another one.",
}
