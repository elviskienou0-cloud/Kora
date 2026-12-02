import { useState } from "react"
import { BarChart3, CalendarDays, Eye, RefreshCw, Rocket, Users, UserRoundPlus } from "lucide-react"
import { useAdminOverviewQuery } from "@/hooks/queries/useAdminOverviewQuery"
import { useAdminSiteAnalyticsQuery } from "@/hooks/queries/useAdminSiteAnalyticsQuery"
import MetricCard from "@/components/admin/dashboard/MetricCard"
import AudienceChart from "@/components/admin/dashboard/AudienceChart"
import LiveVisitorsPanel from "@/components/admin/dashboard/LiveVisitorsPanel"
import { TopPagesPanel, TrafficSourcesPanel, DevicesPanel } from "@/components/admin/dashboard/TrafficBreakdown"
import CountriesPanel from "@/components/admin/dashboard/CountriesPanel"
import RecentActivityTable from "@/components/admin/dashboard/RecentActivityTable"

const periods = [
  { value: "today", label: "Aujourd’hui" },
  { value: "7d", label: "7 jours" },
  { value: "30d", label: "30 jours" },
  { value: "12m", label: "12 mois" },
  { value: "custom", label: "Personnalisé" },
]
const number = (value) => new Intl.NumberFormat("fr-FR").format(Number(value || 0))
const changeLabel = (current, previous) => {
  if (previous === null || previous === undefined) return null
  const before = Number(previous) || 0
  const now = Number(current) || 0
  if (before === 0) return now > 0 ? "Nouveau" : null
  const change = ((now - before) / before) * 100
  return (change > 0 ? "+" : "") + change.toLocaleString("fr-FR", { maximumFractionDigits: 1 }) + "%"
}
const localDate = (date) => new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 10)
const today = () => localDate(new Date())

