import { useEffect } from "react"
import { useLocation } from "react-router-dom"
import { toast } from "sonner"

import { supabase } from "@/lib/supabase"
import { queryClient } from "@/lib/queryClient"
import {
  playNotificationSound,
  unlockNotificationSoundOnFirstGesture,
} from "@/lib/notificationSound"

const RECENT_MS = 30_000

function isRecent(row) {
  const createdAt = row?.created_at ? new Date(row.created_at).getTime() : Date.now()
  return Date.now() - createdAt < RECENT_MS
}

function showSystemNotification(title, body, url) {
  try {
    if (typeof document === "undefined" || document.visibilityState === "visible") return
    if (typeof Notification === "undefined" || Notification.permission !== "granted") return
    const notification = new Notification(title, { body, icon: "/favicon.svg", tag: url })
    notification.onclick = () => {
      window.focus()
      if (url) window.location.assign(url)
      notification.close()
    }
  } catch {
    // API indisponible (ex. iOS hors application installée)
  }
}

/**
 * Écoute en temps réel, sur toutes les pages de l'espace connecté :
 * - les nouvelles notifications de l'utilisateur ;
 * - les nouveaux messages reçus dans ses conversations.
 * Joue le carillon KORA, vibre, affiche un toast (et une notification
 * système si l'onglet est en arrière-plan et que l'autorisation existe).
 */
export function useGlobalNotificationAlerts(authUserId) {
  const location = useLocation()
  const currentPath = location.pathname
  const currentSearch = location.search

  useEffect(() => unlockNotificationSoundOnFirstGesture(), [])

  useEffect(() => {
    if (!authUserId) return undefined

    const channel = supabase
      .channel(`kora-global-alerts-${authUserId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${authUserId}` },
        (payload) => {
          const row = payload?.new
          if (!row || !isRecent(row)) return
          queryClient.invalidateQueries({ queryKey: ["notifications"] })
          playNotificationSound()
          const title = row.title || "Nouvelle notification KORA"
          toast(title, { description: row.message || undefined })
          showSystemNotification(title, row.message || "", "/notifications")
        }
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        (payload) => {
          const row = payload?.new
          if (!row || row.sender_id === authUserId || !isRecent(row)) return
          queryClient.invalidateQueries({ queryKey: ["conversations"] })
          const viewingThisConversation =
            currentPath === "/messages" &&
            new URLSearchParams(currentSearch).get("conversation") === row.conversation_id &&
            document.visibilityState === "visible"
          playNotificationSound()
          if (!viewingThisConversation) {
            const preview = String(row.body || "").slice(0, 120)
            toast("Nouveau message", { description: preview || undefined })
            showSystemNotification("Nouveau message KORA", preview, `/messages?conversation=${row.conversation_id}`)
          }
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [authUserId, currentPath, currentSearch])
}
