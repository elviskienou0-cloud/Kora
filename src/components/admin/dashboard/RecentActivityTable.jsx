import { ArrowRight, Clock3 } from "lucide-react"
import DashboardPanel from "./DashboardPanel"

function dateLabel(value) {
  if (!value) return "—"
  return new Date(value).toLocaleString("fr-FR",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"})
}

export default function RecentActivityTable({ items=[], onViewAll }) {
  return <DashboardPanel title="Activité récente" icon={Clock3} className="min-h-[186px]">
    <div className="overflow-x-auto">
      {items.length ? <table className="w-full min-w-[470px] text-left text-[11px]">
        <thead className="bg-[#fafafa] text-[#343741]"><tr>{["Date / Heure","Événement","Détail","Source"].map(label=><th key={label} className="px-2 py-2 font-semibold">{label}</th>)}</tr></thead>
        <tbody>{items.slice(0,4).map((event,index)=><tr key={`${event.created_at}-${index}`} className="border-t border-[#ececec]">
          <td className="whitespace-nowrap px-2 py-2 tabular-nums">{dateLabel(event.created_at)}</td>
          <td className="px-2 py-2">Visite</td>
          <td className="max-w-[150px] truncate px-2 py-2">{event.path}</td>
          <td className="px-2 py-2">{event.source||"Direct"}</td>
        </tr>)}</tbody>
      </table> : <p className="py-8 text-center text-xs text-admin-muted">Aucune activité mesurée pour cette période.</p>}
    </div>
    {onViewAll ? <button type="button" onClick={onViewAll} className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#bd8610] hover:underline">Voir tout <ArrowRight className="h-3 w-3"/></button> : null}
  </DashboardPanel>
}
