import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Loader2, ShieldAlert, ShieldCheck } from "lucide-react"
import { toast } from "sonner"

import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { acknowledgeAlert, SECURITY_ALERTS_KEY, useSecurityAlerts } from "@/hooks/queries/useSecurityAlerts.js"
import { supabase } from "@/lib/supabase"

const LEVEL = {
  critical: ["Critique", "border-red-700 bg-red-700 text-white"],
  high: ["Élevée", "border-red-300 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950 dark:text-red-200"],
  medium: ["À vérifier", "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200"],
}

const SOURCE_LABELS = { logins: "connexions admin", audit: "actions admin", admins: "comptes admin", signups: "inscriptions", payments: "paiements", messages: "messages", requests: "demandes", reviews: "avis", reports: "signalements" }

const WATCHED = [
  "Connexion admin depuis un appareil jamais vu, ou connexions répétées",
  "Suppressions et suspensions de comptes en série",
  "Nouvel administrateur, droits modifiés, second compte CEO",
  "Paiement confirmé sans SasPay ni validation d'un administrateur",
  "Envoi massif de messages, demandes ou avis en série",
  "Vague d'inscriptions et élément signalé plusieurs fois",
]

const NOT_WATCHED = [
  "Les mots de passe ratés",
  "Les robots qui cherchent des failles sur le site",
]

const when = (value) => new Date(value).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" })

// Au-delà, l'analyse automatique est considérée comme arrêtée.
const LATE_AFTER = 6 * 3_600_000

async function loadLastScan() {
  const { data, error } = await supabase.from("app_settings").select("value").eq("key", "security_last_scan").maybeSingle()
  if (error) throw error
  return data?.value?.at || null
}

async function loadProtections() {
  const [mfa, score] = await Promise.all([supabase.rpc("get_admin_mfa_status"), supabase.rpc("admin_security_score")])
  if (mfa.error && score.error) throw mfa.error
  return [
    ...(mfa.error ? [] : [{ id: "mfa", ok: Boolean(mfa.data?.has_verified_factor), label: "Double vérification active sur votre compte" }]),
    ...(score.data?.checks || []),
  ]
}

