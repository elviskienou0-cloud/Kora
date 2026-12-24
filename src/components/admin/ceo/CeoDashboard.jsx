import { useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import {
  BarChart3, Briefcase, CalendarDays, CheckCircle2, Clapperboard, CreditCard, Globe2, Hourglass, Music,
  Palette, PartyPopper, ShieldPlus, Shirt, Smile, Star, Tag, Trophy, Users, XCircle, Zap,
} from "lucide-react"

import { formatCountryName, useAdminSiteAnalyticsQuery } from "@/hooks/queries/useAdminSiteAnalyticsQuery"
import { AfricaMap, Card, Donut, Empty, KMark, number, Rocket, safeHttpsUrl, Skeleton, Spark, timeAgo } from "./parts.jsx"
import { growth, PERIODS, talentName, useCeoEvolution, useCeoOverview } from "./useCeoData.js"

const BLUE = "#1a66ff"
const AMBER = "#f5a510"
const PURPLE = "#9323d1"
const GREEN = "#12a150"
const ORANGE = "#ff8a1a"

const KPIS = [
  { key: "users", label: "Utilisateurs totaux", icon: Users, color: BLUE, to: "/lesid-01?view=users" },
  { key: "managers", label: "Managers", icon: Briefcase, color: AMBER, to: "/lesid-01?view=managers" },
  { key: "talents", label: "Talents", icon: Star, color: PURPLE, to: "/lesid-01?view=talents" },
  { key: "requests", label: "Réservations", icon: CalendarDays, color: GREEN, to: "/lesid-01?view=requests" },
  { key: "payments", label: "Paiements traités", icon: CreditCard, color: ORANGE, unit: "FCFA", to: "/lesid-01?view=payments" },
]

const SERIES = [
  { key: "users", label: "Utilisateurs", color: BLUE },
  { key: "requests", label: "Réservations", color: AMBER },
  { key: "talents", label: "Talents", color: PURPLE },
]

const ACTIVITY = {
  account: [Briefcase, AMBER], request: [CalendarDays, "#e8622c"], talent: [Star, AMBER], payment: [CreditCard, BLUE], report: [ShieldPlus, "#e5342b"],
}

const CATEGORY_ICONS = { music: [Music, PURPLE], cinema: [Clapperboard, "#1d3f9c"], comedy: [Smile, AMBER], fashion: [Shirt, "#ef5b3f"], events: [PartyPopper, BLUE], sport: [Trophy, GREEN], creative: [Palette, "#e0378a"], influence: [Zap, ORANGE] }

const PAYMENT_STATUS = {
  paid: ["Confirmé", "ok"], approved: ["Confirmé", "ok"], pending: ["En attente", "wait"], processing: ["En cours", "wait"],
  rejected: ["Refusé", "no"], failed: ["Échoué", "no"], cancelled: ["Annulé", "no"], canceled: ["Annulé", "no"], expired: ["Expiré", "no"], refunded: ["Remboursé", "no"],
}
const REQUEST_STATUS = {
  pending: ["En attente", "wait"], new: ["En attente", "wait"], accepted: ["Acceptée", "ok"], in_progress: ["En cours", "ok"], completed: ["Terminée", "ok"],
  rejected: ["Refusée", "no"], declined: ["Refusée", "no"], cancelled: ["Annulée", "no"], canceled: ["Annulée", "no"],
}
const STATUS_ICON = { ok: CheckCircle2, wait: Hourglass, no: XCircle }

function Status({ value, map }) {
  const [label, tone] = map[String(value || "").toLowerCase()] || [value || "Inconnu", "wait"]
  const Icon = STATUS_ICON[tone]
  return <span className="ceo-status" data-tone={tone}><Icon aria-hidden="true" />{label}</span>
}

const dateTime = (value) => new Date(value).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).replace(",", "")
const dateOnly = (value) => new Date(value).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" })
const percent = (value) => `${value.toLocaleString("fr-FR", { maximumFractionDigits: 1 })}%`

/** Parts entières dont la somme fait 100. */
function shares(values) {
  const total = values.reduce((a, b) => a + b, 0)
  if (!total) return values.map(() => 0)
  const raw = values.map((value) => (value / total) * 100)
  const floors = raw.map(Math.floor)
  let rest = 100 - floors.reduce((a, b) => a + b, 0)
  raw.map((value, index) => [value - floors[index], index]).sort((a, b) => b[0] - a[0]).forEach(([, index]) => { if (rest > 0) { floors[index] += 1; rest -= 1 } })
  return floors
}

