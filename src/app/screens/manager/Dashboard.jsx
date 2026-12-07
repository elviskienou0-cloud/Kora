import { Link } from "react-router-dom"
import { Bell, Inbox, Plus } from "lucide-react"

import { useAuth } from "@/lib/AuthContext"
import { useRequestsQuery } from "@/hooks/queries/useRequestsQuery"
import { formatDay, useTx } from "../../tx"
import { Empty, Screen, SectionHead, Skeletons } from "../../ui"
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
  const accepted = rows.filter((r) => ["accepted", "completed"].includes(String(r.status).toLowerCase())).length

  return (
    <Screen tabs>
      <div className="ka-stack" style={{ gap: 18 }}>
        <div className="ka-between">
          <div style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
            <span className="ka-small">{tx("Bonjour,", "Hello,")}</span>
            <h1 className="ka-h1 ka-ellipsis" style={{ fontSize: 22 }}>{user?.name || "KORA"}</h1>
          </div>
          <Link to="/notifications" className="ka-icon-btn" aria-label={tx("Notifications", "Notifications")}>
            <Bell size={20} />
            {badges?.notifications > 0 && <span className="ka-dot" />}
          </Link>
        </div>

        {subscription.isLoading ? <Skeletons count={1} height={92} /> : <SubscriptionCard subscription={subscription.data} talentCount={myTalents.length} />}

        <div className="ka-stats">
          <Link to="/manager/requests" className="ka-stat"><b className="ka-gold">{pending.length}</b><span className="ka-small">{tx("En attente", "Pending")}</span></Link>
          <Link to="/manager/talents" className="ka-stat"><b>{myTalents.length}</b><span className="ka-small">{tx("Talents", "Talents")}</span></Link>
          <Link to="/manager/analytics" className="ka-stat"><b>{accepted}</b><span className="ka-small">{tx("Acceptées", "Accepted")}</span></Link>
        </div>

        <SectionHead title={tx("Demandes à traiter", "Requests to handle")} to="/manager/requests" />
        {requests.isLoading ? <Skeletons count={2} height={110} />
          : pending.length === 0 ? <Empty icon={Inbox} title={tx("Tout est à jour", "All caught up")} text={tx("Aucune demande en attente.", "No pending requests.")} />
          : pending.slice(0, 5).map((r) => <RequestCard key={r.id} r={r} talent={talentMap[r.talent_id]} client={clients[r.client_id]} decision={decision} />)}

        {!talents.isLoading && myTalents.length === 0 && (
          <Link to="/manager/talents/nouveau" className="ka-btn ghost block" style={{ border: "1px dashed var(--ka-gold-line)", color: "var(--ka-gold)", background: "none" }}><Plus size={18} />{tx("Ajouter mon premier talent", "Add my first talent")}</Link>
        )}
      </div>
      {decision.sheet}
    </Screen>
  )
}
