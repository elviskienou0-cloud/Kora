import { useEffect, useState } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import { useQueryClient } from "@tanstack/react-query"
import { CheckCircle2 } from "lucide-react"

import { createRequestFromTalent } from "@/lib/requestInvitations"
import { formatDay, formatMoney, talentName, useTx } from "../../tx"
import { Avatar, Field, Loading, Screen, Steps, TopBar } from "../../ui"
import { useTalentDetail } from "../../lib/data"

const TYPES = [
  ["advertising", "Publicité", "Advertising"],
  ["event", "Événement", "Event"],
  ["music_video", "Clip", "Music video"],
  ["shooting", "Shooting", "Photo shoot"],
  ["social_campaign", "Campagne réseaux sociaux", "Social media campaign"],
  ["fashion", "Mode", "Fashion"],
  ["film_tv", "Film / TV", "Film / TV"],
  ["other", "Autre", "Other"],
]

const EMPTY = { title: "", projectType: "", description: "", additionalInfo: "", projectDateStart: "", projectDateEnd: "", location: "", budget: "" }

function today() {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10)
}

export default function RequestFlow() {
  const { id } = useParams()
  const { tx, language } = useTx()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { data, isLoading } = useTalentDetail(id)
  const draftKey = `kora-app-request-${id}`
  const [step, setStep] = useState(1)
  const [form, setForm] = useState(() => {
    try { return { ...EMPTY, ...JSON.parse(sessionStorage.getItem(draftKey) || "{}") } } catch { return EMPTY }
  })
  const [error, setError] = useState("")
  const [sending, setSending] = useState(false)
  const [done, setDone] = useState(false)

  useEffect(() => { try { sessionStorage.setItem(draftKey, JSON.stringify(form)) } catch { /* rien */ } }, [form, draftKey])
  useEffect(() => { window.scrollTo(0, 0); setError("") }, [step])

  if (isLoading) return <Loading />
  const talent = data?.talent
  const name = talentName(talent)
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))
  const typeLabel = TYPES.find(([v]) => v === form.projectType)

  const validate = () => {
    if (step === 1 && !form.title.trim()) return tx("Donne un titre au projet.", "Give the project a title.")
    if (step === 2 && !form.description.trim()) return tx("Décris ce que tu attends du talent.", "Describe what you expect from the talent.")
    if (step === 3) {
      const t = today()
      if ((form.projectDateStart && form.projectDateStart < t) || (form.projectDateEnd && form.projectDateEnd < t)) return tx("Les dates ne peuvent pas être dans le passé.", "Dates cannot be in the past.")
      if (form.projectDateStart && form.projectDateEnd && form.projectDateEnd < form.projectDateStart) return tx("La fin ne peut pas être avant le début.", "The end can't be before the start.")
    }
    if (step === 4 && form.budget !== "" && !(Number(form.budget) >= 0)) return tx("Le budget est invalide.", "The budget is invalid.")
    return ""
  }

  const next = async () => {
    const problem = validate()
    if (problem) { setError(problem); return }
    if (step < 4) { setStep(step + 1); return }
    setSending(true)
    try {
      await createRequestFromTalent({ talentId: id, ...form, currency: "XOF" })
      try { sessionStorage.removeItem(draftKey) } catch { /* rien */ }
      queryClient.invalidateQueries({ queryKey: ["requests"] })
      setDone(true)
    } catch (err) {
      setError(err?.message || tx("Envoi impossible. Réessaie.", "Could not send. Try again."))
    } finally {
      setSending(false)
    }
  }

  const back = () => (step > 1 ? setStep(step - 1) : navigate(-1))

  if (done) {
    return (
      <Screen>
        <div className="ka-empty" style={{ flex: 1, justifyContent: "center" }}>
          <CheckCircle2 size={52} />
          <b style={{ fontSize: 22, fontFamily: "Sora, Inter, sans-serif" }}>{tx("Demande envoyée", "Request sent")}</b>
          <span style={{ fontSize: 15, lineHeight: 1.5 }}>{tx(`Le manager de ${name} va l'examiner. Tu seras prévenu dès qu'il répond.`, `${name}'s manager will review it. You'll be notified as soon as they reply.`)}</span>
        </div>
        <div className="ka-stack">
          <Link to="/reservations" className="ka-btn block">{tx("Voir mes réservations", "See my bookings")}</Link>
          <Link to="/home" className="ka-btn ghost block">{tx("Retour à l'accueil", "Back to home")}</Link>
        </div>
      </Screen>
    )
  }

  const titles = [
    [tx("Votre projet", "Your project"), tx("Le manager du talent le lira en premier.", "The talent's manager reads this first.")],
    [tx("Décrivez le besoin", "Describe the need"), tx("Plus c'est précis, plus la réponse est rapide.", "The more precise, the faster the reply.")],
    [tx("Quand et où ?", "When and where?"), tx("Une date unique ou une période.", "A single date or a period.")],
    [tx("Budget et envoi", "Budget and send"), tx("Vérifie avant d'envoyer.", "Check before sending.")],
  ]

  return (
    <Screen>
      <TopBar close onBack={() => navigate(-1)} title={<span className="ka-sub" style={{ textAlign: "center", display: "block", marginRight: 34 }}>{tx(`Étape ${step} sur 4`, `Step ${step} of 4`)}</span>} />
      <Steps count={4} current={step} />
      <div className="ka-card ka-row" style={{ marginTop: 18, padding: "10px 12px" }}>
        <Avatar src={talent?.avatar_url} name={name} size={36} ring />
        <span style={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <span className="ka-small">{tx("Décrire votre projet", "Describe your project")}</span>
          <span style={{ fontWeight: 600, fontSize: 14 }}>{tx("Pour", "For")} {name}</span>
        </span>
      </div>
      <h1 className="ka-h1" style={{ fontSize: 24, marginTop: 22 }}>{titles[step - 1][0]}</h1>
      <p className="ka-sub" style={{ margin: "6px 0 18px" }}>{titles[step - 1][1]}</p>

      <div className="ka-stack">
        {step === 1 && (
          <>
            <Field id="title" label={tx("Titre du projet *", "Project title *")}>
              <input id="title" className="ka-input" value={form.title} onChange={set("title")} maxLength={160} placeholder={tx("Ex. Campagne publicitaire Coca-Cola", "E.g. Coca-Cola ad campaign")} />
            </Field>
            <div className="ka-field">
              <span className="ka-label">{tx("Type de projet", "Project type")}</span>
              <div className="ka-chips" role="radiogroup" aria-label={tx("Type de projet", "Project type")}>
                {TYPES.map(([value, fr, en]) => (
                  <button key={value} type="button" role="radio" aria-checked={form.projectType === value} className={`ka-chip${form.projectType === value ? " on" : ""}`} onClick={() => setForm((f) => ({ ...f, projectType: f.projectType === value ? "" : value }))}>{tx(fr, en)}</button>
                ))}
              </div>
            </div>
          </>
        )}
        {step === 2 && (
          <>
            <Field id="desc" label={tx("Description *", "Description *")}>
              <textarea id="desc" className="ka-textarea" value={form.description} onChange={set("description")} maxLength={5000} placeholder={tx("Décrivez ce que vous souhaitez réaliser avec ce talent…", "Describe what you'd like to do with this talent…")} />
            </Field>
            <Field id="infos" label={tx("Informations complémentaires", "Additional information")}>
              <textarea id="infos" className="ka-textarea" style={{ minHeight: 96 }} value={form.additionalInfo} onChange={set("additionalInfo")} placeholder={tx("Contraintes, livrables, horaires, références, etc.", "Constraints, deliverables, schedule, references, etc.")} />
            </Field>
          </>
        )}
        {step === 3 && (
          <>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0,1fr))", gap: 10 }}>
              <Field id="start" label={tx("Date / début", "Date / start")}><input id="start" type="date" min={today()} className="ka-input" value={form.projectDateStart} onChange={set("projectDateStart")} /></Field>
              <Field id="end" label={tx("Fin de période", "End date")}><input id="end" type="date" min={form.projectDateStart || today()} className="ka-input" value={form.projectDateEnd} onChange={set("projectDateEnd")} /></Field>
            </div>
            <Field id="loc" label={tx("Lieu", "Location")}>
              <input id="loc" className="ka-input" value={form.location} onChange={set("location")} placeholder={tx("Ex. Ouagadougou, Burkina Faso", "E.g. Ouagadougou, Burkina Faso")} />
            </Field>
          </>
        )}
        {step === 4 && (
          <>
            <Field id="budget" label={tx("Budget proposé (facultatif)", "Proposed budget (optional)")}>
              <div className="ka-suffix">
                <input id="budget" className="ka-input" inputMode="numeric" value={form.budget} onChange={(e) => setForm((f) => ({ ...f, budget: e.target.value.replace(/\D/g, "") }))} placeholder="0" />
                <span>FCFA</span>
              </div>
            </Field>
            <div className="ka-card ka-stack" style={{ gap: 10 }}>
              <div className="ka-sumrow"><span>{tx("Projet", "Project")}</span><span>{form.title || "—"}</span></div>
              <div className="ka-sumrow"><span>{tx("Type", "Type")}</span><span>{typeLabel ? tx(typeLabel[1], typeLabel[2]) : "—"}</span></div>
              <div className="ka-sumrow"><span>{tx("Dates", "Dates")}</span><span>{form.projectDateStart ? `${formatDay(form.projectDateStart, language)}${form.projectDateEnd ? ` → ${formatDay(form.projectDateEnd, language)}` : ""}` : "—"}</span></div>
              <div className="ka-sumrow"><span>{tx("Lieu", "Location")}</span><span>{form.location || "—"}</span></div>
              <div className="ka-sumrow"><span>{tx("Budget", "Budget")}</span><span>{form.budget ? formatMoney(form.budget, "XOF", language) : tx("Non précisé", "Not given")}</span></div>
            </div>
            <p className="ka-note">{tx("La demande contient directement le contexte du projet. Le manager pourra l'examiner, vous répondre, accepter ou refuser la collaboration.", "The request carries the project context. The manager can review it, reply, accept or decline the collaboration.")}</p>
          </>
        )}
        {error && <p className="ka-error" role="alert">{error}</p>}
      </div>

      <div className="ka-actions ka-push" style={{ paddingTop: 20 }}>
        <button type="button" className="ka-btn ghost" onClick={back}>{step > 1 ? tx("Retour", "Back") : tx("Annuler", "Cancel")}</button>
        <button type="button" className="ka-btn main" onClick={next} disabled={sending}>
          {step < 4 ? tx("Continuer", "Continue") : sending ? tx("Envoi…", "Sending…") : tx("Envoyer la demande", "Send request")}
        </button>
      </div>
    </Screen>
  )
}
