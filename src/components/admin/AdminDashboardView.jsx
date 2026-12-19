import { useMemo, useState } from "react"
import { CalendarDays, ChevronRight, CreditCard, Flag, RefreshCw, ShieldCheck } from "lucide-react"
import { useAdminOverviewQuery } from "@/hooks/queries/useAdminOverviewQuery"
import { useAdminSiteAnalyticsQuery } from "@/hooks/queries/useAdminSiteAnalyticsQuery"

const number = (value) => new Intl.NumberFormat("fr-FR").format(Number(value || 0))
const money = (value) => new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(Number(value || 0)) + " FCFA"
const dateLabel = (value) => value ? new Date(value).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—"
const roleLabel = (role) => ({ client: "Client", manager: "Manager", admin: "Administrateur", superadmin: "DAN", super_admin: "DAN" }[role] || role || "—")
const statusLabel = (status) => ({ pending: "En attente", accepted: "Acceptée", approved: "Approuvé", active: "Actif", in_progress: "En cours", completed: "Terminé", paid: "Payé", failed: "Échoué", cancelled: "Annulé", rejected: "Refusé" }[status] || status || "—")
const periods = [{value:"today",label:"24 h"},{value:"7d",label:"7 jours"},{value:"30d",label:"30 jours"},{value:"90d",label:"90 jours"},{value:"12m",label:"12 mois"}]
const localDate = (date) => new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0,10)
const shiftDate = (days) => { const d = new Date(); d.setDate(d.getDate() + days); return localDate(d) }

function Empty({ children = "Aucune donnée disponible." }) {
  return <p className="py-8 text-center text-sm text-admin-muted">{children}</p>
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
      <svg viewBox="0 0 700 190" className="h-[180px] w-full overflow-visible" role="img" aria-label="Visiteurs uniques par période">
        {[15,70,125,180].map(y=><line key={y} x1="0" x2="700" y1={y} y2={y} stroke="currentColor" opacity=".12" strokeDasharray="4 5"/> )}
        <path d={chart.path} fill="none" stroke="#D99B16" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
        
      </svg>
    </div>
    <div className="ml-8 flex justify-between gap-2 text-[10px] text-admin-muted">{series.map((x,i)=><span key={i}>{x.label}</span>)}</div>
  </div>
}

const card = "rounded-2xl bg-admin-panel p-5 text-admin-ink ring-1 ring-admin-border/70"
const todayLabel = () => new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })

function Kpi({ label, value, extra }) {
  return (
    <div className="min-w-0 px-5 py-4">
      <p className="truncate text-[13px] text-admin-muted">{label}</p>
      <p className="mt-1 whitespace-nowrap text-[22px] font-bold leading-8 tracking-tight tabular-nums sm:text-[26px]">{value}</p>
      {extra}
    </div>
  )
}

