import { useNavigate } from "react-router-dom"
import { useQueryClient } from "@tanstack/react-query"
import { Bell, CalendarDays, CreditCard, MessageCircle, Star } from "lucide-react"

import { useAuth } from "@/lib/AuthContext"
import { supabase } from "@/lib/supabase"
import { useNotificationsQuery } from "@/hooks/queries/useNotificationsQuery"
import { formatWhen, useTx } from "../../tx"
import { Empty, ErrorBlock, Screen, Skeletons, TopBar } from "../../ui"

function targetFor(n, role) {
  const d = n?.data || {}
  const type = String(n?.type || "").toLowerCase()
  if (d.conversation_id) return `/messages?conversation=${encodeURIComponent(d.conversation_id)}`
  if (d.request_id) return role === "manager" ? `/manager/requests/${d.request_id}` : "/reservations"
  if (type.includes("subscription") || d.kora_subscription_event) return role === "manager" ? "/manager/subscription" : null
  if (type.includes("review") && d.talent_id) return `/talent/${d.talent_id}`
  if (type.includes("request")) return role === "manager" ? "/manager/requests" : "/reservations"
  if (type.includes("message")) return "/messages"
  return null
}

function iconFor(n) {
  const type = String(n?.type || "").toLowerCase()
  if (type.includes("message")) return MessageCircle
  if (type.includes("request") || type.includes("project")) return CalendarDays
  if (type.includes("subscription") || type.includes("payment")) return CreditCard
  if (type.includes("review")) return Star
  return Bell
}

export default function Notifications() {
  const { tx, language } = useTx()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { user } = useAuth()
  const userId = user?.authId
  const query = useNotificationsQuery({ userId, pageSize: 50 })
  const rows = query.data?.data || []
  const unread = rows.filter((n) => !n.is_read && !n.read_at)

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["notifications"] })
    queryClient.invalidateQueries({ queryKey: ["app", "badges"] })
  }

  const markRead = async (ids) => {
    if (!ids.length) return
    await supabase.from("notifications").update({ is_read: true, read_at: new Date().toISOString() }).eq("user_id", userId).in("id", ids)
    refresh()
  }

  const open = async (n) => {
    if (!n.is_read && !n.read_at) markRead([n.id])
    const to = targetFor(n, user?.role)
    if (to) navigate(to)
  }

  return (
    <Screen>
      <TopBar title={tx("Notifications", "Notifications")} right={unread.length > 0 ? <button type="button" className="ka-link" onClick={() => markRead(unread.map((n) => n.id))}>{tx("Tout lire", "Mark all read")}</button> : null} />
      {query.isLoading ? <Skeletons count={5} height={68} />
        : query.isError && !rows.length ? <ErrorBlock error={query.error} onRetry={() => query.refetch()} />
        : rows.length === 0 ? <Empty icon={Bell} title={tx("Rien de nouveau", "Nothing new")} text={tx("Tes demandes, messages et rappels apparaîtront ici.", "Requests, messages and reminders will show up here.")} />
        : (
          <div className="ka-list ka-stagger">
            {rows.map((n) => {
              const Icon = iconFor(n)
              const isUnread = !n.is_read && !n.read_at
              return (
                <button key={n.id} type="button" onClick={() => open(n)} style={{ alignItems: "flex-start", background: isUnread ? "var(--ka-gold-bg)" : undefined }}>
                  <span className="ka-role-icon" style={{ width: 40, height: 40, borderRadius: 12 }}><Icon size={18} /></span>
                  <span className="ka-grow" style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                    <span className="ka-between" style={{ alignItems: "flex-start" }}>
                      <span style={{ fontWeight: isUnread ? 600 : 500, fontSize: 15 }}>{n.title || tx("Notification", "Notification")}</span>
                      <span className="ka-small" style={{ flexShrink: 0 }}>{formatWhen(n.created_at, language)}</span>
                    </span>
                    {n.message && <span className="ka-sub ka-clamp2" style={{ fontSize: 13 }}>{n.message}</span>}
                  </span>
                </button>
              )
            })}
          </div>
        )}
    </Screen>
  )
}
