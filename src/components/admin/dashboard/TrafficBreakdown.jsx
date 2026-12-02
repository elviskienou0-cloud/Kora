import { BarChart3, Globe2, Monitor } from "lucide-react"
import DashboardPanel from "./DashboardPanel"

function Bars({ items = [], labelKey, iconMap = {} }) {
  if (!items.length) return <p className="py-8 text-center text-xs text-admin-muted">Aucune donnée pour cette période.</p>
  return <div className="space-y-3">{items.slice(0,5).map((item,index) => {
    const share=Math.max(0,Math.min(100,Number(item.share)||0))
    const Icon=iconMap[item[labelKey]]
    return <div key={item[labelKey] || index} className="grid grid-cols-[minmax(88px,1fr)_minmax(60px,1.25fr)_42px] items-center gap-2 text-admin-body">
      <span className="flex min-w-0 items-center gap-1.5 truncate" title={item[labelKey]}>{Icon ? <Icon className="h-4 w-4 shrink-0" /> : null}{item[labelKey]}</span>
      <span className="h-[11px] overflow-hidden rounded-full bg-admin-track"><span className="block h-full rounded-full bg-gradient-to-r from-[#d89b13] to-[#efb82e]" style={{width:`${share}%`}} /></span>
      <b className="text-right tabular-nums">{share.toLocaleString("fr-FR",{maximumFractionDigits:1})}%</b>
    </div>
  })}</div>
}

export function TopPagesPanel({ items }) {
  return <DashboardPanel title="Pages les plus consultées" icon={BarChart3} className="min-h-admin-panel-medium"><Bars items={items} labelKey="path" /></DashboardPanel>
}

export function TrafficSourcesPanel({ items }) {
  return <DashboardPanel title="Origine du trafic" icon={Globe2} className="min-h-admin-panel-medium"><Bars items={items} labelKey="source" /></DashboardPanel>
}

const deviceNames={phone:"Téléphone",computer:"Ordinateur",tablet:"Tablette",other:"Autre"}
const deviceColors=["#dfa719","#20232b","#c9c1bb","#e7c66f"]

export function DevicesPanel({ items=[] }) {
  const total=items.reduce((sum,item)=>sum+Number(item.visits||0),0)
  let offset=0
  const circumference=2*Math.PI*44
  const segments=items.map((item,index)=>{
    const value=total?Number(item.visits||0)/total*circumference:0
    const segment={...item,offset,value,color:deviceColors[index%deviceColors.length]}
    offset+=value
    return segment
  })
  return <DashboardPanel title="Appareils utilisés" icon={Monitor} className="min-h-admin-panel-medium">
    {items.length ? <div className="grid grid-cols-[118px_1fr] items-center gap-2">
      <svg viewBox="0 0 112 112" className="h-[132px] w-[132px]" role="img" aria-label="Répartition des appareils">
        <circle cx="56" cy="56" r="44" fill="none" stroke="#eeeeee" strokeWidth="17"/>
        {segments.map(item=><circle key={item.device} cx="56" cy="56" r="44" fill="none" stroke={item.color} strokeWidth="17" strokeDasharray={`${item.value} ${circumference-item.value}`} strokeDashoffset={-item.offset} transform="rotate(-90 56 56)"/>)}
      </svg>
      <ul className="space-y-3">{items.map((item,index)=><li key={item.device} className="flex items-center gap-2 text-admin-body"><i className="h-2.5 w-2.5 shrink-0 rounded-full" style={{background:deviceColors[index%deviceColors.length]}}/><span className="min-w-0 flex-1">{deviceNames[item.device]||"Autre"}</span><b className="tabular-nums">{Number(item.share||0).toLocaleString("fr-FR",{maximumFractionDigits:1})}%</b></li>)}</ul>
    </div> : <p className="py-8 text-center text-xs text-[#777]">Aucune donnée d’appareil pour cette période.</p>}
  </DashboardPanel>
}
