import { useState } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { Send } from "lucide-react"

import { useAuth } from "@/lib/AuthContext"
import { supabase } from "@/lib/supabase"
import { createDirectConversation } from "@/lib/messaging"
import { updateManagerProjectStatus } from "@/lib/requestInvitations"
import { resolveTalentProfileMedia } from "@/lib/talentMedia"
import { formatDay, formatMoney, talentName, useTx } from "../../tx"
import { Avatar, ErrorBlock, Loading, Screen, Sheet, StatusPill, TopBar } from "../../ui"
import { isPendingStatus, useRequestDecision } from "./decision"

const TYPE_LABELS = {
  advertising: ["Publicité", "Advertising"], event: ["Événement", "Event"], music_video: ["Clip", "Music video"],
  shooting: ["Shooting", "Photo shoot"], social_campaign: ["Campagne réseaux sociaux", "Social media campaign"],
  fashion: ["Mode", "Fashion"], film_tv: ["Film / TV", "Film / TV"], other: ["Autre", "Other"],
}

export default function ManagerRequestDetail() {
  const { id } = useParams()
  const { tx, language } = useTx()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { user } = useAuth()
  const managerId = user?.authId
  const decision = useRequestDecision()
  const [reply, setReply] = useState("")
  const [busy, setBusy] = useState(false)
  const [projectAction, setProjectAction] = useState(null)

  const query = useQuery({
    queryKey: ["app", "request", id, "manager"],
    enabled: Boolean(id && managerId),
    queryFn: async () => {
      const { data: request, error } = await supabase
        .from("requests")
        .select("id, client_id, manager_id, talent_id, project_id, title, project_type, description, project_date_start, project_date_end, budget, currency, location, additional_info, status, created_at, updated_at")
        .eq("id", id)
        .eq("manager_id", managerId)
        .maybeSingle()
      if (error) throw error
      if (!request) throw new Error(tx("Demande introuvable ou inaccessible.", "Request not found."))
      const [projectRes, talentRes, clientRes] = await Promise.all([
        request.project_id ? supabase.from("projects").select("id, status").eq("id", request.project_id).maybeSingle() : Promise.resolve({ data: null }),
        request.talent_id ? supabase.from("talent_profiles").select("id, first_name, last_name, avatar_url").eq("id", request.talent_id).maybeSingle() : Promise.resolve({ data: null }),
        supabase.from("profiles").select("id, name, avatar").eq("id", request.client_id).maybeSingle(),
      ])
      return {
        request,
        project: projectRes.data || null,
        talent: talentRes.data ? await resolveTalentProfileMedia(talentRes.data) : null,
        client: clientRes.data || null,
      }
    },
  })

  if (query.isLoading) return <Loading />
  if (query.isError || !query.data) return <Screen><TopBar /><ErrorBlock error={query.error} onRetry={() => query.refetch()} /></Screen>

  const { request: r, project, talent, client } = query.data
  const pending = isPendingStatus(r.status)
  const accepted = String(r.status).toLowerCase() === "accepted"
  const projectStatus = String(project?.status || "").toLowerCase()
  const type = TYPE_LABELS[r.project_type]

  const openChat = async (body) => {
    setBusy(true)
    try {
      const conversationId = await createDirectConversation(r.client_id, r.talent_id)
      if (body) {
        const { error } = await supabase.from("messages").insert({ conversation_id: conversationId, sender_id: managerId, body })
        if (error) throw error
        setReply("")
      }
      navigate(`/messages?conversation=${encodeURIComponent(conversationId)}`)
    } catch (err) {
      toast.error(err?.message || tx("Impossible d'ouvrir la conversation", "Could not open the chat"))
    } finally {
      setBusy(false)
    }
  }

  const changeProject = async () => {
    if (!projectAction) return
    setBusy(true)
    try {
      await updateManagerProjectStatus(project.id, projectAction)
      toast.success(projectAction === "completed" ? tx("Projet terminé. Le client peut maintenant laisser un avis.", "Project completed. The client can now leave a review.") : tx("Statut du projet mis à jour", "Project status updated"))
      setProjectAction(null)
      queryClient.invalidateQueries({ queryKey: ["app", "request"] })
      queryClient.invalidateQueries({ queryKey: ["requests"] })
    } catch (err) {
      toast.error(err?.message || tx("Action impossible", "Could not update"))
    } finally {
      setBusy(false)
    }
  }

  const ACTION_TEXT = {
    active: [tx("Démarrer le projet ?", "Start the project?"), tx("Le projet passe en cours.", "The project becomes active.")],
    completed: [tx("La prestation est terminée ?", "Is the booking done?"), tx("Le client pourra laisser un avis sur le talent.", "The client will be able to review the talent.")],
    cancelled: [tx("Annuler le projet ?", "Cancel the project?"), tx("Le client sera prévenu. Cette action ne peut pas être annulée.", "The client will be notified. This can't be undone.")],
  }

  return (
    <Screen>
      <TopBar title={tx("Demande", "Request")} right={<StatusPill status={projectStatus === "completed" ? "completed" : r.status} />} />
      <div className="ka-stack">
        <h1 className="ka-h1" style={{ fontSize: 22 }}>{r.title || tx("Sans titre", "Untitled")}</h1>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0,1fr))", gap: 10 }}>
          <button type="button" className="ka-card tap ka-row" style={{ padding: 10, textAlign: "left" }} onClick={() => openChat()} disabled={busy}>
            <Avatar src={client?.avatar} name={client?.name} size={32} />
            <span style={{ display: "flex", flexDirection: "column", minWidth: 0 }}><span className="ka-small">{tx("Client", "Client")}</span><span className="ka-ellipsis" style={{ fontWeight: 600, fontSize: 14 }}>{client?.name || tx("Client KORA", "KORA client")}</span></span>
          </button>
          <Link to={talent ? `/talent/${talent.id}` : "#"} className="ka-card tap ka-row" style={{ padding: 10 }}>
            <Avatar src={talent?.avatar_url} name={talent ? talentName(talent) : ""} size={32} ring />
            <span style={{ display: "flex", flexDirection: "column", minWidth: 0 }}><span className="ka-small">{tx("Talent", "Talent")}</span><span className="ka-ellipsis" style={{ fontWeight: 600, fontSize: 14 }}>{talent ? talentName(talent) : "—"}</span></span>
          </Link>
        </div>

        <div className="ka-card ka-stack" style={{ gap: 12 }}>
          <span className="ka-overline">{tx("Contexte du projet", "Project context")}</span>
          <div className="ka-kv">
            <div><span>{tx("Type de projet", "Project type")}</span><span>{type ? tx(type[0], type[1]) : r.project_type || "—"}</span></div>
            <div><span>{tx("Budget proposé", "Proposed budget")}</span><span>{r.budget != null ? formatMoney(r.budget, r.currency, language) : tx("Non précisé", "Not given")}</span></div>
            <div><span>{tx("Dates", "Dates")}</span><span>{r.project_date_start ? `${formatDay(r.project_date_start, language)}${r.project_date_end ? ` → ${formatDay(r.project_date_end, language)}` : ""}` : "—"}</span></div>
            <div><span>{tx("Lieu", "Location")}</span><span>{r.location || "—"}</span></div>
          </div>
          <div className="ka-kv" style={{ gridTemplateColumns: "1fr" }}>
            <div><span>{tx("Description", "Description")}</span><span style={{ whiteSpace: "pre-wrap" }}>{r.description || "—"}</span></div>
            {r.additional_info && <div><span>{tx("Informations complémentaires", "Additional information")}</span><span style={{ whiteSpace: "pre-wrap" }}>{r.additional_info}</span></div>}
            <div><span>{tx("Reçue le", "Received on")}</span><span>{formatDay(r.created_at, language)}</span></div>
          </div>
        </div>

        <form className="ka-row" style={{ gap: 8 }} onSubmit={(e) => { e.preventDefault(); if (reply.trim()) openChat(reply.trim()) }}>
          <input className="ka-input" style={{ borderRadius: 24, minHeight: 48 }} value={reply} onChange={(e) => setReply(e.target.value)} placeholder={tx("Répondre au client…", "Reply to the client…")} aria-label={tx("Répondre au client", "Reply to the client")} />
          <button type="submit" className="ka-send" style={{ width: 48, height: 48 }} disabled={!reply.trim() || busy} aria-label={tx("Envoyer la réponse", "Send reply")}><Send size={20} /></button>
        </form>
      </div>

      <div className="ka-push" style={{ paddingTop: 20 }}>
        {pending ? (
          <div className="ka-actions">
            <button type="button" className="ka-btn ghost" onClick={() => decision.ask(r.id, "rejected")}>{tx("Refuser", "Decline")}</button>
            <button type="button" className="ka-btn main" onClick={() => decision.ask(r.id, "accepted")}>{tx("Accepter", "Accept")}</button>
          </div>
        ) : accepted && project && !["completed", "cancelled"].includes(projectStatus) ? (
          <div className="ka-stack" style={{ gap: 10 }}>
            {projectStatus === "pending" && <button type="button" className="ka-btn block" onClick={() => setProjectAction("active")}>{tx("Démarrer le projet", "Start the project")}</button>}
            {projectStatus === "active" && <button type="button" className="ka-btn block" onClick={() => setProjectAction("completed")}>{tx("Marquer comme terminé", "Mark as completed")}</button>}
            <button type="button" className="ka-btn danger block" onClick={() => setProjectAction("cancelled")}>{tx("Annuler le projet", "Cancel the project")}</button>
          </div>
        ) : null}
      </div>

      {decision.sheet}
      <Sheet open={Boolean(projectAction)} onClose={() => !busy && setProjectAction(null)} title={projectAction ? ACTION_TEXT[projectAction][0] : ""}>
        <p className="ka-sub" style={{ marginBottom: 16 }}>{projectAction ? ACTION_TEXT[projectAction][1] : ""}</p>
        <div className="ka-actions">
          <button type="button" className="ka-btn ghost" onClick={() => setProjectAction(null)} disabled={busy}>{tx("Retour", "Back")}</button>
          <button type="button" className="ka-btn main" onClick={changeProject} disabled={busy}>{tx("Confirmer", "Confirm")}</button>
        </div>
      </Sheet>
    </Screen>
  )
}
