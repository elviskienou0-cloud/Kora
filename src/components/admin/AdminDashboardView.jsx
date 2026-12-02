import { useMemo } from "react"
import { Activity, BriefcaseBusiness, CreditCard, RefreshCw, Users, UserRound, UserCog, ContactRound, ArrowUpRight, Clock3, WalletCards, ClipboardList } from "lucide-react"
import { useAdminOverviewQuery } from "@/hooks/queries/useAdminOverviewQuery"
import MetricCard from "@/components/admin/dashboard/MetricCard"
import DashboardPanel from "@/components/admin/dashboard/DashboardPanel"

const number = (value) => new Intl.NumberFormat("fr-FR").format(Number(value || 0))
const money = (value) => new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(Number(value || 0)) + " FCFA"
const dateLabel = (value) => value ? new Date(value).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—"
const roleLabel = (role) => ({ client: "Client", manager: "Manager", admin: "Administrateur", super_admin: "Super administrateur" }[role] || role || "—")
const statusLabel = (status) => ({ pending: "En attente", accepted: "Acceptée", approved: "Approuvé", active: "Actif", in_progress: "En cours", completed: "Terminé", paid: "Payé", failed: "Échoué", cancelled: "Annulé", rejected: "Refusé" }[status] || status || "—")

function Empty({ children = "Aucune donnée disponible." }) {
  return <p className="py-7 text-center text-xs text-admin-muted">{children}</p>
}

function MiniTable({ headers, children, empty }) {
  return <div className="overflow-x-auto">
    {children ? <table className="w-full min-w-[420px] text-left text-admin-small">
      <thead className="bg-admin-track/60 text-admin-ink"><tr>{headers.map((header) => <th key={header} className="px-2.5 py-2 font-semibold">{header}</th>)}</tr></thead>
      <tbody>{children}</tbody>
    </table> : <Empty>{empty}</Empty>}
  </div>
}

