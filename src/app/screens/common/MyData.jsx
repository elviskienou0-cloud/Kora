import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import { toast } from "sonner"
import { Download, ShieldCheck, Trash2 } from "lucide-react"

import { useAuth } from "@/lib/AuthContext"
import { supabase } from "@/lib/supabase"
import { useTx } from "../../tx"
import { ErrorBlock, Screen, Sheet, Skeletons, TopBar } from "../../ui"

const LABELS = {
  profile: ["Profil", "Profile"], user_consents: ["Consentements", "Consents"], auth_account: ["Compte de connexion", "Sign-in account"],
  auth_identities: ["Identités de connexion", "Sign-in identities"], storage_objects: ["Fichiers", "Files"], activity_logs: ["Historique d'activité", "Activity history"],
  conversation_participants: ["Conversations", "Conversations"], messages: ["Messages", "Messages"], requests: ["Demandes", "Requests"],
  projects: ["Projets", "Projects"], favorites: ["Favoris", "Favourites"], reviews: ["Avis", "Reviews"], reports: ["Signalements", "Reports"],
  notifications: ["Notifications", "Notifications"], payments: ["Paiements", "Payments"], subscriptions: ["Abonnements", "Subscriptions"],
  talent_profiles: ["Talents", "Talents"], manager_talent_invitations: ["Invitations de talents", "Talent invitations"],
}

function label(key, tx) {
  const l = LABELS[key]
  if (l) return tx(l[0], l[1])
  return key.replace(/__([a-z_]+)$/i, " ($1)").replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase())
}

function countOf(value) {
  if (Array.isArray(value)) return value.length
  if (value && typeof value === "object") return 1
  return value == null ? 0 : 1
}

export default function MyData() {
  const { tx } = useTx()
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  const [confirm, setConfirm] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const query = useQuery({
    queryKey: ["app", "my-data", user?.authId],
    enabled: Boolean(user?.authId),
    queryFn: async () => {
      const { data, error } = await supabase.rpc("export_my_data")
      if (error) throw error
      return data || {}
    },
  })
  const sections = Object.entries(query.data || {}).filter(([k]) => k !== "exported_at")

  const download = async () => {
    const payload = { ...query.data, exported_at: query.data?.exported_at || new Date().toISOString() }
    const text = JSON.stringify(payload, null, 2)
    const file = new File([text], "kora-mes-donnees.json", { type: "application/json" })
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: "KORA" })
        return
      }
    } catch (err) {
      if (err?.name === "AbortError") return
    }
    const url = URL.createObjectURL(file)
    const a = document.createElement("a")
    a.href = url
    a.download = file.name
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
  }

  const remove = async () => {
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

  return (
    <Screen>
      <TopBar title={tx("Mes données", "My data")} />
      <div className="ka-stack">
        <div className="ka-card gold ka-row" style={{ alignItems: "flex-start" }}>
          <ShieldCheck size={22} className="ka-ic-gold" style={{ flexShrink: 0 }} />
          <p className="ka-sub" style={{ color: "var(--ka-soft)" }}>{tx("Voici ce que KORA conserve sur ton compte. Tu peux tout télécharger ou supprimer ton compte.", "Here's what KORA keeps about your account. You can download it all or delete your account.")}</p>
        </div>
        {query.isLoading ? <Skeletons count={4} height={48} />
          : query.isError ? <ErrorBlock error={query.error} onRetry={() => query.refetch()} />
          : (
            <div className="ka-list">
              {sections.map(([key, value]) => (
                <div key={key} className="ka-between" style={{ padding: "13px 14px" }}>
                  <span style={{ fontSize: 15 }}>{label(key, tx)}</span>
                  <span className="ka-small">{tx(`${countOf(value)} élément${countOf(value) > 1 ? "s" : ""}`, `${countOf(value)} item${countOf(value) > 1 ? "s" : ""}`)}</span>
                </div>
              ))}
            </div>
          )}
        <button type="button" className="ka-btn block" onClick={download} disabled={!query.data}><Download size={18} />{tx("Télécharger mes données", "Download my data")}</button>
        <button type="button" className="ka-btn danger block" onClick={() => setConfirm(true)}><Trash2 size={18} />{tx("Supprimer mon compte", "Delete my account")}</button>
      </div>
      <Sheet open={confirm} onClose={() => !deleting && setConfirm(false)} title={tx("Supprimer ton compte ?", "Delete your account?")}>
        <p className="ka-sub" style={{ marginBottom: 16 }}>{tx("C'est définitif. Tes données et médias seront supprimés, sauf ce que la loi oblige à conserver ou anonymiser.", "This is permanent. Your data and media will be deleted, except what the law requires us to keep or anonymise.")}</p>
        <div className="ka-actions">
          <button type="button" className="ka-btn ghost" onClick={() => setConfirm(false)} disabled={deleting}>{tx("Annuler", "Cancel")}</button>
          <button type="button" className="ka-btn main" style={{ background: "var(--ka-red)", color: "#fff" }} onClick={remove} disabled={deleting}>{deleting ? "…" : tx("Supprimer", "Delete")}</button>
        </div>
      </Sheet>
    </Screen>
  )
}
