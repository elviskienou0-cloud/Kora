import { useEffect, useState } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { Briefcase, Plus, Star } from "lucide-react"

import { useAuth } from "@/lib/AuthContext"
import { supabase } from "@/lib/supabase"
import { useProjectsQuery } from "@/hooks/queries/useProjectsQuery"
import { formatDay, formatMoney, talentName, useTx } from "../../tx"
import { Empty, ErrorBlock, Field, Loading, Screen, Sheet, Skeletons, TopBar } from "../../ui"

const CURRENCIES = ["XOF", "XAF", "GHS", "NGN", "KES", "USD", "EUR"]

function ProjectStatus({ status }) {
  const { tx } = useTx()
  const s = String(status || "").toLowerCase()
  const map = {
    open: ["wait", tx("Ouvert", "Open")], pending: ["wait", tx("En attente", "Pending")], active: ["ok", tx("En cours", "In progress")],
    completed: ["done", tx("Terminé", "Completed")], cancelled: ["no", tx("Annulé", "Cancelled")],
  }
  const [kind, label] = map[s] || ["done", status || "—"]
  return <span className={`ka-pill ${kind}`}>{label}</span>
}

function budget(p, language, tx) {
  const min = p.budget_min != null ? formatMoney(p.budget_min, p.currency, language) : ""
  const max = p.budget_max != null ? formatMoney(p.budget_max, p.currency, language) : ""
  if (min && max) return `${min} – ${max}`
  return min || max || tx("Budget non précisé", "No budget given")
}

/** Liste des projets (client : ses projets ; manager : projets de ses talents). */
export function ProjectsList() {
  const { tx, language } = useTx()
  const { user } = useAuth()
  const isManager = user?.role === "manager"
  const [filter, setFilter] = useState("all")
  const query = useProjectsQuery({ userId: user?.authId, role: isManager ? "manager" : "client", pageSize: 50, status: filter })
  const rows = query.data?.data || []
  const base = isManager ? "/manager/projects" : "/client/projects"
  return (
    <Screen>
      <TopBar title={tx("Projets", "Projects")} right={!isManager ? <Link to="/client/projects/new" className="ka-icon-btn" style={{ background: "var(--ka-gold)", color: "var(--ka-on-gold)", border: 0 }} aria-label={tx("Nouveau projet", "New project")}><Plus size={22} /></Link> : null} />
      <div className="ka-scroll-x" style={{ marginBottom: 16 }}>
        {[["all", tx("Tous", "All")], ["active", tx("En cours", "In progress")], ["open", tx("Ouverts", "Open")], ["completed", tx("Terminés", "Completed")], ["cancelled", tx("Annulés", "Cancelled")]].map(([k, l]) => (
          <button key={k} type="button" className={`ka-chip${filter === k ? " on" : ""}`} onClick={() => setFilter(k)}>{l}</button>
        ))}
      </div>
      <div className="ka-stack">
        {query.isLoading ? <Skeletons count={3} height={88} />
          : query.isError ? <ErrorBlock error={query.error} onRetry={() => query.refetch()} />
          : rows.length === 0 ? <Empty icon={Briefcase} title={tx("Aucun projet", "No projects")} text={isManager ? tx("Les projets naissent des demandes acceptées.", "Projects come from accepted requests.") : tx("Tes demandes acceptées deviennent des projets.", "Your accepted requests become projects.")} />
          : rows.map((p) => (
            <Link key={p.id} to={`${base}/${p.id}`} className="ka-card tap" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <span className="ka-between"><span style={{ fontWeight: 600 }} className="ka-ellipsis">{p.title}</span><ProjectStatus status={p.status} /></span>
              <span className="ka-small">{budget(p, language, tx)}{p.due_date ? ` · ${tx("avant le", "by")} ${formatDay(p.due_date, language)}` : ""}</span>
            </Link>
          ))}
      </div>
    </Screen>
  )
}

