import { Link } from "react-router-dom"
import { BarChart3, Bell, ChevronRight, CreditCard, Plus, Share2, UserPlus } from "lucide-react"
import { toast } from "sonner"
import { buildTalentShareUrl } from "@/lib/talentShare"

import { useAuth } from "@/lib/AuthContext"
import { useRequestsQuery } from "@/hooks/queries/useRequestsQuery"
import { formatDay, talentName, useTx } from "../../tx"
import { Avatar, CountUp, Screen, SectionHead } from "../../ui"
import { useBadges, useMySubscription, useMyTalents, useProfilesByIds, useTalentsByIds } from "../../lib/data"
import { subscriptionState } from "../../lib/managerTalents"
import { isPendingStatus, useRequestDecision } from "./decision"
import { RequestCard } from "./Requests"

export function SubscriptionCard({ subscription, talentCount, compact = false, linked = true }) {
  const { tx, language } = useTx()
  const sub = subscriptionState(subscription, talentCount)
  const label = sub.expired ? tx("Expiré", "Expired") : sub.status === "trialing" || sub.status === "trial" ? tx("Essai", "Trial") : tx("Actif", "Active")
  const total = 30
  const Wrap = linked ? Link : "div"
  const pct = sub.daysLeft == null ? 100 : Math.max(4, Math.min(100, Math.round((sub.daysLeft / total) * 100)))
  return (
    <Wrap to="/manager/subscription" className="ka-card gold ka-row" style={{ gap: 14 }}>
      <span className="ka-grow" style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        <span className="ka-overline">{tx("Abonnement", "Subscription")} {sub.plan}</span>
        <span style={{ fontSize: 16, fontWeight: 600, color: sub.expired ? "var(--ka-red)" : undefined }}>
          {label}{sub.daysLeft != null && !sub.expired ? ` · ${tx(`${sub.daysLeft} jour${sub.daysLeft > 1 ? "s" : ""} restant${sub.daysLeft > 1 ? "s" : ""}`, `${sub.daysLeft} day${sub.daysLeft > 1 ? "s" : ""} left`)}` : ""}
        </span>
        {!compact && sub.end && <span className="ka-small">{sub.expired ? tx("Depuis le", "Since") : tx("Jusqu'au", "Until")} {formatDay(sub.end, language)}</span>}
        {!sub.expired && sub.daysLeft != null && <div className="ka-progress" style={{ marginTop: 6 }}><span style={{ width: `${pct}%` }} /></div>}
      </span>
      {linked && <span className="ka-btn sm" style={{ height: 40 }}>{sub.expired || (sub.daysLeft != null && sub.daysLeft <= 7) ? tx("Renouveler", "Renew") : tx("Gérer", "Manage")}</span>}
    </Wrap>
  )
}

export function completeness(t) {
  const checks = [Boolean(t.avatar_url), Boolean(t.cover_url), String(t.bio || "").trim().length >= 30, t.daily_rate != null && t.daily_rate !== "", Boolean(t.city), t.status === "published"]
  return Math.round((checks.filter(Boolean).length / checks.length) * 100)
}