function Segmented({ options, value, onChange }) {
  return (
    <div className="inline-flex max-w-full overflow-x-auto rounded-full bg-admin-track/70 p-1">
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}
          className={"h-8 shrink-0 whitespace-nowrap rounded-full px-3 text-xs font-semibold transition-colors " + (value === o.value ? "bg-admin-panel text-admin-ink shadow-sm" : "text-admin-muted hover:text-admin-ink")}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

function Row({ primary, secondary, right }) {
  return (
    <li className="flex items-center gap-3 border-t border-admin-border/70 py-3 first:border-t-0">
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{primary}</span>
        <span className="block truncate text-xs text-admin-muted">{secondary}</span>
      </span>
      <span className="shrink-0 text-xs text-admin-muted">{right}</span>
    </li>
  )
}

export default function AdminDashboardView({ onNavigate }) {
  const [period, setPeriod] = useState("7d")
  const [custom, setCustom] = useState(false)
  const [startDate, setStartDate] = useState(() => shiftDate(-6))
  const [endDate, setEndDate] = useState(() => shiftDate(0))
  const [recentTab, setRecentTab] = useState("users")
  const validRange = startDate && endDate && startDate <= endDate
  const analyticsPeriod = period === "90d" ? "custom" : period
  const analyticsArgs = custom || period === "90d"
    ? { period: "custom", startDate: validRange ? startDate + "T00:00:00.000Z" : null, endDate: validRange ? endDate + "T23:59:59.999Z" : null, enabled: validRange }
    : { period: analyticsPeriod }
  const { data: analytics, isLoading: analyticsLoading, isFetching: analyticsFetching, error: analyticsError, refetch: refetchAnalytics } = useAdminSiteAnalyticsQuery(analyticsArgs)
  const { data, isLoading, isFetching, error, refetch } = useAdminOverviewQuery()
  const totals = data?.totals || {}
  const summary = analytics?.summary || {}
  const paymentsPrevious = Number(data?.previous?.payments_prev_month || 0)
  const paymentsCurrent = Number(totals.payments_month || 0)
  const paymentDelta = paymentsPrevious > 0 ? ((paymentsCurrent - paymentsPrevious) / paymentsPrevious) * 100 : null
  const busy = isFetching || analyticsFetching
  const show = (value) => (isLoading ? "…" : value)
  const signups = data?.series || []
  const signupMax = Math.max(1, ...signups.map((x) => Math.max(Number(x.clients || 0), Number(x.managers || 0))))

  const recent = {
    users: { label: "Comptes", view: "users", empty: "Aucun compte pour l'instant.", rows: (data?.recent_users || []).map((u) => ({ id: u.id, primary: u.name || "Utilisateur", secondary: roleLabel(u.role), right: dateLabel(u.created_at) })) },
    requests: { label: "Demandes", view: "requests", empty: "Aucune demande pour l'instant.", rows: (data?.recent_requests || []).map((r) => ({ id: r.id, primary: `${r.client_name || "Client"} → ${r.talent_name || "Talent"}`, secondary: statusLabel(r.status), right: dateLabel(r.created_at) })) },
    payments: { label: "Paiements", view: "payments", empty: "Aucun paiement pour l'instant.", rows: (data?.recent_payments || []).map((p) => ({ id: p.id, primary: p.payer_name || "Payeur", secondary: statusLabel(p.status), right: money(p.amount) })) },
  }
  const current = recent[recentTab]

  return (
    <div className="kora-admin-dashboard mx-auto max-w-[1280px] space-y-5">
      <header className="flex items-end gap-3">
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-admin-muted first-letter:uppercase">{todayLabel()}</p>
          <h1 className="mt-1 text-[32px] font-bold leading-tight tracking-tight text-admin-ink">Vue d'ensemble</h1>
        </div>
        <button type="button" onClick={() => Promise.all([refetch(), refetchAnalytics()])} disabled={busy} aria-label="Actualiser les données"
          className="ml-auto grid h-10 w-10 place-items-center rounded-full bg-admin-panel text-admin-ink ring-1 ring-admin-border/70 hover:bg-admin-track disabled:opacity-60">
          <RefreshCw className={"h-4 w-4 " + (busy ? "animate-spin" : "")} />
        </button>
      </header>

      {(error || analyticsError) && <div role="alert" className="rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-700">{error?.message || analyticsError?.message || "Impossible de charger les statistiques."}</div>}

      <section aria-label="Indicateurs principaux" className="grid grid-cols-2 divide-admin-border/70 overflow-hidden rounded-2xl bg-admin-panel text-admin-ink ring-1 ring-admin-border/70 sm:grid-cols-3 xl:grid-cols-6 xl:divide-x">
        <Kpi label="Utilisateurs" value={show(number(totals.users))} />
        <Kpi label="Clients" value={show(number(totals.clients))} />
        <Kpi label="Managers" value={show(number(totals.managers))} />
        <Kpi label="Talents" value={show(number(totals.talents))} />
        <Kpi label="Projets actifs" value={show(number(totals.active_projects))} />
        <Kpi label="Encaissé ce mois" value={show(money(totals.payments_month))}
          extra={paymentDelta !== null && <p className={"mt-0.5 text-xs font-semibold " + (paymentDelta >= 0 ? "text-emerald-600" : "text-red-600")}>{paymentDelta >= 0 ? "+" : ""}{paymentDelta.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} % vs mois dernier</p>} />
      </section>

      <section className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(300px,1fr)]">
        <div className={card}>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="mr-auto text-[17px] font-semibold">Audience</h2>
            <Segmented options={periods} value={custom ? "" : period} onChange={(v) => { setCustom(false); setPeriod(v) }} />
            <button type="button" onClick={() => setCustom((v) => !v)} aria-pressed={custom} aria-label="Choisir des dates"
              className={"grid h-10 w-10 place-items-center rounded-full ring-1 " + (custom ? "bg-admin-ink text-admin-panel ring-admin-ink" : "text-admin-ink ring-admin-border hover:bg-admin-track")}>
              <CalendarDays className="h-4 w-4" />
            </button>
          </div>
          {custom && (
            <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-admin-muted">
              <label>Du <input type="date" value={startDate} max={endDate} onChange={(e) => setStartDate(e.target.value)} className="ml-1 h-9 rounded-lg bg-admin-track/60 px-2 text-admin-ink" /></label>
              <label>au <input type="date" value={endDate} min={startDate} max={shiftDate(0)} onChange={(e) => setEndDate(e.target.value)} className="ml-1 h-9 rounded-lg bg-admin-track/60 px-2 text-admin-ink" /></label>
              <button type="button" disabled={!validRange} onClick={() => refetchAnalytics()} className="h-9 rounded-full bg-[#D99B16] px-4 text-sm font-semibold text-[#17130B] disabled:opacity-40">Appliquer</button>
            </div>
          )}
          <dl className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[["Visiteurs uniques", summary.unique_visitors], ["Pages vues", summary.page_views], ["Sessions", summary.sessions]].map(([label, value]) => (
              <div key={label}><dt className="text-[13px] text-admin-muted">{label}</dt><dd className="mt-0.5 text-[22px] font-bold tabular-nums">{analyticsLoading ? "…" : number(value)}</dd></div>
            ))}
            <div><dt className="flex items-center gap-1.5 text-[13px] text-admin-muted"><span className="h-2 w-2 rounded-full bg-emerald-500" />En direct</dt><dd className="mt-0.5 text-[22px] font-bold tabular-nums">{analyticsLoading ? "…" : number(summary.live_visitors)}</dd></div>
          </dl>
          <div className="mt-5"><AnalyticsChart series={analytics?.series || []} loading={analyticsLoading} /></div>
        </div>

        <div className="flex flex-col gap-5">
          <div className={card}>
            <h2 className="text-[17px] font-semibold">À traiter</h2>
            <ul className="mt-2">
              {[{ label: "Paiements", view: "payments", icon: CreditCard }, { label: "Badges vérifiés", view: "moderation", icon: ShieldCheck }, { label: "Signalements", view: "moderation", icon: Flag }].map((item) => (
                <li key={item.label} className="border-t border-admin-border/70 first:border-t-0">
                  <button type="button" onClick={() => onNavigate?.(item.view)} className="flex w-full items-center gap-3 py-3 text-left text-sm font-medium hover:text-admin-gold-dark">
                    <item.icon className="h-[18px] w-[18px] text-admin-gold" />
                    <span className="flex-1">{item.label}</span>
                    <ChevronRight className="h-4 w-4 text-admin-muted" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <div className={card}>
            <div className="flex items-center gap-3">
              <h2 className="mr-auto text-[17px] font-semibold">Inscriptions</h2>
              <span className="flex items-center gap-1.5 text-xs text-admin-muted"><i className="h-2 w-2 rounded-full bg-[#D99B16]" />Clients</span>
              <span className="flex items-center gap-1.5 text-xs text-admin-muted"><i className="h-2 w-2 rounded-full bg-admin-ink/60" />Managers</span>
            </div>
            {signups.length ? (
              <div className="mt-4 grid grid-cols-7 gap-2">
                {signups.map((x, i) => (
                  <div key={x.day + i} className="min-w-0 text-center">
                    <div className="flex h-24 items-end justify-center gap-1">
                      <div title={"Clients : " + x.clients} className="w-2 rounded-full bg-[#D99B16]" style={{ height: Math.max(4, Number(x.clients || 0) / signupMax * 100) + "%" }} />
                      <div title={"Managers : " + x.managers} className="w-2 rounded-full bg-admin-ink/60" style={{ height: Math.max(4, Number(x.managers || 0) / signupMax * 100) + "%" }} />
                    </div>
                    <span className="mt-1.5 block truncate text-[11px] text-admin-muted">{x.day}</span>
                  </div>
                ))}
              </div>
            ) : <Empty>Pas encore d'inscription.</Empty>}
          </div>
        </div>
      </section>

      <section className={card}>
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="mr-auto text-[17px] font-semibold">Activité récente</h2>
          <Segmented options={Object.entries(recent).map(([value, r]) => ({ value, label: r.label }))} value={recentTab} onChange={setRecentTab} />
          <button type="button" onClick={() => onNavigate?.(current.view)} className="text-sm font-semibold text-admin-gold-dark hover:underline">Tout voir</button>
        </div>
        {current.rows.length ? <ul className="mt-2">{current.rows.map((r) => <Row key={r.id} {...r} />)}</ul> : <Empty>{current.empty}</Empty>}
      </section>

      <p className="text-xs text-admin-muted">Dernière synchronisation : {dateLabel(data?.generated_at)}.</p>
    </div>
  )
}