/** Détail d'un projet, avec les actions possibles selon le rôle et l'avis du client. */
export function ProjectDetail() {
  const { id } = useParams()
  const { tx, language } = useTx()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { user } = useAuth()
  const isManager = user?.role === "manager"
  const [action, setAction] = useState(null)
  const [busy, setBusy] = useState(false)
  const query = useQuery({
    queryKey: ["app", "project", id, user?.role],
    enabled: Boolean(id && user?.authId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("projects")
        .select("id, client_id, manager_id, title, description, budget_min, budget_max, currency, status, due_date, created_at")
        .eq("id", id)
        .eq(isManager ? "manager_id" : "client_id", user.authId)
        .maybeSingle()
      if (error) throw error
      if (!data) throw new Error(tx("Projet introuvable.", "Project not found."))
      const { data: reqs } = await supabase.from("requests").select("id, talent_id, status").eq("project_id", id)
      const talentIds = [...new Set((reqs || []).filter((r) => r.status === "accepted").map((r) => r.talent_id))]
      let talents = []
      if (talentIds.length) {
        const res = await supabase.from("talent_profiles").select("id, first_name, last_name, title").in("id", talentIds)
        talents = res.data || []
      }
      let reviewed = []
      if (!isManager && data.status === "completed") {
        const res = await supabase.from("reviews").select("talent_id").eq("project_id", id).eq("client_id", user.authId)
        reviewed = (res.data || []).map((r) => r.talent_id)
      }
      return { project: data, talents, reviewed, requests: reqs || [] }
    },
  })

  if (query.isLoading) return <Loading />
  if (query.isError) return <Screen><TopBar /><ErrorBlock error={query.error} onRetry={() => query.refetch()} /></Screen>
  const { project: p, talents, reviewed, requests } = query.data
  const s = String(p.status).toLowerCase()
  const open = !["completed", "cancelled"].includes(s)
  const canReview = !isManager && s === "completed" && talents.some((t) => !reviewed.includes(t.id))

  const run = async () => {
    setBusy(true)
    try {
      if (isManager) {
        const { error } = await supabase.rpc("manager_update_project_status_v2", { p_project_id: p.id, p_status: action })
        if (error) throw error
      } else {
        const { error } = await supabase.from("projects").update({ status: action }).eq("id", p.id).eq("client_id", user.authId)
        if (error) throw error
      }
      toast.success(tx("Projet mis à jour", "Project updated"))
      setAction(null)
      ;[["app", "project"], ["projects"], ["requests"]].forEach((queryKey) => queryClient.invalidateQueries({ queryKey }))
    } catch (err) {
      toast.error(err?.message || tx("Action impossible", "Could not update"))
    } finally {
      setBusy(false)
    }
  }

  const TEXT = {
    completed: [tx("Marquer le projet terminé ?", "Mark the project as completed?"), isManager ? tx("Le client pourra laisser un avis.", "The client will be able to leave a review.") : tx("Tu pourras ensuite laisser un avis.", "You'll then be able to leave a review.")],
    cancelled: [tx("Annuler le projet ?", "Cancel the project?"), tx("Cette action ne peut pas être annulée.", "This can't be undone.")],
    active: [tx("Démarrer le projet ?", "Start the project?"), tx("Le projet passe en cours.", "The project becomes active.")],
  }

  return (
    <Screen>
      <TopBar title={tx("Projet", "Project")} right={<ProjectStatus status={p.status} />} />
      <div className="ka-stack">
        <h1 className="ka-h1" style={{ fontSize: 22 }}>{p.title}</h1>
        <div className="ka-card ka-kv">
          <div><span>{tx("Budget", "Budget")}</span><span>{budget(p, language, tx)}</span></div>
          <div><span>{tx("Date limite", "Deadline")}</span><span>{p.due_date ? formatDay(p.due_date, language) : "—"}</span></div>
          <div><span>{tx("Créé le", "Created")}</span><span>{formatDay(p.created_at, language)}</span></div>
          <div><span>{tx("Demandes", "Requests")}</span><span>{requests.length}</span></div>
        </div>
        {p.description && <p className="ka-sub" style={{ whiteSpace: "pre-wrap", color: "var(--ka-soft)" }}>{p.description}</p>}
        {talents.length > 0 && (
          <div className="ka-list">
            {talents.map((t) => <Link key={t.id} to={`/talent/${t.id}`}><span className="ka-grow" style={{ fontWeight: 600 }}>{talentName(t)}</span>{reviewed.includes(t.id) && <span className="ka-pill ok">{tx("Avis laissé", "Reviewed")}</span>}</Link>)}
          </div>
        )}
      </div>
      <div className="ka-stack ka-push" style={{ paddingTop: 20, gap: 10 }}>
        {canReview && <Link to={`/client/projects/${p.id}/review`} className="ka-btn block"><Star size={18} />{tx("Laisser un avis", "Leave a review")}</Link>}
        {!isManager && open && <Link to={`/client/projects/${p.id}/edit`} className="ka-btn ghost block">{tx("Modifier", "Edit")}</Link>}
        {isManager && s === "pending" && <button type="button" className="ka-btn block" onClick={() => setAction("active")}>{tx("Démarrer le projet", "Start the project")}</button>}
        {open && (isManager ? s === "active" : true) && <button type="button" className={`ka-btn block${isManager ? "" : " ghost"}`} onClick={() => setAction("completed")}>{tx("Marquer comme terminé", "Mark as completed")}</button>}
        {open && <button type="button" className="ka-btn danger block" onClick={() => setAction("cancelled")}>{tx("Annuler le projet", "Cancel the project")}</button>}
        {!open && <button type="button" className="ka-btn ghost block" onClick={() => navigate(-1)}>{tx("Retour", "Back")}</button>}
      </div>
      <Sheet open={Boolean(action)} onClose={() => !busy && setAction(null)} title={action ? TEXT[action][0] : ""}>
        <p className="ka-sub" style={{ marginBottom: 16 }}>{action ? TEXT[action][1] : ""}</p>
        <div className="ka-actions">
          <button type="button" className="ka-btn ghost" onClick={() => setAction(null)} disabled={busy}>{tx("Retour", "Back")}</button>
          <button type="button" className="ka-btn main" onClick={run} disabled={busy}>{tx("Confirmer", "Confirm")}</button>
        </div>
      </Sheet>
    </Screen>
  )
}