export default function ManagerDashboard() {
  const { tx, language } = useTx()
  const { user } = useAuth()
  const managerId = user?.authId
  const { data: badges } = useBadges(user)
  const subscription = useMySubscription()
  const talents = useMyTalents(managerId)
  const requests = useRequestsQuery({ userId: managerId, role: "manager", pageSize: 50 })
  const rows = requests.data?.data || []
  const pending = rows.filter((r) => isPendingStatus(r.status))
  const talentMap = useTalentsByIds(pending.slice(0, 5).map((r) => r.talent_id)).data || {}
  const clients = useProfilesByIds(pending.slice(0, 5).map((r) => r.client_id)).data || {}
  const decision = useRequestDecision()
  const myTalents = talents.data || []
  const toImprove = myTalents.map((t) => ({ t, score: completeness(t) })).filter((x) => x.score < 100).sort((a, b) => a.score - b.score).slice(0, 3)
  const shareFirst = async () => {
    const t = myTalents.find((x) => x.status === "published") || myTalents[0]
    if (!t) { toast.info(tx("Ajoute d'abord un talent.", "Add a talent first.")); return }
    const url = buildTalentShareUrl(t.id)
    try {
      if (navigator.share) await navigator.share({ title: `${talentName(t)} — KORA`, url })
      else { await navigator.clipboard.writeText(url); toast.success(tx("Lien du profil copié", "Profile link copied")) }
    } catch { /* partage annulé */ }
  }
  const accepted = rows.filter((r) => ["accepted", "completed"].includes(String(r.status).toLowerCase())).length
  const sub = subscriptionState(subscription.data, myTalents.length)
  const subUrgent = !subscription.isLoading && (sub.expired || (sub.daysLeft != null && sub.daysLeft <= 7))
  const weakest = toImprove[0]
  const days = (n) => tx(`${n} jour${n > 1 ? "s" : ""} restant${n > 1 ? "s" : ""}`, `${n} day${n > 1 ? "s" : ""} left`)

  return (
    <Screen tabs>
      <div className="ka-stack" style={{ gap: 24 }}>
        <header className="ka-header">
          <div className="ka-welcome">
            <span className="ka-overline">{new Date().toLocaleDateString(language === "en" ? "en-GB" : "fr-FR", { weekday: "long", day: "numeric", month: "long" })}</span>
            <h1 className="ka-h1">{new Date().getHours() < 18 ? tx("Bonjour", "Hello") : tx("Bonsoir", "Good evening")}{user?.name ? ` ${String(user.name).split(" ")[0]}` : ""}</h1>
          </div>
          <div className="ka-header-actions">
            {sub.canCreate !== false && (
              <Link to="/manager/talents/nouveau" className="ka-icon-btn" style={{ background: "var(--ka-gold)", color: "var(--ka-on-gold)" }} aria-label={tx("Ajouter un talent", "Add a talent")}><Plus size={22} strokeWidth={2.4} /></Link>
            )}
            <Link to="/notifications" className="ka-icon-btn" aria-label={tx("Notifications", "Notifications")}>
              <Bell size={20} />
              {badges?.notifications > 0 && <span className="ka-dot" />}
            </Link>
          </div>
        </header>

        {subUrgent && <SubscriptionCard subscription={subscription.data} talentCount={myTalents.length} compact />}

        <Link to="/manager/requests" className="ka-card tap ka-today">
          <span className="ka-today-main">
            <b className={pending.length > 0 ? "ka-gold" : undefined}><CountUp value={pending.length} /></b>
            <span>{pending.length > 1 ? tx("demandes en attente", "pending requests") : tx("demande en attente", "pending request")}</span>
          </span>
          <span className="ka-today-side">
            <span><b><CountUp value={myTalents.length} /></b>{tx("talents", "talents")}</span>
            <span><b><CountUp value={accepted} /></b>{tx("acceptées", "accepted")}</span>
          </span>
        </Link>

        {pending.length > 0 && (
          <section className="ka-stack" style={{ gap: 12 }}>
            <SectionHead title={tx("À traiter", "To handle")} to={pending.length > 3 ? "/manager/requests" : undefined} />
            {pending.slice(0, 3).map((r) => <RequestCard key={r.id} r={r} talent={talentMap[r.talent_id]} client={clients[r.client_id]} decision={decision} />)}
          </section>
        )}

        {!talents.isLoading && myTalents.length === 0 ? (
          <Link to="/manager/talents/nouveau" className="ka-card tap ka-row">
            <span className="ka-mi-icon"><UserPlus size={18} /></span>
            <span className="ka-grow" style={{ display: "flex", flexDirection: "column", gap: 2 }}>
              <span className="ka-title">{tx("Ajoute ton premier talent", "Add your first talent")}</span>
              <span className="ka-small">{tx("Les clients ne voient que les profils publiés.", "Clients only see published profiles.")}</span>
            </span>
            <ChevronRight size={18} className="ka-ic-dim" />
          </Link>
        ) : (
          <div className="ka-list">
            {weakest && (
              <Link to={`/manager/talents/${weakest.t.id}/modifier`}>
                <Avatar src={weakest.t.avatar_url} name={talentName(weakest.t)} size={30} />
                <span className="ka-grow ka-ellipsis">{tx(`Compléter le profil de ${talentName(weakest.t)}`, `Complete ${talentName(weakest.t)}'s profile`)}</span>
                <span className="ka-small">{weakest.score} %</span>
                <ChevronRight size={16} className="ka-ic-dim" />
              </Link>
            )}
            <button type="button" onClick={shareFirst}>
              <span className="ka-mi-icon"><Share2 size={16} /></span>
              <span className="ka-grow">{tx("Partager un profil", "Share a profile")}</span>
              <ChevronRight size={16} className="ka-ic-dim" />
            </button>
            <Link to="/manager/analytics">
              <span className="ka-mi-icon"><BarChart3 size={16} /></span>
              <span className="ka-grow">{tx("Statistiques", "Statistics")}</span>
              <ChevronRight size={16} className="ka-ic-dim" />
            </Link>
            {!subUrgent && (
              <Link to="/manager/subscription">
                <span className="ka-mi-icon"><CreditCard size={16} /></span>
                <span className="ka-grow">{tx("Abonnement", "Subscription")} {sub.plan}</span>
                {sub.daysLeft != null && <span className="ka-small">{days(sub.daysLeft)}</span>}
                <ChevronRight size={16} className="ka-ic-dim" />
              </Link>
            )}
          </div>
        )}
      </div>
      {decision.sheet}
    </Screen>
  )
}
