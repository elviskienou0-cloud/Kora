import { useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import { toast } from "sonner"
import { BarChart3, FileSpreadsheet, FileText, Star } from "lucide-react"

import { useAuth } from "@/lib/AuthContext"
import { supabase } from "@/lib/supabase"
import { saveExcel, savePdf } from "@/pages/manager/BusinessAnalytics.jsx"
import { useTx } from "../../tx"
import { Empty, Loading, Screen, TopBar } from "../../ui"
import { PLAY_STORE_BUILD } from "@/lib/platform"

export default function Analytics() {
  const { tx, language } = useTx()
  const { user } = useAuth()
  const [params] = useSearchParams()
  const workspaceId = params.get("workspace") || user?.authId
  const [exporting, setExporting] = useState("")
  const query = useQuery({
    queryKey: ["app", "analytics", workspaceId],
    enabled: Boolean(workspaceId),
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_manager_analytics", { p_manager_id: workspaceId })
      if (error) throw error
      return data || null
    },
  })

  if (query.isLoading) return <Loading />
  const d = query.data
  if (query.isError || !d) {
    return (
      <Screen>
        <TopBar title={tx("Statistiques", "Statistics")} />
        <Empty icon={BarChart3} title={tx("Statistiques avancées", "Advanced statistics")} text={PLAY_STORE_BUILD ? tx("Non incluses dans ta formule actuelle.", "Not included in your current plan.") : tx("Disponibles avec la formule Business.", "Available on the Business plan.")} action={PLAY_STORE_BUILD ? null : <Link to="/manager/subscription" className="ka-btn sm">{tx("Voir les formules", "See plans")}</Link>} />
      </Screen>
    )
  }

  const total = Number(d.total_requests || 0)
  const accepted = Number(d.accepted_requests || 0)
  const rate = total ? Math.round((accepted / total) * 100) : 0
  const tiles = [
    [tx("Talents", "Talents"), d.total_talents], [tx("Demandes", "Requests"), total], [tx("En attente", "Pending"), d.pending_requests],
    [tx("Acceptées", "Accepted"), accepted], [tx("Refusées", "Declined"), d.rejected_requests], [tx("Projets en cours", "Active projects"), d.active_projects],
  ]
  const talents = [...(d.talent_performance || [])].sort((a, b) => Number(b.completed_projects || 0) - Number(a.completed_projects || 0))
  const maxDone = Math.max(1, ...talents.map((t) => Number(t.completed_projects || 0)))

  const exportReport = async (format) => {
    setExporting(format)
    try {
      const { data: report, error } = await supabase.rpc("get_manager_report_data", { p_manager_id: workspaceId })
      if (error) throw error
      if (format === "pdf") savePdf(report, language)
      else saveExcel(report, language)
      toast.success(tx("Rapport généré", "Report generated"))
    } catch (err) {
      toast.error(err?.message || tx("Export impossible", "Could not export"))
    } finally {
      setExporting("")
    }
  }

  return (
    <Screen>
      <TopBar title={tx("Statistiques", "Statistics")} />
      <div className="ka-stack">
        <div className="ka-card gold" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <span className="ka-overline">{tx("Taux d'acceptation", "Acceptance rate")}</span>
          <b style={{ fontFamily: "Sora, Inter, sans-serif", fontSize: 32 }}>{rate} %</b>
          <div className="ka-progress"><span style={{ width: `${rate}%` }} /></div>
          <span className="ka-small">{tx(`${accepted} acceptée${accepted > 1 ? "s" : ""} sur ${total} demande${total > 1 ? "s" : ""} · ${d.completed_projects || 0} projet${d.completed_projects > 1 ? "s" : ""} terminé${d.completed_projects > 1 ? "s" : ""}`, `${accepted} accepted of ${total} requests · ${d.completed_projects || 0} completed projects`)}</span>
        </div>
        <div className="ka-stats">
          {tiles.map(([label, value]) => <div key={label} className="ka-stat"><b>{Number(value || 0)}</b><span className="ka-small">{label}</span></div>)}
        </div>
        <h2 className="ka-h2">{tx("Performance des talents", "Talent performance")}</h2>
        {talents.length === 0 ? <p className="ka-sub">{tx("Pas encore de données.", "No data yet.")}</p> : (
          <div className="ka-list">
            {talents.map((t) => (
              <div key={t.name} style={{ padding: "12px 14px", display: "flex", flexDirection: "column", gap: 6 }}>
                <div className="ka-between">
                  <span style={{ fontWeight: 600 }} className="ka-ellipsis">{t.name}</span>
                  <span className="ka-small ka-row" style={{ gap: 4 }}><Star size={12} className="ka-ic-gold" fill="currentColor" />{Number(t.rating || 0).toFixed(1).replace(".", ",")} · {t.reviews_count || 0} {tx("avis", "reviews")}</span>
                </div>
                <div className="ka-progress"><span style={{ width: `${(Number(t.completed_projects || 0) / maxDone) * 100}%` }} /></div>
                <span className="ka-small">{t.category || "—"} · {t.completed_projects || 0} {t.completed_projects > 1 ? tx("projets terminés", "completed projects") : tx("projet terminé", "completed project")}</span>
              </div>
            ))}
          </div>
        )}
        {d.can_export_reports && (
          <div className="ka-actions">
            <button type="button" className="ka-btn sm ghost" onClick={() => exportReport("pdf")} disabled={Boolean(exporting)}><FileText size={16} />PDF</button>
            <button type="button" className="ka-btn sm ghost" onClick={() => exportReport("xlsx")} disabled={Boolean(exporting)}><FileSpreadsheet size={16} />Excel</button>
          </div>
        )}
      </div>
    </Screen>
  )
}
