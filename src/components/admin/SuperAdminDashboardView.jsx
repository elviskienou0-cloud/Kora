import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Download, Loader2, RefreshCw } from "lucide-react"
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

const card = "rounded-2xl bg-admin-panel p-5 text-admin-ink ring-1 ring-admin-border/70"
const todayLabel = () => new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })
const PAID = ["paid", "approved"]

function Kpi({ label, value }) {
  return (
    <div className="min-w-0 px-5 py-4">
      <p className="truncate text-[13px] text-admin-muted">{label}</p>
      <p className="mt-1 whitespace-nowrap text-[22px] font-bold leading-8 tracking-tight tabular-nums sm:text-[26px]">{value}</p>
    </div>
  )
}

function Segmented({ options, value, onChange }) {
  return (
    <div className="inline-flex rounded-full bg-admin-track/70 p-1">
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}
          className={"h-8 shrink-0 whitespace-nowrap rounded-full px-3 text-xs font-semibold transition-colors " + (value === o.value ? "bg-admin-panel text-admin-ink shadow-sm" : "text-admin-muted hover:text-admin-ink")}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

function Placeholder({ children }) {
  return <p className="flex items-center justify-center gap-2 py-10 text-sm text-admin-muted">{children}</p>
}

function FinancialChart({ payments, monthsCount }) {
  const months = useMemo(() => {
    const now = new Date()
    return Array.from({ length: monthsCount }, (_, index) => {
      const date = new Date(now.getFullYear(), now.getMonth() - (monthsCount - 1 - index), 1)
      const month = { key: `${date.getFullYear()}-${date.getMonth()}`, label: new Intl.DateTimeFormat("fr-FR", { month: "short" }).format(date).replace(".", ""), year: date.getFullYear(), paid: 0, pending: 0 }
      for (const payment of payments) {
        const status = String(payment.status).toLowerCase()
        const at = new Date(PAID.includes(status) ? payment.paid_at || payment.created_at : payment.created_at)
        if (at.getFullYear() !== date.getFullYear() || at.getMonth() !== date.getMonth()) continue
        if (PAID.includes(status)) month.paid += Number(payment.amount || 0)
        if (status === "pending") month.pending += Number(payment.amount || 0)
      }
      return month
    })
  }, [payments, monthsCount])
  const max = Math.max(1, ...months.flatMap((m) => [m.paid, m.pending]))
  const totalPaid = months.reduce((sum, m) => sum + m.paid, 0)
  const totalPending = months.reduce((sum, m) => sum + m.pending, 0)

  return (
    <div>
      <dl className="flex flex-wrap gap-x-8 gap-y-2">
        <div><dt className="flex items-center gap-1.5 text-[13px] text-admin-muted"><i className="h-2 w-2 rounded-full bg-[#D99B16]" />Encaissé</dt><dd className="mt-0.5 text-[22px] font-bold tabular-nums">{money(totalPaid)}</dd></div>
        <div><dt className="flex items-center gap-1.5 text-[13px] text-admin-muted"><i className="h-2 w-2 rounded-full bg-admin-ink/40" />En attente</dt><dd className="mt-0.5 text-[22px] font-bold tabular-nums">{money(totalPending)}</dd></div>
      </dl>
      {totalPaid + totalPending === 0 ? <Placeholder>Aucun paiement sur cette période.</Placeholder> : (
        <div className="mt-5 flex h-44 items-end gap-2">
          {months.map((m) => (
            <div key={m.key} className="flex min-w-0 flex-1 flex-col items-center gap-1.5" title={`${m.label} ${m.year} · encaissé ${money(m.paid)} · en attente ${money(m.pending)}`}>
              <div className="flex h-36 w-full items-end justify-center gap-1">
                <span className="w-2.5 rounded-full bg-[#D99B16]" style={{ height: `${m.paid ? Math.max(4, m.paid / max * 100) : 2}%` }} />
                <span className="w-2.5 rounded-full bg-admin-ink/40" style={{ height: `${m.pending ? Math.max(4, m.pending / max * 100) : 2}%` }} />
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
  const open = data.reports.filter((r) => !["resolved", "dismissed", "closed", "rejected"].includes(String(r.status || "").toLowerCase())).length
  const now = Date.now()
  const expiring = subscriptions.filter((s) => {
    const end = s.current_period_end || s.ends_at
    const left = end ? new Date(end).getTime() - now : -1
    return ["active", "trialing"].includes(String(s.status || "").toLowerCase()) && left >= 0 && left <= 7 * 864e5
  }).length
  const items = [
    ["Paiements en attente", data.partialErrors.pendingPayments ? null : data.pendingPaymentsCount],
    ["Signalements ouverts", data.partialErrors.reports ? null : open],
    ["Abonnements à renouveler (7 j)", data.partialErrors.subscriptions ? null : expiring],
  ]
  return (
    <ul className="mt-2">
      {items.map(([label, count]) => (
        <li key={label} className="flex items-center gap-3 border-t border-admin-border/70 py-3 text-sm first:border-t-0">
          <span className="flex-1">{label}</span>
          <span className={"min-w-7 rounded-full px-2 py-0.5 text-center text-xs font-bold tabular-nums " + (count > 0 ? "bg-[#D99B16] text-[#17130B]" : "bg-admin-track text-admin-muted")}>{count == null ? "—" : number(count)}</span>
        </li>
      ))}
    </ul>
  )
}

function Plans({ subscriptions }) {
  const plans = ["free", "pro", "business"].map((id) => ({ id, count: subscriptions.filter((s) => String(s.plan_id || s.plan || "").toLowerCase().includes(id)).length }))
  const max = Math.max(1, ...plans.map((p) => p.count))
  return (
    <div className="mt-4 space-y-3">
      {plans.map((p) => (
        <div key={p.id}>
          <div className="mb-1.5 flex justify-between text-sm"><span className="font-medium uppercase">{p.id}</span><span className="tabular-nums text-admin-muted">{number(p.count)}</span></div>
          <div className="h-1.5 overflow-hidden rounded-full bg-admin-track"><span className="block h-full rounded-full bg-[#D99B16]" style={{ width: `${p.count / max * 100}%` }} /></div>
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
  const loader = <Placeholder><Loader2 className="h-4 w-4 animate-spin" /> Chargement…</Placeholder>

  return (
    <div className="kora-superadmin-dashboard mx-auto max-w-[1280px] space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-admin-muted first-letter:uppercase">{todayLabel()}</p>
          <h1 className="mt-1 text-[32px] font-bold leading-tight tracking-tight text-admin-ink">Vue d'ensemble</h1>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <button type="button" onClick={() => exportReport({ totals, subscriptions, payments, requestsCount: data?.requestsCount })} disabled={!data || isLoading}
            className="inline-flex h-10 items-center gap-2 rounded-full bg-admin-panel px-4 text-sm font-semibold text-admin-ink ring-1 ring-admin-border/70 hover:bg-admin-track disabled:opacity-50">
            <Download className="h-4 w-4" />Exporter
          </button>
          <button type="button" onClick={() => refetch()} disabled={isFetching} aria-label="Actualiser les données"
            className="grid h-10 w-10 place-items-center rounded-full bg-admin-panel text-admin-ink ring-1 ring-admin-border/70 hover:bg-admin-track disabled:opacity-60">
            <RefreshCw className={"h-4 w-4 " + (isFetching ? "animate-spin" : "")} />
          </button>
        </div>
      </div>

      {error && <div role="alert" className="rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-700">Impossible de charger les indicateurs : {error.message}</div>}
      {Object.values(partialErrors).some(Boolean) && <div role="status" className="rounded-xl bg-admin-track/70 px-4 py-3 text-sm text-admin-muted">Certaines données sont indisponibles pour le moment : elles s'affichent « — », jamais 0.</div>}

      <section aria-label="Indicateurs principaux" className="grid grid-cols-2 overflow-hidden rounded-2xl bg-admin-panel text-admin-ink ring-1 ring-admin-border/70 sm:grid-cols-3 xl:grid-cols-6 xl:divide-x xl:divide-admin-border/70">
        <Kpi label="Utilisateurs" value={show(number(totals.users))} />
        <Kpi label="Clients" value={show(number(totals.clients))} />
        <Kpi label="Managers" value={show(number(totals.managers))} />
        <Kpi label="Talents" value={show(number(totals.talents))} />
        <Kpi label="Abonnements actifs" value={show(partialErrors.subscriptions ? "—" : number(activeSubscriptions.length))} />
        <Kpi label="Encaissé ce mois" value={show(money(totals.payments_month))} />
      </section>

      <section className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(300px,1fr)]">
        <div className={card}>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <h2 className="mr-auto text-[17px] font-semibold">Finances</h2>
            <Segmented options={[{ value: 6, label: "6 mois" }, { value: 12, label: "12 mois" }]} value={monthsCount} onChange={setMonthsCount} />
          </div>
          {isLoading ? loader : partialErrors.payments ? <Placeholder>Données financières indisponibles.</Placeholder> : <FinancialChart payments={payments} monthsCount={monthsCount} />}
        </div>
        <div className="flex flex-col gap-5">
          <div className={card}>
            <h2 className="text-[17px] font-semibold">À surveiller</h2>
            {isLoading || !data ? loader : <Alerts data={data} subscriptions={subscriptions} />}
          </div>
          <div className={card}>
            <h2 className="text-[17px] font-semibold">Formules</h2>
            {isLoading ? loader : partialErrors.subscriptions ? <Placeholder>Répartition indisponible.</Placeholder> : <Plans subscriptions={subscriptions} />}
          </div>
        </div>
      </section>

      <section className={card}>
        <h2 className="text-[17px] font-semibold">Activité de l'administration</h2>
        {isLoading ? loader : partialErrors.audit ? <Placeholder>Journal indisponible.</Placeholder> : !(data?.auditLogs || []).length ? <Placeholder>Aucune action enregistrée.</Placeholder> : (
          <ul className="mt-2">
            {data.auditLogs.map((log, i) => (
              <li key={`${log.created_at}-${i}`} className="flex items-center gap-3 border-t border-admin-border/70 py-3 first:border-t-0">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{ACTION_LABELS[log.action] || String(log.action || "Action").replaceAll(".", " ")}</span>
                  <span className="block truncate text-xs text-admin-muted">{log.entity_type || "Événement"}</span>
                </span>
                <span className="shrink-0 text-xs text-admin-muted">{dateTime(log.created_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="text-xs text-admin-muted">Projets actifs : {show(number(totals.active_projects))} · Demandes : {show(data?.requestsCount == null ? "—" : number(data.requestsCount))}</p>
    </div>
  )
}
