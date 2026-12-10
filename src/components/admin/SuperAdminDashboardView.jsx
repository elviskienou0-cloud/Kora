import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { ChevronRight, Download, Loader2, RefreshCw } from "lucide-react"
import { useNavigate } from "react-router-dom"
import { supabase } from "@/lib/supabase"
import { useI18n } from "@/i18n/kora-i18n.jsx"

const number = (value) => new Intl.NumberFormat("fr-FR").format(Number(value || 0))
const money = (value) => `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(Number(value || 0))} FCFA`
const PAID = ["paid", "approved"]

const ACTION_LABELS = {
  "payment.status_update": ["Statut de paiement modifié", "Payment status changed"],
  "talent.moderate": ["Profil talent modéré", "Talent profile moderated"],
  "user.delete": ["Compte supprimé", "Account deleted"],
  "user.suspend": ["Compte suspendu", "Account suspended"],
  "user.unsuspend": ["Compte réactivé", "Account reactivated"],
  "subscription.update": ["Abonnement modifié", "Subscription changed"],
  "settings.update": ["Paramètre modifié", "Setting changed"],
  "admin.invite": ["Administrateur invité", "Admin invited"],
  "admin.permission_update": ["Permissions admin modifiées", "Admin permissions changed"],
}

function useLang() {
  const { language } = useI18n()
  const en = language === "en"
  return { en, L: (fr, eng) => (en ? eng : fr), locale: en ? "en-GB" : "fr-FR" }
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
        settingsResult,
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
        supabase.rpc("get_kora_settings"),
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
        maintenance: settingsResult.error ? null : (() => {
          const value = (settingsResult.data || []).find((item) => item.key === "maintenance_mode")?.value
          return value === true || value === "true"
        })(),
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

const card = "rounded-2xl bg-admin-panel p-4 text-admin-ink ring-1 ring-admin-border/70 sm:p-5"
const title = "text-[15px] font-semibold"

function Kpi({ label, value }) {
  return (
    <div className="min-w-0 bg-admin-panel px-4 py-3">
      <p className="truncate text-xs text-admin-muted" title={label}>{label}</p>
      <p className="mt-1 truncate text-xl font-bold leading-7 tracking-tight tabular-nums">{value}</p>
    </div>
  )
}

function Segmented({ options, value, onChange }) {
  return (
    <div className="inline-flex rounded-full bg-admin-track/70 p-0.5">
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}
          className={"h-7 shrink-0 whitespace-nowrap rounded-full px-3 text-xs font-semibold transition-colors " + (value === o.value ? "bg-admin-panel text-admin-ink shadow-sm" : "text-admin-muted hover:text-admin-ink")}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

function Placeholder({ children }) {
  return <p className="flex items-center justify-center gap-2 py-8 text-sm text-admin-muted">{children}</p>
}

function FinancialChart({ payments, monthsCount }) {
  const { L, locale } = useLang()
  const months = useMemo(() => {
    const now = new Date()
    return Array.from({ length: monthsCount }, (_, index) => {
      const date = new Date(now.getFullYear(), now.getMonth() - (monthsCount - 1 - index), 1)
      const month = { key: `${date.getFullYear()}-${date.getMonth()}`, label: new Intl.DateTimeFormat(locale, { month: "short" }).format(date).replace(".", ""), year: date.getFullYear(), paid: 0, pending: 0 }
      for (const payment of payments) {
        const status = String(payment.status).toLowerCase()
        const at = new Date(PAID.includes(status) ? payment.paid_at || payment.created_at : payment.created_at)
        if (at.getFullYear() !== date.getFullYear() || at.getMonth() !== date.getMonth()) continue
        if (PAID.includes(status)) month.paid += Number(payment.amount || 0)
        if (status === "pending") month.pending += Number(payment.amount || 0)
      }
      return month
    })
  }, [payments, monthsCount, locale])
  const max = Math.max(1, ...months.flatMap((m) => [m.paid, m.pending]))
  const totalPaid = months.reduce((sum, m) => sum + m.paid, 0)
  const totalPending = months.reduce((sum, m) => sum + m.pending, 0)

  return (
    <div>
      <dl className="flex flex-wrap gap-x-8 gap-y-2">
        <div><dt className="flex items-center gap-1.5 text-xs text-admin-muted"><i className="h-2 w-2 rounded-full bg-[#D99B16]" />{L("Encaissé", "Paid")}</dt><dd className="mt-0.5 text-lg font-bold tabular-nums">{money(totalPaid)}</dd></div>
        <div><dt className="flex items-center gap-1.5 text-xs text-admin-muted"><i className="h-2 w-2 rounded-full bg-admin-ink/40" />{L("En attente", "Pending")}</dt><dd className="mt-0.5 text-lg font-bold tabular-nums">{money(totalPending)}</dd></div>
      </dl>
      {totalPaid + totalPending === 0 ? <Placeholder>{L("Aucun paiement sur cette période.", "No payments in this period.")}</Placeholder> : (
        <div className="mt-4 flex h-32 items-end gap-2">
          {months.map((m) => (
            <div key={m.key} className="flex min-w-0 flex-1 flex-col items-center gap-1.5" title={`${m.label} ${m.year} · ${L("encaissé", "paid")} ${money(m.paid)} · ${L("en attente", "pending")} ${money(m.pending)}`}>
              <div className="flex h-24 w-full items-end justify-center gap-1">
                <span className="w-2 rounded-full bg-[#D99B16]" style={{ height: `${m.paid ? Math.max(6, m.paid / max * 100) : 3}%` }} />
                <span className="w-2 rounded-full bg-admin-ink/40" style={{ height: `${m.pending ? Math.max(6, m.pending / max * 100) : 3}%` }} />
              </div>
              <span className="truncate text-[11px] text-admin-muted">{m.label}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function Alerts({ data, subscriptions }) {
  const { L } = useLang()
  const navigate = useNavigate()
  const open = data.reports.filter((r) => !["resolved", "dismissed", "closed", "rejected"].includes(String(r.status || "").toLowerCase())).length
  const now = Date.now()
  const expiring = subscriptions.filter((s) => {
    const end = s.current_period_end || s.ends_at
    const left = end ? new Date(end).getTime() - now : -1
    return ["active", "trialing"].includes(String(s.status || "").toLowerCase()) && left >= 0 && left <= 7 * 864e5
  }).length
  const items = [
    [L("Paiements en attente", "Pending payments"), data.partialErrors.pendingPayments ? null : data.pendingPaymentsCount, "/lesid-01?view=payments"],
    [L("Signalements ouverts", "Open reports"), data.partialErrors.reports ? null : open, "/lesid-01?view=moderation"],
    [L("Renouvellements sous 7 j", "Renewals within 7 days"), data.partialErrors.subscriptions ? null : expiring, "/lesid-01?view=subscriptions"],
  ]
  const badge = (on) => "min-w-6 rounded-full px-2 py-0.5 text-center text-xs font-bold tabular-nums " + (on ? "bg-[#D99B16] text-[#17130B]" : "bg-admin-track text-admin-muted")
  const row = "flex min-h-11 w-full items-center gap-3 border-t border-admin-border/70 text-left text-sm first:border-t-0 hover:text-admin-gold-dark"
  return (
    <ul className="mt-1">
      {items.map(([label, count, href]) => (
        <li key={href}>
          <button type="button" onClick={() => navigate(href)} className={row}>
            <span className="flex-1 truncate">{label}</span>
            <span className={badge(count > 0)}>{count == null ? "—" : number(count)}</span>
            <ChevronRight className="h-4 w-4 shrink-0 text-admin-muted" />
          </button>
        </li>
      ))}
      <li>
        <button type="button" onClick={() => navigate("/lesid-01?view=settings")} className={row}>
          <span className="flex-1 truncate">{L("Mode maintenance", "Maintenance mode")}</span>
          <span className={badge(data.maintenance === true)}>{data.maintenance == null ? "—" : data.maintenance ? L("Activé", "On") : L("Désactivé", "Off")}</span>
          <ChevronRight className="h-4 w-4 shrink-0 text-admin-muted" />
        </button>
      </li>
    </ul>
  )
}

function Plans({ subscriptions }) {
  const plans = ["free", "pro", "business"].map((id) => ({ id, count: subscriptions.filter((s) => String(s.plan_id || s.plan || "").toLowerCase().includes(id)).length }))
  const total = Math.max(1, plans.reduce((sum, p) => sum + p.count, 0))
  return (
    <div className="mt-3 space-y-2.5">
      {plans.map((p) => (
        <div key={p.id}>
          <div className="mb-1 flex justify-between text-[13px]"><span className="font-medium uppercase">{p.id}</span><span className="tabular-nums text-admin-muted">{number(p.count)}</span></div>
          <div className="h-1.5 overflow-hidden rounded-full bg-admin-track"><span className="block h-full rounded-full bg-[#D99B16]" style={{ width: `${p.count / total * 100}%` }} /></div>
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
  const { L, en, locale } = useLang()
  const { data, isLoading, isFetching, error, refetch } = useSuperAdminDashboardQuery()
  const [monthsCount, setMonthsCount] = useState(6)
  const totals = data?.overview?.totals || {}
  const subscriptions = data?.subscriptions || []
  const payments = data?.payments || []
  const partialErrors = data?.partialErrors || {}
  const activeSubscriptions = subscriptions.filter((s) => {
    const end = s.current_period_end || s.ends_at
    return ["active", "trialing"].includes(String(s.status || "").toLowerCase()) && (!end || new Date(end).getTime() >= Date.now())
  })
  const show = (value) => (isLoading ? "…" : value)
  const loader = <Placeholder><Loader2 className="h-4 w-4 animate-spin" /> {L("Chargement…", "Loading…")}</Placeholder>
  const today = new Date().toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" })
  const dateTime = (value) => value ? new Intl.DateTimeFormat(locale, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(value)) : "—"
  const iconBtn = "grid h-9 w-9 place-items-center rounded-full bg-admin-panel text-admin-ink ring-1 ring-admin-border/70 hover:bg-admin-track disabled:opacity-50"

  return (
    <div data-i18n-ignore className="kora-superadmin-dashboard mx-auto max-w-[1280px] space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-admin-muted first-letter:uppercase">{today}</p>
          <h1 className="mt-0.5 text-2xl font-bold leading-tight tracking-tight text-admin-ink">{L("Vue d'ensemble", "Overview")}</h1>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <button type="button" onClick={() => exportReport({ totals, subscriptions, payments, requestsCount: data?.requestsCount })} disabled={!data || isLoading}
            aria-label={L("Exporter en CSV", "Export as CSV")} title={L("Exporter en CSV", "Export as CSV")} className={iconBtn}>
            <Download className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => refetch()} disabled={isFetching} aria-label={L("Actualiser", "Refresh")} title={L("Actualiser", "Refresh")} className={iconBtn}>
            <RefreshCw className={"h-4 w-4 " + (isFetching ? "animate-spin" : "")} />
          </button>
        </div>
      </div>

      {error && <div role="alert" className="rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">{L("Impossible de charger les indicateurs.", "Could not load the figures.")} {error.message}</div>}
      {Object.values(partialErrors).some(Boolean) && <div role="status" className="rounded-xl bg-admin-track/70 px-4 py-2.5 text-sm text-admin-muted">{L("Certaines données sont indisponibles : elles s'affichent « — ».", "Some data is unavailable and shows as “—”.")}</div>}

      <section aria-label={L("Indicateurs", "Key figures")} className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-admin-border/70 ring-1 ring-admin-border/70 sm:grid-cols-3 2xl:grid-cols-6">
        <Kpi label={L("Utilisateurs", "Users")} value={show(number(totals.users))} />
        <Kpi label="Clients" value={show(number(totals.clients))} />
        <Kpi label="Managers" value={show(number(totals.managers))} />
        <Kpi label="Talents" value={show(number(totals.talents))} />
        <Kpi label={L("Abonnés actifs", "Active plans")} value={show(partialErrors.subscriptions ? "—" : number(activeSubscriptions.length))} />
        <Kpi label={L("Encaissé ce mois", "Paid this month")} value={show(money(totals.payments_month))} />
      </section>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className={card}>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <h2 className={"mr-auto " + title}>Finances</h2>
            <Segmented options={[{ value: 6, label: L("6 mois", "6 mo") }, { value: 12, label: L("12 mois", "12 mo") }]} value={monthsCount} onChange={setMonthsCount} />
          </div>
          {isLoading ? loader : partialErrors.payments ? <Placeholder>{L("Données financières indisponibles.", "Financial data unavailable.")}</Placeholder> : <FinancialChart payments={payments} monthsCount={monthsCount} />}
        </div>
        <div className={card}>
          <h2 className={title}>{L("À surveiller", "Watch list")}</h2>
          {isLoading || !data ? loader : <Alerts data={data} subscriptions={subscriptions} />}
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className={card}>
          <h2 className={title}>{L("Activité de l'administration", "Admin activity")}</h2>
          {isLoading ? loader : partialErrors.audit ? <Placeholder>{L("Journal indisponible.", "Log unavailable.")}</Placeholder> : !(data?.auditLogs || []).length ? <Placeholder>{L("Aucune action enregistrée.", "No actions yet.")}</Placeholder> : (
            <ul className="mt-1">
              {data.auditLogs.map((log, i) => {
                const label = ACTION_LABELS[log.action]
                return (
                  <li key={`${log.created_at}-${i}`} className="flex min-h-11 items-center gap-3 border-t border-admin-border/70 py-2 first:border-t-0">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{label ? label[en ? 1 : 0] : String(log.action || "Action").replaceAll(".", " ")}</span>
                      <span className="block truncate text-xs text-admin-muted">{log.entity_type || "—"}</span>
                    </span>
                    <span className="shrink-0 text-xs tabular-nums text-admin-muted">{dateTime(log.created_at)}</span>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
        <div className={card}>
          <h2 className={title}>{L("Formules", "Plans")}</h2>
          {isLoading ? loader : partialErrors.subscriptions ? <Placeholder>{L("Répartition indisponible.", "Breakdown unavailable.")}</Placeholder> : <Plans subscriptions={subscriptions} />}
          <p className="mt-4 border-t border-admin-border/70 pt-3 text-xs text-admin-muted">
            {L("Projets actifs : ", "Active projects: ")}{show(number(totals.active_projects))} · {L("Demandes : ", "Requests: ")}{show(data?.requestsCount == null ? "—" : number(data.requestsCount))}
          </p>
        </div>
      </section>
    </div>
  )
}
