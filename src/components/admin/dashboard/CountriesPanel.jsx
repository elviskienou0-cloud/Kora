import { Globe } from "lucide-react"
import DashboardPanel from "./DashboardPanel"
import { formatCountryName } from "@/hooks/queries/useAdminSiteAnalyticsQuery"

function flag(code) {
  if (!code || code === "UN") return "🌐"
  return String.fromCodePoint(...code.toUpperCase().split("").map((char)=>127397+char.charCodeAt(0)))
}

export default function CountriesPanel({ items=[] }) {
  return <DashboardPanel title="Pays des visiteurs" icon={Globe} className="min-h-admin-panel-short">
    {items.length ? <div className="space-y-3">{items.slice(0,5).map(item=><div key={item.country_code} className="grid grid-cols-[20px_minmax(90px,.9fr)_minmax(70px,1.4fr)_42px_40px] items-center gap-2 text-admin-body">
      <span aria-hidden="true">{flag(item.country_code)}</span>
      <span className="truncate">{formatCountryName(item.country_code)}</span>
      <span className="h-[11px] overflow-hidden rounded-full bg-admin-track"><span className="block h-full rounded-full bg-gradient-to-r from-[#d89b13] to-[#efb82e]" style={{width:`${Math.max(0,Math.min(100,Number(item.share)||0))}%`}}/></span>
      <b className="text-right tabular-nums">{Number(item.visitors||0).toLocaleString("fr-FR")}</b>
      <span className="text-right tabular-nums text-[#555]">{Number(item.share||0).toLocaleString("fr-FR",{maximumFractionDigits:1})}%</span>
    </div>)}</div> : <p className="py-8 text-center text-xs text-admin-muted">Les pays apparaîtront dès que des visites consenties seront enregistrées avec une localisation disponible.</p>}
  </DashboardPanel>
}
