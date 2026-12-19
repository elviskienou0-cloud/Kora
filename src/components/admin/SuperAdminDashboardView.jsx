import { useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import { useQueryClient } from "@tanstack/react-query"
import { ChevronRight, Download, Loader2, Search } from "lucide-react"
import { toast } from "sonner"
import "@fontsource/sora/latin-600.css"
import "@fontsource/sora/latin-700.css"
import { validateAdminPayment } from "@/lib/admin"
import { useAdminSiteAnalyticsQuery, formatCountryName } from "@/hooks/queries/useAdminSiteAnalyticsQuery"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { useAuditFeedQuery, useDanDashboardQuery, useSecurityScoreQuery } from "./dan/useDanDashboardQuery"
import { BlockState, CountryBars, Gauge, GrowthChart, KpiCard, Panel, Skeleton, money, number } from "./dan/parts"
import "./dan/dan-dashboard.css"

const ACTION_LABELS = {
  "user.delete": "Compte supprimé",
  "user.update": "Compte modifié",
  "user.suspend": "Compte suspendu",
  "user.reactivate": "Compte réactivé",
  "user.unsuspend": "Compte réactivé",
  "talent.moderate": "Profil talent modéré",
  "payment.status_update": "Statut de paiement modifié",
  "subscription.update": "Abonnement modifié",
  "update_setting": "Paramètre modifié",
  "settings.update": "Paramètre modifié",
  "plan.update": "Formule modifiée",
  "messages.read": "Messages consultés",
  "admin.invite": "Administrateur invité",
  "admin.permission_update": "Permissions admin modifiées",
}

const ENTITY_LABELS = { profile: "compte", profiles: "compte", talent: "talent", talent_profiles: "talent", payment: "paiement", payments: "paiement", setting: "réglage", app_settings: "réglage", plan: "formule", plans: "formule", messages: "messagerie", subscription: "abonnement" }

function delta(current, previous) {
  const now = Number(current || 0)
  const before = Number(previous || 0)
  if (!before) return null
  return Math.round(((now - before) / before) * 100)
}

const signed = (value) => `${value > 0 ? "+" : ""}${value} %`

function auditTime(value) {
  const date = new Date(value)
  const sameDay = date.toDateString() === new Date().toDateString()
  return new Intl.DateTimeFormat("fr-FR", sameDay ? { hour: "2-digit", minute: "2-digit" } : { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(date)
}

function exportReport(data) {
  const { totals } = data
  const rows = [
    ["Rapport de pilotage KORA", new Date().toLocaleString("fr-FR")],
    ["Indicateur", "Valeur"],
    ["Utilisateurs", totals.users ?? "—"],
    ["Clients", totals.clients ?? "—"],
    ["Managers", totals.managers ?? "—"],
    ["Talents", totals.talents ?? "—"],
    ["Projets actifs", totals.active_projects ?? "—"],
    ["Demandes en cours", data.openRequestsCount],
    ["Abonnés actifs", data.activeSubscriptionsCount],
    ["Revenus encaissés ce mois (FCFA)", totals.payments_month ?? "—"],
    ["Paiements en attente", data.pendingPaymentsCount ?? "—"],
    ["Signalements ouverts", data.openReportsCount],
    [],
    ["Date", "Statut", "Montant", "Devise"],
    ...data.payments.map((payment) => [payment.paid_at || payment.created_at, payment.status, payment.amount, payment.currency || "XOF"]),
  ]
  const csv = rows.map((row) => row.map((cell) => `"${String(cell ?? "").replaceAll('"', '""')}"`).join(";")).join("\r\n")
  const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }))
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = `kora-rapport-dan-${new Date().toISOString().slice(0, 10)}.csv`
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}