const axisDate = (at, period) => new Date(at).toLocaleDateString("fr-FR", period === "1y" ? { month: "short", year: "2-digit" } : { day: "2-digit", month: "short" }).replace(/\./g, "")
const axisNumber = (value) => (value >= 1000 ? `${(value / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })}k` : value)

function EvolutionTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const row = payload[0].payload
  return (
    <div className="ceo-tip">
      <strong>{new Date(row.at).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" })}</strong>
      {SERIES.map((serie) => <p key={serie.key}><i style={{ background: serie.color }} />{serie.label} : {number(row[serie.key])}</p>)}
    </div>
  )
}

function Evolution() {
  const [period, setPeriod] = useState("30d")
  const { data, isLoading, error } = useCeoEvolution(period)
  return (
    <Card title="Évolution de la plateforme" icon={BarChart3} className="ceo-evolution" action={
      <div className="ceo-periods" role="group" aria-label="Période">
        {PERIODS.map((item) => <button type="button" key={item.id} aria-pressed={period === item.id} onClick={() => setPeriod(item.id)}>{item.label}</button>)}
      </div>
    }>
      <div className="ceo-legend">{SERIES.map((serie) => <span key={serie.key}><i style={{ background: serie.color }} />{serie.label}</span>)}</div>
      <div className="ceo-chart">
        {isLoading ? <Skeleton height="100%" /> : error ? <Empty>Évolution indisponible.</Empty> : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 8, right: 14, bottom: 0, left: -12 }}>
              <defs>{SERIES.map((serie) => <linearGradient key={serie.key} id={`ceo-${serie.key}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={serie.color} stopOpacity=".2" /><stop offset="1" stopColor={serie.color} stopOpacity=".04" /></linearGradient>)}</defs>
              <CartesianGrid stroke="var(--ceo-line)" />
              <XAxis dataKey="at" tickFormatter={(at) => axisDate(at, period)} tickLine={false} axisLine={false} minTickGap={70} tickMargin={10} />
              <YAxis tickFormatter={axisNumber} allowDecimals={false} tickLine={false} axisLine={false} width={48} />
              <Tooltip content={<EvolutionTooltip />} cursor={{ stroke: "var(--ceo-line)" }} />
              {SERIES.map((serie) => (
                <Area key={serie.key} type="monotone" dataKey={serie.key} stroke={serie.color} strokeWidth={1.8} fill={`url(#ceo-${serie.key})`} isAnimationActive={false}
                  dot={(props) => props.index === data.length - 1 ? <circle key={props.index} cx={props.cx} cy={props.cy} r="5" fill={serie.color} stroke="var(--ceo-card)" strokeWidth="2" /> : <g key={props.index} />} />
              ))}
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </Card>
  )
}

function Geography() {
  const analytics = useAdminSiteAnalyticsQuery({ period: "30d" })
  const { rows, map } = useMemo(() => {
    const countries = (analytics.data?.countries || []).map((item) => ({ code: String(item.country_code || "").toUpperCase(), value: Number(item.visitors || 0) })).filter((item) => item.value > 0)
    const top = countries.slice(0, 4)
    const others = countries.slice(4).reduce((sum, item) => sum + item.value, 0)
    const list = others ? [...top, { code: "", value: others }] : top
    const parts = shares(list.map((item) => item.value))
    return {
      rows: list.map((item, index) => ({ label: item.code ? formatCountryName(item.code) : "Autres", share: parts[index] })),
      map: Object.fromEntries(countries.map((item) => [item.code, item.value])),
    }
  }, [analytics.data?.countries])
  return (
    <Card title="Répartition géographique" icon={Globe2} className="ceo-geo">
      {analytics.isLoading ? <Skeleton height={150} /> : analytics.error ? <Empty>Audience indisponible.</Empty> : (
        <div className="ceo-geo-body">
          <AfricaMap shares={map} />
          <div>
            {rows.length === 0 ? <Empty>Aucune visite enregistrée.</Empty> : (
              <ul className="ceo-rows">{rows.map((row, index) => <li key={row.label}><i style={{ background: [ORANGE, AMBER, "#8a5cc7", "#b26ab0", "#d5d7dd"][index] }} />{row.label}<b>{row.share}%</b></li>)}</ul>
            )}
            <p className="ceo-hint">Visiteurs du site, 30 jours</p>
          </div>
        </div>
      )}
    </Card>
  )
}

