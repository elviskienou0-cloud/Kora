import { useEffect, useSyncExternalStore } from "react"
import { supabase } from "@/lib/supabase"

/*
 * Présence KORA : un utilisateur est « en ligne » uniquement quand le site
 * ou l'application est ouvert ET visible à l'écran. Dès qu'il ferme l'onglet,
 * passe sur une autre appli ou verrouille son téléphone, il apparaît hors ligne.
 */

let onlineIds = new Set()
const listeners = new Set()
let channel = null
let channelUserId = null

function emit() {
  listeners.forEach((listener) => listener())
}

function readState() {
  if (!channel) return
  const state = channel.presenceState() || {}
  onlineIds = new Set(Object.keys(state).filter((key) => (state[key] || []).length > 0))
  emit()
}

function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function getSnapshot() {
  return onlineIds
}

export function usePresenceTracker(authUserId) {
  useEffect(() => {
    if (!authUserId) return undefined

    channelUserId = authUserId
    channel = supabase.channel("kora-presence", {
      config: { presence: { key: authUserId } },
    })

    const track = () => {
      if (document.visibilityState === "visible") {
        channel?.track({ online_at: new Date().toISOString() }).catch(() => {})
      } else {
        channel?.untrack().catch(() => {})
      }
    }

    channel
      .on("presence", { event: "sync" }, readState)
      .on("presence", { event: "join" }, readState)
      .on("presence", { event: "leave" }, readState)
      .subscribe((status) => {
        if (status === "SUBSCRIBED") track()
      })

    document.addEventListener("visibilitychange", track)
    window.addEventListener("pagehide", track)

    return () => {
      document.removeEventListener("visibilitychange", track)
      window.removeEventListener("pagehide", track)
      const current = channel
      channel = null
      channelUserId = null
      onlineIds = new Set()
      emit()
      if (current) {
        current.untrack().catch(() => {})
        supabase.removeChannel(current)
      }
    }
  }, [authUserId])
}

export function useIsUserOnline(userId) {
  const ids = useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
  if (!userId || userId === channelUserId) return false
  return ids.has(userId)
}
