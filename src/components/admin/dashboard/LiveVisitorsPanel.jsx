import { Activity, BriefcaseBusiness, FileText, House, MessageCircle, Search, UserRound } from "lucide-react"
import DashboardPanel from "./DashboardPanel"

function pageIcon(path) {
  if (path === "/") return House
  if (path.startsWith("/categories") || path.startsWith("/search")) return Search
  if (path.startsWith("/talent")) return UserRound
  if (path.startsWith("/projects") || path.startsWith("/client/projects")) return BriefcaseBusiness
  if (path.startsWith("/messages")) return MessageCircle
  return FileText
}

export default function LiveVisitorsPanel({ count = 0, pages = [] }) {
  const active = Number(count) > 0
  return (
    <DashboardPanel title="Visiteurs en direct" icon={Activity} className="min-h-admin-panel-tall">
      <div className="flex items-end gap-3 pt-1">
        <strong className="text-[42px] font-bold leading-none tabular-nums text-admin-positive">{Number(count).toLocaleString("fr-FR")}</strong>
        <span className="pb-1 text-[13px] text-admin-ink">actifs maintenant</span>
      </div>
      <div className="my-4 flex h-[34px] items-center border-b border-admin-positive-border text-admin-caption text-admin-muted">Données actualisées automatiquement toutes les 30 secondes</div>
      <p className="mb-2 text-admin-body font-bold text-[#17191f]">Pages actuelles</p>
      {pages.length ? <ul className="space-y-2">{pages.slice(0,4).map((item) => {
        const Icon = pageIcon(item.path)
        return <li key={item.path} className="flex items-center gap-2 text-admin-body text-[#17191f]"><Icon className="h-3.5 w-3.5 shrink-0" /><span className="min-w-0 flex-1 truncate">{item.path}</span><b className="tabular-nums">{Number(item.visitors).toLocaleString("fr-FR")}</b></li>
      })}</ul> : <p className="py-3 text-[11px] text-[#777]">Aucun visiteur actif détecté.</p>}
      <div className={`mt-3 rounded-md border px-2 py-2 text-center text-[11px] ${active ? "border-admin-positive-border bg-admin-positive-bg text-admin-positive" : "border-[#e5e5e5] bg-[#f8f8f8] text-[#777]"}`}>
        <span className={`mr-1.5 inline-block h-2 w-2 rounded-full ${active ? "bg-[#16a34a]" : "bg-[#a3a3a3]"}`} />
        {active ? "Activité détectée" : "Aucun visiteur en direct"}
      </div>
    </DashboardPanel>
  )
}