/** Création / modification d'un projet client (mêmes champs que le site). */
export function ProjectForm() {
  const { id } = useParams()
  const { tx } = useTx()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { user } = useAuth()
  const [form, setForm] = useState({ title: "", description: "", budget_min: "", budget_max: "", currency: "XOF", due_date: "" })
  const [loading, setLoading] = useState(Boolean(id))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    if (!id || !user?.authId) return
    supabase.from("projects").select("title, description, budget_min, budget_max, currency, due_date").eq("id", id).eq("client_id", user.authId).maybeSingle()
      .then(({ data }) => {
        if (data) setForm({ title: data.title || "", description: data.description || "", budget_min: data.budget_min ?? "", budget_max: data.budget_max ?? "", currency: data.currency || "XOF", due_date: data.due_date || "" })
        setLoading(false)
      })
  }, [id, user?.authId])

  if (loading) return <Loading />
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: k.startsWith("budget") ? e.target.value.replace(/\D/g, "") : e.target.value }))

  const save = async () => {
    setError("")
    if (!form.title.trim() || !form.description.trim()) { setError(tx("Titre et description sont obligatoires.", "Title and description are required.")); return }
    const min = form.budget_min === "" ? null : Number(form.budget_min)
    const max = form.budget_max === "" ? null : Number(form.budget_max)
    if (min !== null && max !== null && min > max) { setError(tx("Le minimum dépasse le maximum.", "Minimum exceeds maximum.")); return }
    setSaving(true)
    try {
      const payload = { title: form.title.trim(), description: form.description.trim(), budget_min: min, budget_max: max, currency: form.currency, due_date: form.due_date || null }
      let projectId = id
      if (id) {
        const { error: err } = await supabase.from("projects").update(payload).eq("id", id).eq("client_id", user.authId)
        if (err) throw err
      } else {
        const { data, error: err } = await supabase.from("projects").insert({ ...payload, client_id: user.authId, manager_id: null, status: "open" }).select("id").single()
        if (err) throw err
        projectId = data.id
      }
      queryClient.invalidateQueries({ queryKey: ["projects"] })
      queryClient.invalidateQueries({ queryKey: ["app", "project"] })
      navigate(`/client/projects/${projectId}`, { replace: true })
    } catch (err) {
      setError(err?.message || tx("Enregistrement impossible", "Could not save"))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Screen>
      <TopBar close title={id ? tx("Modifier le projet", "Edit project") : tx("Nouveau projet", "New project")} />
      <div className="ka-stack">
        <Field id="t" label={tx("Titre du projet *", "Project title *")}><input id="t" className="ka-input" maxLength={160} value={form.title} onChange={set("title")} placeholder={tx("Ex. Lancement de produit", "E.g. Product launch")} /></Field>
        <Field id="d" label={tx("Description *", "Description *")}><textarea id="d" className="ka-textarea" maxLength={5000} value={form.description} onChange={set("description")} placeholder={tx("Contexte, objectifs, livrables, attentes.", "Context, goals, deliverables, expectations.")} /></Field>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0,1fr))", gap: 10 }}>
          <Field id="mn" label={tx("Budget minimum", "Minimum budget")}><input id="mn" className="ka-input" inputMode="numeric" value={form.budget_min} onChange={set("budget_min")} placeholder="0" /></Field>
          <Field id="mx" label={tx("Budget maximum", "Maximum budget")}><input id="mx" className="ka-input" inputMode="numeric" value={form.budget_max} onChange={set("budget_max")} placeholder="0" /></Field>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0,1fr))", gap: 10 }}>
          <Field id="c" label={tx("Devise", "Currency")}><select id="c" className="ka-select" value={form.currency} onChange={set("currency")}>{CURRENCIES.map((c) => <option key={c} value={c}>{c === "XOF" ? "FCFA (XOF)" : c}</option>)}</select></Field>
          <Field id="dd" label={tx("Date limite", "Deadline")}><input id="dd" type="date" className="ka-input" value={form.due_date} onChange={set("due_date")} /></Field>
        </div>
        {error && <p className="ka-error" role="alert">{error}</p>}
      </div>
      <div className="ka-actions ka-push" style={{ paddingTop: 20 }}>
        <button type="button" className="ka-btn ghost" onClick={() => navigate(-1)}>{tx("Annuler", "Cancel")}</button>
        <button type="button" className="ka-btn main" onClick={save} disabled={saving}>{saving ? tx("Enregistrement…", "Saving…") : id ? tx("Enregistrer", "Save") : tx("Créer le projet", "Create project")}</button>
      </div>
    </Screen>
  )
}