export default function AdminSecurityCenter() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [showSeen, setShowSeen] = useState(false)
  const [closing, setClosing] = useState(false)
  const { data, isLoading, error, refetch, isFetching } = useSecurityAlerts()
  const protections = useQuery({ queryKey: ["admin-protections"], queryFn: loadProtections, staleTime: 60_000 })

  const lastScan = useQuery({ queryKey: ["admin-security-last-scan"], queryFn: loadLastScan, refetchInterval: 60_000 })
  const late = lastScan.data && Date.now() - new Date(lastScan.data).getTime() > LATE_AFTER

  const acknowledge = useMutation({
    mutationFn: (alert) => acknowledgeAlert(alert.key),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: SECURITY_ALERTS_KEY }),
    onError: () => toast.error("L'alerte n'a pas pu être classée. Réessayez."),
  })

  const closeSessions = useMutation({
    mutationFn: async () => {
      const { error: signOutError } = await supabase.auth.signOut({ scope: "others" })
      if (signOutError) throw signOutError
    },
    onSuccess: () => { toast.success("Vos autres sessions sont fermées."); setClosing(false) },
    onError: () => toast.error("Les sessions n'ont pas pu être fermées. Réessayez."),
  })

  const alerts = data?.alerts || []
  const open = alerts.filter((alert) => !alert.seenAt)
  const shown = showSeen ? alerts : open
  const Icon = open.length ? ShieldAlert : ShieldCheck

  return (
    <div className="space-y-4">
      <Card><CardContent className="flex flex-wrap items-center gap-4 p-6 pt-6 sm:pt-6">
        <Icon className={`h-10 w-10 shrink-0 ${open.length ? "text-red-700 dark:text-red-400" : "text-emerald-700 dark:text-emerald-400"}`} aria-hidden="true" />
        <div className="min-w-0 flex-1 basis-60" role="status">
          <p className="text-xl font-bold">{isLoading ? "Analyse en cours…" : error ? "Analyse impossible" : open.length ? `${open.length} alerte${open.length > 1 ? "s" : ""} à examiner` : "Rien d'anormal détecté"}</p>
          <p className="mt-1 text-sm text-muted-foreground">{data ? `30 derniers jours, vérifié le ${when(data.checkedAt)}. Nouvelle analyse chaque minute tant que cette page est ouverte.` : "Lecture des traces de KORA."}</p>
          {!lastScan.isLoading && <p className={`mt-1 text-sm ${late || !lastScan.data ? "font-medium text-red-700 dark:text-red-400" : "text-muted-foreground"}`}>{lastScan.error ? "État de l'analyse automatique inconnu." : !lastScan.data ? "L'analyse automatique n'a pas encore tourné." : `${late ? "Analyse automatique en retard, dernier passage" : "Analyse automatique active, dernier passage"} le ${when(lastScan.data)}.`}</p>}
        </div>
        <Button variant="outline" disabled={isFetching} onClick={() => refetch()}>{isFetching && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Analyser maintenant</Button>
      </CardContent></Card>

      {error && <p role="alert" className="rounded-xl border border-destructive/40 p-4 text-sm">Les traces n'ont pas pu être lues. L'absence d'alerte ne veut donc rien dire pour l'instant.</p>}
      {data?.missing.length > 0 && <p role="alert" className="rounded-xl border border-amber-400 p-4 text-sm">Analyse incomplète, non lus : {data.missing.map((key) => SOURCE_LABELS[key]).join(", ")}.</p>}

      {data && <Card><CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0"><CardTitle className="text-base">Alertes</CardTitle>
        {alerts.length > open.length && <Button size="sm" variant="outline" aria-pressed={showSeen} onClick={() => setShowSeen((current) => !current)}>{showSeen ? "Masquer les alertes classées" : `Voir les alertes classées (${alerts.length - open.length})`}</Button>}
      </CardHeader><CardContent className="p-0 sm:p-0">
        {!shown.length ? <p className="p-8 text-center text-sm text-muted-foreground">Aucune alerte à examiner.</p> : (
          <ul className="divide-y divide-border border-t border-border">{shown.map((alert) => (
            <li key={alert.key} className="flex flex-wrap items-start gap-3 px-5 py-4">
              <div className="min-w-0 flex-1 basis-64">
                <p className="flex flex-wrap items-center gap-2 font-semibold"><Badge variant="outline" className={LEVEL[alert.level][1]}>{LEVEL[alert.level][0]}</Badge>{alert.title}</p>
                <p className="mt-1 text-sm [overflow-wrap:anywhere]">{alert.detail}</p>
                <p className="mt-1 text-sm text-muted-foreground">{alert.advice}</p>
                <p className="mt-1 text-xs text-muted-foreground">{when(alert.at)}{alert.seenAt ? `, classée le ${when(alert.seenAt)}` : ""}</p>
              </div>
              <Button size="sm" variant="outline" onClick={() => navigate(alert.view === "securite" ? "/lesid-01/securite" : `/lesid-01?view=${alert.view}${alert.query ? `&q=${encodeURIComponent(alert.query)}` : ""}`)}>Vérifier</Button>
              {!alert.seenAt && <Button size="sm" variant="outline" disabled={acknowledge.isPending} onClick={() => acknowledge.mutate(alert)}>C'est normal</Button>}
            </li>
          ))}</ul>
        )}
      </CardContent></Card>}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card><CardHeader><CardTitle className="text-base">Réagir</CardTitle></CardHeader><CardContent className="space-y-4 text-sm">
          <div><p>Déconnecte votre compte partout, sauf sur cet appareil.</p><Button className="mt-2" variant="destructive" onClick={() => setClosing(true)}>Fermer mes autres sessions</Button></div>
          <div><p>Coupe le site et l'app pour tous pendant que vous vérifiez.</p><Button className="mt-2" variant="outline" onClick={() => navigate("/lesid-01?view=maintenance")}>Ouvrir la maintenance</Button></div>
          <div><p>Suspend un compte suspect.</p><Button className="mt-2" variant="outline" onClick={() => navigate("/lesid-01?view=users")}>Ouvrir les utilisateurs</Button></div>
        </CardContent></Card>
        <Card><CardHeader><CardTitle className="text-base">Protections</CardTitle></CardHeader><CardContent>
          {protections.isLoading ? <p role="status" className="text-sm">Contrôle en cours…</p> : protections.error ? <p role="alert" className="text-sm">Contrôle indisponible.</p> : (
            <ul className="space-y-2 text-sm">{protections.data.map((check) => <li key={check.id} className="flex items-baseline justify-between gap-3"><span>{check.label}</span><span className={`shrink-0 font-medium ${check.ok ? "text-emerald-700 dark:text-emerald-400" : "text-red-700 dark:text-red-400"}`}>{check.ok ? "Oui" : "Non"}</span></li>)}</ul>
          )}
        </CardContent></Card>
        <Card><CardHeader><CardTitle className="text-base">Ce qui est surveillé</CardTitle></CardHeader><CardContent><ul className="list-disc space-y-2 pl-5 text-sm">{WATCHED.map((item) => <li key={item}>{item}</li>)}</ul></CardContent></Card>
        <Card><CardHeader><CardTitle className="text-base">Ce qui n'est pas encore surveillé</CardTitle></CardHeader><CardContent><ul className="list-disc space-y-2 pl-5 text-sm">{NOT_WATCHED.map((item) => <li key={item}>{item}</li>)}</ul></CardContent></Card>
      </div>

      <AlertDialog open={closing} onOpenChange={(next) => !closeSessions.isPending && setClosing(next)}><AlertDialogContent>
        <AlertDialogHeader><AlertDialogTitle>Fermer vos autres sessions ?</AlertDialogTitle><AlertDialogDescription>Vos autres téléphones et ordinateurs devront se reconnecter, au plus tard dans l'heure. Cet appareil reste connecté.</AlertDialogDescription></AlertDialogHeader>
        <AlertDialogFooter><AlertDialogCancel disabled={closeSessions.isPending}>Annuler</AlertDialogCancel><AlertDialogAction disabled={closeSessions.isPending} onClick={(event) => { event.preventDefault(); closeSessions.mutate() }}>Fermer les autres sessions</AlertDialogAction></AlertDialogFooter>
      </AlertDialogContent></AlertDialog>
    </div>
  )
}
