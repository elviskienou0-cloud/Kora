import { useEffect, useSyncExternalStore } from "react"

import { useTheme } from "@/lib/ThemeContext"

// Thème de l'app : "dark" (par défaut), "light" ou "system".
const KEY = "kora-app-theme"
const listeners = new Set()

function read() {
  try {
    const v = localStorage.getItem(KEY)
    return v === "light" || v === "system" ? v : "dark"
  } catch {
    return "dark"
  }
}

let current = typeof window === "undefined" ? "dark" : read()

export function setAppTheme(value) {
  current = value === "light" || value === "system" ? value : "dark"
  try { localStorage.setItem(KEY, current) } catch { /* stockage indisponible */ }
  listeners.forEach((fn) => fn())
}

function subscribe(fn) {
  listeners.add(fn)
  const mq = window.matchMedia?.("(prefers-color-scheme: light)")
  mq?.addEventListener?.("change", fn)
  return () => { listeners.delete(fn); mq?.removeEventListener?.("change", fn) }
}

function systemLight() {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: light)").matches
}

/** { choice, effective } — effective vaut "dark" ou "light". */
export function useAppTheme() {
  const choice = useSyncExternalStore(subscribe, () => current, () => "dark")
  const light = useSyncExternalStore(subscribe, systemLight, () => false)
  const effective = choice === "system" ? (light ? "light" : "dark") : choice
  return { choice, effective, setChoice: setAppTheme }
}

/** Aligne le thème du site (pages et composants repris) sur celui de l'app. */
export function useSyncSiteTheme(effective) {
  const { setTheme } = useTheme()
  useEffect(() => { setTheme(effective) }, [effective, setTheme])
}
