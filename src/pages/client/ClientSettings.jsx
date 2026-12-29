import { countPasswordBreaches, PWNED_PASSWORD_MESSAGE } from "@/lib/pwnedPassword"
import { useEffect, useRef, useState } from "react"
import { Link } from "react-router-dom"
import { motion } from "framer-motion"
import { Bell, Globe, Lock, Palette, Save, User, Camera, Image as ImageIcon } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/lib/AuthContext"
import { useI18n } from "@/i18n/kora-i18n.jsx"
import { uploadProfileImage } from "@/lib/profileMedia"

const TABS = [
  ["profile", "settings.profileTab", User],
  ["preferences", "settings.preferencesTab", Palette],
  ["notifications", "settings.notificationsTab", Bell],
  ["security", "settings.securityTab", Lock],
]

export default function ClientSettings({ initialTab = "profile" }) {
  const { user } = useAuth()
  const { language, setLanguage, theme, setTheme, t } = useI18n()
  const authUserId = user?.authId || user?.id
  const [tab, setTab] = useState(initialTab)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [profile, setProfile] = useState({ name: "", phone: "", city: "", company: "", bio: "", avatar: "", cover_url: "" })
  const [uploadingImage, setUploadingImage] = useState(null)
  const [preferences, setPreferences] = useState({ email: true, push: true, marketing: false })
  const loadedPreferenceUserRef = useRef(null)
  const [passwords, setPasswords] = useState({ current: "", next: "", confirm: "" })

  useEffect(() => setTab(initialTab), [initialTab])

  useEffect(() => {
    let mounted = true
    async function load() {
      if (!authUserId) {
        setLoading(false)
        return
      }
      // Changer de langue ou de thème relance cet effet : ne pas recharger le
      // profil, sinon une saisie non enregistrée serait effacée.
      if (loadedPreferenceUserRef.current === authUserId) return
      try {
        const { data, error } = await supabase
          .from("profiles")
          .select("id, name, role, avatar, cover_url, phone, city, company, bio, preferences")
          .eq("id", authUserId)
          .maybeSingle()
        if (error) throw error
        if (!mounted) return
        const prefs = data?.preferences && typeof data.preferences === "object" ? data.preferences : {}
        const notif = prefs.notifications && typeof prefs.notifications === "object" ? prefs.notifications : {}
        setProfile({ name: data?.name || user?.name || "", phone: data?.phone || "", city: data?.city || "", company: data?.company || "", bio: data?.bio || "", avatar: data?.avatar || "", cover_url: data?.cover_url || "" })
        setPreferences({ email: notif.email !== false, push: notif.push !== false, marketing: notif.marketing === true })
        loadedPreferenceUserRef.current = authUserId
        if (prefs.language === "fr" || prefs.language === "en") setLanguage(prefs.language)
      } catch (error) {
        console.error("Erreur paramètres client :", error)
        toast.error(t("errors.loading"))
      } finally {
        if (mounted) setLoading(false)
      }
    }
    load()
    return () => { mounted = false }
  }, [authUserId, user?.name, setLanguage, setTheme, t])

  const uploadImage = async (file, kind) => {
    if (!authUserId || !file) return
    setUploadingImage(kind)
    try {
      const url = await uploadProfileImage(authUserId, file, kind)
      setProfile((p) => ({ ...p, ...(kind === "avatar" ? { avatar: url } : { cover_url: url }) }))
      toast.success(kind === "avatar" ? t("settings.success.avatar") : t("settings.success.cover"))
    } catch (error) { console.error(error); toast.error(t("errors.saving")) }
    finally { setUploadingImage(null) }
  }

  const saveProfile = async () => {
    if (!authUserId) return
    if (!profile.name.trim()) return toast.error(t("settings.errors.nameRequired"))
    setSaving(true)
    try {
      const { error } = await supabase.from("profiles").update({ name: profile.name.trim(), avatar: profile.avatar || null, cover_url: profile.cover_url || null, phone: profile.phone.trim() || null, city: profile.city.trim() || null, company: profile.company.trim() || null, bio: profile.bio.trim() || null }).eq("id", authUserId)
      if (error) throw error
      toast.success(t("settings.success.profile"))
    } catch (error) {
      console.error("Erreur profil client :", error)
      toast.error(t("settings.errors.save"))
    } finally { setSaving(false) }
  }

  const savePreferences = async () => {
    if (!authUserId) return
    setSaving(true)
    try {
      const { error } = await supabase.from("profiles").update({
        preferences: { language, theme, notifications: preferences },
      }).eq("id", authUserId)
      if (error) throw error
      const { error: consentError } = await supabase.rpc("set_my_marketing_consent", { p_enabled: Boolean(preferences.marketing) })
      if (consentError) throw consentError
      toast.success(t("settings.success.preferences"))
    } catch (error) {
      console.error("Erreur préférences client :", error)
      toast.error(t("settings.errors.save"))
    } finally { setSaving(false) }
  }

  const savePassword = async () => {
    const { current, next, confirm } = passwords
    if (!current || !next || !confirm) return toast.error(t("settings.errors.passwordFields"))
    if (next.length < 12) return toast.error(t("settings.errors.passwordLength"))
    if (next !== confirm) return toast.error(t("settings.errors.passwordMismatch"))
    if (!user?.email) return toast.error(t("settings.errors.emailMissing"))
    setSaving(true)
    try {
      if ((await countPasswordBreaches(next)) > 0) throw new Error(PWNED_PASSWORD_MESSAGE[language === "en" ? "en" : "fr"])
      const { error: verifyError } = await supabase.auth.signInWithPassword({ email: user.email, password: current })
      if (verifyError) throw new Error(t("settings.errors.oldPassword"))
      const { error } = await supabase.auth.updateUser({ password: next })
      if (error) throw error
      setPasswords({ current: "", next: "", confirm: "" })
      toast.success(t("settings.success.password"))
    } catch (error) {
      console.error("Erreur mot de passe client :", error)
      toast.error(error?.message || t("settings.errors.save"))
    } finally { setSaving(false) }
  }

  if (loading) return <div className="py-16 text-center text-sm text-muted-foreground">{t("common.loading")}</div>

  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-black tracking-tight">{t("settings.title")}</h1><p className="text-sm text-muted-foreground">{t("settings.subtitle")}</p></div><div className="mt-3"><Link to="/mes-donnees" className="text-sm font-semibold text-gold-dark hover:underline">{t("settings.manageData")}</Link></div>
      <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
        <Card className="h-fit border-border/60"><CardContent className="p-2"><nav className="space-y-1">
          {TABS.map(([id, labelKey, Icon]) => <button type="button" key={id} onClick={() => setTab(id)} className={cn("w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-bold", tab === id ? "bg-gold/10 text-gold-dark" : "text-muted-foreground hover:bg-accent hover:text-foreground")}><Icon className="h-4 w-4" />{t(labelKey)}</button>)}
        </nav></CardContent></Card>
        <div>
          {tab === "profile" && <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}><Card><CardHeader><CardTitle>{t("settings.profileTab")}</CardTitle><CardDescription>{t("settings.profileInfo.description")}</CardDescription></CardHeader><CardContent className="space-y-4">
            <div className="space-y-4 mb-6"><div className="relative h-32 rounded-2xl overflow-hidden border bg-muted">{profile.cover_url ? <img src={profile.cover_url} alt={t("manager.coverPhoto")} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center text-muted-foreground"><ImageIcon className="h-8 w-8" /></div>}<label className="absolute right-3 bottom-3 inline-flex items-center gap-2 rounded-lg bg-black/70 text-white px-3 py-2 text-xs font-bold cursor-pointer"><Camera className="h-4 w-4" />{uploadingImage === "cover" ? t("manager.uploading") : t("manager.changeCover")}<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" disabled={!!uploadingImage} onChange={(e) => { const f=e.target.files?.[0]; if(f) uploadImage(f,"cover"); e.target.value="" }} /></label></div><div className="flex items-center gap-4"><div className="relative h-20 w-20 shrink-0">{profile.avatar ? <img src={profile.avatar} alt={t("account.profile")} className="h-20 w-20 rounded-full object-cover border-4 border-background shadow" /> : <div className="h-20 w-20 rounded-full bg-gold/10 text-gold flex items-center justify-center text-xl font-black">{profile.name?.trim()?.charAt(0)?.toUpperCase() || "K"}</div>}<label className="absolute -right-1 -bottom-1 h-8 w-8 rounded-full bg-gold text-white flex items-center justify-center cursor-pointer border-2 border-background"><Camera className="h-4 w-4" /><input type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" disabled={!!uploadingImage} onChange={(e) => { const f=e.target.files?.[0]; if(f) uploadImage(f,"avatar"); e.target.value="" }} /></label></div><span className="text-sm text-muted-foreground">{uploadingImage ? t("manager.uploading") : t("settings.profileInfo.mediaHint")}</span></div></div><div className="grid gap-4 md:grid-cols-2"><div className="space-y-2 md:col-span-2"><Label>{t("account.name")}</Label><Input aria-label={t("account.name")} value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} /></div><div className="space-y-2"><Label>{t("common.phone")}</Label><Input aria-label={t("common.phone")} value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} /></div><div className="space-y-2"><Label>{t("talents.city")}</Label><Input aria-label={t("talents.city")} value={profile.city} onChange={(e) => setProfile({ ...profile, city: e.target.value })} /></div><div className="space-y-2 md:col-span-2"><Label>{t("common.company")}</Label><Input aria-label={t("common.company")} value={profile.company} onChange={(e) => setProfile({ ...profile, company: e.target.value })} /></div><div className="space-y-2 md:col-span-2"><Label>{t("talents.bio")}</Label><Textarea aria-label={t("talents.bio")} rows={5} value={profile.bio} onChange={(e) => setProfile({ ...profile, bio: e.target.value })} /></div></div>
            <Button onClick={saveProfile} disabled={saving} className="gap-2"><Save className="h-4 w-4" />{saving ? t("common.saving") : t("common.save")}</Button>
          </CardContent></Card></motion.div>}

          {tab === "preferences" && <Card><CardHeader><CardTitle>{t("settings.preferencesTab")}</CardTitle><CardDescription>{t("settings.appearance.description")}</CardDescription></CardHeader><CardContent className="space-y-6">
            <div><Label className="flex items-center gap-2"><Globe className="h-4 w-4" />{t("common.language")}</Label><div className="flex gap-2 mt-2"><Button type="button" variant={language === "fr" ? "default" : "outline"} onClick={() => setLanguage("fr")}>🇫🇷 Français</Button><Button type="button" variant={language === "en" ? "default" : "outline"} onClick={() => setLanguage("en")}>EN English</Button></div></div>
            <div><Label className="flex items-center gap-2"><Palette className="h-4 w-4" />{t("settings.appearance.theme")}</Label><div className="grid grid-cols-3 gap-3 mt-2">{[["light", t("settings.appearance.light")], ["dark", t("settings.appearance.dark")], ["auto", t("settings.appearance.auto")]].map(([value, label]) => <button type="button" key={value} onClick={() => setTheme(value)} className={cn("rounded-xl border p-3 text-sm font-bold", theme === value ? "border-gold bg-gold/10" : "border-border hover:border-gold/40")}>{label}</button>)}</div></div>
            <Button onClick={savePreferences} disabled={saving} className="gap-2"><Save className="h-4 w-4" />{saving ? t("common.saving") : t("common.save")}</Button>
          </CardContent></Card>}

          {tab === "notifications" && <Card><CardHeader><CardTitle>{t("settings.notifications.title")}</CardTitle><CardDescription>{t("settings.notifications.description")}</CardDescription></CardHeader><CardContent className="space-y-4">{[["email", t("settings.notifications.emailTitle")], ["push", t("settings.notifications.pushTitle")], ["marketing", t("settings.notifications.marketingTitle")]].map(([key, label]) => <label key={key} className="flex items-center justify-between rounded-xl border p-4"><span className="text-sm font-medium">{label}</span><input type="checkbox" checked={preferences[key]} onChange={(e) => setPreferences({ ...preferences, [key]: e.target.checked })} /></label>)}<Button onClick={savePreferences} disabled={saving} className="gap-2"><Save className="h-4 w-4" />{t("common.save")}</Button></CardContent></Card>}

          {tab === "security" && <Card><CardHeader><CardTitle>{t("settings.security.passwordTitle")}</CardTitle><CardDescription>{t("settings.security.passwordDescription")}</CardDescription></CardHeader><CardContent className="space-y-4"><div className="space-y-2"><Label>{t("settings.security.currentPassword")}</Label><Input aria-label={t("settings.security.currentPassword")} type="password" value={passwords.current} onChange={(e) => setPasswords({ ...passwords, current: e.target.value })} /></div><div className="space-y-2"><Label>{t("settings.security.newPassword")}</Label><Input aria-label={t("settings.security.newPassword")} type="password" value={passwords.next} onChange={(e) => setPasswords({ ...passwords, next: e.target.value })} /></div><div className="space-y-2"><Label>{t("settings.security.confirmPassword")}</Label><Input aria-label={t("settings.security.confirmPassword")} type="password" value={passwords.confirm} onChange={(e) => setPasswords({ ...passwords, confirm: e.target.value })} /></div><Button onClick={savePassword} disabled={saving}>{t("common.update")}</Button></CardContent></Card>}
        </div>
      </div>
    </div>
  )
}
