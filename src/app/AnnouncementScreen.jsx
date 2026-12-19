import { useCallback, useEffect, useState } from "react"
import { Megaphone } from "lucide-react"

import { supabase } from "@/lib/supabase"
import { useAuth } from "@/lib/AuthContext"
import { useTx } from "./tx"

// Annonce publiée depuis l'administration : petite carte au centre de
// l'écran dans l'app, une seule fois par annonce (et à nouveau si l'admin la modifie).
// Le bouton « Retour » la ferme et passe à la suivante s'il y en a une.

function isActive(item) {
  const now = Date.now()
  if (item.starts_at && new Date(item.starts_at).getTime() > now) return false
  if (item.ends_at && new Date(item.ends_at).getTime() < now) return false
  return true
}

function seenKey(userId) {
  return `kora-announcements-seen-${userId}`
}

function readSeen(userId) {
  try {
    return JSON.parse(localStorage.getItem(seenKey(userId)) || "[]")
  } catch {
    return []
  }
}

function stamp(item) {
  return `${item.id}:${item.updated_at || item.created_at || ""}`
}

export default function AnnouncementScreen() {
  const { tx, language } = useTx()
  const { user, isAuthenticated } = useAuth()
  const userId = user?.authId || user?.id
  const isAdmin = ["admin", "superadmin"].includes(String(user?.role || "").toLowerCase())
  const [queue, setQueue] = useState([])

  const load = useCallback(async () => {
    if (!userId) return
    const { data, error } = await supabase
      .from("announcements")
      .select("id,title,content,starts_at,ends_at,created_at,updated_at")
      .eq("is_published", true)
      .order("created_at", { ascending: true })
    if (error) return
    const seen = new Set(readSeen(userId))
    setQueue((data || []).filter(isActive).filter((item) => !seen.has(stamp(item))))
  }, [userId])

  useEffect(() => {
    if (!isAuthenticated || !userId || isAdmin) {
      setQueue([])
      return undefined
    }
    load()
    const channel = supabase
      .channel(`kora-app-announcements-${userId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "announcements" }, () => load())
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [isAuthenticated, userId, isAdmin, load])

  const current = queue[0]

  const close = useCallback(() => {
    if (!current) return
    try {
      const seen = readSeen(userId)
      seen.push(stamp(current))
      localStorage.setItem(seenKey(userId), JSON.stringify(seen.slice(-100)))
    } catch {
      // Stockage indisponible : l'annonce se fermera, mais reviendra au prochain lancement.
    }
    setQueue((items) => items.slice(1))
  }, [current, userId])

  useEffect(() => {
    if (!current) return undefined
    const onKey = (event) => { if (event.key === "Escape") close() }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [current, close])

  if (!current) return null

  const date = new Date(current.updated_at || current.created_at).toLocaleDateString(language === "en" ? "en-GB" : "fr-FR", { day: "numeric", month: "long", year: "numeric" })

  return (
    <div className="ka-announce" role="dialog" aria-modal="true" aria-labelledby="ka-announce-title">
      <div className="ka-announce-card">
        <div className="ka-announce-body">
          <span className="ka-announce-icon"><Megaphone size={20} aria-hidden="true" /></span>
          <p className="ka-announce-kicker">{tx("Annonce KORA", "KORA announcement")} · {date}</p>
          <h1 id="ka-announce-title">{current.title}</h1>
          {current.content ? <p className="ka-announce-text">{current.content}</p> : null}
        </div>
        <div className="ka-announce-foot">
          {queue.length > 1 ? <p className="ka-announce-count">{tx(`${queue.length - 1} autre(s) annonce(s)`, `${queue.length - 1} more announcement(s)`)}</p> : null}
          <button type="button" className="ka-btn block sm" onClick={close} autoFocus>{tx("Retour", "Back")}</button>
        </div>
      </div>
    </div>
  )
}
