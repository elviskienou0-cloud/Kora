import { useCallback, useEffect, useState } from "react"
import { History, KeyRound, Loader2, Lock, LockOpen, Plus, ShieldAlert, ShieldCheck, Smartphone, Trash2 } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/lib/AuthContext.jsx"
import { describeMfaError, readMfaState, readServerMfaStatus } from "@/lib/adminMfa"
import MfaEnroll from "@/components/admin/MfaEnroll.jsx"
import { EmptyBlock, ListGroup, ListRow, PageHead, SectionHead, StatusPill } from "@/components/kora/mobile.jsx"

function formatDate(value) {
  return value ? new Date(value).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—"
}

function deviceFromAgent(ua = "") {
  if (/android/i.test(ua)) return "Android"
  if (/iphone|ipad/i.test(ua)) return "iPhone / iPad"
  if (/windows/i.test(ua)) return "Windows"
  if (/mac os/i.test(ua)) return "Mac"
  if (/linux/i.test(ua)) return "Linux"
  return "Appareil inconnu"
}

export default function AdminSecurity() {
  const { user } = useAuth()
  const isSuperAdmin = String(user?.role || "").toLowerCase() === "superadmin"
  const [mfa, setMfa] = useState(null)
  const [server, setServer] = useState({ required: false, available: false })
  const [events, setEvents] = useState([])
  const [adding, setAdding] = useState(false)
  const [busy, setBusy] = useState("")

  const load = useCallback(async () => {
    try {
      const [state, status] = await Promise.all([readMfaState(), readServerMfaStatus()])
      setMfa(state)
      setServer(status)
    } catch (error) {
      toast.error(describeMfaError(error))
    }
    const { data, error } = await supabase
      .from("admin_login_events")
      .select("id, user_id, event, user_agent, ip, created_at, profiles ( name )")
      .order("created_at", { ascending: false })
      .limit(30)
    if (!error) setEvents(data || [])
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const removeFactor = async (factor) => {
    if (server.required && mfa.verifiedFactors.length <= 1) {
      toast.error("Le verrou est activé : gardez au moins un appareil, ou ajoutez-en un autre avant de supprimer celui-ci.")
      return
    }
    if (!window.confirm(`Retirer « ${factor.friendly_name || "cet appareil"} » ? Ses codes ne fonctionneront plus.`)) return
    setBusy(factor.id)
    const { error } = await supabase.auth.mfa.unenroll({ factorId: factor.id })
    setBusy("")
    if (error) {
      toast.error(describeMfaError(error))
      return
    }
    toast.success("Appareil retiré.")
    load()
  }

  const toggleLock = async (next) => {
    if (next && !window.confirm("Activer le verrou ? Tout administrateur sans code à 6 chiffres sera bloqué hors de l'administration jusqu'à ce qu'il l'active.")) return
    setBusy("lock")
    const { error } = await supabase.rpc("admin_set_mfa_required", { p_required: next })
    setBusy("")
    if (error) {
      toast.error(describeMfaError(error))
      return
    }
    toast.success(next ? "Verrou activé : le code est désormais exigé par la base." : "Verrou désactivé.")
    load()
  }

  if (!mfa) {
    return <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-gold" /></div>
  }

  const hasCode = mfa.verifiedFactors.length > 0
  const sessionValidated = mfa.currentLevel === "aal2"

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      <PageHead
        eyebrow="Administration"
        title="Sécurité du compte"
        subtitle="Code à 6 chiffres, appareils autorisés et historique des connexions admin."
      />

      <ListGroup>
        <ListRow
          leading={<span className="kx-row-icon">{hasCode ? <ShieldCheck className="h-5 w-5" /> : <ShieldAlert className="h-5 w-5" />}</span>}
          title="Code à 6 chiffres"
          subtitle={hasCode ? `${mfa.verifiedFactors.length} appareil(s) enregistré(s)` : "Pas encore activé"}
          trailing={<StatusPill status={hasCode ? "active" : "pending"}>{hasCode ? "Activé" : "À activer"}</StatusPill>}
        />
        <ListRow
          leading={<span className="kx-row-icon"><KeyRound className="h-5 w-5" /></span>}
          title="Cette session"
          subtitle={sessionValidated ? "Code validé" : "Code non validé"}
          trailing={<StatusPill status={sessionValidated ? "active" : "draft"}>{sessionValidated ? "Protégée" : "Mot de passe seul"}</StatusPill>}
        />
        <ListRow
          leading={<span className="kx-row-icon">{server.required ? <Lock className="h-5 w-5" /> : <LockOpen className="h-5 w-5" />}</span>}
          title="Verrou de la base"
          subtitle={!server.available
            ? "Pas encore installé sur la base de données"
            : server.required
              ? "Toute action admin exige le code"
              : "Désactivé : le mot de passe suffit encore côté serveur"}
          trailing={<StatusPill status={server.required ? "active" : "pending"}>{server.required ? "Activé" : "Désactivé"}</StatusPill>}
        />
      </ListGroup>

      <section>
        <SectionHead title="Appareils autorisés" hint="Ajoutez un 2e appareil pour ne pas être bloqué si vous perdez votre téléphone." />
        {adding ? (
          <div className="rounded-[24px] border border-gold/25 bg-card p-5">
            <MfaEnroll onDone={() => { setAdding(false); load() }} onCancel={() => setAdding(false)} />
          </div>
        ) : (
          <>
            {hasCode ? (
              <ListGroup>
                {mfa.verifiedFactors.map((factor) => (
                  <ListRow
                    key={factor.id}
                    leading={<span className="kx-row-icon"><Smartphone className="h-5 w-5" /></span>}
                    title={factor.friendly_name || "Appareil"}
                    subtitle={`Ajouté le ${formatDate(factor.created_at)}`}
                    trailing={
                      <button type="button" className="kx-iconbtn h-9 w-9" onClick={() => removeFactor(factor)} disabled={busy === factor.id} aria-label="Retirer cet appareil">
                        {busy === factor.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                      </button>
                    }
                  />
                ))}
              </ListGroup>
            ) : (
              <EmptyBlock icon={ShieldAlert} title="Aucun appareil" text="Activez le code à 6 chiffres pour protéger l'administration." />
            )}
            <Button variant="outline" className="mt-3 h-11 w-full gap-2 rounded-2xl border-gold/40" onClick={() => setAdding(true)} disabled={hasCode && !sessionValidated}>
              <Plus className="h-4 w-4" /> {hasCode ? "Ajouter un appareil" : "Activer le code à 6 chiffres"}
            </Button>
          </>
        )}
      </section>

      {isSuperAdmin && server.available ? (
        <section>
          <SectionHead title="Verrou de la base" hint="Une fois activé, un mot de passe volé ne suffit plus : la base refuse toute action admin sans code." />
          <div className="space-y-3 rounded-[24px] border border-border bg-card p-5 text-sm">
            {!hasCode || !sessionValidated ? (
              <p className="text-muted-foreground">Activez d'abord votre code et validez-le dans cette session pour pouvoir changer le verrou.</p>
            ) : null}
            <Button
              className={`h-12 w-full rounded-2xl font-bold ${server.required ? "" : "gold-gradient text-[#17140f]"}`}
              variant={server.required ? "outline" : "default"}
              disabled={!hasCode || !sessionValidated || busy === "lock"}
              onClick={() => toggleLock(!server.required)}
            >
              {busy === "lock" ? <Loader2 className="h-4 w-4 animate-spin" /> : server.required ? "Désactiver le verrou" : "Activer le verrou"}
            </Button>
          </div>
        </section>
      ) : null}

      <section>
        <SectionHead title="Connexions admin récentes" hint={isSuperAdmin ? "Tous les administrateurs" : "Vos connexions"} />
        {events.length === 0 ? (
          <EmptyBlock icon={History} title="Aucune connexion enregistrée pour l'instant" />
        ) : (
          <ListGroup>
            {events.map((event) => (
              <ListRow
                key={event.id}
                leading={<span className="kx-row-icon">{event.event === "code_valide" ? <ShieldCheck className="h-5 w-5" /> : <KeyRound className="h-5 w-5" />}</span>}
                title={`${isSuperAdmin ? `${event.profiles?.name || "Admin"} · ` : ""}${deviceFromAgent(event.user_agent)}`}
                subtitle={`${event.event === "code_valide" ? "Code validé" : "Mot de passe validé"}${event.ip ? ` · IP ${event.ip}` : ""}`}
                meta={formatDate(event.created_at)}
              />
            ))}
          </ListGroup>
        )}
      </section>
    </div>
  )
}
