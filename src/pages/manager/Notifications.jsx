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
import { useI18n } from "@/i18n/kora-i18n.jsx"
import { Chip, ChipRow, PageHead } from "@/components/kora/mobile.jsx"
import NotificationSoundSettings from "@/components/NotificationSoundSettings.jsx"
import { supabase } from "@/lib/supabase"
import { queryClient } from "@/lib/queryClient"
import { notificationTarget } from "@/lib/notificationTarget.js"
import { useNotificationsQuery } from "@/hooks/queries/useNotificationsQuery"

const PAGE_SIZE = 10

function translateNotificationText(value, t) {
  const text = String(value || "").trim()
  if (!text) return text
  const normalized = text.toLowerCase()
  if (normalized === "new message" || normalized === "nouveau message") return t("notifications.message")
  if (normalized === "new request de collaboration" || normalized === "nouvelle demande de collaboration" || normalized === "new collaboration request") return t("notifications.newCollaborationRequest")
  if (normalized.includes("vous avez reçu un new message") || normalized.includes("you have received a new message") || normalized.includes("vous avez reçu un nouveau message")) return t("notifications.receivedNewMessage")
  const requestPattern = /(?:le client vous a envoyé une request pour|le client vous a envoyé une demande pour|the client sent you a request for)\s*[«“"]?(.+?)[»”"]?\s*(?:concernant le talent|for talent)\s+(.+?)\.?$/i
  const match = text.match(requestPattern)
  if (match) return t("notifications.clientSentRequest", undefined, { project: match[1].replace(/[»”"]$/, "").trim(), talent: match[2].replace(/[.]+$/, "").trim() })
  return text
}


function getSubscriptionNotificationText(notification, t, language) {
  const eventType = notification?.data?.kora_subscription_event
  const keyByEvent = {
    expiry_7_days: ["subscriptionExpiry7DaysTitle", "subscriptionExpiry7DaysMessage"],
    expiry_3_days: ["subscriptionExpiry3DaysTitle", "subscriptionExpiry3DaysMessage"],
    expired: ["subscriptionExpiredTitle", "subscriptionExpiredMessage"],
  }
  const keys = keyByEvent[eventType]
  if (!keys) return null

  const expiresAt = notification?.data?.expires_at
  const date = expiresAt
    ? new Date(expiresAt).toLocaleDateString(language === "en" ? "en-GB" : "fr-FR", { dateStyle: "long" })
    : "—"

  return {
    title: t(`notifications.${keys[0]}`),
    message: t(`notifications.${keys[1]}`, undefined, { date }),
  }
}

export default function ManagerNotifications() {
  const navigate = useNavigate()
  const { t, language } = useI18n()
  const { user } = useAuth()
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
      .channel(`manager-notifications-${userId}`)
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
      toast.error(updateError.message || t("notifications.readError"))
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
          eyebrow={t("manager.dashboard")}
          title={t("navigation.notifications")}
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
              {error.message || t("notifications.loadError")}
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
                  ? t("manager.noUnreadNotifications")
                   : t("manager.importantNotificationsEmpty")}
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-2">
            {notifications.map((notification) => {
              const unread = !notification.is_read && !notification.read_at
              const target = notificationTarget(notification, user?.role)
              const subscriptionText = getSubscriptionNotificationText(notification, t, language)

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
                            <h2 className="font-bold">{subscriptionText?.title || translateNotificationText(notification.title || "Notification KORA", t)}</h2>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {new Date(notification.created_at).toLocaleString(language === "en" ? "en-GB" : "fr-FR")}
                            </p>
                          </div>
                          {unread && <Badge className="bg-gold text-primary-foreground">{t("notifications.newLabel")}</Badge>}
                        </div>

                        <p className="mt-1.5 whitespace-pre-line text-[13.5px] leading-relaxed text-muted-foreground">
                          {subscriptionText?.message || translateNotificationText(notification.message || "", t)}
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
                          <Button variant="ghost" size="sm" className="mt-3" onClick={() => markRead(notification)}>
                            <Check className="mr-2 h-4 w-4" /> {t("manager.markAsRead")}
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
              {t("manager.notificationPageOf", undefined, { page, total: totalPages })} · {t(total === 1 ? "manager.notificationCountOne" : "manager.notificationCountMany", undefined, { count: total })}
            </p>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={!hasPrevious || isFetching}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
              >
                <ChevronLeft className="mr-1 h-4 w-4" /> {t("manager.previousPage")}
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={!hasNext || isFetching}
                onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
              >
                {t("manager.nextPage")} <ChevronRight className="ml-1 h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}