/** Avis du client après un projet terminé. */
export function ReviewScreen() {
  const { id } = useParams()
  const { tx } = useTx()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { user } = useAuth()
  const [talentId, setTalentId] = useState("")
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState("")
  const [saving, setSaving] = useState(false)
  const query = useQuery({
    queryKey: ["app", "review-eligibility", id],
    enabled: Boolean(id && user?.authId),
    queryFn: async () => {
      const { data: project, error } = await supabase.from("projects").select("id, title, status").eq("id", id).eq("client_id", user.authId).maybeSingle()
      if (error) throw error
      if (!project) throw new Error(tx("Projet introuvable.", "Project not found."))
      const { data: reqs } = await supabase.from("requests").select("talent_id").eq("project_id", id).eq("client_id", user.authId).eq("status", "accepted")
      const ids = [...new Set((reqs || []).map((r) => r.talent_id))]
      const { data: talents } = ids.length ? await supabase.from("talent_profiles").select("id, first_name, last_name").in("id", ids) : { data: [] }
      const { data: done } = await supabase.from("reviews").select("talent_id").eq("project_id", id).eq("client_id", user.authId).eq("source", "project_review")
      const reviewed = new Set((done || []).map((r) => r.talent_id))
      return { project, eligible: (talents || []).filter((t) => !reviewed.has(t.id)) }
    },
  })
  useEffect(() => { if (query.data?.eligible?.length === 1) setTalentId(query.data.eligible[0].id) }, [query.data])

  if (query.isLoading) return <Loading />
  if (query.isError) return <Screen><TopBar /><ErrorBlock error={query.error} /></Screen>
  const { project, eligible } = query.data
  const completed = String(project.status).toLowerCase() === "completed"

  const submit = async () => {
    if (!talentId || !rating || !comment.trim()) { toast.error(tx("Choisis le talent, une note et écris un commentaire.", "Pick the talent, a rating and write a comment.")); return }
    setSaving(true)
    try {
      const { error } = await supabase.rpc("create_project_review", { p_project_id: id, p_talent_id: talentId, p_rating: rating, p_comment: comment.trim() })
      if (error) throw error
      toast.success(tx("Merci pour ton avis !", "Thanks for your review!"))
      queryClient.invalidateQueries({ queryKey: ["app"] })
      navigate(`/client/projects/${id}`, { replace: true })
    } catch (err) {
      toast.error(err?.message || tx("Envoi impossible", "Could not send"))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Screen>
      <TopBar close title={tx("Laisser un avis", "Leave a review")} />
      {!completed || eligible.length === 0 ? (
        <Empty icon={Star} title={!completed ? tx("Projet pas encore terminé", "Project not finished yet") : tx("Avis déjà laissé", "Already reviewed")} text={!completed ? tx("Tu pourras noter le talent une fois la prestation terminée.", "You can rate the talent once the booking is done.") : tx("Tu as déjà noté tous les talents de ce projet.", "You've already rated every talent on this project.")} />
      ) : (
        <div className="ka-stack">
          <span className="ka-sub">{project.title}</span>
          {eligible.length > 1 && (
            <div className="ka-chips">{eligible.map((t) => <button key={t.id} type="button" className={`ka-chip${talentId === t.id ? " on" : ""}`} onClick={() => setTalentId(t.id)}>{talentName(t)}</button>)}</div>
          )}
          <div className="ka-row" style={{ justifyContent: "center", gap: 10, padding: "12px 0" }} role="radiogroup" aria-label={tx("Note", "Rating")}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} / 5`} onClick={() => setRating(n)} style={{ background: "none", border: 0, padding: 4 }}>
                <Star size={36} className="ka-ic-gold" fill={n <= rating ? "currentColor" : "none"} />
              </button>
            ))}
          </div>
          <Field id="cm" label={tx("Ton avis *", "Your review *")}><textarea id="cm" className="ka-textarea" maxLength={2000} value={comment} onChange={(e) => setComment(e.target.value)} placeholder={tx("Ponctualité, qualité de la prestation, ambiance…", "Punctuality, quality, atmosphere…")} /></Field>
          <button type="button" className="ka-btn block" onClick={submit} disabled={saving}>{saving ? tx("Envoi…", "Sending…") : tx("Publier l'avis", "Post review")}</button>
        </div>
      )}
    </Screen>
  )
}