export default function CeoDashboard() {
  const overview = useCeoOverview()
  const { data, isLoading, error } = overview
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(timer)
  }, [])

  const errors = data?.errors || {}
  const roles = data?.roles || { clients: 0, managers: 0, admins: 0 }
  const roleValues = [roles.clients, roles.managers, roles.admins]
  const roleShares = shares(roleValues)
  const roleItems = [["Clients", BLUE], ["Managers", "#fbbf2d"], ["DAN", PURPLE]].map(([label, color], index) => ({ label, color, value: roleValues[index], share: roleShares[index] }))
  const roleTotal = roleValues.reduce((a, b) => a + b, 0)
  const updated = overview.dataUpdatedAt ? new Date(overview.dataUpdatedAt).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }).replace(":", "h") : "—"
  const launched = now >= Date.UTC(2027, 0, 1)

  return (
    <div className="ceo-dash">
      <div className="ceo-hello">
        <span className="ceo-wave" aria-hidden="true">👋</span>
        <div><h1>Bonjour, Super Administrateur !</h1><p>Voici un aperçu global de votre plateforme KORA.</p></div>
        <div className="ceo-date"><CalendarDays aria-hidden="true" /><div><strong>{new Date(now).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" })}</strong><small>Dernière mise à jour : {updated}</small></div></div>
        <div className="ceo-hello-brand"><KMark /><div><strong>KORA</strong><span>Tous vos talents,<br />toutes vos réservations.</span></div></div>
      </div>

      {error && <p role="alert" className="ceo-alert">Les chiffres n'ont pas pu être chargés. <button type="button" onClick={() => overview.refetch()}>Réessayer</button></p>}
      {Object.keys(errors).length > 0 && <p role="status" className="ceo-alert">Certains blocs n'ont pas pu être chargés. Nouvel essai automatique dans une minute.</p>}

      <section className="ceo-kpis" aria-label="Indicateurs clés">
        {KPIS.map((kpi) => {
          const Icon = kpi.icon
          const series = data?.series?.[kpi.key]
          const change = growth(series)
          return (
            <Link to={kpi.to} className="ceo-card ceo-kpi" key={kpi.key}>
              <span className="ceo-kpi-icon" style={{ color: kpi.color, background: `${kpi.color}14` }}><Icon data-fill={{ users: "all", talents: "all", payments: "inner" }[kpi.key] || "body"} aria-hidden="true" /></span>
              {isLoading ? <Skeleton height={42} /> : (
                <>
                  <div className="ceo-kpi-line"><strong>{series ? number(series.at(-1)) : "—"}{kpi.unit && <small> {kpi.unit}</small>}</strong>
                    {change != null && <em data-down={change < 0} title="Évolution sur 30 jours">{change < 0 ? "↓ " : change > 0 ? "↑ " : ""}{change > 0 ? "+" : ""}{number(change)}%</em>}
                  </div>
                  <p>{kpi.label}</p>
                </>
              )}
              <Spark values={series} color={kpi.color} />
            </Link>
          )
        })}
      </section>

      <div className="ceo-row ceo-row-a">
        <Evolution />
        <Card title="Répartition des utilisateurs" className="ceo-roles">
          {isLoading ? <Skeleton height={150} /> : errors.clientsCount || errors.managers || errors.adminsCount ? <Empty>Répartition indisponible.</Empty> : (
            <div className="ceo-roles-body">
              <Donut items={roleItems} total={roleTotal} />
              <ul className="ceo-rows">{roleItems.map((item) => <li key={item.label}><i style={{ background: item.color }} />{item.label}<b>{item.share}%</b></li>)}</ul>
            </div>
          )}
        </Card>
        <Card title="Activité en direct" live action={{ to: "/lesid-01?view=logs", label: "Voir tout" }} className="ceo-activity">
          {isLoading ? <Skeleton height={200} /> : !data?.activity.length ? <Empty>Aucune activité pour l'instant.</Empty> : (
            <ul>{data.activity.map((item) => {
              const [Icon, color] = ACTIVITY[item.kind]
              return <li key={item.id}><Link to={item.to}><span style={{ color, background: `${color}17` }}><Icon data-fill={{ talent: "all", payment: "inner", report: "inner" }[item.kind] || "body"} aria-hidden="true" /></span><span>{item.label}<small>{timeAgo(item.at, now)}</small></span></Link></li>
            })}</ul>
          )}
        </Card>
      </div>

      <div className="ceo-row ceo-row-b">
        <Card title="Top catégories" action={{ to: "/lesid-01?view=categories", label: "Voir plus" }}>
          {isLoading ? <Skeleton height={150} /> : errors.categories || errors.talentCategories ? <Empty>Catégories indisponibles.</Empty> : !data?.topCategories.length ? <Empty>Aucun talent publié pour l'instant.</Empty> : (
            <ol className="ceo-top-cats">{data.topCategories.map((category, index) => {
              const [Icon, color] = CATEGORY_ICONS[category.slug] || [Tag, "#6b7280"]
              return <li key={category.id}><span>{index + 1}.</span><Icon style={{ color }} aria-hidden="true" /><div>{category.name}<span className="ceo-bar"><i style={{ width: `${category.share}%`, background: index < 2 ? "#4b84f5" : index === 2 ? ORANGE : "#fbbf2d" }} /></span></div><b title={`${category.count} talent${category.count > 1 ? "s" : ""}`}>{percent(category.share)}</b></li>
            })}</ol>
          )}
        </Card>
        <Geography />
        <Card title="Formules d'abonnement" icon={Trophy} action={{ to: "/lesid-01?view=subscriptions", label: "Voir détails" }} className="ceo-plans">
          {isLoading ? <Skeleton height={150} /> : !data?.plans.length ? <Empty>Formules indisponibles.</Empty> : (
            <ul>{data.plans.map((plan) => (
              <li key={plan.id}>
                <h3>{plan.id}</h3>
                <strong>{number(plan.price)} FCFA</strong>
                <small>30 jours</small>
                <p>{plan.talent_limit == null ? "Illimité" : plan.talent_limit === 1 ? "1 talent" : `Jusqu'à ${plan.talent_limit} talents`}</p>
                {Number(plan.price) === 0
                  ? <span className="ceo-plan-on" data-off={!plan.is_active}><CheckCircle2 aria-hidden="true" />{plan.is_active ? "Actif" : "Inactif"}</span>
                  : <Link to="/lesid-01?view=subscriptions" className="ceo-plan-btn" aria-label={`Voir les abonnés ${plan.name}`}>Abonnés</Link>}
              </li>
            ))}</ul>
          )}
        </Card>
      </div>

      <div className="ceo-row ceo-row-c">
        <Card title="Derniers paiements" action={{ to: "/lesid-01?view=payments", label: "Voir tout" }}>
          {isLoading ? <Skeleton height={110} /> : errors.lastPayments ? <Empty>Paiements indisponibles.</Empty> : !data?.payments.length ? <Empty>Aucun paiement pour l'instant.</Empty> : (
            <div className="ceo-table"><table>
              <thead><tr><th>Date</th><th>Utilisateur</th><th>Montant</th><th>Statut</th></tr></thead>
              <tbody>{data.payments.map((payment) => <tr key={payment.id}><td>{dateTime(payment.created_at)}</td><td>{payment.name}</td><td>{number(payment.amount)} FCFA</td><td>
                {payment.status === "pending" ? <Link to="/lesid-01?view=payments" title="Ouvrir pour valider"><Status value={payment.status} map={PAYMENT_STATUS} /></Link> : <Status value={payment.status} map={PAYMENT_STATUS} />}
              </td></tr>)}</tbody>
            </table></div>
          )}
        </Card>
        <Card title="Demandes récentes" action={{ to: "/lesid-01?view=requests", label: "Voir tout" }}>
          {isLoading ? <Skeleton height={110} /> : errors.lastRequests ? <Empty>Demandes indisponibles.</Empty> : !data?.requests.length ? <Empty>Aucune demande pour l'instant.</Empty> : (
            <div className="ceo-table"><table>
              <thead><tr><th>Talent</th><th>Client</th><th>Date</th><th>Statut</th></tr></thead>
              <tbody>{data.requests.map((request) => {
                const avatar = safeHttpsUrl(request.talent?.avatar_url)
                const name = talentName(request.talent)
                return <tr key={request.id}><td><span className="ceo-person">{avatar ? <img src={avatar} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <i aria-hidden="true">{name.charAt(0).toUpperCase()}</i>}{name}</span></td><td>{request.client}</td><td>{dateOnly(request.created_at)}</td><td><Status value={request.status} map={REQUEST_STATUS} /></td></tr>
              })}</tbody>
            </table></div>
          )}
        </Card>
        <section className="ceo-launch" aria-label="Lancement de KORA">
          <Rocket />
          <div><strong>KORA</strong><p>{launched ? <>En ligne depuis<br />le 1er janvier 2027</> : <>Lancement officiel<br />le 1er janvier 2027</>}</p><Link to="/lesid-01?view=announcements" className="ceo-gold-btn">En savoir plus <span aria-hidden="true">→</span></Link></div>
          <div className="ceo-phone" aria-hidden="true"><span>KORA</span><KMark /><b>KORA</b></div>
        </section>
      </div>
    </div>
  )
}
