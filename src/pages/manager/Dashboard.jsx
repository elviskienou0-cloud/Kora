import { resolveTalentProfileMediaBatch } from "@/lib/talentMedia"
import { useEffect, useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import {
Users,
ClipboardList,
MessageCircle,
BarChart3,
Crown,
Search,
Bell,
UserPlus,
RefreshCw,
} from "lucide-react"

import { useAuth } from "@/lib/AuthContext"
import { useI18n } from "@/i18n/kora-i18n.jsx"
import { supabase } from "@/lib/supabase"

import { Button } from "@/components/ui/button"


import { Input } from "@/components/ui/input"
import WeeklyChart from "@/components/WeeklyChart"
import { EmptyBlock, ListGroup, ListRow, SectionHead, StatStrip, StatusPill, TalentTile } from "@/components/kora/mobile.jsx"

function getTalentName(talent) {
if (!talent) return "Talent sans nom"

if (talent.name) return talent.name

const fullName = `${talent.first_name || ""} ${
    talent.last_name || ""
  }`.trim()

return fullName || "Talent sans nom"
}

function _getInitials(talent) {
const name = getTalentName(talent)

const parts = name
.split(" ")
.map((part) => part.trim())
.filter(Boolean)

if (parts.length === 0) return "T"

if (parts.length === 1) {
return parts[0].slice(0, 2).toUpperCase()
}

return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
}

function getNotificationText(notification) {
if (!notification) return "Nouvelle notification"

return (
notification.message ||
notification.title ||
"Nouvelle notification"
)
}

function isActiveRequest(status) {
const value = String(status || "").toLowerCase()

return ["pending", "accepted", "in_progress"].includes(value)
}

export default function ManagerDashboard() {
const navigate = useNavigate()
const { user, isLoading: authLoading } = useAuth()
const { t, language } = useI18n()
  const locale = language === "en" ? "en-GB" : "fr-FR"

const [talents, setTalents] = useState([])
const [requests, setRequests] = useState([])
const [notifications, setNotifications] = useState([])

const [search, setSearch] = useState("")
const [loading, setLoading] = useState(true)
const [error, setError] = useState("")
const [planAccess, setPlanAccess] = useState(null)

useEffect(() => {
if (authLoading) return

if (!user?.authId) {
  setLoading(false)
  return
}

if (user.role !== "manager") {
  setLoading(false)
  navigate("/home", { replace: true })
  return
}

let cancelled = false

async function loadDashboard() {
  setLoading(true)
  setError("")

  try {
    const { data: accessData, error: accessError } = await supabase.rpc("get_my_manager_plan_access")
    if (accessError) throw accessError
    if (cancelled) return
    setPlanAccess(accessData || {})

    const canManageRequests = Boolean(accessData?.active && accessData?.can_manage_requests)
    const canViewNotifications = Boolean(accessData?.active && accessData?.can_view_notifications)

    const [
      talentsResult,
      requestsResult,
      notificationsResult,
    ] = await Promise.all([
      supabase
        .from("talent_profiles")
        .select("*")
        .eq("managed_by", user.authId)
        .order("created_at", {
          ascending: false,
        }),

      canManageRequests
        ? supabase
            .from("requests")
            .select("*")
            .eq("manager_id", user.authId)
            .order("created_at", { ascending: false })
        : Promise.resolve({ data: [], error: null }),

      canViewNotifications
        ? supabase
            .from("notifications")
            .select("*")
            .eq("user_id", user.authId)
            .order("created_at", { ascending: false })
            .limit(5)
        : Promise.resolve({ data: [], error: null }),
    ])

    if (talentsResult.error) {
      throw talentsResult.error
    }

    if (requestsResult.error) {
      throw requestsResult.error
    }

    if (notificationsResult.error) {
      throw notificationsResult.error
    }

    if (cancelled) return

    setTalents(await resolveTalentProfileMediaBatch(talentsResult.data || []))
    setRequests(requestsResult.data || [])
    setNotifications(notificationsResult.data || [])

  } catch (err) {
    console.error(
      "Erreur chargement dashboard manager :",
      err
    )

    if (!cancelled) {
      setError(
        err?.message ||
          "Impossible de charger les données du tableau de bord."
      )
    }
  } finally {
    if (!cancelled) {
      setLoading(false)
    }
  }
}

loadDashboard()

return () => {
  cancelled = true
}

}, [authLoading, user, navigate])

const filteredTalents = useMemo(() => {
const query = search.trim().toLowerCase()

if (!query) return talents

return talents.filter((talent) => {
  const name = getTalentName(talent).toLowerCase()

  const category = String(
    talent.category_name ||
      talent.category ||
      ""
  ).toLowerCase()

  return (
    name.includes(query) ||
    category.includes(query)
  )
})

}, [talents, search])

const activeRequests = useMemo(() => {
return requests.filter((request) =>
isActiveRequest(request.status)
).length
}, [requests])

const weeklyRequests = useMemo(() => {
  const now = new Date()
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(now)
    date.setHours(0, 0, 0, 0)
    date.setDate(now.getDate() - (6 - index))
    return date
  })

  return days.map((date) => {
    const nextDay = new Date(date)
    nextDay.setDate(date.getDate() + 1)

    const value = requests.filter((request) => {
      if (!request.created_at) return false
      const createdAt = new Date(request.created_at)
      return createdAt >= date && createdAt < nextDay
    }).length

    return {
      name: date.toLocaleDateString(locale, { weekday: "short" }).replace(".", ""),
      value,
    }
  })
}, [requests])

