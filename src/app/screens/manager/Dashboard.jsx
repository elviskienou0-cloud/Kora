import { Link } from "react-router-dom"
import { BarChart3, Bell, CreditCard, Inbox, Plus, Share2, UserPlus } from "lucide-react"
import { toast } from "sonner"
import { buildTalentShareUrl } from "@/lib/talentShare"

import { useAuth } from "@/lib/AuthContext"
import { useRequestsQuery } from "@/hooks/queries/useRequestsQuery"
import { formatDay, talentName, useTx } from "../../tx"
import { Avatar, CountUp, Empty, Meter, Screen, SectionHead, Skeletons } from "../../ui"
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
  const { tx } = useTx()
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

  return (
    <Screen tabs>
      <div className="ka-stack ka-stagger" style={{ gap: 18 }}>
        <div className="ka-between">
          <span className="ka-logo">KORA</span>
          <Link to="/notifications" className="ka-icon-btn ka-press" aria-label={tx("Notifications", "Notifications")}>
            <Bell size={20} />
            {badges?.notifications > 0 && <span className="ka-dot" />}
          </Link>
        </div>

        <div className="ka-welcome">
          <span className="ka-aurora" aria-hidden="true" />
          <span className="ka-deco" aria-hidden="true" />
          <span className="ka-small">{new Date().getHours() < 18 ? tx("Bonjour", "Hello") : tx("Bonsoir", "Good evening")}{user?.name ? ` ${String(user.name).split(" ")[0]}` : ""}</span>
          <h1 className="ka-h1" style={{ fontSize: 23, maxWidth: "85%" }}>
            {pending.length > 0
              ? tx(`${pending.length} demande${pending.length > 1 ? "s" : ""} t'attend${pending.length > 1 ? "ent" : ""}`, `${pending.length} request${pending.length > 1 ? "s" : ""} waiting for you`)
              : tx("Prêt à booker tes talents ?", "Ready to book your talent?")}
          </h1>
          <Link to={pending.length > 0 ? "/manager/requests" : "/manager/talents/nouveau"} className="ka-btn sm ka-press" style={{ alignSelf: "flex-start", marginTop: 6, position: "relative" }}>
            {pending.length > 0 ? tx("Voir les demandes", "See requests") : <><Plus size={16} />{tx("Ajouter un talent", "Add a talent")}</>}
          </Link>
        </div>

        {subscription.isLoading ? <Skeletons count={1} height={92} /> : <SubscriptionCard subscription={subscription.data} talentCount={myTalents.length} />}

        <div className="ka-stats">
          <Link to="/manager/requests" className="ka-stat"><b className="ka-gold"><CountUp value={pending.length} /></b><span className="ka-small">{tx("En attente", "Pending")}</span></Link>
          <Link to="/manager/talents" className="ka-stat"><b><CountUp value={myTalents.length} /></b><span className="ka-small">{tx("Talents", "Talents")}</span></Link>
          <Link to="/manager/analytics" className="ka-stat"><b><CountUp value={accepted} /></b><span className="ka-small">{tx("Acceptées", "Accepted")}</span></Link>
        </div>

        <div className="ka-quick">
          <Link to="/manager/talents/nouveau" className="ka-press"><UserPlus size={22} />{tx("Ajouter", "Add")}</Link>
          <button type="button" className="ka-press" onClick={shareFirst}><Share2 size={22} />{tx("Partager", "Share")}</button>
          <Link to="/manager/analytics" className="ka-press"><BarChart3 size={22} />{tx("Stats", "Stats")}</Link>
          <Link to="/manager/subscription" className="ka-press"><CreditCard size={22} />{tx("Formule", "Plan")}</Link>
        </div>

        <SectionHead title={tx("Demandes à traiter", "Requests to handle")} to="/manager/requests" />
        {requests.isLoading ? <Skeletons count={2} height={110} />
          : pending.length === 0 ? <Empty icon={Inbox} title={tx("Tout est à jour", "All caught up")} text={tx("Aucune demande en attente.", "No pending requests.")} />
          : pending.slice(0, 5).map((r) => <RequestCard key={r.id} r={r} talent={talentMap[r.talent_id]} client={clients[r.client_id]} decision={decision} />)}

        {toImprove.length > 0 && (
          <>
            <SectionHead title={tx("Profils à compléter", "Profiles to complete")} to="/manager/talents" />
            <div className="ka-list">
              {toImprove.map(({ t, score }) => (
                <Link key={t.id} to={`/manager/talents/${t.id}/modifier`}>
                  <Avatar src={t.avatar_url} name={talentName(t)} size={40} ring />
                  <span className="ka-grow" style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                    <span style={{ fontWeight: 600 }} className="ka-ellipsis">{talentName(t)}</span>
                    <span className="ka-small">{t.status !== "published" ? tx("Pas encore publié", "Not published yet") : tx("Un profil complet reçoit plus de demandes", "Complete profiles get more requests")}</span>
                  </span>
                  <Meter value={score} />
                </Link>
              ))}
            </div>
          </>
        )}

        {!talents.isLoading && myTalents.length === 0 && (
          <Link to="/manager/talents/nouveau" className="ka-btn ghost block" style={{ border: "1px dashed var(--ka-gold-line)", color: "var(--ka-gold)", background: "none" }}><Plus size={18} />{tx("Ajouter mon premier talent", "Add my first talent")}</Link>
        )}
      </div>
      {decision.sheet}
    </Screen>
  )
}
