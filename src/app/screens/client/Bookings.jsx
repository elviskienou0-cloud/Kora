import { useMemo, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import { toast } from "sonner"
import { CalendarDays, Star } from "lucide-react"

import { useAuth } from "@/lib/AuthContext"
import { supabase } from "@/lib/supabase"
import { createDirectConversation } from "@/lib/messaging"
import { useRequestsQuery } from "@/hooks/queries/useRequestsQuery"
import { useTalentsQuery } from "@/hooks/queries/useTalentsQuery"
import { TalentTile } from "../../components"
import { formatDay, formatMoney, talentName, useTx } from "../../tx"
import { Avatar, Empty, ErrorBlock, Screen, Sheet, Skeletons, StatusPill } from "../../ui"
import { useTalentsByIds } from "../../lib/data"

const FILTERS = [
  ["all", "Toutes", "All"],
  ["pending", "En attente", "Pending"],
  ["accepted", "Acceptées", "Accepted"],
  ["completed", "Terminées", "Completed"],
  ["rejected", "Refusées", "Declined"],
]

function useRequestDetail(id) {
  return useQuery({
    queryKey: ["app", "request", id],
    enabled: Boolean(id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("requests")
        .select("id, client_id, manager_id, talent_id, project_id, title, project_type, description, project_date_start, project_date_end, budget, currency, location, additional_info, status, created_at")
        .eq("id", id)
        .maybeSingle()
      if (error) throw error
      let project = null
      if (data?.project_id) {
        const res = await supabase.from("projects").select("id, status").eq("id", data.project_id).maybeSingle()
        project = res.data || null
      }
      return { request: data, project }
    },
  })
}

export function Suggestions() {
  const { tx } = useTx()
  const q = useTalentsQuery({ pageSize: 4, available: true })
  const rows = q.data?.data || []
  if (!rows.length) return null
  return (
    <div className="ka-stack">
      <h2 className="ka-h2" style={{ fontSize: 17 }}>{tx("À découvrir", "To discover")}</h2>
      <div className="ka-tilegrid">{rows.map((t) => <TalentTile key={t.id} talent={t} />)}</div>
    </div>
  )
}

export default function Bookings() {
  const { tx, language } = useTx()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [filter, setFilter] = useState("all")
  const [openId, setOpenId] = useState(null)
  const [busy, setBusy] = useState(false)
  const query = useRequestsQuery({ userId: user?.authId, role: "client", pageSize: 50 })
  const rows = query.data?.data || []
  const talents = useTalentsByIds(rows.map((r) => r.talent_id)).data || {}
  const detail = useRequestDetail(openId)

  const visible = useMemo(() => rows.filter((r) => {
    const s = String(r.status || "").toLowerCase()
    if (filter === "all") return true
    if (filter === "pending") return s === "pending" || s === "open"
    return s === filter
  }), [rows, filter])

  const req = detail.data?.request
  const project = detail.data?.project
  const talent = req ? talents[req.talent_id] : null
  const canReview = String(project?.status || "").toLowerCase() === "completed"

  const writeManager = async () => {
    if (!req?.manager_id) return
    setBusy(true)
    try {
      const id = await createDirectConversation(req.manager_id, req.talent_id)
      navigate(`/messages?conversation=${encodeURIComponent(id)}`)
    } catch (err) {
      toast.error(err?.message || tx("Impossible d'ouvrir la conversation", "Could not open the chat"))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen tabs>
      <div className="ka-stack ka-stagger">
        <h1 className="ka-h1" style={{ fontSize: 26 }}>{tx("Réservations", "Bookings")}</h1>
        <div className="ka-scroll-x">
          {FILTERS.map(([key, fr, en]) => (
            <button key={key} type="button" className={`ka-chip${filter === key ? " on" : ""}`} onClick={() => setFilter(key)}>{tx(fr, en)}</button>
          ))}
        </div>
        {query.isLoading ? (
          <Skeletons count={4} />
        ) : query.isError && !rows.length ? (
          <ErrorBlock error={query.error} onRetry={() => query.refetch()} />
        ) : visible.length === 0 ? (
          <>
            <Empty icon={CalendarDays} title={filter === "all" ? tx("Aucune réservation", "No bookings") : tx("Rien dans ce filtre", "Nothing in this filter")} text={tx("Trouve un talent et envoie-lui une demande : la réponse du manager arrive ici.", "Find a talent and send a request: the manager's reply shows up here.")}
              action={<Link to="/explorer" className="ka-btn sm">{tx("Explorer les talents", "Explore talent")}</Link>} />
            {filter === "all" && <Suggestions />}
          </>
        ) : (
          visible.map((r) => {
            const t = talents[r.talent_id]
            const s = String(r.status || "").toLowerCase()
            return (
              <button key={r.id} type="button" className="ka-card tap ka-row" onClick={() => setOpenId(r.id)} style={{ textAlign: "left", width: "100%" }}>
                <Avatar src={t?.avatar_url} name={t ? talentName(t) : "?"} size={44} ring />
                <span className="ka-grow" style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                  <span style={{ fontWeight: 600 }} className="ka-ellipsis">{r.title || tx("Demande", "Request")}</span>
                  <span className="ka-small ka-ellipsis">{t ? talentName(t) : "—"} · {formatDay(r.created_at, language)}</span>
                </span>
                <StatusPill status={s} label={s === "pending" || s === "open" ? tx("En attente", "Pending") : undefined} />
              </button>
            )
          })
        )}
      </div>

      <Sheet open={Boolean(openId)} onClose={() => setOpenId(null)} title={req?.title || tx("Demande", "Request")}>
        {detail.isLoading || !req ? <Skeletons count={2} /> : (
          <div className="ka-stack">
            <div className="ka-row">
              <Avatar src={talent?.avatar_url} name={talent ? talentName(talent) : ""} size={40} ring />
              <span className="ka-grow" style={{ fontWeight: 600 }}>{talent ? talentName(talent) : ""}</span>
              <StatusPill status={req.status} label={["pending", "open"].includes(String(req.status).toLowerCase()) ? tx("En attente", "Pending") : undefined} />
            </div>
            <div className="ka-card ka-kv">
              <div><span>{tx("Dates", "Dates")}</span><span>{req.project_date_start ? `${formatDay(req.project_date_start, language)}${req.project_date_end ? ` → ${formatDay(req.project_date_end, language)}` : ""}` : "—"}</span></div>
              <div><span>{tx("Lieu", "Location")}</span><span>{req.location || "—"}</span></div>
              <div><span>{tx("Budget", "Budget")}</span><span>{req.budget != null ? formatMoney(req.budget, req.currency, language) : "—"}</span></div>
              <div><span>{tx("Envoyée le", "Sent on")}</span><span>{formatDay(req.created_at, language)}</span></div>
            </div>
            {req.description && <p className="ka-sub" style={{ whiteSpace: "pre-wrap" }}>{req.description}</p>}
            {canReview && (
              <Link to={`/client/projects/${project.id}/review`} className="ka-btn block"><Star size={18} />{tx("Laisser un avis", "Leave a review")}</Link>
            )}
            <div className="ka-actions">
              <Link to={`/talent/${req.talent_id}`} className="ka-btn ghost">{tx("Voir le talent", "View talent")}</Link>
              <button type="button" className="ka-btn main" onClick={writeManager} disabled={busy}>{tx("Écrire au manager", "Message manager")}</button>
            </div>
          </div>
        )}
      </Sheet>
    </Screen>
  )
}
