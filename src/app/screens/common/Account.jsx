import { useEffect, useRef, useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { Camera, Trash2 } from "lucide-react"
import { useNavigate } from "react-router-dom"

import { useAuth } from "@/lib/AuthContext"
import { supabase } from "@/lib/supabase"
import { uploadProfileImage } from "@/lib/profileMedia"
import { countPasswordBreaches, PWNED_PASSWORD_MESSAGE } from "@/lib/pwnedPassword"
import { useTx } from "../../tx"
import { Avatar, Field, Loading, Screen, Sheet, Switch, TopBar } from "../../ui"
import { PasswordInput } from "../entry/Login"
import { bundleLabel, checkForUpdate, liveUpdatesAvailable } from "../../lib/liveUpdate"

const EMPTY = { name: "", phone: "", city: "", company: "", bio: "", avatar: "", cover_url: "" }

export default function Account() {
  const { tx, language } = useTx()
  const queryClient = useQueryClient()
  const { user, refreshProfile, logout } = useAuth()
  const navigate = useNavigate()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const userId = user?.authId
  const isManager = user?.role === "manager"
  const [tab, setTab] = useState("profile")
  const [profile, setProfile] = useState(EMPTY)
  const [prefs, setPrefs] = useState({ email: true, push: true, marketing: false })
  const [pw, setPw] = useState({ current: "", next: "", confirm: "" })
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(null)
  const avatarRef = useRef(null)
  const coverRef = useRef(null)

  const query = useQuery({
    queryKey: ["app", "my-profile", userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, name, role, avatar, cover_url, phone, city, company, bio, preferences")
        .eq("id", userId)
        .maybeSingle()
      if (error) throw error
      return data
    },
  })

  useEffect(() => {
    const d = query.data
    if (!d) return
    setProfile({ name: d.name || "", phone: d.phone || "", city: d.city || "", company: d.company || "", bio: d.bio || "", avatar: d.avatar || "", cover_url: d.cover_url || "" })
    const n = d.preferences?.notifications || {}
    setPrefs({ email: n.email !== false, push: n.push !== false, marketing: n.marketing === true })
  }, [query.data])

  if (query.isLoading) return <Loading />

  const set = (key) => (e) => setProfile((p) => ({ ...p, [key]: e.target.value }))

  const upload = (kind) => async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file) return
    setUploading(kind)
    try {
      const url = await uploadProfileImage(userId, file, kind)
      setProfile((p) => ({ ...p, ...(kind === "avatar" ? { avatar: url } : { cover_url: url }) }))
      toast.success(tx("Image prête : pense à enregistrer.", "Image ready: remember to save."))
    } catch (err) {
      toast.error(err?.message || tx("Envoi de l'image impossible", "Could not upload the image"))
    } finally {
      setUploading(null)
    }
  }

  const saveProfile = async () => {
    if (!profile.name.trim()) { toast.error(tx("Le nom est obligatoire.", "Name is required.")); return }
    setSaving(true)
    try {
      const { error } = await supabase.from("profiles").update({
        name: profile.name.trim(), avatar: profile.avatar || null, cover_url: profile.cover_url || null,
        phone: profile.phone.trim() || null, city: profile.city.trim() || null,
        company: profile.company.trim() || null, bio: profile.bio.trim() || null,
      }).eq("id", userId)
      if (error) throw error
      await refreshProfile?.()
      queryClient.invalidateQueries({ queryKey: ["app", "my-profile"] })
      toast.success(tx("Profil enregistré", "Profile saved"))
    } catch (err) {
      toast.error(err?.message || tx("Enregistrement impossible", "Could not save"))
    } finally {
      setSaving(false)
    }
  }

  const savePrefs = async (next) => {
    setPrefs(next)
    try {
      const current = query.data?.preferences && typeof query.data.preferences === "object" ? query.data.preferences : {}
      const { error } = await supabase.from("profiles").update({ preferences: { ...current, language, notifications: next } }).eq("id", userId)
      if (error) throw error
      const { error: consentError } = await supabase.rpc("set_my_marketing_consent", { p_enabled: Boolean(next.marketing) })
      if (consentError) throw consentError
      queryClient.invalidateQueries({ queryKey: ["app", "my-profile"] })
    } catch (err) {
      toast.error(err?.message || tx("Enregistrement impossible", "Could not save"))
    }
  }

  const savePassword = async () => {
    if (!pw.current || !pw.next || !pw.confirm) { toast.error(tx("Remplis les trois champs.", "Fill in all three fields.")); return }
    if (pw.next.length < 12) { toast.error(tx("12 caractères minimum.", "At least 12 characters.")); return }
    if (pw.next !== pw.confirm) { toast.error(tx("Les deux mots de passe ne correspondent pas.", "Passwords don't match.")); return }
    setSaving(true)
    try {
      if ((await countPasswordBreaches(pw.next)) > 0) throw new Error(PWNED_PASSWORD_MESSAGE[language] || PWNED_PASSWORD_MESSAGE.fr)
      const { error: verifyError } = await supabase.auth.signInWithPassword({ email: user.email, password: pw.current })
      if (verifyError) throw new Error(tx("Mot de passe actuel incorrect.", "Current password is incorrect."))
      const { error } = await supabase.auth.updateUser({ password: pw.next })
      if (error) throw error
      setPw({ current: "", next: "", confirm: "" })
      toast.success(tx("Mot de passe modifié", "Password changed"))
    } catch (err) {
      toast.error(err?.message || tx("Modification impossible", "Could not change it"))
    } finally {
      setSaving(false)
    }
  }

  const deleteAccount = async () => {
    setDeleting(true)
    try {
      const { data, error } = await supabase.functions.invoke("delete-account", { body: {} })
      if (error) throw error
      if (!data?.ok) throw new Error(data?.error || tx("La suppression a échoué.", "Deletion failed."))
      await supabase.auth.signOut({ scope: "local" })
      await logout?.()
      navigate("/", { replace: true })
    } catch (err) {
      toast.error(err?.message || tx("Suppression impossible", "Could not delete the account"))
    } finally {
      setDeleting(false)
    }
  }

  const TABS = [["profile", tx("Profil", "Profile")], ["prefs", tx("Préférences", "Preferences")], ["security", tx("Sécurité", "Security")]]

  return (
    <Screen>
      <TopBar title={tx("Compte", "Account")} />
      <div className="ka-chips" role="tablist" style={{ marginBottom: 18 }}>
        {TABS.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} className={`ka-chip${tab === k ? " on" : ""}`} onClick={() => setTab(k)}>{l}</button>)}
      </div>

      {tab === "profile" && (
        <div className="ka-stack">
          {isManager && (
            <button type="button" onClick={() => coverRef.current?.click()} style={{ height: 120, borderRadius: 18, border: 0, background: profile.cover_url ? `center/cover no-repeat url("${profile.cover_url}")` : "var(--ka-surface)", color: "var(--ka-gold-text)", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
              {!profile.cover_url && <><Camera size={20} />{uploading === "cover" ? tx("Envoi…", "Uploading…") : tx("Photo de couverture", "Cover photo")}</>}
            </button>
          )}
          <div className="ka-row">
            <button type="button" onClick={() => avatarRef.current?.click()} aria-label={tx("Changer la photo", "Change photo")} style={{ background: "none", border: 0, padding: 0, position: "relative" }}>
              <Avatar src={profile.avatar} name={profile.name} size={72} square />
              <span style={{ position: "absolute", right: -4, bottom: -4, width: 28, height: 28, borderRadius: "50%", background: "var(--ka-gold)", color: "var(--ka-on-gold)", display: "flex", alignItems: "center", justifyContent: "center" }}><Camera size={14} /></span>
            </button>
            <span className="ka-sub">{uploading === "avatar" ? tx("Envoi de la photo…", "Uploading photo…") : tx("Touche la photo pour la changer.", "Tap the photo to change it.")}</span>
          </div>
          <input ref={avatarRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={upload("avatar")} />
          <input ref={coverRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={upload("cover")} />
          <Field id="name" label={isManager ? tx("Nom de l'agence ou du manager *", "Agency or manager name *") : tx("Nom *", "Name *")}><input id="name" className="ka-input" value={profile.name} onChange={set("name")} /></Field>
          <Field id="phone" label={tx("Téléphone", "Phone")}><input id="phone" className="ka-input" type="tel" inputMode="tel" value={profile.phone} onChange={set("phone")} /></Field>
          <Field id="city" label={tx("Ville", "City")}><input id="city" className="ka-input" value={profile.city} onChange={set("city")} /></Field>
          <Field id="company" label={tx("Entreprise", "Company")}><input id="company" className="ka-input" value={profile.company} onChange={set("company")} /></Field>
          <Field id="bio" label={tx("Présentation", "About")}><textarea id="bio" className="ka-textarea" style={{ minHeight: 96 }} value={profile.bio} onChange={set("bio")} /></Field>
          <Field id="email" label={tx("E-mail", "Email")} hint={tx("L'e-mail de connexion ne se modifie pas ici.", "Your sign-in email can't be changed here.")}><input id="email" className="ka-input" value={user?.email || ""} disabled /></Field>
          <button type="button" className="ka-btn block" onClick={saveProfile} disabled={saving || Boolean(uploading)}>{saving ? tx("Enregistrement…", "Saving…") : tx("Enregistrer", "Save")}</button>
        </div>
      )}

      {tab === "prefs" && (
        <div className="ka-list">
          {[["email", tx("Notifications par e-mail", "Email notifications"), tx("Demandes, réponses, abonnement", "Requests, replies, subscription")],
            ["push", tx("Alertes dans l'app", "In-app alerts"), tx("Nouveaux messages et demandes", "New messages and requests")],
            ["marketing", tx("Nouveautés KORA", "KORA news"), tx("Offres et annonces (facultatif)", "Offers and announcements (optional)")]].map(([key, label, sub]) => (
            <div key={key} className="ka-between" style={{ padding: "13px 14px" }}>
              <span style={{ display: "flex", flexDirection: "column", gap: 2 }}><span style={{ fontSize: 15 }}>{label}</span><span className="ka-small">{sub}</span></span>
              <Switch checked={prefs[key]} onChange={(v) => savePrefs({ ...prefs, [key]: v })} label={label} />
            </div>
          ))}
        </div>
      )}

      {tab === "security" && (
        <div className="ka-stack">
          <p className="ka-sub">{tx("Choisis un mot de passe d'au moins 12 caractères que tu n'utilises nulle part ailleurs.", "Pick a password of at least 12 characters that you don't use anywhere else.")}</p>
          <Field id="cur" label={tx("Mot de passe actuel", "Current password")}><PasswordInput id="cur" value={pw.current} onChange={(e) => setPw((p) => ({ ...p, current: e.target.value }))} autoComplete="current-password" /></Field>
          <Field id="new" label={tx("Nouveau mot de passe", "New password")}><PasswordInput id="new" value={pw.next} onChange={(e) => setPw((p) => ({ ...p, next: e.target.value }))} autoComplete="new-password" /></Field>
          <Field id="conf" label={tx("Confirmer", "Confirm")}><PasswordInput id="conf" value={pw.confirm} onChange={(e) => setPw((p) => ({ ...p, confirm: e.target.value }))} autoComplete="new-password" /></Field>
          <button type="button" className="ka-btn block" onClick={savePassword} disabled={saving}>{saving ? tx("Modification…", "Updating…") : tx("Changer le mot de passe", "Change password")}</button>
          <button type="button" className="ka-row ka-danger-link" onClick={() => setConfirmDelete(true)}>
            <Trash2 size={18} />{tx("Supprimer mon compte", "Delete my account")}
          </button>
        </div>
      )}
      <div className="ka-stack" style={{ marginTop: 28, alignItems: "center", gap: 8 }}>
        {bundleLabel(language) && <span className="ka-small">{tx("Version de l'app du", "App version from")} {bundleLabel(language)}</span>}
        {liveUpdatesAvailable() && (
          <button type="button" className="ka-btn sm ghost" onClick={() => checkForUpdate(tx, { force: true, manual: true })}>{tx("Rechercher une mise à jour", "Check for updates")}</button>
        )}
      </div>
      <Sheet open={confirmDelete} onClose={() => !deleting && setConfirmDelete(false)} title={tx("Supprimer ton compte ?", "Delete your account?")}>
        <p className="ka-sub" style={{ marginBottom: 16 }}>{tx("C'est définitif. Tes données et médias seront supprimés, sauf ce que la loi oblige à conserver ou anonymiser.", "This is permanent. Your data and media will be deleted, except what the law requires us to keep or anonymise.")}</p>
        <div className="ka-actions">
          <button type="button" className="ka-btn ghost" onClick={() => setConfirmDelete(false)} disabled={deleting}>{tx("Annuler", "Cancel")}</button>
          <button type="button" className="ka-btn main" style={{ background: "var(--ka-red)", color: "#fff" }} onClick={deleteAccount} disabled={deleting}>{deleting ? "…" : tx("Supprimer", "Delete")}</button>
        </div>
      </Sheet>
    </Screen>
  )
}
