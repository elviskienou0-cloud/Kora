import { useEffect, useMemo, useState } from "react"
import {
  CheckCheck,
  Bell,
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
  RefreshCw,
  Trash2,
} from "lucide-react"
import { useNavigate } from "react-router-dom"
import { toast } from "sonner"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { useAuth } from "@/lib/AuthContext"
import { supabase } from "@/lib/supabase"
import { queryClient } from "@/lib/queryClient"
import { notificationTarget } from "@/lib/notificationTarget.js"
import { useNotificationsQuery } from "@/hooks/queries/useNotificationsQuery"
import { useI18n } from "@/i18n/kora-i18n.jsx"
import { Chip, ChipRow, PageHead } from "@/components/kora/mobile.jsx"
import NotificationSoundSettings from "@/components/NotificationSoundSettings.jsx"

const PAGE_SIZE = 10

export default function ClientNotifications() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { t, language } = useI18n()
  const userId = user?.authId || user?.id || null

  const [page, setPage] = useState(1)
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [refreshing, setRefreshing] = useState(false)

  const {
    data: result,
    isLoading,
    isFetching,
    error,
    refetch,
  } = useNotificationsQuery({
    userId,
    page,
    pageSize: PAGE_SIZE,
    unreadOnly,
    enabled: Boolean(userId),
  })

  const notifications = result?.data || []
  const total = Number(result?.count || 0)
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const hasPrevious = page > 1
  const hasNext = page < totalPages

  useEffect(() => {
    if (page > totalPages) setPage(totalPages)
  }, [page, totalPages])

  useEffect(() => {
    if (!userId) return

    const channel = supabase
      .channel(`client-notifications-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${userId}`,
        },
        (_payload) => {

          queryClient.invalidateQueries({ queryKey: ["notifications"] })
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [userId])

  const unreadCountOnPage = useMemo(
    () => notifications.filter((item) => !item.is_read && !item.read_at).length,
    [notifications]
  )

  const markRead = async (notification) => {
    if (!notification?.id || notification.is_read || notification.read_at) return

    const readAt = new Date().toISOString()
    const { error: updateError } = await supabase
      .from("notifications")
      .update({ is_read: true, read_at: readAt })
      .eq("id", notification.id)
      .eq("user_id", userId)

    if (updateError) {
      toast.error(t("notifications.readError"))
      return
    }

    queryClient.invalidateQueries({ queryKey: ["notifications"] })
  }

  const markAllVisibleAsRead = async () => {
    const unreadIds = notifications
      .filter((item) => !item.is_read && !item.read_at)
      .map((item) => item.id)
      .filter(Boolean)

    if (unreadIds.length === 0) return

    const readAt = new Date().toISOString()
    const { error: updateError } = await supabase
      .from("notifications")
      .update({ is_read: true, read_at: readAt })
      .eq("user_id", userId)
      .in("id", unreadIds)

    if (updateError) {
      toast.error(t("notifications.markAllError"))
      return
    }

    toast.success(t("notifications.readSuccess"))
    queryClient.invalidateQueries({ queryKey: ["notifications"] })
  }

  const deleteNotification = async (notification) => {
    if (!notification?.id || !userId) return

    const { data, error: deleteError } = await supabase
      .from("notifications")
      .delete()
      .eq("id", notification.id)
      .eq("user_id", userId)
      .select("id")

    if (deleteError) {
      toast.error(language === "en" ? "Unable to delete this notification." : "Impossible de supprimer cette notification.")
      return
    }
    if (!data?.length) {
      toast.error(language === "en" ? "Notification not found or access denied." : "Notification introuvable ou accès refusé.")
      return
    }

    toast.success(language === "en" ? "Notification deleted." : "Notification supprimée.")
    queryClient.invalidateQueries({ queryKey: ["notifications"] })
  }

  const refresh = async () => {
    setRefreshing(true)
    try {
      await refetch()
    } finally {
      setRefreshing(false)
    }
  }

  return (
    <div>
      <div className="mx-auto max-w-3xl space-y-4">
        <PageHead
          eyebrow={t("notifications.clientArea")}
          title={t("notifications.title")}
          actions={
            <>
              <button type="button" className="kx-iconbtn" onClick={markAllVisibleAsRead} disabled={unreadCountOnPage === 0} aria-label={t("notifications.readAllButton")} title={t("notifications.readAllButton")}>
                <CheckCheck className="h-4 w-4" />
              </button>
              <button type="button" className="kx-iconbtn" onClick={refresh} disabled={refreshing || isFetching} aria-label={t("common.refresh")}>
                <RefreshCw className={`h-4 w-4 ${refreshing || isFetching ? "animate-spin" : ""}`} />
              </button>
            </>
          }
        />

        <ChipRow label={t("notifications.title")}>
          <Chip active={!unreadOnly} onClick={() => { setUnreadOnly(false); setPage(1) }}>{t("notifications.all")}</Chip>
          <Chip active={unreadOnly} onClick={() => { setUnreadOnly(true); setPage(1) }}>
            {t("notifications.unread")}{unreadCountOnPage > 0 ? ` · ${unreadCountOnPage}` : ""}
          </Chip>
        </ChipRow>

        <NotificationSoundSettings />

        {error ? (
          <Card className="border-destructive/30">
            <CardContent className="p-6 text-sm text-destructive">
              {t("errors.loading")}
            </CardContent>
          </Card>
        ) : isLoading ? (
          <div className="flex min-h-[40vh] items-center justify-center">
            <Loader2 className="h-7 w-7 animate-spin text-gold" />
          </div>
        ) : notifications.length === 0 ? (
          <Card className="border-dashed border-gold/30">
            <CardContent className="py-20 text-center">
              <Bell className="mx-auto mb-3 h-9 w-9 text-gold" />
              <p className="font-semibold">{t("notifications.noNotifications")}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {unreadOnly
                  ? t("notifications.noUnread")
                  : t("notifications.descriptionEmpty")}
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-2">
            {notifications.map((notification) => {
              const unread = !notification.is_read && !notification.read_at
              const target = notificationTarget(notification, user?.role)

              return (
                <Card
                  key={notification.id}
                  className={
                    unread
                      ? "kx-notif is-unread"
                      : "kx-notif"
                  }
                >
                  <CardContent className="p-4">
                    <div className="flex items-start gap-3">
                      <div className="kx-row-icon mt-0.5 shrink-0">
                        <Bell className="h-5 w-5" />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <h2 className="font-bold">{notification.title || t("notifications.title")}</h2>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {new Date(notification.created_at).toLocaleString(language === "en" ? "en-GB" : "fr-FR")}
                            </p>
                          </div>
                          {unread && <Badge className="bg-gold text-primary-foreground">{t("notifications.newLabel")}</Badge>}
                        </div>

                        <p className="mt-1.5 whitespace-pre-line text-[13.5px] leading-relaxed text-muted-foreground">
                          {notification.message || ""}
                        </p>

                        {target && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="mr-1 mt-2 h-8 rounded-full px-4 text-xs"
                            onClick={() => {
                              if (unread) void markRead(notification)
                              navigate(target)
                            }}
                          >
                            {language === "en" ? "Open" : "Ouvrir"}
                          </Button>
                        )}
                        {unread && (
                          <Button variant="ghost" size="sm" className="mt-2 h-8 rounded-full px-3 text-xs" onClick={() => markRead(notification)}>
                            <Check className="mr-1.5 h-3.5 w-3.5" /> {t("notifications.markRead")}
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          className="mt-2 h-8 rounded-full px-3 text-xs text-destructive hover:text-destructive"
                          onClick={() => deleteNotification(notification)}
                          aria-label={language === "en" ? "Delete notification" : "Supprimer la notification"}
                        >
                          <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                          {language === "en" ? "Delete" : "Supprimer"}
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}

        {!isLoading && totalPages > 1 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4">
            <p className="text-sm text-muted-foreground">
              {t("notifications.pageOf", undefined, { page, total: totalPages })} · {total === 1 ? t("notifications.notificationCountOne", undefined, { count: total }) : t("notifications.notificationCountMany", undefined, { count: total })}
            </p>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={!hasPrevious || isFetching}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
              >
                <ChevronLeft className="mr-1 h-4 w-4" /> {t("common.previous")}
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={!hasNext || isFetching}
                onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
              >
                {t("common.next")} <ChevronRight className="ml-1 h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}