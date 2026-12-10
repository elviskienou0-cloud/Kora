import { useCallback } from "react"
import { useI18n } from "@/i18n/kora-i18n.jsx"

/** tx("Bonjour", "Hello") : texte de l'app en français ou en anglais. */
export function useTx() {
  const { language, setLanguage } = useI18n()
  const en = language === "en"
  const tx = useCallback((fr, enText) => (en ? enText ?? fr : fr), [en])
  return { tx, language: en ? "en" : "fr", setLanguage }
}

export function formatMoney(value, currency = "XOF", language = "fr") {
  if (value === null || value === undefined || value === "") return ""
  const n = Number(value)
  if (!Number.isFinite(n)) return ""
  const label = currency === "XOF" ? "FCFA" : currency
  return `${n.toLocaleString(language === "en" ? "en-GB" : "fr-FR")} ${label}`
}

export function formatDay(value, language = "fr") {
  if (!value) return ""
  const d = new Date(String(value).length === 10 ? `${value}T00:00:00` : value)
  if (Number.isNaN(d.getTime())) return ""
  return d.toLocaleDateString(language === "en" ? "en-GB" : "fr-FR", { day: "numeric", month: "short", year: "numeric" })
}

export function formatWhen(value, language = "fr") {
  if (!value) return ""
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ""
  const now = new Date()
  const loc = language === "en" ? "en-GB" : "fr-FR"
  if (d.toDateString() === now.toDateString()) return d.toLocaleTimeString(loc, { hour: "2-digit", minute: "2-digit" })
  const y = new Date(now); y.setDate(now.getDate() - 1)
  if (d.toDateString() === y.toDateString()) return language === "en" ? "Yesterday" : "Hier"
  return d.toLocaleDateString(loc, { day: "numeric", month: "short" })
}

export function talentName(t) {
  return [t?.first_name, t?.last_name].filter(Boolean).join(" ").trim() || "Talent"
}
