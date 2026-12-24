import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { listAdminReports, updateAdminReport } from "@/lib/admin"
import { supabase } from "@/lib/supabase"

const STATUS = { open: "À traiter", reviewing: "En cours", resolved: "Traité", rejected: "Classé sans suite" }
const FILTERS = [["all", "Tous"], ...Object.entries(STATUS)]
const TARGETS = { user: ["Compte", "users"], talent: ["Talent", "talents"], project: ["Projet", "projects"], request: ["Demande", "requests"], message: ["Message", "messages"], review: ["Avis", "reviews"] }
const PAGE_SIZE = 20

const uniqueIds = (values) => [...new Set(values.filter(Boolean))]

async function loadReports(status, page) {
  const result = await listAdminReports({ status, page, pageSize: PAGE_SIZE })
  const people = uniqueIds(result.data.flatMap((report) => [report.reporter_id, report.target_type === "user" ? report.target_id : null]))
  const talentIds = uniqueIds(result.data.map((report) => report.target_type === "talent" ? report.target_id : null))
  const [profiles, talents] = await Promise.all([
    people.length ? supabase.from("profiles").select("id,name").in("id", people) : { data: [] },
    talentIds.length ? supabase.from("talent_profiles").select("id,first_name,last_name").in("id", talentIds) : { data: [] },
  ])
  const names = new Map([
    ...(profiles.data || []).map((row) => [row.id, row.name]),
    ...(talents.data || []).map((row) => [row.id, [row.first_name, row.last_name].filter(Boolean).join(" ")]),
  ])
  return { ...result, data: result.data.map((report) => ({ ...report, reporter: names.get(report.reporter_id) || "Compte supprimé", target: names.get(report.target_id) || "" })) }
}

export default function AdminReports() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [status, setStatus] = useState("all")
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState(null)
  const [note, setNote] = useState("")
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ["admin-reports", status, page], queryFn: () => loadReports(status, page) })

  const update = useMutation({
    mutationFn: (next) => updateAdminReport(selected.id, next, note.trim()),
    onSuccess: (_, next) => {
      toast.success(`Signalement : ${STATUS[next].toLowerCase()}.`)
      setSelected(null)
      queryClient.invalidateQueries({ queryKey: ["admin-reports"] })
      queryClient.invalidateQueries({ queryKey: ["ceo"] })
    },
    onError: (updateError) => toast.error(updateError.message || "Impossible de modifier le signalement."),
  })

  const targetLink = (report) => {
    const [, view] = TARGETS[report.target_type] || []
    if (view) navigate(`/lesid-01?view=${view}${report.target ? `&q=${encodeURIComponent(report.target)}` : ""}`)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filtrer les signalements">
        {FILTERS.map(([id, label]) => <Button key={id} size="sm" variant={status === id ? "default" : "outline"} aria-pressed={status === id} onClick={() => { setStatus(id); setPage(1) }}>{label}</Button>)}
      </div>
      <Card><CardContent className="p-0 sm:p-0">
        {isLoading ? <p className="flex justify-center gap-2 p-12 text-sm text-muted-foreground" role="status"><Loader2 className="h-5 w-5 animate-spin" />Chargement…</p>
          : error ? <div role="alert" className="p-8 text-center text-sm">Les signalements n'ont pas pu être chargés. <Button variant="link" onClick={() => refetch()}>Réessayer</Button></div>
            : !data.data.length ? <p className="p-12 text-center text-sm text-muted-foreground">Aucun signalement {status === "all" ? "pour l'instant" : "dans ce filtre"}.</p> : (
              <ul className="divide-y divide-border">{data.data.map((report) => (
                <li key={report.id} className="flex flex-wrap items-start gap-3 px-5 py-4">
                  <div className="min-w-0 flex-1 basis-60">
                    <p className="font-semibold">{report.reason}</p>
                    <p className="text-sm">{TARGETS[report.target_type]?.[0] || report.target_type}{report.target ? ` : ${report.target}` : ""}</p>
                    {report.description && <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground [overflow-wrap:anywhere]">{report.description}</p>}
                    <p className="mt-1 text-xs text-muted-foreground">Signalé par {report.reporter}, le {new Date(report.created_at).toLocaleDateString("fr-FR")}</p>
                  </div>
                  <Badge variant="outline">{STATUS[report.status] || report.status}</Badge>
                  <Button size="sm" variant="outline" onClick={() => { setSelected(report); setNote(report.admin_note || "") }}>Traiter</Button>
                </li>
              ))}</ul>
            )}
      </CardContent></Card>
      {data?.totalPages > 1 && <div className="flex items-center justify-center gap-3 text-sm"><Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>Précédent</Button>{page} / {data.totalPages}<Button size="sm" variant="outline" disabled={page >= data.totalPages} onClick={() => setPage(page + 1)}>Suivant</Button></div>}

      <Dialog open={Boolean(selected)} onOpenChange={(open) => !open && !update.isPending && setSelected(null)}><DialogContent>
        {selected && <>
          <DialogHeader><DialogTitle>{selected.reason}</DialogTitle><DialogDescription>{selected.description || "Aucun détail donné par la personne."}</DialogDescription></DialogHeader>
          <Button variant="outline" size="sm" className="justify-self-start" onClick={() => targetLink(selected)}>Voir l'élément signalé</Button>
          <div className="space-y-2"><Label htmlFor="report-note">Note interne (facultatif)</Label><Textarea id="report-note" value={note} maxLength={1000} onChange={(event) => setNote(event.target.value)} /></div>
          <DialogFooter className="flex-wrap gap-2">
            {selected.status === "open" && <Button variant="outline" disabled={update.isPending} onClick={() => update.mutate("reviewing")}>Prendre en charge</Button>}
            <Button variant="outline" disabled={update.isPending} onClick={() => update.mutate("rejected")}>Classer sans suite</Button>
            <Button disabled={update.isPending} onClick={() => update.mutate("resolved")}>Marquer comme traité</Button>
          </DialogFooter>
        </>}
      </DialogContent></Dialog>
    </div>
  )
}