if (authLoading || loading) {
return ( <div className="flex min-h-[60vh] items-center justify-center"> <div className="flex items-center gap-3 text-muted-foreground"> <RefreshCw className="h-5 w-5 animate-spin" /> <span>{t("manager.loading")}</span> </div> </div>
)
}

if (!user || user.role !== "manager") {
return null
}

const firstName = (user.name || "").split(" ")[0] || "Manager"
const pendingRequests = requests.filter((request) => String(request.status || "").toLowerCase() === "pending").length
const quickActions = [
  { label: "Ajouter un talent", icon: UserPlus, to: "/manager/talents" },
  
  planAccess?.can_manage_requests ? { label: "Demandes", icon: ClipboardList, to: "/manager/requests", badge: pendingRequests } : null,
  { label: "Messages", icon: MessageCircle, to: "/messages" },
  planAccess?.can_view_advanced_analytics ? { label: t("manager.analyticsTitle"), icon: BarChart3, to: "/manager/analytics" } : null,
  { label: "Abonnement", icon: Crown, to: "/manager/subscription" },
].filter(Boolean)

return (
  <div className="mx-auto w-full max-w-5xl space-y-7 pb-4">
    <section className="kx-hero">
      <p className="kx-hero-kicker">Espace Manager</p>
      <h1 className="kx-hero-title">Bonjour, {firstName}</h1>
      <p className="kx-hero-text">{t("manager.manageTalents")}</p>
    </section>

    {error ? (
      <div className="rounded-2xl border border-red-500/30 bg-red-500/5 p-4 text-sm text-red-600 dark:text-red-300">
        {error}
        <Button variant="outline" size="sm" className="ml-3 rounded-full" onClick={() => window.location.reload()}>Réessayer</Button>
      </div>
    ) : null}

    <StatStrip
      items={[
        { label: t("manager.myTalents"), value: talents.length, icon: Users },
        ...(planAccess?.can_manage_requests
          ? [
              { label: t("manager.activeRequests"), value: activeRequests, icon: ClipboardList },
              { label: "En attente", value: pendingRequests, icon: Bell },
            ]
          : []),
      ]}
    />

    <section>
      <SectionHead title={t("manager.quickManagement")} />
      <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 sm:gap-2.5">
        {quickActions.map(({ label, icon: Icon, to, badge }) => (
          <button key={to} type="button" onClick={() => navigate(to)} className="kx-quick">
            <span className="kx-quick-icon"><Icon className="h-5 w-5" />{badge ? <span className="kx-quick-badge">{badge}</span> : null}</span>
            <span className="kx-quick-label">{label}</span>
          </button>
        ))}
      </div>
    </section>

    {planAccess?.can_view_simple_dashboard ? (
      <section>
        <WeeklyChart data={weeklyRequests} title={t("manager.requestActivity")} subtitle={t("manager.requestsLast7Days")} />
      </section>
    ) : null}

    <section>
      <SectionHead
        title={t("manager.myTalents")}
        hint={t("manager.talentsManaged")}
        actionLabel="Gérer"
        onAction={() => navigate("/manager/talents")}
      />
      {talents.length > 6 ? (
        <div className="relative mb-3">
          <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t("manager.searchTalent")} className="h-11 rounded-2xl pl-10" />
        </div>
      ) : null}
      {filteredTalents.length === 0 ? (
        <EmptyBlock
          icon={UserPlus}
          title={search ? t("manager.noTalentFound") : t("manager.noTalent")}
          text={search ? t("manager.noTalentMatch") : t("manager.addTalentHint")}
          action={!search ? <Button className="rounded-full" onClick={() => navigate("/manager/talents")}>Ajouter un talent</Button> : null}
        />
      ) : (
        <div className="kx-tilerail">
          {filteredTalents.slice(0, 8).map((talent) => (
            <TalentTile
              key={talent.id}
              talent={{
                id: talent.id,
                name: getTalentName(talent),
                role: talent.title || talent.category_name || talent.category || "Talent",
                city: talent.city,
                rating: talent.rating,
                verified: talent.verified,
                avatarUrl: talent.avatar_url || talent.photo_url,
                priceText: null,
              }}
              onOpen={() => navigate(`/talent/${talent.id}`)}
              priceLabel={talent.status === "published" ? "Publié" : "Brouillon"}
            />
          ))}
        </div>
      )}
    </section>

    {planAccess?.can_manage_requests ? (
      <section>
        <SectionHead title={t("manager.recentRequests")} actionLabel={t("manager.viewRequests")} onAction={() => navigate("/manager/requests")} />
        {requests.length === 0 ? (
          <EmptyBlock icon={ClipboardList} title={t("manager.noRequests")} />
        ) : (
          <ListGroup>
            {requests.slice(0, 5).map((request) => (
              <ListRow
                key={request.id}
                leading={<span className="kx-row-icon"><ClipboardList className="h-5 w-5" /></span>}
                title={request.title || `Demande #${String(request.id).slice(0, 8)}`}
                meta={request.created_at ? new Date(request.created_at).toLocaleDateString(locale, { day: "numeric", month: "short" }) : undefined}
                trailing={<StatusPill status={String(request.status || "").toLowerCase()}>{({ pending: "En attente", accepted: "Acceptée", rejected: "Refusée", cancelled: "Annulée", completed: "Terminée" })[String(request.status || "").toLowerCase()] || request.status || t("manager.undefinedStatus")}</StatusPill>}
                onClick={() => navigate(`/manager/requests/${request.id}`)}
              />
            ))}
          </ListGroup>
        )}
      </section>
    ) : null}

    {planAccess?.can_view_notifications ? (
      <section>
        <SectionHead title={t("navigation.notifications")} actionLabel="Tout voir" onAction={() => navigate("/manager/notifications")} />
        {notifications.length === 0 ? (
          <EmptyBlock icon={Bell} title={t("manager.noNotifications")} />
        ) : (
          <ListGroup>
            {notifications.map((notification) => (
              <ListRow
                key={notification.id}
                leading={<span className="kx-row-icon"><Bell className="h-5 w-5" /></span>}
                title={getNotificationText(notification)}
                meta={notification.created_at ? new Date(notification.created_at).toLocaleDateString(locale) : undefined}
              />
            ))}
          </ListGroup>
        )}
      </section>
    ) : null}
  </div>
)
}
