import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"

import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { supabase } from "@/lib/supabase"

async function timed(label, run) {
  const start = performance.now()
  try {
    const { error } = await run()
    return { label, ok: !error, ms: Math.round(performance.now() - start) }
  } catch {
    return { label, ok: false, ms: null }
  }
}

const loadServices = () => Promise.all([
  timed("Base de données", () => supabase.from("plans").select("id").limit(1)),
  timed("Connexion des comptes", () => supabase.auth.getUser()),
  timed("Stockage des fichiers", () => supabase.storage.from("avatars").list("", { limit: 1 })),
])

async function loadState() {
  const { data, error } = await supabase.from("app_settings").select("value,updated_at").eq("key", "maintenance_mode").maybeSingle()
  if (error) throw error
  return { on: data?.value === true || data?.value === "true", at: data?.updated_at }
}

async function loadHistory() {
  const { data, error } = await supabase.from("admin_audit_logs").select("id,metadata,created_at").eq("action", "update_setting")
    .eq("metadata->>key", "maintenance_mode").order("created_at", { ascending: false }).limit(5)
  if (error) throw error
  return data || []
}

const when = (value) => new Date(value).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" })

export default function AdminMaintenance({ canEdit = false }) {
  const queryClient = useQueryClient()
  const [confirming, setConfirming] = useState(false)
  const state = useQuery({ queryKey: ["admin-maintenance"], queryFn: loadState })
  const services = useQuery({ queryKey: ["admin-services"], queryFn: loadServices, refetchInterval: 60_000 })
  const history = useQuery({ queryKey: ["admin-maintenance", "history"], queryFn: loadHistory })
  const on = state.data?.on

  const change = useMutation({
    mutationFn: async (next) => {
      const { error } = await supabase.rpc("update_kora_setting", { p_key: "maintenance_mode", p_value: next })
      if (error) throw error
    },
    onSuccess: (_, next) => {
      toast.success(next ? "Maintenance activée. Les visiteurs voient la page de maintenance." : "KORA est de nouveau en ligne.")
      setConfirming(false)
      queryClient.invalidateQueries({ queryKey: ["admin-maintenance"] })
      queryClient.invalidateQueries({ queryKey: ["ceo", "badges"] })
    },
    onError: (error) => toast.error(error.message || "Le changement n'a pas été appliqué."),
  })

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="lg:col-span-2"><CardContent className="flex flex-wrap items-center gap-4 p-6 pt-6 sm:pt-6">
        {state.isLoading ? <p role="status">Vérification…</p> : state.error ? <p role="alert">L'état n'a pas pu être lu. <Button variant="link" onClick={() => state.refetch()}>Réessayer</Button></p> : (
          <><div className="min-w-0 flex-1 basis-64"><p className="text-xl font-bold">{on ? "Maintenance activée" : "KORA est en ligne"}</p><p className="mt-1 text-sm text-muted-foreground">{on ? "Clients, managers et visiteurs voient la page de maintenance. Les administrateurs gardent l'accès." : "Le site et l'app sont accessibles à tous."}</p></div>
            {canEdit ? <Button variant={on ? "default" : "destructive"} disabled={change.isPending} onClick={() => on ? change.mutate(false) : setConfirming(true)}>{change.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{on ? "Remettre KORA en ligne" : "Activer la maintenance"}</Button> : <p className="text-sm text-muted-foreground">Seul le CEO peut changer cet état.</p>}</>
        )}
      </CardContent></Card>
      <Card><CardHeader><CardTitle className="text-base">État des services</CardTitle></CardHeader><CardContent className="space-y-3 text-sm">
        {services.isLoading ? <p role="status">Contrôle en cours…</p> : (services.data || []).map((service) => <p key={service.label} className="flex justify-between gap-3"><span>{service.label}</span><span className={service.ok ? "text-emerald-700" : "font-semibold text-red-700"}>{service.ok ? `Répond en ${service.ms} ms` : "Ne répond pas"}</span></p>)}
        <Button size="sm" variant="outline" disabled={services.isFetching} onClick={() => services.refetch()}>Contrôler maintenant</Button>
      </CardContent></Card>
      <Card><CardHeader><CardTitle className="text-base">Derniers changements</CardTitle></CardHeader><CardContent className="space-y-3 text-sm">
        {history.isLoading ? <p role="status">Chargement…</p> : history.error ? <p role="alert">Historique indisponible.</p> : !history.data.length ? <p className="text-muted-foreground">Aucun changement enregistré.</p> : history.data.map((row) => <p key={row.id} className="flex justify-between gap-3"><span>{String(row.metadata?.value) === "true" ? "Maintenance activée" : "Remise en ligne"}</span><span className="text-muted-foreground">{when(row.created_at)}</span></p>)}
      </CardContent></Card>
      <AlertDialog open={confirming} onOpenChange={(open) => !change.isPending && setConfirming(open)}><AlertDialogContent>
        <AlertDialogHeader><AlertDialogTitle>Activer la maintenance ?</AlertDialogTitle><AlertDialogDescription>Le site et l'app seront fermés à tous les clients, managers et visiteurs jusqu'à ce que vous remettiez KORA en ligne.</AlertDialogDescription></AlertDialogHeader>
        <AlertDialogFooter><AlertDialogCancel disabled={change.isPending}>Annuler</AlertDialogCancel><AlertDialogAction disabled={change.isPending} onClick={(event) => { event.preventDefault(); change.mutate(true) }}>Activer la maintenance</AlertDialogAction></AlertDialogFooter>
      </AlertDialogContent></AlertDialog>
    </div>
  )
}
