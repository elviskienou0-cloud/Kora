import { useMemo, useState } from "react"
import { Activity, BriefcaseBusiness, CalendarDays, CreditCard, RefreshCw, Users, UserRound, UserCog, ContactRound, ArrowUpRight, WalletCards, ClipboardList, Eye, Monitor, Smartphone, Tablet, Globe2, Bell, Search, ShieldCheck, Flag } from "lucide-react"
import { useAdminOverviewQuery } from "@/hooks/queries/useAdminOverviewQuery"
import { useAdminSiteAnalyticsQuery } from "@/hooks/queries/useAdminSiteAnalyticsQuery"
import MetricCard from "@/components/admin/dashboard/MetricCard"
import DashboardPanel from "@/components/admin/dashboard/DashboardPanel"

const number = (value) => new Intl.NumberFormat("fr-FR").format(Number(value || 0))
const money = (value) => new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(Number(value || 0)) + " FCFA"
const dateLabel = (value) => value ? new Date(value).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—"
const roleLabel = (role) => ({ client: "Client", manager: "Manager", admin: "Administrateur", super_admin: "Super administrateur" }[role] || role || "—")
const statusLabel = (status) => ({ pending: "En attente", accepted: "Acceptée", approved: "Approuvé", active: "Actif", in_progress: "En cours", completed: "Terminé", paid: "Payé", failed: "Échoué", cancelled: "Annulé", rejected: "Refusé" }[status] || status || "—")
const periods = [{value:"today",label:"24 h"},{value:"7d",label:"7 jours"},{value:"30d",label:"30 jours"},{value:"90d",label:"90 jours"},{value:"12m",label:"12 mois"}]
const localDate = (date) => new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0,10)
const shiftDate = (days) => { const d = new Date(); d.setDate(d.getDate() + days); return localDate(d) }

function Empty({ children = "Aucune donnée disponible." }) {
  return <p className="py-7 text-center text-xs text-admin-muted">{children}</p>
}
function MiniTable({ headers, children, empty }) {
  const hasRows = Array.isArray(children) ? children.length > 0 : Boolean(children)
  return <div className="overflow-x-auto">{hasRows ? <table className="w-full min-w-[420px] text-left text-admin-small"><thead className="bg-admin-track/60 text-admin-ink"><tr>{headers.map((h)=><th key={h} className="px-2.5 py-2 font-semibold">{h}</th>)}</tr></thead><tbody>{children}</tbody></table> : <Empty>{empty}</Empty>}</div>
}
function AnalyticsChart({ series = [], loading }) {
  const chart = useMemo(() => {
    const max = Math.max(1, ...series.map(x => Number(x.visitors) || 0))
    const points = series.map((x,i) => {
      const px = series.length > 1 ? i * 700 / (series.length - 1) : 350
      const py = 180 - (Number(x.visitors || 0) / max) * 165
      return {x:px,y:py}
    })
    return {max,path:points.map((p,i)=>(i?"L":"M")+" "+p.x.toFixed(1)+" "+p.y.toFixed(1)).join(" "),points}
  },[series])
  if (loading) return <Empty>Chargement des visiteurs…</Empty>
  if (!series.length) return <Empty>Aucune visite enregistrée sur cette période.</Empty>
  return <div className="min-w-0">
    <div className="relative pl-8"><div className="absolute inset-y-0 left-0 flex flex-col justify-between pb-1 text-[10px] text-admin-muted">{[chart.max,Math.round(chart.max*.66),Math.round(chart.max*.33),0].map((v,i)=><span key={i}>{number(v)}</span>)}</div>
      <svg viewBox="0 0 700 190" className="h-[210px] w-full overflow-visible" role="img" aria-label="Visiteurs uniques par période">
        {[15,70,125,180].map(y=><line key={y} x1="0" x2="700" y1={y} y2={y} stroke="currentColor" opacity=".12" strokeDasharray="4 5"/> )}
        <path d={chart.path} fill="none" stroke="#D99B16" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
        {chart.points.map((p,i)=><circle key={i} cx={p.x} cy={p.y} r="3.5" fill="#D99B16"/>)}
      </svg>
    </div>
    <div className="ml-8 flex justify-between gap-2 text-[10px] text-admin-muted">{series.map((x,i)=><span key={i}>{x.label}</span>)}</div>
  </div>
}
function Breakdown({items=[],nameKey,valueKey="visits"}) {
  return items.length ? <div className="space-y-2.5">{items.slice(0,5).map((item,i)=><div key={i} className="flex items-center gap-3 text-xs"><span className="min-w-0 flex-1 truncate text-admin-ink">{item[nameKey] || "Autre"}</span><span className="tabular-nums text-admin-muted">{number(item[valueKey])}</span></div>)}</div> : <Empty>Aucune donnée sur cette période.</Empty>
}

