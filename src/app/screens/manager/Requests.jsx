import { useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { Inbox } from "lucide-react"

import { useAuth } from "@/lib/AuthContext"
import { useRequestsQuery } from "@/hooks/queries/useRequestsQuery"
import { formatDay, talentName, useTx } from "../../tx"
import { Avatar, Empty, ErrorBlock, Screen, Skeletons, StatusPill } from "../../ui"
import { useProfilesByIds, useTalentsByIds } from "../../lib/data"
import { isPendingStatus, useRequestDecision } from "./decision"

export function RequestCard({ r, talent, client, decision, compact = false }) {
  const { tx, language } = useTx()
  const pending = isPendingStatus(r.status)
  return (
    <div className="ka-card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <Link to={`/manager/requests/${r.id}`} className="ka-row">
        <Avatar src={client?.avatar} name={client?.name || "?"} size={42} />
        <span className="ka-grow" style={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <span style={{ fontWeight: 600 }} className="ka-ellipsis">{r.title || tx("Demande", "Request")}</span>
          <span className="ka-small ka-ellipsis">{client?.name || tx("Client KORA", "KORA client")} · {tx("pour", "for")} {talent ? talentName(talent) : "—"}</span>
          <span className="ka-small">{formatDay(r.created_at, language)}</span>
        </span>
        <StatusPill status={r.status} />
      </Link>
      {pending && decision && !compact && (
        <div className="ka-actions">
          <button type="button" className="ka-btn sm ghost" onClick={() => decision.ask(r.id, "rejected")}>{tx("Refuser", "Decline")}</button>
          <button type="button" className="ka-btn sm" onClick={() => decision.ask(r.id, "accepted")}>{tx("Accepter", "Accept")}</button>
        </div>
      )}
    </div>
  )
}

const FILTERS = [["all", "Toutes", "All"], ["pending", "Nouvelles", "New"], ["accepted", "Acceptées", "Accepted"], ["completed", "Terminées", "Completed"], ["rejected", "Refusées", "Declined"]]

export default function ManagerRequests() {
  const { tx } = useTx()
  const { user } = useAuth()
  const [filter, setFilter] = useState("all")
  const query = useRequestsQuery({ userId: user?.authId, role: "manager", pageSize: 100 })
  const rows = query.data?.data || []
  const talents = useTalentsByIds(rows.map((r) => r.talent_id)).data || {}
  const clients = useProfilesByIds(rows.map((r) => r.client_id)).data || {}
  const decision = useRequestDecision()
  const counts = useMemo(() => ({ pending: rows.filter((r) => isPendingStatus(r.status)).length }), [rows])
  const visible = rows.filter((r) => filter === "all" || (filter === "pending" ? isPendingStatus(r.status) : String(r.status).toLowerCase() === filter))

  return (
    <Screen tabs>
      <div className="ka-stack ka-stagger">
        <h1 className="ka-h1" style={{ fontSize: 26 }}>{tx("Demandes", "Requests")}</h1>
        <div className="ka-scroll-x">
          {FILTERS.map(([k, fr, en]) => (
            <button key={k} type="button" className={`ka-chip${filter === k ? " on" : ""}`} onClick={() => setFilter(k)}>
              {tx(fr, en)}{k === "pending" && counts.pending ? ` · ${counts.pending}` : ""}
            </button>
          ))}
        </div>
        {query.isLoading ? <Skeletons count={4} height={90} />
          : query.isError && !rows.length ? <ErrorBlock error={query.error} onRetry={() => query.refetch()} />
          : visible.length === 0 ? <Empty icon={Inbox} title={tx("Aucune demande", "No requests")} text={tx("Les demandes des clients pour tes talents arrivent ici.", "Client requests for your talents show up here.")} />
          : visible.map((r) => <RequestCard key={r.id} r={r} talent={talents[r.talent_id]} client={clients[r.client_id]} decision={decision} />)}
      </div>
      {decision.sheet}
    </Screen>
  )
}