function GrowthChart({ series = [], loading }) {
  const chart = useMemo(() => {
    const max = Math.max(1, ...series.flatMap((item) => [Number(item.clients) || 0, Number(item.managers) || 0]))
    const width = 720
    const height = 170
    const path = (key) => series.map((item, index) => {
      const x = series.length > 1 ? index * width / (series.length - 1) : width / 2
      const y = height - (Number(item[key] || 0) / max) * height
      return (index ? "L" : "M") + " " + x.toFixed(1) + " " + y.toFixed(1)
    }).join(" ")
    return { max, clients: path("clients"), managers: path("managers") }
  }, [series])
  return <DashboardPanel title="Évolution des inscriptions" icon={Activity}>
    <div className="mb-3 flex flex-wrap gap-4 text-[11px] text-admin-muted">
      <span className="flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-full bg-[#d99b16]"/>Clients</span>
      <span className="flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-full bg-[#30343b]"/>Managers</span>
    </div>
    {loading ? <Empty>Chargement des statistiques…</Empty> : series.length ? <>
      <div className="relative pl-9">
        <div className="absolute inset-y-0 left-0 flex flex-col justify-between pb-1 text-[10px] text-admin-muted">
          {[chart.max, Math.round(chart.max * .75), Math.round(chart.max * .5), Math.round(chart.max * .25), 0].map((tick, index) => <span key={index}>{number(tick)}</span>)}
        </div>
        <svg viewBox="0 0 720 180" className="h-[210px] w-full overflow-visible" role="img" aria-label="Évolution cumulée des comptes clients et managers sur sept jours">
          {[0,42.5,85,127.5,170].map((y) => <line key={y} x1="0" x2="720" y1={y} y2={y} stroke="currentColor" opacity=".1" strokeDasharray="3 4"/>)}
          <path d={chart.clients} fill="none" stroke="#d99b16" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
          <path d={chart.managers} fill="none" stroke="#30343b" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
          {series.map((item,index) => {
            const x = series.length > 1 ? index * 720 / (series.length - 1) : 360
            return <g key={item.day}><circle cx={x} cy={170-(Number(item.clients||0)/chart.max)*170} r="3.5" fill="#d99b16"/><circle cx={x} cy={170-(Number(item.managers||0)/chart.max)*170} r="3.5" fill="#30343b"/></g>
          })}
        </svg>
      </div>
      <div className="ml-9 mt-1 flex justify-between text-[10px] text-admin-muted">{series.map((item,index)=><span key={item.day+index}>{item.day}</span>)}</div>
    </> : <Empty>Les inscriptions apparaîtront ici dès qu'un compte sera créé.</Empty>}
  </DashboardPanel>
}

export default function AdminDashboardView({ onNavigate }) {
  const { data, isLoading, isFetching, error, refetch } = useAdminOverviewQuery()
  const totals = data?.totals || {}
  const recentUsers = data?.recent_users || []
  const recentRequests = data?.recent_requests || []
  const recentPayments = data?.recent_payments || []
  const series = data?.series || []
  const paymentsPrevious = Number(data?.previous?.payments_prev_month || 0)
  const paymentsCurrent = Number(totals.payments_month || 0)
  const paymentDelta = paymentsPrevious > 0 ? ((paymentsCurrent - paymentsPrevious) / paymentsPrevious) * 100 : null

  return <div className="kora-admin-dashboard space-y-5">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-[28px] font-bold leading-tight tracking-tight text-admin-ink">Vue d’ensemble</h1>
        <p className="mt-1 text-sm text-admin-muted">Pilotage de l’activité réelle de KORA</p>
      </div>
      <button type="button" onClick={() => refetch()} disabled={isFetching} className="inline-flex h-9 items-center gap-2 rounded-full border border-admin-border bg-admin-panel px-3 text-xs font-medium text-admin-ink transition hover:bg-admin-track disabled:opacity-60">
        <RefreshCw className={"h-3.5 w-3.5 " + (isFetching ? "animate-spin" : "")}/> Actualiser
      </button>
    </header>

    {error ? <div role="alert" className="rounded-lg border border-red-300/60 bg-red-50 px-3 py-2 text-xs text-red-700">{error.message || "Impossible de charger les données administratives."}</div> : null}

    <section aria-label="Indicateurs KORA" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
      <MetricCard icon={Users} label="Utilisateurs" value={isLoading ? "…" : number(totals.users)} note="Tous les comptes" />
      <MetricCard icon={UserRound} label="Clients" value={isLoading ? "…" : number(totals.clients)} note="Comptes clients" />
      <MetricCard icon={UserCog} label="Managers" value={isLoading ? "…" : number(totals.managers)} note="Comptes managers" />
      <MetricCard icon={ContactRound} label="Talents" value={isLoading ? "…" : number(totals.talents)} note="Profils enregistrés" />
      <MetricCard icon={BriefcaseBusiness} label="Projets actifs" value={isLoading ? "…" : number(totals.active_projects)} note="En cours de réalisation" />
      <MetricCard icon={WalletCards} label="Paiements du mois" value={isLoading ? "…" : money(totals.payments_month)} note={paymentDelta === null ? "Montants encaissés" : (paymentDelta >= 0 ? "+" : "") + paymentDelta.toLocaleString("fr-FR", { maximumFractionDigits: 1 }) + "% vs mois précédent"} />
    </section>

    <section className="grid grid-cols-1 gap-3 xl:grid-cols-[minmax(0,1.65fr)_minmax(280px,.85fr)]">
      <GrowthChart series={series} loading={isLoading}/>
      <DashboardPanel title="Repères de gestion" icon={ClipboardList}>
        <div className="space-y-2">
          {[
            { label: "Gérer les utilisateurs", detail: number(totals.users) + " comptes", view: "users", icon: Users },
            { label: "Suivre les talents", detail: number(totals.talents) + " profils", view: "talents", icon: ContactRound },
            { label: "Consulter les projets", detail: number(totals.active_projects) + " actifs", view: "projects", icon: BriefcaseBusiness },
            { label: "Suivre les paiements", detail: money(totals.payments_month), view: "payments", icon: CreditCard },
          ].map((item) => <button key={item.view} type="button" onClick={() => onNavigate?.(item.view)} className="flex w-full items-center gap-3 rounded-lg border border-admin-border px-3 py-3 text-left transition hover:bg-admin-track">
            <item.icon className="h-4 w-4 shrink-0 text-admin-gold"/>
            <span className="min-w-0 flex-1"><span className="block text-xs font-semibold text-admin-ink">{item.label}</span><span className="mt-0.5 block text-[11px] text-admin-muted">{item.detail}</span></span>
            <ArrowUpRight className="h-4 w-4 text-admin-muted"/>
          </button>)}
        </div>
      </DashboardPanel>
    </section>

    <section className="grid grid-cols-1 gap-3 xl:grid-cols-3">
      <DashboardPanel title="Derniers comptes inscrits" icon={Users} action={<button type="button" onClick={() => onNavigate?.("users")} className="text-[11px] font-semibold text-admin-gold-dark hover:underline">Voir tout</button>}>
        <MiniTable headers={["Compte", "Rôle", "Date"]} empty="Aucun compte enregistré.">
          {recentUsers.length ? recentUsers.map((user) => <tr key={user.id} className="border-t border-admin-border"><td className="max-w-[130px] truncate px-2.5 py-2 font-medium">{user.name || "Utilisateur"}</td><td className="px-2.5 py-2">{roleLabel(user.role)}</td><td className="whitespace-nowrap px-2.5 py-2 text-admin-muted">{dateLabel(user.created_at)}</td></tr>) : null}
        </MiniTable>
      </DashboardPanel>
      <DashboardPanel title="Demandes récentes" icon={ClipboardList} action={<button type="button" onClick={() => onNavigate?.("requests")} className="text-[11px] font-semibold text-admin-gold-dark hover:underline">Voir tout</button>}>
        <MiniTable headers={["Client", "Talent", "État"]} empty="Aucune demande enregistrée.">
          {recentRequests.length ? recentRequests.map((request) => <tr key={request.id} className="border-t border-admin-border"><td className="max-w-[100px] truncate px-2.5 py-2">{request.client_name}</td><td className="max-w-[100px] truncate px-2.5 py-2">{request.talent_name}</td><td className="whitespace-nowrap px-2.5 py-2">{statusLabel(request.status)}</td></tr>) : null}
        </MiniTable>
      </DashboardPanel>
      <DashboardPanel title="Paiements récents" icon={CreditCard} action={<button type="button" onClick={() => onNavigate?.("payments")} className="text-[11px] font-semibold text-admin-gold-dark hover:underline">Voir tout</button>}>
        <MiniTable headers={["Payeur", "Montant", "État"]} empty="Aucun paiement enregistré.">
          {recentPayments.length ? recentPayments.map((payment) => <tr key={payment.id} className="border-t border-admin-border"><td className="max-w-[100px] truncate px-2.5 py-2">{payment.payer_name}</td><td className="whitespace-nowrap px-2.5 py-2 tabular-nums">{money(payment.amount)}</td><td className="whitespace-nowrap px-2.5 py-2">{statusLabel(payment.status)}</td></tr>) : null}
        </MiniTable>
      </DashboardPanel>
    </section>
    <p className="text-[10px] text-admin-muted">Données opérationnelles issues de Supabase. Dernière synchronisation : {dateLabel(data?.generated_at)}.</p>
  </div>
}