export default function AdminDashboardView({ onNavigate }) {
  const [period, setPeriod] = useState("30d")
  const [startDate, setStartDate] = useState(() => {
    const date = new Date()
    date.setDate(date.getDate() - 29)
    return localDate(date)
  })
  const [endDate, setEndDate] = useState(today)
  const validCustomRange = Boolean(startDate && endDate && startDate <= endDate)
  const args = period === "custom"
    ? { period, startDate: validCustomRange ? `${startDate}T00:00:00.000Z` : null, endDate: validCustomRange ? `${endDate}T00:00:00.000Z` : null, enabled: validCustomRange }
    : { period }
  const { data: analytics, isLoading: analyticsLoading, isFetching: analyticsFetching, error: analyticsError, refetch: refetchAnalytics } = useAdminSiteAnalyticsQuery(args)
  const { data: overview, isLoading: overviewLoading, isFetching: overviewFetching, error: overviewError, refetch: refetchOverview } = useAdminOverviewQuery()
  const summary = analytics?.summary || {}
  const totals = overview?.totals || {}
  const refreshing = analyticsFetching || overviewFetching
  const refreshDashboard = () => Promise.all([refetchAnalytics(), refetchOverview()])

  return (
    <div className="kora-admin-dashboard space-y-3.5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="flex items-center gap-3 text-[29px] font-bold leading-tight tracking-tight text-admin-ink">
            <BarChart3 className="h-[34px] w-[34px] shrink-0 text-admin-gold" strokeWidth={2.6} />
            Vue d’ensemble
          </h1>
          <p className="mt-1 pl-[47px] text-[15px] text-[#242832]">Pilotez l’activité et la croissance de KORA</p>
        </div>
        <div className="flex max-w-full flex-wrap items-center gap-2">
          <button type="button" onClick={refreshDashboard} disabled={refreshing} className="inline-flex h-9 items-center gap-2 rounded-full border border-[#e7e7e7] bg-white px-3 text-xs font-medium text-[#343741] transition hover:bg-[#f7f7f7] disabled:cursor-wait disabled:opacity-60">
            <RefreshCw className={"h-3.5 w-3.5 " + (refreshing ? "animate-spin" : "")}/> Actualiser
          </button>
          <div className="flex max-w-full items-center gap-1 overflow-x-auto rounded-full border border-[#e7e7e7] bg-admin-panel p-1">
          {periods.map((item) => <button key={item.value} type="button" onClick={() => setPeriod(item.value)} aria-pressed={period === item.value} className={`shrink-0 rounded-full px-3.5 py-2 text-[12px] font-medium transition-colors ${period === item.value ? "bg-[#d99b16] text-white shadow-sm" : "text-[#20232b] hover:bg-[#f5f5f5]"}`}>{item.label}</button>)}
          <button type="button" onClick={() => setPeriod("custom")} aria-label="Choisir une période personnalisée" className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-[#20232b] hover:bg-[#f5f5f5]"><CalendarDays className="h-4 w-4"/></button>
          </div>
        </div>
      </header>

      {period === "custom" ? <div className="flex flex-wrap items-center gap-2 rounded-[10px] border border-admin-border bg-white p-3">
        <CalendarDays className="h-4 w-4 text-[#d99b16]"/>
        <label className="text-xs text-[#555]">Du <input type="date" value={startDate} max={endDate || today()} onChange={(event)=>setStartDate(event.target.value)} className="ml-1 rounded-md border border-[#dedede] px-2 py-1.5 text-xs"/></label>
        <label className="text-xs text-[#555]">Au <input type="date" value={endDate} min={startDate} max={today()} onChange={(event)=>setEndDate(event.target.value)} className="ml-1 rounded-md border border-[#dedede] px-2 py-1.5 text-xs"/></label>
        {!validCustomRange ? <span className="text-xs text-red-600">Sélectionne une plage de dates valide.</span> : null}
      </div> : null}

      {(analyticsError || overviewError) ? <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{analyticsError?.message || overviewError?.message || "Impossible de charger les statistiques."}</div> : null}

      <section aria-label="Indicateurs principaux" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard icon={Users} label="Visiteurs uniques" value={analyticsLoading ? "…" : analyticsError ? "—" : number(summary.unique_visitors)} trend={changeLabel(summary.unique_visitors, analytics?.previous_summary?.unique_visitors)} note="Sur la période sélectionnée"/>
        <MetricCard icon={Eye} label="Pages vues" value={analyticsLoading ? "…" : analyticsError ? "—" : number(summary.page_views)} trend={changeLabel(summary.page_views, analytics?.previous_summary?.page_views)} note="Consultations enregistrées"/>
        <MetricCard icon={UserRoundPlus} label="Utilisateurs inscrits" value={overviewLoading ? "…" : overviewError ? "—" : number(totals.users)} note="Comptes enregistrés"/>
        <MetricCard icon={Rocket} label="Projets actifs" value={overviewLoading ? "…" : overviewError ? "—" : number(totals.active_projects)} note="Projets en cours"/>
      </section>

      <section className="grid grid-cols-1 gap-3 xl:grid-cols-[minmax(0,3.05fr)_minmax(280px,1fr)]">
        <AudienceChart series={analytics?.series || []} previousSeries={analytics?.previous_series || []} loading={analyticsLoading}/>
        <LiveVisitorsPanel count={summary.live_visitors || 0} pages={analytics?.live_pages || []}/>
      </section>

      <section className="grid grid-cols-1 gap-3 xl:grid-cols-3">
        <TopPagesPanel items={analytics?.top_pages || []}/>
        <TrafficSourcesPanel items={analytics?.sources || []}/>
        <DevicesPanel items={analytics?.devices || []}/>
      </section>

      <section className="grid grid-cols-1 gap-3 xl:grid-cols-[minmax(0,.9fr)_minmax(0,1.1fr)]">
        <CountriesPanel items={analytics?.countries || []}/>
        <RecentActivityTable items={analytics?.recent_events || []} onViewAll={()=>onNavigate("audience")}/>
      </section>
      <p className="text-[10px] text-[#858585]">Mesure d’audience activée uniquement après consentement. Les pages d’administration sont exclues de la collecte.</p>
    </div>
  )
}
