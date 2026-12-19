import { useEffect, useMemo, useRef, useState } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import { useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { Camera, CheckCircle2, Plus, Trash2, X } from "lucide-react"

import { useAuth } from "@/lib/AuthContext"
import { validatePortfolioFile } from "@/lib/talentPortfolio"
import { useTx } from "../../tx"
import { Empty, Field, Loading, Screen, Steps, Switch, TopBar } from "../../ui"
import { useCategories, useMySubscription, useMyTalents } from "../../lib/data"
import { DEFAULT_SKILLS, loadTalentForEdit, saveManagerTalent, subscriptionState } from "../../lib/managerTalents"
import { PLAY_STORE_BUILD } from "@/lib/platform"

const EMPTY = {
  displayName: "", title: "", category: "", location: "", bio: "", skills: [], available: true,
  dailyRate: "", showDailyRate: false, portfolioLinks: [{ title: "", url: "" }],
}

function usePreview(file, fallback) {
  const [url, setUrl] = useState(fallback || "")
  useEffect(() => {
    if (!file) { setUrl(fallback || ""); return undefined }
    const u = URL.createObjectURL(file)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [file, fallback])
  return url
}

export default function TalentWizard() {
  const { id } = useParams()
  const editingId = id || null
  const { tx } = useTx()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { user } = useAuth()
  const managerId = user?.authId
  const { data: categories = [] } = useCategories()
  const subscription = useMySubscription()
  const talents = useMyTalents(managerId)
  const [editing, setEditing] = useState(null)
  const [loadingEdit, setLoadingEdit] = useState(Boolean(editingId))
  const [step, setStep] = useState(1)
  const [form, setForm] = useState(EMPTY)
  const [avatarFile, setAvatarFile] = useState(null)
  const [coverFile, setCoverFile] = useState(null)
  const [files, setFiles] = useState([])
  const [newSkill, setNewSkill] = useState("")
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [savedId, setSavedId] = useState(null)
  const avatarRef = useRef(null)
  const coverRef = useRef(null)
  const filesRef = useRef(null)
  const avatarUrl = usePreview(avatarFile, editing?.avatarUrl)
  const coverUrl = usePreview(coverFile, editing?.coverUrl)
  const filePreviews = useMemo(() => files.map((f) => ({ file: f, url: URL.createObjectURL(f) })), [files])
  useEffect(() => () => filePreviews.forEach((p) => URL.revokeObjectURL(p.url)), [filePreviews])

  useEffect(() => {
    if (!editingId || !managerId) return
    let alive = true
    loadTalentForEdit(editingId, managerId)
      .then((data) => {
        if (!alive) return
        setEditing(data)
        setForm({ ...EMPTY, ...data, portfolioLinks: data.portfolioLinks.length ? data.portfolioLinks : [{ title: "", url: "" }] })
      })
      .catch((err) => { toast.error(err?.message || tx("Talent introuvable", "Talent not found")); navigate("/manager/talents", { replace: true }) })
      .finally(() => alive && setLoadingEdit(false))
    return () => { alive = false }
  }, [editingId, managerId])

  useEffect(() => { window.scrollTo(0, 0) }, [step])

  const sub = subscriptionState(subscription.data, (talents.data || []).length)
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))
  const skillChoices = [...new Set([...DEFAULT_SKILLS, ...form.skills])]

  if (loadingEdit || subscription.isLoading || talents.isLoading) return <Loading />

  if (!editingId && !sub.canCreate) {
    return (
      <Screen>
        <TopBar close />
        <Empty title={sub.expired ? tx("Abonnement expiré", "Subscription expired") : tx("Limite de talents atteinte", "Talent limit reached")}
          text={PLAY_STORE_BUILD
            ? (sub.expired ? tx("Ton abonnement a expiré.", "Your subscription has expired.") : tx(`Ta formule permet ${sub.limit} talent${sub.limit > 1 ? "s" : ""}.`, `Your plan allows ${sub.limit} talent${sub.limit > 1 ? "s" : ""}.`))
            : (sub.expired ? tx("Renouvelle ton abonnement pour ajouter des talents.", "Renew your subscription to add talents.") : tx(`Ta formule permet ${sub.limit} talent${sub.limit > 1 ? "s" : ""}. Passe à une formule supérieure pour en ajouter.`, `Your plan allows ${sub.limit} talent${sub.limit > 1 ? "s" : ""}. Upgrade to add more.`))}
          action={PLAY_STORE_BUILD ? null : <Link to="/manager/subscription" className="ka-btn sm">{tx("Voir les formules", "See plans")}</Link>} />
      </Screen>
    )
  }

  if (savedId) {
    return (
      <Screen>
        <div className="ka-empty" style={{ flex: 1, justifyContent: "center" }}>
          <CheckCircle2 size={52} />
          <b style={{ fontSize: 22 }}>{editing ? tx("Talent modifié", "Talent updated") : tx("Talent créé", "Talent created")}</b>
          <span style={{ fontSize: 15, lineHeight: 1.5 }}>{editing ? tx("Les changements sont enregistrés.", "Changes saved.") : tx("Publie-le depuis « Mes talents » pour qu'il apparaisse aux clients.", "Publish it from “My talents” so clients can see it.")}</span>
        </div>
        <div className="ka-stack">
          <Link to="/manager/talents" className="ka-btn block">{tx("Mes talents", "My talents")}</Link>
          <Link to={`/talent/${savedId}`} className="ka-btn ghost block">{tx("Voir le profil", "View profile")}</Link>
        </div>
      </Screen>
    )
  }

  const pickImage = (setter) => (e) => {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file) return
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) { toast.error(tx("Format accepté : JPG, PNG ou WebP.", "Accepted: JPG, PNG or WebP.")); return }
    if (file.size > 5 * 1024 * 1024) { toast.error(tx("L'image ne doit pas dépasser 5 Mo.", "Image must be under 5 MB.")); return }
    setter(file)
  }

  const pickFiles = (e) => {
    const list = Array.from(e.target.files || [])
    e.target.value = ""
    const ok = []
    for (const f of list) {
      const problem = validatePortfolioFile(f)
      if (problem) toast.error(`${f.name} : ${problem}`)
      else ok.push(f)
    }
    setFiles((prev) => [...prev, ...ok].slice(0, 20))
  }

  const toggleSkill = (name) => setForm((f) => ({ ...f, skills: f.skills.includes(name) ? f.skills.filter((s) => s !== name) : [...f.skills, name] }))
  const addSkill = () => {
    const clean = newSkill.trim()
    if (!clean) return
    if (!form.skills.includes(clean)) setForm((f) => ({ ...f, skills: [...f.skills, clean] }))
    setNewSkill("")
  }
  const setLink = (i, key, value) => setForm((f) => ({ ...f, portfolioLinks: f.portfolioLinks.map((l, j) => (j === i ? { ...l, [key]: value } : l)) }))

  const validate = () => {
    const e = {}
    if (step === 1) {
      if (!form.displayName.trim()) e.displayName = tx("Indique le nom de l'artiste.", "Enter the artist's name.")
      if (!form.category) e.category = tx("Choisis une catégorie.", "Pick a category.")
      if (!form.location.trim()) e.location = tx("Indique la ville.", "Enter the city.")
    }
    if (step === 2) {
      if (!form.skills.length) e.skills = tx("Ajoute au moins une compétence.", "Add at least one skill.")
      if (form.bio.trim().length < 30) e.bio = tx("La bio doit faire au moins 30 caractères.", "The bio needs at least 30 characters.")
      if (form.dailyRate !== "" && !(Number(form.dailyRate) >= 0)) e.dailyRate = tx("Montant invalide.", "Invalid amount.")
    }
    if (step === 3) {
      for (const l of form.portfolioLinks) {
        if (!l.url.trim()) continue
        try { new URL(l.url.trim()) } catch { e.links = tx(`Lien invalide : ${l.url}`, `Invalid link: ${l.url}`); break }
      }
    }
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const next = async () => {
    if (!validate()) return
    if (step < 3) { setStep(step + 1); return }
    setSaving(true)
    try {
      const talentId = await saveManagerTalent({
        managerId,
        editing,
        form: {
          ...form,
          displayName: form.displayName.trim(),
          location: form.location.trim(),
          bio: form.bio.trim(),
          avatarFile, coverFile, portfolioFiles: files,
          portfolioLinks: form.portfolioLinks.map((l) => ({ title: l.title.trim(), url: l.url.trim() })).filter((l) => l.url),
        },
      })
      queryClient.invalidateQueries({ queryKey: ["app", "my-talents"] })
      queryClient.invalidateQueries({ queryKey: ["app", "talent", talentId] })
      queryClient.invalidateQueries({ queryKey: ["talents"] })
      setSavedId(talentId)
    } catch (err) {
      toast.error(err?.message || tx("Enregistrement impossible", "Could not save"))
    } finally {
      setSaving(false)
    }
  }

  const titles = [
    [tx("Identité", "Identity"), tx("Ce que les clients voient en premier.", "What clients see first.")],
    [tx("Profil et cachet", "Profile and fee"), tx("La bio doit faire au moins 30 caractères.", "The bio needs at least 30 characters.")],
    [tx("Portfolio", "Portfolio"), tx("Photos, vidéos et liens vers son travail.", "Photos, videos and links to their work.")],
  ]

  return (
    <Screen>
      <TopBar close onBack={() => navigate("/manager/talents")} title={<span className="ka-sub" style={{ display: "block", textAlign: "center" }}>{editing ? tx("Modifier", "Edit") : tx("Nouveau talent", "New talent")} · {tx(`${step} sur 3`, `${step} of 3`)}</span>} right={<span style={{ width: 34 }} />} />
      <Steps count={3} current={step} />
      <h1 className="ka-h1" style={{ fontSize: 24, marginTop: 20 }}>{titles[step - 1][0]}</h1>
      <p className="ka-sub" style={{ margin: "4px 0 16px" }}>{titles[step - 1][1]}</p>

      {step === 1 && (
        <div className="ka-stack">
          <div style={{ position: "relative", marginBottom: 44 }}>
            <button type="button" onClick={() => coverRef.current?.click()} style={{ width: "100%", height: 130, borderRadius: 18, border: 0, background: coverUrl ? `center/cover no-repeat url("${coverUrl}")` : "var(--ka-surface)", color: "var(--ka-gold)", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
              {!coverUrl && <><Camera size={20} />{tx("Photo de couverture", "Cover photo")}</>}
            </button>
            <button type="button" onClick={() => avatarRef.current?.click()} aria-label={tx("Photo de profil", "Profile photo")} style={{ position: "absolute", left: 16, bottom: -42, width: 86, height: 86, borderRadius: "50%", border: "3px solid var(--ka-bg)", background: avatarUrl ? `center/cover no-repeat url("${avatarUrl}")` : "var(--ka-surface-2)", color: "var(--ka-gold)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              {!avatarUrl && <Camera size={22} />}
            </button>
            <input ref={coverRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={pickImage(setCoverFile)} />
            <input ref={avatarRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={pickImage(setAvatarFile)} />
          </div>
          <Field id="name" label={tx("Nom affiché *", "Display name *")} error={errors.displayName}>
            <input id="name" className="ka-input" value={form.displayName} onChange={set("displayName")} placeholder={tx("Prénom et nom, ou nom de scène", "Name or stage name")} />
          </Field>
          <Field id="ttl" label={tx("Titre professionnel", "Professional title")}>
            <input id="ttl" className="ka-input" value={form.title} onChange={set("title")} placeholder={tx("Ex. Chanteuse afro-pop", "E.g. Afro-pop singer")} />
          </Field>
          <Field id="cat" label={tx("Catégorie *", "Category *")} error={errors.category}>
            <select id="cat" className="ka-select" value={form.category} onChange={set("category")}>
              <option value="">{tx("Choisir une catégorie", "Choose a category")}</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <Field id="loc" label={tx("Localisation *", "Location *")} error={errors.location} hint={tx("Ville, puis le pays après une virgule (Burkina Faso par défaut).", "City, then country after a comma (Burkina Faso by default).")}>
            <input id="loc" className="ka-input" value={form.location} onChange={set("location")} placeholder="Ouagadougou, Burkina Faso" />
          </Field>
        </div>
      )}

      {step === 2 && (
        <div className="ka-stack">
          <div className="ka-field">
            <span className="ka-label">{tx("Compétences *", "Skills *")}</span>
            <div className="ka-chips">
              {skillChoices.map((s) => <button key={s} type="button" aria-pressed={form.skills.includes(s)} className={`ka-chip${form.skills.includes(s) ? " on" : ""}`} onClick={() => toggleSkill(s)}>{s}</button>)}
            </div>
            <div className="ka-row" style={{ gap: 8 }}>
              <input className="ka-input" value={newSkill} onChange={(e) => setNewSkill(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addSkill() } }} placeholder={tx("Autre compétence", "Other skill")} aria-label={tx("Autre compétence", "Other skill")} />
              <button type="button" className="ka-icon-btn" style={{ width: 52, height: 52 }} onClick={addSkill} aria-label={tx("Ajouter la compétence", "Add skill")}><Plus size={20} /></button>
            </div>
            {errors.skills && <span className="ka-error">{errors.skills}</span>}
          </div>
          <Field id="bio" label={tx("Bio *", "Bio *")} error={errors.bio} hint={`${form.bio.length}/1500`}>
            <textarea id="bio" className="ka-textarea" maxLength={1500} value={form.bio} onChange={set("bio")} placeholder={tx("Parcours, style, références…", "Background, style, references…")} />
          </Field>
          <div className="ka-card ka-between">
            <span style={{ display: "flex", flexDirection: "column", gap: 2 }}>
              <span style={{ fontWeight: 600 }}>{tx("Disponible", "Available")}</span>
              <span className="ka-small">{tx("Les clients peuvent envoyer des demandes", "Clients can send requests")}</span>
            </span>
            <Switch checked={form.available} onChange={(v) => setForm((f) => ({ ...f, available: v }))} label={tx("Disponible", "Available")} />
          </div>
          <Field id="rate" label={tx("Cachet journalier", "Daily fee")} error={errors.dailyRate}>
            <div className="ka-suffix">
              <input id="rate" className="ka-input" inputMode="numeric" value={form.dailyRate} onChange={(e) => setForm((f) => ({ ...f, dailyRate: e.target.value.replace(/\D/g, "") }))} placeholder="0" />
              <span>FCFA</span>
            </div>
          </Field>
          <label className="ka-check"><input type="checkbox" checked={form.showDailyRate} onChange={(e) => setForm((f) => ({ ...f, showDailyRate: e.target.checked }))} />{tx("Afficher le cachet publiquement", "Show the fee publicly")}</label>
        </div>
      )}

      {step === 3 && (
        <div className="ka-stack">
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", gap: 6 }}>
            {filePreviews.map((p, i) => (
              <div key={p.url} style={{ position: "relative", aspectRatio: 1, borderRadius: 12, overflow: "hidden", background: "var(--ka-ph-2)" }}>
                {p.file.type.startsWith("video/") ? <video src={p.url} muted playsInline style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  : p.file.type.startsWith("image/") ? <img src={p.url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  : <span className="ka-small" style={{ padding: 8, display: "block" }}>{p.file.name}</span>}
                <button type="button" onClick={() => setFiles((prev) => prev.filter((_, j) => j !== i))} aria-label={tx("Retirer", "Remove")} style={{ position: "absolute", top: 4, right: 4, width: 28, height: 28, borderRadius: "50%", border: 0, background: "rgba(0,0,0,.7)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center" }}><X size={14} /></button>
              </div>
            ))}
            <button type="button" onClick={() => filesRef.current?.click()} aria-label={tx("Ajouter des photos ou vidéos", "Add photos or videos")} style={{ aspectRatio: 1, borderRadius: 12, border: 0, background: "var(--ka-surface)", color: "var(--ka-gold)", display: "flex", alignItems: "center", justifyContent: "center" }}><Plus size={24} /></button>
            <input ref={filesRef} type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif,image/avif,video/mp4,video/webm,video/quicktime,application/pdf" hidden onChange={pickFiles} />
          </div>
          <span className="ka-hint">{editing ? tx("Les nouveaux fichiers s'ajoutent au portfolio existant. 50 Mo maximum par fichier.", "New files are added to the existing portfolio. 50 MB max per file.") : tx("Images et vidéos, 50 Mo maximum par fichier.", "Images and videos, 50 MB max per file.")}</span>
          <div className="ka-field">
            <span className="ka-label">{tx("Liens (YouTube, Instagram, TikTok…)", "Links (YouTube, Instagram, TikTok…)")}</span>
            {form.portfolioLinks.map((l, i) => (
              <div key={i} className="ka-row" style={{ gap: 8 }}>
                <input className="ka-input" style={{ width: 110, flexShrink: 0 }} value={l.title} onChange={(e) => setLink(i, "title", e.target.value)} placeholder={tx("Titre", "Title")} aria-label={tx("Titre du lien", "Link title")} />
                <input className="ka-input" style={{ flex: 1, minWidth: 0 }} value={l.url} onChange={(e) => setLink(i, "url", e.target.value)} placeholder="https://" inputMode="url" aria-label={tx("Adresse du lien", "Link address")} />
                {form.portfolioLinks.length > 1 && <button type="button" className="ka-icon-btn bare" onClick={() => setForm((f) => ({ ...f, portfolioLinks: f.portfolioLinks.filter((_, j) => j !== i) }))} aria-label={tx("Retirer le lien", "Remove link")}><Trash2 size={18} /></button>}
              </div>
            ))}
            <button type="button" className="ka-link" style={{ alignSelf: "flex-start", padding: "6px 0" }} onClick={() => setForm((f) => ({ ...f, portfolioLinks: [...f.portfolioLinks, { title: "", url: "" }] }))}>+ {tx("Ajouter un lien", "Add a link")}</button>
            {errors.links && <span className="ka-error">{errors.links}</span>}
          </div>
        </div>
      )}

      <div className="ka-actions ka-push" style={{ paddingTop: 20 }}>
        <button type="button" className="ka-btn ghost" onClick={() => (step > 1 ? setStep(step - 1) : navigate("/manager/talents"))}>{step > 1 ? tx("Retour", "Back") : tx("Annuler", "Cancel")}</button>
        <button type="button" className="ka-btn main" onClick={next} disabled={saving}>
          {step < 3 ? tx("Continuer", "Continue") : saving ? tx("Enregistrement…", "Saving…") : editing ? tx("Enregistrer", "Save") : tx("Créer le talent", "Create talent")}
        </button>
      </div>
    </Screen>
  )
}