export default function SuperAdminDashboardView() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { data, isLoading, error } = useDanDashboardQuery()
  const audit = useAuditFeedQuery()
  const security = useSecurityScoreQuery()
  const analytics = useAdminSiteAnalyticsQuery({ period: "30d" })
  const [confirming, setConfirming] = useState(null)
  const [validating, setValidating] = useState(false)

  const monthLabels = useMemo(
    () => (data?.months || []).map((date) => new Intl.DateTimeFormat("fr-FR", { month: "short" }).format(date).replace(".", "")),
    [data?.months]
  )
  const growth = useMemo(
    () => (data?.requestsSeries || []).map((count, index) => ({ label: monthLabels[index], count })),
    [data?.requestsSeries, monthLabels]
  )
  const countries = useMemo(
    () => (analytics.data?.countries || [])
      .map((item) => ({ label: formatCountryName(item.country_code), value: Number(item.visitors ?? item.visits ?? 0) }))
      .filter((item) => item.value > 0)
      .slice(0, 5),
    [analytics.data?.countries]
  )

  const totals = data?.totals || {}
  const errors = data?.errors || {}
  const managersDelta = delta(totals.managers, data?.previous?.managers)
  const revenueDelta = delta(totals.payments_month, data?.paymentsPrevMonth)
  const toReview = data ? (data.openReportsCount || 0) + (data.pendingPaymentsCount || 0) : 0
  const totalRequests12m = growth.reduce((sum, point) => sum + point.count, 0)
  const statusState = data?.maintenance == null ? "unknown" : data.maintenance ? "warn" : "ok"
  const statusLabel = statusState === "ok" ? "Système nominal" : statusState === "warn" ? "Mode maintenance activé" : "État du système indisponible"
  const today = new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" })

  const plural = (count, one, many) => `${number(count)} ${count > 1 ? many : one}`
  const actions = !data ? [] : [
    data.oldPendingPaymentsCount > 0 && { id: "old-payments", tone: "amber", to: "/lesid-01?view=payments",
      label: `${plural(data.oldPendingPaymentsCount, "paiement attend", "paiements attendent")} depuis plus de 48 h` },
    data.oldPendingPaymentsCount === 0 && data.pendingPaymentsCount > 0 && { id: "payments", tone: "turquoise", to: "/lesid-01?view=payments",
      label: `${plural(data.pendingPaymentsCount, "paiement à valider", "paiements à valider")}` },
    data.oldReportsCount > 0 && { id: "old-reports", tone: "red", to: "/lesid-01?view=moderation",
      label: `${plural(data.oldReportsCount, "signalement ouvert", "signalements ouverts")} depuis plus de 5 jours` },
    data.openReportsCount > data.oldReportsCount && { id: "reports", tone: "amber", to: "/lesid-01?view=moderation",
      label: `${plural(data.openReportsCount - data.oldReportsCount, "nouveau signalement", "nouveaux signalements")} à traiter` },
    data.trialsEndingSoon > 0 && { id: "trials", tone: "violet", to: "/lesid-01?view=subscriptions",
      label: `${plural(data.trialsEndingSoon, "essai FREE se termine", "essais FREE se terminent")} cette semaine` },
    data.maintenance === true && { id: "maintenance", tone: "amber", to: "/lesid-01?view=settings",
      label: "Le mode maintenance est activé" },
  ].filter(Boolean)

  const confirmValidation = async () => {
    if (!confirming) return
    setValidating(true)
    try {
      await validateAdminPayment(confirming.id, "paid")
      toast.success("Paiement validé. L'abonnement est activé.")
      setConfirming(null)
      await queryClient.invalidateQueries({ queryKey: ["dan-dashboard"] })
    } catch (err) {
      toast.error(err?.message || "Impossible de valider ce paiement.")
    } finally {
      setValidating(false)
    }
  }

  return (
    <div data-i18n-ignore className="sa-futur mx-auto max-w-[1440px]">
      <div className="sa-head">
        <div className="min-w-0">
          <h1>Centre de commande</h1>
          <p className="sa-status" data-state={statusState}>
            <span className="sa-pulse" aria-hidden="true" />
            <strong>{statusLabel}</strong>
            <span aria-hidden="true">·</span>
            <span className="first-letter:uppercase">{today}</span>
          </p>
        </div>
        <div className="sa-actions">
          <form role="search" className="sa-search" onSubmit={(event) => {
            event.preventDefault()
            const query = new FormData(event.currentTarget).get("q")?.toString().trim() || ""
            navigate(`/lesid-01?view=users${query ? `&q=${encodeURIComponent(query)}` : ""}`)
          }}>
            <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
            <input name="q" type="search" placeholder="Rechercher un compte…" aria-label="Rechercher un compte" />
          </form>
          <button type="button" className="sa-btn sa-btn-primary" disabled={!data} onClick={() => data && exportReport(data)}>
            <Download className="h-4 w-4" aria-hidden="true" /> Exporter le rapport
          </button>
        </div>
      </div>

      {error && <div role="alert" className="sa-alert">Impossible de charger les indicateurs : {error.message}</div>}
      {data && Object.values(errors).some(Boolean) && <p role="status" className="sa-note">Certaines données sont indisponibles. Les blocs concernés l'indiquent.</p>}

      <section className="sa-grid sa-kpis" aria-label="Indicateurs clés">
        <KpiCard loading={isLoading} label="Managers inscrits" value={number(totals.managers)}
          foot={managersDelta != null ? `${signed(managersDelta)} vs mois dernier` : `${number(data?.newManagersThisMonth)} nouveau${data?.newManagersThisMonth > 1 ? "x" : ""} ce mois`}
          series={errors.managers ? [] : data?.managersSeries} />
        <KpiCard loading={isLoading} label="Revenus abonnements ce mois" value={money(totals.payments_month)} unit="FCFA"
          foot={revenueDelta != null ? `${signed(revenueDelta)} vs mois dernier` : "Aucun encaissement le mois dernier"}
          footTone={revenueDelta != null ? "turquoise" : "muted"} series={errors.payments ? [] : data?.revenueSeries} />
        <KpiCard loading={isLoading} label="Demandes en cours" value={errors.requests ? "—" : number(data?.openRequestsCount)} tone="violet"
          foot={errors.requests ? "Données indisponibles" : `${number(data?.waitingRequestsCount)} en attente de réponse`}
          series={data?.requestsSeries} />
        <KpiCard loading={isLoading} label="À examiner" value={number(toReview)} tone="amber"
          foot={`${number(data?.openReportsCount)} signalement${data?.openReportsCount > 1 ? "s" : ""} · ${data?.pendingPaymentsCount == null ? "—" : number(data.pendingPaymentsCount)} paiement${data?.pendingPaymentsCount > 1 ? "s" : ""}`}
          series={data?.reportsSeries} />
      </section>

      <div className="sa-grid sa-row-2">
        <Panel title="Croissance des demandes" aside={data && !errors.requests ? `${number(totalRequests12m)} sur 12 mois` : "12 derniers mois"}>
          {isLoading ? <Skeleton height={260} /> : errors.requests ? <BlockState>Demandes indisponibles.</BlockState> : totalRequests12m === 0 ? <BlockState>Aucune demande sur les 12 derniers mois.</BlockState> : (
            <>
              <GrowthChart data={growth} />
              <div className="sa-legend"><span><i aria-hidden="true" />Demandes reçues par mois</span></div>
            </>
          )}
        </Panel>
        <Panel title="Score de sécurité" aside={security.data ? `${security.data.checks.filter((c) => c.ok).length}/${security.data.checks.length} contrôles réussis` : undefined}>
          {security.isLoading ? <Skeleton height={200} /> : security.error ? <BlockState>Score indisponible.</BlockState> : (
            <>
              <Gauge percent={security.data.score} tone={security.data.score >= 85 ? "turquoise" : security.data.score >= 60 ? "amber" : "red"} />
              {security.data.checks.some((check) => !check.ok) ? (
                <ul className="sa-checks">
                  {security.data.checks.filter((check) => !check.ok).map((check) => (
                    <li key={check.id}><span aria-hidden="true" />{check.label}{check.value > 1 ? ` (${number(check.value)})` : ""}<small>−{check.points}</small></li>
                  ))}
                </ul>
              ) : <p className="sa-gauge-caption">Tous les contrôles sont au vert.</p>}
            </>
          )}
        </Panel>
      </div>

      <div className="sa-grid sa-row-3">
        <Panel title="Visiteurs par pays" aside="30 derniers jours">
          {analytics.isLoading ? <Skeleton height={160} /> : analytics.error ? <BlockState>Audience indisponible.</BlockState> : countries.length === 0 ? <BlockState>Aucune visite enregistrée sur 30 jours.</BlockState> : <CountryBars items={countries} />}
        </Panel>

        <Panel title="Paiements à valider" aside={data?.pendingPaymentsCount > 4 ? `${number(data.pendingPaymentsCount)} au total` : undefined}>
          {isLoading ? <Skeleton height={160} /> : errors.pending ? <BlockState>Paiements indisponibles.</BlockState> : data.pendingPayments.length === 0 ? (
            <BlockState action={<button type="button" className="sa-link" onClick={() => navigate("/lesid-01?view=payments")}>Voir tous les paiements</button>}>Aucun paiement en attente.</BlockState>
          ) : (
            <ul className="sa-list">
              {data.pendingPayments.map((payment) => (
                <li key={payment.id}>
                  <div className="sa-who">
                    <span>{payment.name || "Compte sans nom"}</span>
                    <small>{String(payment.plan_id || "Formule").toUpperCase()} · {new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" }).format(new Date(payment.created_at))}</small>
                  </div>
                  <span className="sa-amount">{money(payment.amount)} {payment.currency === "XOF" || !payment.currency ? "FCFA" : payment.currency}</span>
                  {data.canValidatePayments && (
                    <button type="button" className="sa-btn sa-btn-validate" onClick={() => setConfirming(payment)}>Valider</button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="À faire maintenant">
          {isLoading ? <Skeleton height={160} /> : actions.length === 0 ? <BlockState>Rien d'urgent. Tout est à jour.</BlockState> : (
            <ul className="sa-actions-list">
              {actions.map((item) => (
                <li key={item.id}>
                  <button type="button" onClick={() => navigate(item.to)}>
                    <span className={`sa-dot sa-dot-${item.tone}`} aria-hidden="true" />
                    <span>{item.label}</span>
                    <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel title="Journal d'audit en direct" aside="actualisé toutes les 30 s">
        {audit.isLoading ? <Skeleton height={160} /> : audit.error ? <BlockState>Journal indisponible.</BlockState> : audit.data.length === 0 ? <BlockState>Aucune action enregistrée.</BlockState> : (
          <ol className="sa-audit">
            {audit.data.map((log) => (
              <li key={log.id}>
                <time dateTime={log.created_at}>{auditTime(log.created_at)}</time>
                <p>{ACTION_LABELS[log.action] || String(log.action || "Action").replaceAll(/[._]/g, " ")}{log.entity_type && ENTITY_LABELS[log.entity_type] ? <small> · {ENTITY_LABELS[log.entity_type]}</small> : null}</p>
              </li>
            ))}
          </ol>
        )}
      </Panel>

      <AlertDialog open={Boolean(confirming)} onOpenChange={(open) => !open && !validating && setConfirming(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Valider ce paiement ?</AlertDialogTitle>
            <AlertDialogDescription>
              {confirming ? `${confirming.name || "Compte sans nom"} · ${String(confirming.plan_id || "").toUpperCase()} · ${money(confirming.amount)} FCFA. L'abonnement sera activé immédiatement.` : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={validating}>Annuler</AlertDialogCancel>
            <AlertDialogAction disabled={validating} onClick={(event) => { event.preventDefault(); confirmValidation() }}>
              {validating && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />}Valider le paiement
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
