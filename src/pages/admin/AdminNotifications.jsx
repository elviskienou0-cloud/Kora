import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { CheckCheck, Loader2 } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { useNotificationsQuery } from "@/hooks/queries/useNotificationsQuery"
import { useAuth } from "@/lib/AuthContext.jsx"
import { supabase } from "@/lib/supabase"

function targetView(notification) {
  const type = String(notification.type || "").toLowerCase()
  if (notification.data?.security_key) return "security"
  if (notification.data?.report_id) return "moderation"
  if (type.includes("subscription")) return "subscriptions"
  if (type.includes("payment")) return "payments"
  if (type.includes("request")) return "requests"
  if (type.includes("message")) return "messages"
  return null
}

export default function AdminNotifications() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { user } = useAuth()
  const userId = user?.authId || user?.id
  const [page, setPage] = useState(1)
  const [unreadOnly, setUnreadOnly] = useState(false)
  const { data, isLoading, error, refetch } = useNotificationsQuery({ userId, page, pageSize: 20, unreadOnly })
  const rows = data?.data || []

  const markRead = useMutation({
    mutationFn: async (id) => {
      let query = supabase.from("notifications").update({ is_read: true, read_at: new Date().toISOString() }).eq("user_id", userId).eq("is_read", false)
      if (id) query = query.eq("id", id)
      const { error: updateError } = await query
      if (updateError) throw updateError
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] })
      queryClient.invalidateQueries({ queryKey: ["ceo", "badges"] })
    },
    onError: () => toast.error("Impossible de marquer comme lu. Réessayez."),
  })

  const open = (notification) => {
    if (!notification.is_read) markRead.mutate(notification.id)
    const view = targetView(notification)
    if (view) navigate(`/lesid-01?view=${view}`)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant={unreadOnly ? "outline" : "default"} aria-pressed={!unreadOnly} onClick={() => { setUnreadOnly(false); setPage(1) }}>Toutes</Button>
        <Button size="sm" variant={unreadOnly ? "default" : "outline"} aria-pressed={unreadOnly} onClick={() => { setUnreadOnly(true); setPage(1) }}>Non lues</Button>
        <Button size="sm" variant="outline" className="ml-auto gap-2" disabled={markRead.isPending || !rows.some((row) => !row.is_read)} onClick={() => markRead.mutate(null)}><CheckCheck className="h-4 w-4" />Tout marquer comme lu</Button>
      </div>
      <Card><CardContent className="p-0 sm:p-0">
        {isLoading ? <p className="flex justify-center gap-2 p-12 text-sm text-muted-foreground" role="status"><Loader2 className="h-5 w-5 animate-spin" />Chargement…</p>
          : error ? <div role="alert" className="p-8 text-center text-sm">Les notifications n'ont pas pu être chargées. <Button variant="link" onClick={() => refetch()}>Réessayer</Button></div>
            : !rows.length ? <p className="p-12 text-center text-sm text-muted-foreground">{unreadOnly ? "Tout est lu." : "Aucune notification pour l'instant."}</p> : (
              <ul className="divide-y divide-border">{rows.map((notification) => (
                <li key={notification.id} className="flex flex-wrap items-center gap-3 px-5 py-4">
                  <span className={`h-2 w-2 shrink-0 rounded-full ${notification.is_read ? "bg-transparent" : "bg-red-600"}`} aria-hidden="true" />
                  <div className="min-w-0 flex-1 basis-48"><p className={notification.is_read ? "" : "font-semibold"}>{notification.title}{!notification.is_read && <span className="sr-only"> (non lue)</span>}</p><p className="text-sm text-muted-foreground [overflow-wrap:anywhere]">{notification.message}</p><p className="mt-1 text-xs text-muted-foreground">{new Date(notification.created_at).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" })}</p></div>
                  {targetView(notification) ? <Button size="sm" variant="outline" onClick={() => open(notification)}>Ouvrir</Button>
                    : !notification.is_read && <Button size="sm" variant="outline" disabled={markRead.isPending} onClick={() => markRead.mutate(notification.id)}>Marquer comme lu</Button>}
                </li>
              ))}</ul>
            )}
      </CardContent></Card>
      {data?.totalPages > 1 && <div className="flex items-center justify-center gap-3 text-sm"><Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>Précédent</Button>{page} / {data.totalPages}<Button size="sm" variant="outline" disabled={page >= data.totalPages} onClick={() => setPage(page + 1)}>Suivant</Button></div>}
    </div>
  )
}
