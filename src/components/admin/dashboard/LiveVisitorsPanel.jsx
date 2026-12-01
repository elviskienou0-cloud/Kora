import { Activity, House, Search, UserRound, Star } from "lucide-react"
import DashboardPanel from "./DashboardPanel"

const icons = [House, Search, UserRound, Star]

export default function LiveVisitorsPanel({ count = 0, pages = [] }) {
  const active = Number(count) > 0
  return (
    <DashboardPanel title="Visiteurs en direct" icon={Activity} className="min-h-[299px]">
      <div className="flex items-end gap-3 pt-1">
        <strong className="text-[42px] font-bold leading-none tabular-nums text-[#16a34a]">{Number(count).toLocaleString("fr-FR")}</strong>
        <span className="pb-1 text-[13px] text-[#17191f]">actifs maintenant</span>
      </div>
      <div className="my-4 h-[34px] overflow-hidden border-b border-[#e5f2e8]">
        <svg viewBox="0 0 280 36" preserveAspectRatio="none" className="h-full w-full">
          <path d="M0 29 L20 28 L38 30 L54 26 L72 27 L90 14 L108 25 L126 17 L145 27 L163 9 L181 17 L199 12 L217 23 L235 10 L253 15 L280 4" fill="none" stroke="#16a34a" strokeWidth="2" />
        </svg>
      </div>
      <p className="mb-2 text-[12px] font-bold text-[#17191f]">Pages actuelles</p>
      {pages.length ? <ul className="space-y-2">{pages.slice(0,4).map((item,index) => {
        const Icon = icons[index] || Search
        return <li key={item.path} className="flex items-center gap-2 text-[12px] text-[#17191f]"><Icon className="h-3.5 w-3.5 shrink-0" /><span className="min-w-0 flex-1 truncate">{item.path}</span><b className="tabular-nums">{Number(item.visitors).toLocaleString("fr-FR")}</b></li>
      })}</ul> : <p className="py-3 text-[11px] text-[#777]">Aucun visiteur actif détecté.</p>}
      <div className={`mt-3 rounded-md border px-2 py-2 text-center text-[11px] ${active ? "border-[#b9e7c5] bg-[#f0fbf3] text-[#16833a]" : "border-[#e5e5e5] bg-[#f8f8f8] text-[#777]"}`}>
        <span className={`mr-1.5 inline-block h-2 w-2 rounded-full ${active ? "bg-[#16a34a]" : "bg-[#a3a3a3]"}`} />
        {active ? "Activité détectée" : "Aucun visiteur en direct"}
      </div>
    </DashboardPanel>
  )
}
