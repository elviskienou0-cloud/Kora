import { useMemo } from "react"
import { Activity } from "lucide-react"
import DashboardPanel from "./DashboardPanel"

function niceMaximum(value) {
  if (!Number.isFinite(value) || value <= 0) return 1
  const magnitude = 10 ** Math.floor(Math.log10(value))
  const normalized = value / magnitude
  const factor = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10
  return factor * magnitude
}

function makePath(values, max, width, height) {
  if (!values.length) return ""
  const step = values.length > 1 ? width / (values.length - 1) : 0
  return values.map((value, index) => {
    const x = values.length === 1 ? width / 2 : index * step
    const y = height - (Math.max(0, Number(value) || 0) / max) * height
    return `${index ? "L" : "M"} ${x.toFixed(1)} ${y.toFixed(1)}`
  }).join(" ")
}

export default function AudienceChart({ series = [], previousSeries = [], loading = false }) {
  const chart = useMemo(() => {
    const maxValue = Math.max(0, ...[...series, ...previousSeries].flatMap((item) => [Number(item.visitors) || 0, Number(item.page_views) || 0]))
    const max = niceMaximum(maxValue)
    const width = 820
    const height = 160
    return {
      max,
      visitors: makePath(series.map((item) => item.visitors), max, width, height),
      views: makePath(series.map((item) => item.page_views), max, width, height),
      previous: makePath(previousSeries.map((item) => item.visitors), max, width, height),
      labels: series.filter((_, index) => index === 0 || index === series.length - 1 || index % Math.max(1, Math.ceil(series.length / 8)) === 0),
    }
  }, [series, previousSeries])

  return (
    <DashboardPanel title="Audience du site" icon={Activity} className="min-h-admin-panel-tall">
      <div className="mb-2 flex flex-wrap items-center justify-end gap-x-4 gap-y-1 text-[11px] text-admin-ink">
        <span className="flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-full bg-[#dfa719]" />Visiteurs uniques</span>
        <span className="flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-full bg-[#20232b]" />Pages vues</span>
        <span className="flex items-center gap-2"><i className="w-4 border-t-2 border-dashed border-[#b9b9b9]" />Période précédente</span>
      </div>
      {loading ? <p className="py-16 text-center text-xs text-admin-muted">Chargement des données…</p> : series.length ? (
        <div className="w-full">
          <div className="relative pl-10">
            <div className="absolute inset-y-0 left-0 flex flex-col justify-between pb-1 text-right text-admin-caption text-[#30343b]">
              {[chart.max, chart.max * .75, chart.max * .5, chart.max * .25, 0].map((tick) => <span key={tick}>{Math.round(tick).toLocaleString("fr-FR")}</span>)}
            </div>
            <svg viewBox="0 0 820 180" role="img" aria-label="Évolution des visiteurs uniques et des pages vues" className="h-admin-chart-height w-full overflow-visible">
              <defs><linearGradient id="koraAudienceGoldFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#dfa719" stopOpacity=".24"/><stop offset="100%" stopColor="#dfa719" stopOpacity=".015"/></linearGradient></defs>
              {[0,40,80,120,160].map((y) => <line key={y} x1="0" x2="820" y1={y} y2={y} stroke="#ececec" strokeWidth="1" />)}
              {series.length > 1 ? series.map((item,index) => {
                const x=index*820/(series.length-1)
                return <line key={item.label+index} x1={x} x2={x} y1="0" y2="160" stroke="#f2f2f2" strokeWidth="1" />
              }) : null}
              {series.length > 1 ? <path d={chart.visitors + " L 820 160 L 0 160 Z"} fill="url(#koraAudienceGoldFill)" /> : null}
              <path d={chart.visitors} fill="none" stroke="#dfa719" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round" />
              {series.length === 1 ? <circle cx="410" cy={160-(Number(series[0].visitors||0)/chart.max)*160} r="4" fill="#dfa719"/> : null}
              <path d={chart.views} fill="none" stroke="#20232b" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round" />
              {chart.previous ? <path d={chart.previous} fill="none" stroke="#b9b9b9" strokeWidth="2" strokeDasharray="5 5" strokeLinejoin="round" strokeLinecap="round" /> : null}
              {series.length === 1 ? <circle cx="410" cy={160-(Number(series[0].page_views||0)/chart.max)*160} r="4" fill="#20232b"/> : null}
            </svg>
          </div>
          <div className="ml-10 mt-1 flex justify-between text-admin-caption text-[#30343b]">
            {chart.labels.map((item,index) => <span key={item.label+index}>{item.label}</span>)}
          </div>
        </div>
      ) : <p className="py-16 text-center text-xs text-[#777]">Aucune visite mesurée sur cette période. Les données apparaîtront après consentement à la mesure d’audience.</p>}
    </DashboardPanel>
  )
}
