import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { toast } from "sonner"
import { Flag, Star } from "lucide-react"

import { useAuth } from "@/lib/AuthContext"
import { supabase } from "@/lib/supabase"
import { formatDay, useTx } from "../../tx"
import { Avatar, Empty, Field, Sheet, Skeletons } from "../../ui"

function Stars({ value, size = 14 }) {
  return (
    <span className="ka-row ka-ic-gold" style={{ gap: 2 }} aria-label={`${value} / 5`}>
      {[1, 2, 3, 4, 5].map((n) => <Star key={n} size={size} fill={n <= value ? "currentColor" : "none"} />)}
    </span>
  )
}

/** Onglet Avis de la fiche talent : liste + avis du client s'il en a le droit. */
export function TalentReviewsTab({ talentId }) {
  const { tx, language } = useTx()
  const { user } = useAuth()
  const isClient = user?.role === "client"
  const [open, setOpen] = useState(false)
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState("")
  const [saving, setSaving] = useState(false)
  const reviews = useQuery({
    queryKey: ["app", "reviews", talentId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("reviews")
        .select("id, author_name, rating, comment, created_at")
        .eq("talent_id", talentId)
        .in("source", ["project_review", "talent_review"])
        .eq("is_visible", true)
        .order("created_at", { ascending: false })
        .limit(30)
      if (error) throw error
      return data || []
    },
  })
  const eligibility = useQuery({
    queryKey: ["app", "can-review", talentId, user?.authId],
    enabled: isClient,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("can_review_talent", { p_talent_id: talentId })
      if (error) return null
      return data || null
    },
  })
  const rows = reviews.data || []
  const avg = rows.length ? rows.reduce((s, r) => s + Number(r.rating || 0), 0) / rows.length : 0
  const canReview = eligibility.data === "ok"

  const submit = async () => {
    if (!rating || !comment.trim()) { toast.error(tx("Choisis une note et écris un commentaire.", "Pick a rating and write a comment.")); return }
    setSaving(true)
    try {
      const { error } = await supabase.rpc("create_talent_review", { p_talent_id: talentId, p_rating: rating, p_comment: comment.trim() })
      if (error) throw error
      toast.success(tx("Merci, ton avis est publié", "Thanks, your review is posted"))
      setOpen(false); setRating(0); setComment("")
      reviews.refetch(); eligibility.refetch()
    } catch (err) {
      toast.error(err?.message || tx("Envoi impossible", "Could not send"))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="ka-stack">
      {rows.length > 0 && (
        <div className="ka-row">
          <b style={{ fontFamily: "Sora, Inter, sans-serif", fontSize: 28 }}>{avg.toFixed(1).replace(".", ",")}</b>
          <span style={{ display: "flex", flexDirection: "column", gap: 2 }}><Stars value={Math.round(avg)} /><span className="ka-small">{tx(`${rows.length} avis`, `${rows.length} review${rows.length > 1 ? "s" : ""}`)}</span></span>
        </div>
      )}
      {isClient && canReview && <button type="button" className="ka-btn sm block" onClick={() => setOpen(true)}><Star size={16} />{tx("Laisser un avis", "Leave a review")}</button>}
      {isClient && eligibility.data && !canReview && eligibility.data !== "already_reviewed" && (
        <p className="ka-small" style={{ textAlign: "center" }}>{tx("Tu pourras laisser un avis après une prestation terminée avec ce talent.", "You can leave a review after a completed booking with this talent.")}</p>
      )}
      {reviews.isLoading ? <Skeletons count={2} height={80} />
        : rows.length === 0 ? <Empty icon={Star} title={tx("Pas encore d'avis", "No reviews yet")} />
        : rows.map((r) => (
          <div key={r.id} className="ka-card" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div className="ka-row">
              <Avatar name={r.author_name || "K"} size={32} />
              <span className="ka-grow" style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                <span style={{ fontWeight: 600, fontSize: 14 }}>{r.author_name || tx("Client KORA", "KORA client")}</span>
                <span className="ka-small">{formatDay(r.created_at, language)}</span>
              </span>
              <Stars value={Number(r.rating || 0)} size={12} />
            </div>
            {r.comment && <p className="ka-sub" style={{ color: "var(--ka-soft)", whiteSpace: "pre-wrap" }}>{r.comment}</p>}
          </div>
        ))}
      <Sheet open={open} onClose={() => !saving && setOpen(false)} title={tx("Ton avis", "Your review")}>
        <div className="ka-stack">
          <div className="ka-row" style={{ justifyContent: "center", gap: 10 }} role="radiogroup" aria-label={tx("Note", "Rating")}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} / 5`} onClick={() => setRating(n)} style={{ background: "none", border: 0, padding: 4 }}>
                <Star size={34} className="ka-ic-gold" fill={n <= rating ? "currentColor" : "none"} />
              </button>
            ))}
          </div>
          <Field id="rv" label={tx("Commentaire", "Comment")}><textarea id="rv" className="ka-textarea" maxLength={2000} value={comment} onChange={(e) => setComment(e.target.value)} /></Field>
          <button type="button" className="ka-btn block" onClick={submit} disabled={saving}>{saving ? tx("Envoi…", "Sending…") : tx("Publier", "Post")}</button>
        </div>
      </Sheet>
    </div>
  )
}

const REASONS = [
  ["Profil faux ou trompeur", "Fake or misleading profile"], ["Photos ou contenus volés", "Stolen photos or content"],
  ["Arnaque ou demande de paiement suspecte", "Scam or suspicious payment request"], ["Contenu inapproprié ou offensant", "Inappropriate or offensive content"],
  ["Harcèlement ou comportement abusif", "Harassment or abusive behaviour"], ["Autre", "Other"],
]

/** Bouton + feuille de signalement (mêmes règles que le site). */
export function ReportTalent({ talentId, onDone }) {
  const { tx, language } = useTx()
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState("")
  const [details, setDetails] = useState("")
  const [sending, setSending] = useState(false)
  const already = useQuery({
    queryKey: ["app", "reported", talentId, user?.authId],
    enabled: Boolean(user?.authId),
    queryFn: async () => {
      const { data } = await supabase.from("reports").select("id").eq("reporter_id", user.authId).eq("target_type", "talent").eq("target_id", talentId).in("status", ["open", "reviewing"]).limit(1)
      return Boolean(data?.length)
    },
  })
  const other = reason === REASONS[REASONS.length - 1][language === "en" ? 1 : 0]

  const submit = async () => {
    if (!reason) { toast.error(tx("Choisis un motif.", "Choose a reason.")); return }
    if (other && details.trim().length < 10) { toast.error(tx("Décris le problème en quelques mots.", "Describe the problem in a few words.")); return }
    setSending(true)
    const { error } = await supabase.from("reports").insert({ reporter_id: user.authId, target_type: "talent", target_id: talentId, reason, description: details.trim() || null })
    setSending(false)
    if (error) { toast.error(error.message || tx("Envoi impossible", "Could not send")); return }
    toast.success(tx("Merci. L'équipe KORA va examiner ce signalement.", "Thanks. The KORA team will review this report."))
    setOpen(false); setReason(""); setDetails("")
    already.refetch()
    onDone?.()
  }

  if (already.data) return <button type="button" className="ka-btn ghost block" disabled><Flag size={18} />{tx("Déjà signalé", "Already reported")}</button>
  return (
    <>
      <button type="button" className="ka-btn danger block" onClick={() => setOpen(true)}><Flag size={18} />{tx("Signaler ce profil", "Report this profile")}</button>
      <Sheet open={open} onClose={() => !sending && setOpen(false)} title={tx("Signaler ce profil", "Report this profile")}>
        <div className="ka-stack">
          <div className="ka-chips">
            {REASONS.map(([fr, en]) => { const v = tx(fr, en); return <button key={fr} type="button" className={`ka-chip${reason === v ? " on" : ""}`} style={{ height: "auto", minHeight: 38, whiteSpace: "normal", padding: "8px 14px", textAlign: "left" }} onClick={() => setReason(v)}>{v}</button> })}
          </div>
          <Field id="rd" label={other ? tx("Explique le problème *", "Explain the problem *") : tx("Détails (facultatif)", "Details (optional)")}><textarea id="rd" className="ka-textarea" style={{ minHeight: 90 }} value={details} onChange={(e) => setDetails(e.target.value)} /></Field>
          <button type="button" className="ka-btn block" onClick={submit} disabled={sending}>{sending ? tx("Envoi…", "Sending…") : tx("Envoyer le signalement", "Send report")}</button>
        </div>
      </Sheet>
    </>
  )
}
