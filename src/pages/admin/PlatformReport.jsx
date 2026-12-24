import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { FileSpreadsheet, FileText, Loader2 } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { supabase } from "@/lib/supabase"
import { createXlsxBytes } from "@/lib/xlsxExport.js"

const PERIODS = [[7, "7 jours"], [30, "30 jours"], [90, "90 jours"], [365, "1 an"]]

async function count(table, from, to, refine = (query) => query) {
  let query = refine(supabase.from(table).select("id", { count: "exact", head: true })).lt("created_at", to)
  if (from) query = query.gte("created_at", from)
  const { count: total, error } = await query
  if (error) throw error
  return total ?? 0
}

async function paidPayments() {
  const rows = []
  for (let page = 0; page < 30; page += 1) {
    const { data, error } = await supabase.from("payments").select("id,amount,paid_at,created_at").in("status", ["paid", "approved"]).order("id").range(page * 1000, page * 1000 + 999)
    if (error) throw error
    rows.push(...(data || []).map((row) => ({ at: new Date(row.paid_at || row.created_at).getTime(), amount: Number(row.amount || 0) })))
    if ((data || []).length < 1000) break
  }
  return rows
}

const LINES = [
  ["Nouveaux clients", "profiles", (query) => query.eq("role", "client")],
  ["Nouveaux managers", "profiles", (query) => query.eq("role", "manager")],
  ["Nouveaux talents", "talent_profiles"],
  ["Demandes reçues", "requests"],
  ["Demandes acceptées ou terminées", "requests", (query) => query.in("status", ["accepted", "in_progress", "completed"])],
  ["Projets créés", "projects"],
  ["Avis déposés", "reviews"],
  ["Signalements", "reports"],
]

async function loadReport(days) {
  const now = Date.now()
  const iso = (ago) => new Date(now - ago * 86_400_000).toISOString()
  const end = new Date(now).toISOString()
  const rows = await Promise.all(LINES.map(async ([label, table, refine]) => {
    const [current, previous, total] = await Promise.all([count(table, iso(days), end, refine), count(table, iso(days * 2), iso(days), refine), count(table, null, end, refine)])
    return { label, current, previous, total }
  }))
  const paid = await paidPayments()
  const between = (from, to) => paid.filter((row) => row.at >= from && row.at <= to).reduce((sum, row) => sum + row.amount, 0)
  const start = now - days * 86_400_000
  const current = between(start, now)
  const previous = between(start - days * 86_400_000, start - 1)
  const total = between(0, now)
  return [...rows, { label: "Abonnements encaissés (FCFA)", current, previous, total }]
}

async function loadSecurity() {
  const { data, error } = await supabase.rpc("admin_security_score")
  if (error) throw error
  return data
}

const format = (value) => new Intl.NumberFormat("fr-FR").format(value).replace(/[\u202f\u00a0]/g, " ")
const HEAD = ["Indicateur", "Période", "Période précédente", "Total"]
const fileName = (days, extension) => `rapport-kora-${days}j-${new Date().toISOString().slice(0, 10)}.${extension}`

function saveExcel(rows, days) {
  const bytes = createXlsxBytes([{ name: "Rapport KORA", rows: [["Rapport KORA", `${days} derniers jours`], ["Généré le", new Date().toLocaleString("fr-FR")], [], HEAD, ...rows.map((row) => [row.label, row.current, row.previous, row.total])] }])
  const url = URL.createObjectURL(new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }))
  const link = document.createElement("a")
  link.href = url
  link.download = fileName(days, "xlsx")
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

