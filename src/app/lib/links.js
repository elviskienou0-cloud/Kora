import { safeExternalUrl } from "@/lib/talentPortfolio"

const LINK_APPS = [
  [/youtu\.?be/, "YouTube"], [/instagram\./, "Instagram"], [/tiktok\./, "TikTok"],
  [/facebook\.|fb\.watch|fb\.com/, "Facebook"], [/spotify\./, "Spotify"], [/soundcloud\./, "SoundCloud"],
  [/deezer\./, "Deezer"], [/music\.apple|itunes\./, "Apple Music"], [/boomplay\./, "Boomplay"],
  [/audiomack\./, "Audiomack"], [/(^|\.)x\.com|twitter\./, "X"], [/linkedin\./, "LinkedIn"],
  [/snapchat\./, "Snapchat"], [/wa\.me|whatsapp\./, "WhatsApp"], [/behance\./, "Behance"], [/vimeo\./, "Vimeo"],
]

/** Nom court de l'application d'un lien (YouTube, Instagram…), sinon le domaine. */
export function linkAppName(url) {
  let host = ""
  try { host = new URL(url).hostname.replace(/^www\./, "") } catch { host = String(url || "") }
  const found = LINK_APPS.find(([re]) => re.test(host))
  if (found) return found[1]
  const label = host.split(".")[0] || "Lien"
  return label.charAt(0).toUpperCase() + label.slice(1)
}

// L'app n'a pas la CSP du site : seul un lien http(s) est ouvert.
export function openExternal(url) {
  const safe = safeExternalUrl(url)
  if (!safe) return
  window.open(safe, "_blank", "noopener,noreferrer")
}
