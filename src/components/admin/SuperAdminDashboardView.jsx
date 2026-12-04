import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  Activity,
  BriefcaseBusiness,
  CalendarDays,
  ClipboardList,
  ContactRound,
  CreditCard,
  Download,
  Loader2,
  RefreshCw,
  ShieldCheck,
  UserRound,
  Users,
  UserCog,
  WalletCards,
} from "lucide-react"
import { supabase } from "@/lib/supabase"

const number = (value) => new Intl.NumberFormat("fr-FR").format(Number(value || 0))
const money = (value) => `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(Number(value || 0))} FCFA`
const dateTime = (value) => value
  ? new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(value))
  : "Date inconnue"

const ACTION_LABELS = {
  "payment.status_update": "Statut de paiement modifié",
  "talent.moderate": "Profil talent modéré",
  "user.delete": "Compte utilisateur supprimé",
  "user.suspend": "Compte utilisateur suspendu",
  "user.unsuspend": "Compte utilisateur réactivé",
  "subscription.update": "Abonnement modifié",
  "settings.update": "Paramètre modifié",
  "admin.invite": "Administrateur invité",
  "admin.permission_update": "Permissions administrateur modifiées",
}

function useSuperAdminDashboardQuery() {
  return useQuery({
    queryKey: ["superadmin-dashboard-reference"],
    staleTime: 30_000,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
    queryFn: async () => {
      const now = new Date()
      const firstMonth = new Date(now.getFullYear(), now.getMonth() - 11, 1)
      const since = firstMonth.toISOString()

      const [
        overviewResult,
        paymentsResult,
        subscriptionsResult,
        requestsResult,
        reportsResult,
        auditResult,
        pendingPaymentsResult,
      ] = await Promise.all([
        supabase.rpc("admin_dashboard_overview"),
        supabase.from("payments")
          .select("amount,status,paid_at,created_at,currency")
          .gte("created_at", since)
          .order("created_at", { ascending: true }),
        supabase.from("subscriptions")
          .select("plan,plan_id,status,ends_at,current_period_end,created_at")
          .order("created_at", { ascending: false }),
        supabase.from("requests").select("id", { count: "exact", head: true }),
        supabase.from("reports").select("id,status"),
        supabase.from("admin_audit_logs")
          .select("action,entity_type,created_at")
          .order("created_at", { ascending: false })
          .limit(5),
        supabase.from("payments").select("id", { count: "exact", head: true }).eq("status", "pending"),
      ])

      if (overviewResult.error) throw overviewResult.error

      return {
        overview: overviewResult.data || {},
        payments: paymentsResult.data || [],
        subscriptions: subscriptionsResult.data || [],
        requestsCount: requestsResult.error ? null : requestsResult.count ?? 0,
        reports: reportsResult.data || [],
        auditLogs: auditResult.data || [],
        pendingPaymentsCount: pendingPaymentsResult.error ? null : pendingPaymentsResult.count ?? 0,
        partialErrors: {
          payments: paymentsResult.error?.message || "",
          subscriptions: subscriptionsResult.error?.message || "",
          requests: requestsResult.error?.message || "",
          reports: reportsResult.error?.message || "",
          audit: auditResult.error?.message || "",
          pendingPayments: pendingPaymentsResult.error?.message || "",
        },
      }
    },
  })
}

