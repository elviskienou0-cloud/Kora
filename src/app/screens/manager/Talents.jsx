import { useState } from "react"
import { Link } from "react-router-dom"
import { useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { Pencil, Plus, Star, Users } from "lucide-react"

import { useAuth } from "@/lib/AuthContext"
import { talentName, useTx } from "../../tx"
import { Avatar, Empty, ErrorBlock, Screen, Skeletons, StatusPill } from "../../ui"
import { useMySubscription, useMyTalents } from "../../lib/data"
import { publishTalent, subscriptionState } from "../../lib/managerTalents"
import { PLAY_STORE_BUILD } from "@/lib/platform"

export default function ManagerTalents() {
  const { tx } = useTx()
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const managerId = user?.authId
  const query = useMyTalents(managerId)
  const subscription = useMySubscription()
  const [filter, setFilter] = useState("all")
  const [busy, setBusy] = useState(null)
  const talents = query.data || []
  const sub = subscriptionState(subscription.data, talents.length)
  const visible = talents.filter((t) => filter === "all" || (filter === "published" ? t.status === "published" : t.status !== "published"))

  const publish = async (t) => {
    setBusy(t.id)
    try {
      await publishTalent(t.id, managerId)
      toast.success(tx(`${talentName(t)} est publié`, `${talentName(t)} is published`))
      queryClient.invalidateQueries({ queryKey: ["app", "my-talents"] })
      queryClient.invalidateQueries({ queryKey: ["talents"] })
    } catch (err) {
      toast.error(err?.message || tx("Publication impossible", "Could not publish"))
    } finally {
      setBusy(null)
    }
  }

  return (
    <Screen tabs>
      <div className="ka-stack">
        <div className="ka-between">
          <h1 className="ka-h1">{tx("Mes talents", "My talents")}</h1>
          {sub.canCreate && <Link to="/manager/talents/nouveau" className="ka-icon-btn" style={{ background: "var(--ka-gold)", color: "var(--ka-on-gold)" }} aria-label={tx("Ajouter un talent", "Add a talent")}><Plus size={22} strokeWidth={2.4} /></Link>}
        </div>
        {!subscription.isLoading && (
          <div className="ka-card ka-row" style={{ padding: "10px 12px", fontSize: 13 }}>
            <span className="ka-grow" style={{ color: sub.expired || sub.limitReached ? "var(--ka-red)" : "var(--ka-soft)" }}>
              {sub.expired ? (PLAY_STORE_BUILD ? tx("Abonnement expiré.", "Subscription expired.") : tx("Abonnement expiré : renouvelle-le pour gérer tes talents.", "Subscription expired: renew to manage your talents."))
                : sub.limit === null ? tx(`${talents.length} talent${talents.length > 1 ? "s" : ""} · illimité`, `${talents.length} talent${talents.length > 1 ? "s" : ""} · unlimited`)
                : tx(`${talents.length} talent${talents.length > 1 ? "s" : ""} sur ${sub.limit} avec ta formule`, `${talents.length} of ${sub.limit} talents on your plan`)}
            </span>
            <Link to="/manager/subscription" className="ka-link">{PLAY_STORE_BUILD ? tx("Détails", "Details") : sub.expired ? tx("Renouveler", "Renew") : tx("Changer", "Change")}</Link>
          </div>
        )}
        <div className="ka-chips">
          {[["all", tx("Tous", "All")], ["published", tx("Publiés", "Published")], ["pending", tx("En attente", "Pending")]].map(([k, l]) => (
            <button key={k} type="button" className={`ka-chip${filter === k ? " on" : ""}`} onClick={() => setFilter(k)}>{l}</button>
          ))}
        </div>
        {query.isLoading ? <Skeletons count={3} height={82} />
          : query.isError && !talents.length ? <ErrorBlock error={query.error} onRetry={() => query.refetch()} />
          : visible.length === 0 ? (
            <Empty icon={Users} title={talents.length ? tx("Aucun talent dans ce filtre", "No talent in this filter") : tx("Crée ton premier talent", "Create your first talent")}
              text={talents.length ? "" : tx("Un assistant en 3 étapes t'aide à faire un profil complet.", "A 3-step assistant helps you build a full profile.")}
              action={!talents.length && sub.canCreate ? <Link to="/manager/talents/nouveau" className="ka-btn sm">{tx("Ajouter un talent", "Add a talent")}</Link> : null} />
          ) : (
            <div className="ka-list">
              {visible.map((t) => {
                const rating = Number(t.rating || 0)
                const blocked = ["rejected", "suspended"].includes(t.status)
                return (
                  <div key={t.id} className="ka-list-item">
                    <div className="ka-row">
                      <Link to={`/talent/${t.id}`} className="ka-row ka-grow">
                        <Avatar src={t.avatar_url} name={talentName(t)} size={52} />
                        <span className="ka-grow" style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                          <span style={{ fontWeight: 600 }} className="ka-ellipsis">{talentName(t)}</span>
                          <span className="ka-small ka-ellipsis">{[t.categories?.name, t.city].filter(Boolean).join(" · ")}</span>
                          <span className="ka-row" style={{ gap: 8 }}>
                            <StatusPill status={t.status} label={t.status === "pending" ? tx("En attente", "Pending") : undefined} />
                            {rating > 0 && <span className="ka-small ka-row" style={{ gap: 3 }}><Star size={12} fill="currentColor" className="ka-ic-gold" />{rating.toFixed(1).replace(".", ",")}</span>}
                          </span>
                        </span>
                      </Link>
                      <Link to={`/manager/talents/${t.id}/modifier`} className="ka-icon-btn" aria-label={tx(`Modifier ${talentName(t)}`, `Edit ${talentName(t)}`)}><Pencil size={18} /></Link>
                    </div>
                    {blocked ? (
                      <p className="ka-small" style={{ margin: "10px 0 0 64px", color: "var(--ka-red)" }}>{t.status === "rejected" ? tx("Rejeté par la modération", "Rejected by moderation") : tx("Suspendu par la modération", "Suspended by moderation")}</p>
                    ) : t.status !== "published" && !sub.expired && (
                      <button type="button" className="ka-btn sm" style={{ marginLeft: 64, marginTop: 10 }} onClick={() => publish(t)} disabled={busy === t.id}>{busy === t.id ? tx("Publication…", "Publishing…") : tx("Publier", "Publish")}</button>
                    )}
                  </div>
                )
              })}
            </div>
          )}
      </div>
    </Screen>
  )
}