async function savePdf(rows, days) {
  const { jsPDF } = await import("jspdf")
  const doc = new jsPDF()
  doc.setFillColor(11, 11, 14)
  doc.rect(0, 0, 210, 30, "F")
  doc.setTextColor(234, 181, 54)
  doc.setFont("helvetica", "bold")
  doc.setFontSize(20)
  doc.text("KORA", 15, 19)
  doc.setTextColor(20, 20, 24)
  doc.setFontSize(14)
  doc.text(`Rapport d'activité, ${days} derniers jours`, 15, 44)
  doc.setFont("helvetica", "normal")
  doc.setFontSize(10)
  doc.text(`Généré le ${new Date().toLocaleString("fr-FR").replace(/[\u202f\u00a0]/g, " ")}`, 15, 51)
  const columns = [15, 128, 165, 195]
  const draw = (cells, y) => cells.forEach((cell, index) => doc.text(String(cell), columns[index], y, { align: index ? "right" : "left" }))
  doc.setFont("helvetica", "bold")
  draw(HEAD, 65)
  doc.setFont("helvetica", "normal")
  rows.forEach((row, index) => {
    const y = 75 + index * 9
    doc.setDrawColor(225)
    doc.line(15, y - 6, 195, y - 6)
    draw([row.label, format(row.current), format(row.previous), format(row.total)], y)
  })
  doc.save(fileName(days, "pdf"))
}

export default function PlatformReport({ canSeeSecurity = false }) {
  const [days, setDays] = useState(30)
  const [exporting, setExporting] = useState(false)
  const report = useQuery({ queryKey: ["admin-platform-report", days], queryFn: () => loadReport(days), staleTime: 60_000 })
  const security = useQuery({ queryKey: ["admin-security-score"], queryFn: loadSecurity, enabled: canSeeSecurity, staleTime: 60_000 })

  const run = async (save) => {
    setExporting(true)
    try { await save(report.data, days) } catch { toast.error("Le fichier n'a pas pu être créé. Réessayez.") } finally { setExporting(false) }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Période du rapport">{PERIODS.map(([value, label]) => <Button key={value} size="sm" variant={days === value ? "default" : "outline"} aria-pressed={days === value} onClick={() => setDays(value)}>{label}</Button>)}</div>
        <div className="flex gap-2 sm:ml-auto">
          <Button size="sm" variant="outline" className="gap-2" disabled={!report.data || exporting} onClick={() => run(savePdf)}><FileText className="h-4 w-4" />PDF</Button>
          <Button size="sm" variant="outline" className="gap-2" disabled={!report.data || exporting} onClick={() => run(saveExcel)}><FileSpreadsheet className="h-4 w-4" />Excel</Button>
        </div>
      </div>
      <Card><CardContent className="overflow-x-auto p-0 sm:p-0">
        {report.isLoading ? <p className="flex justify-center gap-2 p-12 text-sm text-muted-foreground" role="status"><Loader2 className="h-5 w-5 animate-spin" />Calcul du rapport…</p>
          : report.error ? <div role="alert" className="p-8 text-center text-sm">Le rapport n'a pas pu être calculé. <Button variant="link" onClick={() => report.refetch()}>Réessayer</Button></div> : (
            <table className="w-full text-sm"><thead><tr className="border-b border-border text-left">{HEAD.map((label, index) => <th key={label} className={`px-5 py-3 font-semibold ${index ? "text-right" : ""}`}>{label}</th>)}</tr></thead>
              <tbody>{report.data.map((row) => <tr key={row.label} className="border-b border-border last:border-0"><td className="px-5 py-3">{row.label}</td><td className="px-5 py-3 text-right font-semibold tabular-nums">{format(row.current)}</td><td className="px-5 py-3 text-right tabular-nums text-muted-foreground">{format(row.previous)}</td><td className="px-5 py-3 text-right tabular-nums">{format(row.total)}</td></tr>)}</tbody></table>
          )}
      </CardContent></Card>
      {canSeeSecurity && <Card><CardHeader><CardTitle className="text-base">Score de sécurité</CardTitle></CardHeader><CardContent>
        {security.isLoading ? <p role="status" className="text-sm text-muted-foreground">Contrôle en cours…</p> : security.error ? <p role="alert" className="text-sm">Score indisponible.</p> : (
          <><p className="text-3xl font-bold">{security.data?.score ?? "—"} / 100</p>
            <ul className="mt-3 space-y-2 text-sm">{(security.data?.checks || []).map((check) => <li key={check.id} className="flex gap-2"><span className={check.ok ? "text-emerald-700" : "text-red-700"}>{check.ok ? "Réussi" : "À corriger"}</span><span>{check.label}</span></li>)}</ul></>
        )}
      </CardContent></Card>}
    </div>
  )
}