function Panel({ title, children, className = "", action = null }) {
  return (
    <section className={`sa-panel min-w-0 ${className}`}>
      <div className="mb-4 flex items-center gap-3">
        <h2 className="sa-panel-title">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

function Metric({ icon: Icon, value, label, note, kind = "gold" }) {
  return (
    <article className="sa-metric">
      <span className={`sa-metric-icon ${kind}`}><Icon aria-hidden="true" /></span>
      <div className="min-w-0">
        <strong className="sa-metric-value">{value}</strong>
        <div className="sa-metric-label">{label}</div>
        {note ? <div className="sa-metric-note">{note}</div> : null}
      </div>
    </article>
  )
}

function FinancialChart({ payments, monthsCount }) {
  const months = useMemo(() => {
    const now = new Date()
    return Array.from({ length: monthsCount }, (_, index) => {
      const date = new Date(now.getFullYear(), now.getMonth() - (monthsCount - 1 - index), 1)
      return {
        key: `${date.getFullYear()}-${date.getMonth()}`,
        label: new Intl.DateTimeFormat("fr-FR", { month: "short" }).format(date).replace(".", ""),
        year: date.getFullYear(),
        month: date.getMonth(),
        paid: 0,
        pending: 0,
      }
    }).map((month) => {
      const matches = payments.filter((payment) => {
        const date = new Date(
          ["paid", "approved"].includes(String(payment.status).toLowerCase())
            ? payment.paid_at || payment.created_at
            : payment.created_at
        )
        return date.getFullYear() === month.year && date.getMonth() === month.month
      })
      for (const payment of matches) {
        const amount = Number(payment.amount || 0)
        if (["paid", "approved"].includes(String(payment.status).toLowerCase())) month.paid += amount
        if (String(payment.status).toLowerCase() === "pending") month.pending += amount
      }
      return month
    })
  }, [payments, monthsCount])

  const max = Math.max(1, ...months.flatMap((month) => [month.paid, month.pending]))
  const hasValues = months.some((month) => month.paid > 0 || month.pending > 0)

  if (!hasValues) {
    return <div className="sa-empty">Aucun paiement enregistré sur cette période.</div>
  }

  return (
    <div className="min-w-0">
      <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
        <span className="inline-flex items-center gap-2"><i className="sa-legend paid" /> Revenus encaissés <b>{money(months.reduce((sum, item) => sum + item.paid, 0))}</b></span>
        <span className="inline-flex items-center gap-2"><i className="sa-legend pending" /> En attente <b>{money(months.reduce((sum, item) => sum + item.pending, 0))}</b></span>
      </div>
      <div className="sa-chart">
        <div className="sa-chart-grid" aria-hidden="true"><span /><span /><span /><span /></div>
        <div className="sa-chart-bars">
          {months.map((month) => (
            <div className="sa-chart-month" key={month.key} title={`${month.label} ${month.year} · encaissé : ${money(month.paid)} · en attente : ${money(month.pending)}`}>
              <div className="sa-chart-columns">
                <span className="sa-chart-bar paid" style={{ height: `${Math.max(month.paid ? 4 : 0, month.paid / max * 100)}%` }} />
                <span className="sa-chart-bar pending" style={{ height: `${Math.max(month.pending ? 4 : 0, month.pending / max * 100)}%` }} />
              </div>
              <span className="sa-chart-label">{month.label}</span>
            </div>
          ))}
        </div>
      </div>
      <p className="sa-muted mt-3">Seuls les paiements confirmés sont comptabilisés dans les revenus. Les transactions en attente restent séparées.</p>
    </div>
  )
}

function SubscriptionCalendar({ subscriptions }) {
  const now = new Date()
  const year = now.getFullYear()
  const month = now.getMonth()
  const firstDayOffset = (new Date(year, month, 1).getDay() + 6) % 7
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const dueDays = new Set(
    subscriptions.map((item) => item.current_period_end || item.ends_at)
      .filter(Boolean)
      .map((value) => new Date(value))
      .filter((date) => date.getFullYear() === year && date.getMonth() === month)
      .map((date) => date.getDate())
  )
  const cells = [
    ...Array.from({ length: firstDayOffset }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ]
  const monthLabel = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric" }).format(now)

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="sa-muted">Échéances d'abonnements</span>
        <span className="sa-tag">{dueDays.size} date{dueDays.size > 1 ? "s" : ""}</span>
      </div>
      <div className="sa-calendar" aria-label={`Calendrier ${monthLabel}`}>
        {["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"].map((day) => <span className="weekday" key={day}>{day}</span>)}
        {cells.map((day, index) => day
          ? <span className={`day ${day === now.getDate() ? "today" : ""} ${dueDays.has(day) ? "due" : ""}`} key={`day-${day}`} title={dueDays.has(day) ? "Échéance d'abonnement" : undefined}>{day}{dueDays.has(day) ? <i /> : null}</span>
          : <span className="blank" key={`blank-${index}`} />)}
      </div>
      <p className="sa-muted mt-3">Mois en cours : {monthLabel}</p>
    </div>
  )
}

function PlanBreakdown({ subscriptions }) {
  const plans = [
    { id: "free", label: "FREE" },
    { id: "pro", label: "PRO" },
    { id: "business", label: "BUSINESS" },
  ]
  const counts = plans.map((plan) => ({
    ...plan,
    count: subscriptions.filter((subscription) => {
      const key = String(subscription.plan_id || subscription.plan || "").toLowerCase()
      return key === plan.id || key.includes(plan.id)
    }).length,
  }))
  const max = Math.max(1, ...counts.map((item) => item.count))

  return (
    <div className="space-y-4">
      {counts.map((plan) => (
        <div key={plan.id}>
          <div className="mb-2 flex items-center justify-between text-sm font-semibold">
            <span>{plan.label}</span>
            <span className="sa-muted">{number(plan.count)}</span>
          </div>
          <div className="sa-plan-track"><span style={{ width: `${plan.count / max * 100}%` }} /></div>
        </div>
      ))}
      <p className="sa-muted">Répartition des abonnements enregistrés, tous statuts confondus.</p>
    </div>
  )
}

function AlertList({ data }) {
  const pendingPayments = data.pendingPaymentsCount
  const openReports = data.reports.filter((report) => !["resolved", "dismissed", "closed", "rejected"].includes(String(report.status || "").toLowerCase())).length
  const now = Date.now()
  const expiringSoon = data.subscriptions.filter((subscription) => {
    const status = String(subscription.status || "").toLowerCase()
    const end = subscription.current_period_end || subscription.ends_at
    if (!["active", "trialing"].includes(status) || !end) return false
    const remaining = new Date(end).getTime() - now
    return remaining >= 0 && remaining <= 7 * 24 * 60 * 60 * 1000
  }).length
  const items = [
    { label: "Paiements en attente", description: "À vérifier dans les transactions", count: pendingPayments, error: data.partialErrors.pendingPayments },
    { label: "Signalements à traiter", description: "Modération des profils et contenus", count: data.partialErrors.reports ? null : openReports, error: data.partialErrors.reports },
    { label: "Abonnements à renouveler", description: "Échéance dans les 7 prochains jours", count: data.partialErrors.subscriptions ? null : expiringSoon, error: data.partialErrors.subscriptions },
  ]
  const needsAttention = items.some((item) => item.count > 0 || item.error)

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="sa-panel-title">Alertes</h2>
        <span className={`sa-tag ${needsAttention ? "warning" : "success"}`}>{needsAttention ? "À surveiller" : "À jour"}</span>
      </div>
      {items.map((item) => (
        <div className="sa-list-row" key={item.label}>
          <span className="min-w-0">
            <b>{item.label}</b>
            <small>{item.error ? "Donnée indisponible" : item.description}</small>
          </span>
          <span className={`sa-count ${item.count > 0 ? "warning" : ""}`}>{item.error ? "—" : number(item.count)}</span>
        </div>
      ))}
    </div>
  )
}

function RecentActivity({ logs, error }) {
  if (error) return <div className="sa-empty">Journal d'audit indisponible.</div>
  if (!logs.length) return <div className="sa-empty">Aucune activité administrative enregistrée.</div>

  return (
    <div>
      {logs.map((log, index) => (
        <div className="sa-list-row" key={`${log.created_at}-${index}`}>
          <span className="sa-activity-icon"><Activity size={16} /></span>
          <span className="min-w-0 flex-1">
            <b>{ACTION_LABELS[log.action] || String(log.action || "Action administrative").replaceAll(".", " ")}</b>
            <small>{log.entity_type || "Événement"} · {dateTime(log.created_at)}</small>
          </span>
        </div>
      ))}
    </div>
  )
}

function exportReport({ totals, subscriptions, payments, requestsCount }) {
  const rows = [
    ["Rapport de pilotage KORA", new Date().toLocaleString("fr-FR")],
    ["Indicateur", "Valeur"],
    ["Utilisateurs", totals.users ?? "—"],
    ["Clients", totals.clients ?? "—"],
    ["Managers", totals.managers ?? "—"],
    ["Talents", totals.talents ?? "—"],
    ["Projets actifs", totals.active_projects ?? "—"],
    ["Demandes", requestsCount ?? "Indisponible"],
    ["Abonnements enregistrés", subscriptions.length],
    ["Revenus encaissés ce mois", totals.payments_month ?? "—"],
    ["Devise", "FCFA"],
    [],
    ["Date", "Statut", "Montant", "Devise"],
    ...payments.map((payment) => [payment.paid_at || payment.created_at, payment.status, payment.amount, payment.currency || "XOF"]),
  ]
  const csv = rows.map((row) => row.map((cell) => {
    const value = String(cell ?? "").replaceAll('"', '""')
    return `"${value}"`
  }).join(";")).join("\r\n")
  const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = `kora-rapport-superadmin-${new Date().toISOString().slice(0, 10)}.csv`
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}

export default function SuperAdminDashboardView() {
  const { data, isLoading, isFetching, error, refetch } = useSuperAdminDashboardQuery()
  const [monthsCount, setMonthsCount] = useState(12)
  const overview = data?.overview || {}
  const totals = overview.totals || {}
  const subscriptions = data?.subscriptions || []
  const payments = data?.payments || []
  const activeSubscriptions = subscriptions.filter((item) => {
    const status = String(item.status || "").toLowerCase()
    const end = item.current_period_end || item.ends_at
    return ["active", "trialing"].includes(status) && (!end || new Date(end).getTime() >= Date.now())
  })
  const partialErrors = data?.partialErrors || {}
  const hasPartialError = Object.values(partialErrors).some(Boolean)

  return (
    <div className="kora-superadmin-dashboard space-y-5">
      <header className="sa-page-heading">
        <div>
          <div className="sa-eyebrow">KORA <span>/</span> PILOTAGE GLOBAL</div>
          <h1>Vue d'ensemble</h1>
          <p>Pilotage de toute la plateforme KORA</p>
        </div>
        <div className="sa-heading-actions">
          <label className="sa-period-button">
            <CalendarDays size={18} />
            <span>Changer la période<small>{new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric" }).format(new Date())}</small></span>
            <select aria-label="Période du graphique financier" value={monthsCount} onChange={(event) => setMonthsCount(Number(event.target.value))}>
              <option value={6}>6 mois</option>
              <option value={12}>12 mois</option>
            </select>
          </label>
          <button type="button" className="sa-export-button" onClick={() => exportReport({ totals, subscriptions, payments, requestsCount: data?.requestsCount })} disabled={!data || isLoading}>
            <Download size={17} /> Exporter le rapport
          </button>
        </div>
      </header>

      {error ? <div className="sa-error" role="alert">Impossible de charger les indicateurs principaux : {error.message}</div> : null}
      {hasPartialError ? <div className="sa-notice" role="status">Certaines rubriques sont temporairement indisponibles. Les données manquantes ne sont pas remplacées par des zéros.</div> : null}

      <section className="sa-grid sa-grid-four" aria-label="Indicateurs principaux">
        <Metric icon={Users} value={isLoading ? "…" : number(totals.users)} label="Utilisateurs" note="Tous les comptes KORA" />
        <Metric icon={WalletCards} value={isLoading ? "…" : money(totals.payments_month)} label="Revenus encaissés" note="Paiements confirmés · mois en cours" />
        <Metric icon={UserRound} value={isLoading ? "…" : number(totals.clients)} label="Clients" note="Comptes clients" />
        <Metric icon={UserCog} value={isLoading ? "…" : number(totals.managers)} label="Managers" note="Comptes managers" />
      </section>

      <section className="sa-grid sa-grid-main">
        <Panel title="Finances" className="sa-finance-panel" action={<span className="sa-period-tag">{monthsCount} derniers mois</span>}>
          {isLoading ? <div className="sa-empty"><Loader2 className="animate-spin" size={18} /> Chargement des paiements…</div> : partialErrors.payments ? <div className="sa-empty">Données financières indisponibles.</div> : <FinancialChart payments={payments} monthsCount={monthsCount} />}
        </Panel>
        <Panel title="Calendrier" className="sa-calendar-panel">
          {isLoading ? <div className="sa-empty"><Loader2 className="animate-spin" size={18} /></div> : partialErrors.subscriptions ? <div className="sa-empty">Échéances indisponibles.</div> : <SubscriptionCalendar subscriptions={activeSubscriptions} />}
        </Panel>
      </section>

      <section className="sa-grid sa-grid-four" aria-label="Activité de la plateforme">
        <Metric icon={ContactRound} value={isLoading ? "…" : number(totals.talents)} label="Talents" note="Profils enregistrés" />
        <Metric icon={CreditCard} value={isLoading ? "…" : partialErrors.subscriptions ? "—" : number(activeSubscriptions.length)} label="Abonnements actifs" note="Actifs et périodes d'essai valides" />
        <Metric icon={BriefcaseBusiness} value={isLoading ? "…" : number(totals.active_projects)} label="Projets actifs" note="En cours de réalisation" />
        <Metric icon={ClipboardList} value={isLoading ? "…" : data?.requestsCount == null ? "—" : number(data.requestsCount)} label="Demandes" note="Toutes les demandes enregistrées" />
      </section>

      <section className="sa-grid sa-grid-bottom">
        <Panel title="Formules" className="sa-plan-panel">
          {isLoading ? <div className="sa-empty"><Loader2 className="animate-spin" size={18} /></div> : partialErrors.subscriptions ? <div className="sa-empty">Répartition indisponible.</div> : <PlanBreakdown subscriptions={subscriptions} />}
        </Panel>
        <div className="sa-panel">{isLoading ? <div className="sa-empty"><Loader2 className="animate-spin" size={18} /></div> : <AlertList data={data ? { ...data, subscriptions } : { pendingPaymentsCount: null, reports: [], subscriptions: [], partialErrors: {} }} />}</div>
        <Panel title="Activité récente" className="sa-activity-panel">
          {isLoading ? <div className="sa-empty"><Loader2 className="animate-spin" size={18} /></div> : <RecentActivity logs={data?.auditLogs || []} error={partialErrors.audit} />}
        </Panel>
      </section>

      <div className="sa-footer-line">
        <span><ShieldCheck size={14} /> Données issues de Supabase</span>
        <button type="button" onClick={() => refetch()} disabled={isFetching}><RefreshCw size={14} className={isFetching ? "animate-spin" : ""} /> Actualiser les données</button>
      </div>
    </div>
  )
}