export default function AdminDashboardView({ onNavigate }) {
  const [period,setPeriod] = useState("7d")
  const [custom,setCustom] = useState(false)
  const [startDate,setStartDate] = useState(()=>shiftDate(-6))
  const [endDate,setEndDate] = useState(()=>shiftDate(0))
  const validRange = startDate && endDate && startDate <= endDate
  const analyticsPeriod = period === "90d" ? "custom" : period
  const analyticsArgs = custom || period === "90d"
    ? {period:"custom",startDate:validRange ? startDate+"T00:00:00.000Z" : null,endDate:validRange ? endDate+"T23:59:59.999Z" : null,enabled:validRange}
    : {period:analyticsPeriod}
  const {data:analytics,isLoading:analyticsLoading,isFetching:analyticsFetching,error:analyticsError,refetch:refetchAnalytics} = useAdminSiteAnalyticsQuery(analyticsArgs)
  const {data,isLoading,isFetching,error,refetch} = useAdminOverviewQuery()
  const totals = data?.totals || {}
  const summary = analytics?.summary || {}
  const recentUsers = data?.recent_users || []
  const recentRequests = data?.recent_requests || []
  const recentPayments = data?.recent_payments || []
  const paymentsPrevious = Number(data?.previous?.payments_prev_month || 0)
  const paymentsCurrent = Number(totals.payments_month || 0)
  const paymentDelta = paymentsPrevious > 0 ? ((paymentsCurrent-paymentsPrevious)/paymentsPrevious)*100 : null
  const refresh = () => Promise.all([refetch(),refetchAnalytics()])
  const livePages = analytics?.live_pages || []
  const currentSeries = analytics?.series || []

  return <div className="kora-admin-dashboard space-y-4">
    <header className="flex flex-wrap items-center gap-3">
      <div className="min-w-0"><p className="text-xs text-admin-muted">Administration <span className="px-1">/</span><span className="font-semibold text-admin-ink">Vue d’ensemble</span></p><h1 className="mt-2 text-[30px] font-extrabold tracking-tight text-admin-ink">Vue d’ensemble</h1><p className="mt-1 text-sm text-admin-muted">Pilotage de l’activité réelle de KORA</p></div>
      <div className="ml-auto flex flex-wrap items-center gap-2"><button type="button" onClick={refresh} disabled={isFetching||analyticsFetching} className="inline-flex h-10 items-center gap-2 rounded-xl border border-admin-border bg-admin-panel px-3 text-xs font-semibold text-admin-ink hover:bg-admin-track disabled:opacity-60"><RefreshCw className={"h-4 w-4 "+(isFetching||analyticsFetching?"animate-spin":"")}/>Actualiser</button><button type="button" onClick={()=>onNavigate?.("payments")} className="h-10 rounded-xl bg-[#D99B16] px-4 text-xs font-bold text-[#17130B] hover:bg-[#c88b0d]">Voir les paiements</button></div>
    </header>
    {(error||analyticsError)&&<div role="alert" className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-700">{error?.message||analyticsError?.message||"Impossible de charger les statistiques."}</div>}
    <section aria-label="Indicateurs principaux" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
      <MetricCard icon={Users} label="Utilisateurs" value={isLoading?"…":number(totals.users)} note="Tous les comptes"/>
      <MetricCard icon={UserRound} label="Clients" value={isLoading?"…":number(totals.clients)} note="Comptes clients"/>
      <MetricCard icon={UserCog} label="Managers" value={isLoading?"…":number(totals.managers)} note="Comptes managers"/>
      <MetricCard icon={ContactRound} label="Talents" value={isLoading?"…":number(totals.talents)} note="Profils enregistrés"/>
      <MetricCard icon={BriefcaseBusiness} label="Projets actifs" value={isLoading?"…":number(totals.active_projects)} note="En cours de réalisation"/>
    </section>
    <DashboardPanel title="Visiteurs" icon={Eye} className="p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1 rounded-xl border border-admin-border bg-admin-track/50 p-1">{periods.map(p=><button key={p.value} type="button" aria-pressed={!custom&&period===p.value} onClick={()=>{setCustom(false);setPeriod(p.value)}} className={"rounded-lg px-3 py-2 text-[11px] font-semibold "+(!custom&&period===p.value?"bg-[#D99B16] text-[#17130B]":"text-admin-muted hover:bg-admin-panel")}>{p.label}</button>)}</div>
        <button type="button" onClick={()=>setCustom(v=>!v)} className={"inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-xs font-semibold "+(custom?"border-[#D99B16] text-admin-gold":"border-admin-border text-admin-ink")}><CalendarDays className="h-4 w-4"/>Dates</button>
        {custom&&<div className="flex flex-wrap items-center gap-2 text-xs text-admin-muted"><label>Du <input type="date" value={startDate} max={endDate} onChange={e=>setStartDate(e.target.value)} className="ml-1 rounded-lg border border-admin-border bg-admin-panel px-2 py-2 text-admin-ink"/></label><label>Au <input type="date" value={endDate} min={startDate} max={shiftDate(0)} onChange={e=>setEndDate(e.target.value)} className="ml-1 rounded-lg border border-admin-border bg-admin-panel px-2 py-2 text-admin-ink"/></label><button type="button" disabled={!validRange} onClick={()=>refetchAnalytics()} className="rounded-lg bg-[#D99B16] px-3 py-2 font-bold text-[#17130B] disabled:opacity-40">Appliquer</button></div>}
      </div>
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[250px_minmax(0,1fr)]">
        <div className="flex flex-col gap-3">
          <div><p className="text-xs font-medium text-admin-muted">Visiteurs sur la période</p><p className="mt-1 text-4xl font-extrabold tracking-tight tabular-nums text-admin-ink">{analyticsLoading?"…":number(summary.unique_visitors)}</p><p className="mt-1 text-[11px] text-admin-muted">Visiteurs uniques enregistrés</p></div>
          <div className="flex items-center justify-between rounded-xl border border-admin-border bg-admin-track/40 px-3 py-3"><span className="text-xs text-admin-ink">Pages vues</span><strong className="text-sm tabular-nums text-admin-ink">{analyticsLoading?"…":number(summary.page_views)}</strong></div>
          <div className="flex items-center justify-between rounded-xl border border-admin-border bg-admin-track/40 px-3 py-3"><span className="text-xs text-admin-ink">Visiteurs en direct</span><strong className="text-sm tabular-nums text-admin-ink">{analyticsLoading?"…":number(summary.live_visitors)}</strong></div>
          <div className="flex items-center justify-between rounded-xl border border-admin-border bg-admin-track/40 px-3 py-3"><span className="text-xs text-admin-ink">Sessions</span><strong className="text-sm tabular-nums text-admin-ink">{analyticsLoading?"…":number(summary.sessions)}</strong></div>
          <p className="text-[10px] text-admin-muted">Les statistiques sont agrégées à partir des visites anonymisées consenties.</p>
        </div>
        <AnalyticsChart series={currentSeries} loading={analyticsLoading}/>
      </div>
      {livePages.length>0&&<div className="mt-4 border-t border-admin-border pt-3"><p className="mb-2 text-xs font-semibold text-admin-ink">Pages consultées en direct</p><div className="flex flex-wrap gap-2">{livePages.map((x,i)=><span key={i} className="rounded-lg border border-admin-border bg-admin-track/40 px-3 py-2 text-[11px] text-admin-ink">{x.path} <b className="ml-1">{x.visitors}</b></span>)}</div></div>}
    </DashboardPanel>
    <section className="grid grid-cols-1 gap-3 xl:grid-cols-[minmax(0,1.6fr)_minmax(280px,1fr)]">
      <DashboardPanel title="Paiements du mois" icon={WalletCards} className="bg-gradient-to-br from-admin-panel to-admin-track/50">
        <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-4xl font-extrabold tracking-tight tabular-nums text-admin-ink">{isLoading?"…":money(totals.payments_month)}</p><p className="mt-1 text-xs text-admin-muted">Paiements confirmés ce mois-ci</p></div>{paymentDelta!==null&&<span className={"rounded-full px-3 py-1.5 text-xs font-bold "+(paymentDelta>=0?"bg-emerald-500/10 text-emerald-600":"bg-red-500/10 text-red-600")}>{paymentDelta>=0?"+":""}{paymentDelta.toLocaleString("fr-FR",{maximumFractionDigits:1})}% vs mois précédent</span>}</div>
        <div className="mt-5 flex items-center justify-between border-t border-admin-border pt-3 text-xs"><span className="text-admin-muted">Devise</span><strong className="text-admin-ink">{totals.payments_currency||"FCFA"}</strong></div>
      </DashboardPanel>
      <DashboardPanel title="À traiter" icon={ClipboardList}>
        <div className="space-y-2">
          {[{label:"Paiements",detail:"Consulter les transactions",view:"payments",icon:CreditCard},{label:"Badges vérifiés",detail:"Demandes de vérification",view:"verification",icon:ShieldCheck},{label:"Signalements",detail:"Contenus signalés",view:"moderation",icon:Flag}].map(item=><button key={item.view} type="button" onClick={()=>onNavigate?.(item.view)} className="flex w-full items-center gap-3 rounded-xl border border-admin-border px-3 py-3 text-left hover:bg-admin-track"><item.icon className="h-4 w-4 text-admin-gold"/><span className="min-w-0 flex-1"><b className="block text-xs text-admin-ink">{item.label}</b><span className="text-[11px] text-admin-muted">{item.detail}</span></span><ArrowUpRight className="h-4 w-4 text-admin-muted"/></button>)}</div>
      </DashboardPanel>
    </section>
    <section className="grid grid-cols-1 gap-3 xl:grid-cols-[minmax(0,1.6fr)_minmax(280px,1fr)]">
      <DashboardPanel title="Évolution des inscriptions" icon={Activity}>
        {data?.series?.length?<div className="grid grid-cols-7 gap-2">{data.series.map((x,i)=><div key={x.day+i} className="min-w-0 text-center"><div className="flex h-28 items-end justify-center gap-1 rounded-lg bg-admin-track/40 px-1 pb-1"><div title={"Clients : "+x.clients} className="w-2.5 rounded-t bg-[#D99B16]" style={{height:Math.max(3,Number(x.clients||0)/Math.max(1,...data.series.map(y=>Math.max(y.clients||0,y.managers||0)))*100)+"%"}}/><div title={"Managers : "+x.managers} className="w-2.5 rounded-t bg-admin-ink/70" style={{height:Math.max(3,Number(x.managers||0)/Math.max(1,...data.series.map(y=>Math.max(y.clients||0,y.managers||0)))*100)+"%"}}/></div><span className="mt-1 block truncate text-[9px] text-admin-muted">{x.day}</span></div>)}</div>:<Empty>Les inscriptions apparaîtront ici dès qu’un compte sera créé.</Empty>}
        <div className="mt-3 flex gap-4 text-[11px] text-admin-muted"><span><i className="mr-1.5 inline-block h-2 w-2 rounded-full bg-[#D99B16]"/>Clients</span><span><i className="mr-1.5 inline-block h-2 w-2 rounded-full bg-admin-ink/70"/>Managers</span></div>
      </DashboardPanel>
      <DashboardPanel title="Accès rapides" icon={ArrowUpRight}>
        <div className="space-y-2">{[{label:"Gérer les utilisateurs",detail:number(totals.users)+" comptes",view:"users"},{label:"Suivre les talents",detail:number(totals.talents)+" profils",view:"talents"},{label:"Consulter les projets",detail:number(totals.active_projects)+" actifs",view:"projects"},{label:"Suivre les paiements",detail:money(totals.payments_month),view:"payments"}].map(x=><button key={x.view} type="button" onClick={()=>onNavigate?.(x.view)} className="flex w-full items-center justify-between gap-3 rounded-xl border border-admin-border px-3 py-3 text-left hover:bg-admin-track"><span><b className="block text-xs text-admin-ink">{x.label}</b><span className="text-[11px] text-admin-muted">{x.detail}</span></span><ArrowUpRight className="h-4 w-4 text-admin-muted"/></button>)}</div>
      </DashboardPanel>
    </section>
    <section className="grid grid-cols-1 gap-3 xl:grid-cols-3">
      <DashboardPanel title="Derniers comptes inscrits" icon={Users} action={<button type="button" onClick={()=>onNavigate?.("users")} className="text-[11px] font-semibold text-admin-gold-dark hover:underline">Voir tout</button>}>
        <MiniTable headers={["Compte","Rôle","Date"]} empty="Aucun compte enregistré.">{recentUsers.map(user=><tr key={user.id} className="border-t border-admin-border"><td className="max-w-[120px] truncate px-2.5 py-2 font-medium">{user.name||"Utilisateur"}</td><td className="px-2.5 py-2">{roleLabel(user.role)}</td><td className="whitespace-nowrap px-2.5 py-2 text-admin-muted">{dateLabel(user.created_at)}</td></tr>)}</MiniTable>
      </DashboardPanel>
      <DashboardPanel title="Demandes récentes" icon={ClipboardList} action={<button type="button" onClick={()=>onNavigate?.("requests")} className="text-[11px] font-semibold text-admin-gold-dark hover:underline">Voir tout</button>}>
        <MiniTable headers={["Client","Talent","État"]} empty="Aucune demande enregistrée.">{recentRequests.map(x=><tr key={x.id} className="border-t border-admin-border"><td className="max-w-[90px] truncate px-2.5 py-2">{x.client_name}</td><td className="max-w-[90px] truncate px-2.5 py-2">{x.talent_name}</td><td className="whitespace-nowrap px-2.5 py-2">{statusLabel(x.status)}</td></tr>)}</MiniTable>
      </DashboardPanel>
      <DashboardPanel title="Paiements récents" icon={CreditCard} action={<button type="button" onClick={()=>onNavigate?.("payments")} className="text-[11px] font-semibold text-admin-gold-dark hover:underline">Voir tout</button>}>
        <MiniTable headers={["Payeur","Montant","État"]} empty="Aucun paiement enregistré.">{recentPayments.map(x=><tr key={x.id} className="border-t border-admin-border"><td className="max-w-[90px] truncate px-2.5 py-2">{x.payer_name}</td><td className="whitespace-nowrap px-2.5 py-2 tabular-nums">{money(x.amount)}</td><td className="whitespace-nowrap px-2.5 py-2">{statusLabel(x.status)}</td></tr>)}</MiniTable>
      </DashboardPanel>
    </section>
    <p className="text-[10px] text-admin-muted">Données opérationnelles issues de Supabase. Dernière synchronisation : {dateLabel(data?.generated_at)}.</p>
  </div>
}
