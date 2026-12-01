import { useMemo, useState } from "react"
import {
  Activity, ArrowRight, BarChart3, CalendarDays, Eye, Globe2, Laptop,
  Loader2, Monitor, RefreshCw, Rocket,
  Smartphone, Tablet, Users, UserRoundPlus,
} from "lucide-react"
import {
  Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer,
  Tooltip, XAxis, YAxis,
} from "recharts"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { useAdminOverviewQuery, useActiveAnnouncementQuery } from "@/hooks/queries/useAdminOverviewQuery"
import { formatCountryName, useAdminSiteAnalyticsQuery } from "@/hooks/queries/useAdminSiteAnalyticsQuery"

const GOLD = "#D9A323"
const INK = "#20232B"
const number = (value) => new Intl.NumberFormat("fr-FR").format(Number(value || 0))
const periods = [
  { value: "today", label: "Aujourd’hui" },
  { value: "7d", label: "7 jours" },
  { value: "30d", label: "30 jours" },
  { value: "12m", label: "12 mois" },
  { value: "custom", label: "Personnalisé" },
]
const deviceLabels = { phone: "Téléphone", computer: "Ordinateur", tablet: "Tablette", other: "Autre" }
const deviceIcons = { phone: Smartphone, computer: Laptop, tablet: Tablet, other: Monitor }

function Metric({ icon: Icon, label, value, note }) {
  return (
    <Card className="kora-admin-metric border-border/70 shadow-none">
      <CardContent className="flex min-h-[108px] items-center gap-3 p-4">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gold/10 text-gold-dark"><Icon className="h-5 w-5" /></span>
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className="text-[26px] font-bold leading-tight tabular-nums">{value}</p>
          <p className="mt-1 text-[11px] text-muted-foreground">{note}</p>
        </div>
      </CardContent>
    </Card>
  )
}

function Panel({ title, icon: Icon, children, action, className = "" }) {
  return (
    <Card className={`border-border/70 shadow-none ${className}`}>
      <CardContent className="p-4">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-sm font-semibold"><Icon className="h-[18px] w-[18px] text-gold-dark" />{title}</h2>
          {action}
        </div>
        {children}
      </CardContent>
    </Card>
  )
}

function BarRows({ items, labelKey, shareKey, empty = "Aucune donnée pour cette période." }) {
  if (!items?.length) return <p className="py-8 text-center text-xs text-muted-foreground">{empty}</p>
  return <div className="space-y-3">{items.map((item, index) => {
    const share = Math.max(0, Math.min(100, Number(item[shareKey] || 0)))
    return <div key={item[labelKey] || index} className="grid grid-cols-[minmax(90px,1fr)_minmax(70px,1.25fr)_42px] items-center gap-2 text-xs">
      <span className="truncate" title={item[labelKey]}>{item[labelKey]}</span>
      <span className="h-2 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-gold" style={{ width: `${share}%` }} /></span>
      <span className="text-right font-semibold tabular-nums">{share.toLocaleString("fr-FR", { maximumFractionDigits: 1 })}%</span>
    </div>
  })}</div>
}

function dateLabel(value) {
  if (!value) return "—"
  return new Date(value).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })
}

function todayString() {
  const date = new Date()
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 10)
}

export default function AdminDashboardView({ onNavigate }) {
  const [period, setPeriod] = useState("30d")
  const [startDate, setStartDate] = useState(() => {
    const date = new Date()
    date.setDate(date.getDate() - 29)
    return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 10)
  })
  const [endDate, setEndDate] = useState(todayString)
  const { data: overview, isLoading: overviewLoading, error: overviewError, refetch: refetchOverview } = useAdminOverviewQuery()
  const { data: announcement } = useActiveAnnouncementQuery()
  const analyticsArgs = period === "custom" ? {
    period, startDate: startDate ? `${startDate}T00:00:00.000Z` : null,
    endDate: endDate ? `${endDate}T00:00:00.000Z` : null,
    enabled: Boolean(startDate && endDate),
  } : { period }
  const { data: analytics, isLoading: analyticsLoading, error: analyticsError, refetch, isFetching } = useAdminSiteAnalyticsQuery(analyticsArgs)

  const totals = overview?.totals || {}
  const summary = analytics?.summary || {}
  const series = analytics?.series || []
  const devices = useMemo(() => (analytics?.devices || []).map((item) => ({
    ...item, label: deviceLabels[item.device] || "Autre",
  })), [analytics?.devices])
  const pieColors = [GOLD, INK, "#BDB5AB", "#E7C66F"]
  const isLoading = overviewLoading || analyticsLoading

  const refreshAll = async () => {
    await Promise.all([refetch(), refetchOverview()])
  }

  return (
    <div className="kora-admin-dashboard space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-3 text-[27px] font-bold tracking-tight"><BarChart3 className="h-8 w-8 text-gold" strokeWidth={2.5} />Vue d’ensemble</h1>
          <p className="mt-1 text-sm text-muted-foreground">Pilotez l’activité et la croissance de KORA</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1 rounded-full border border-border/70 bg-card p-1">
            {periods.map((item) => <button key={item.value} type="button" onClick={() => setPeriod(item.value)} aria-pressed={period === item.value} className={`rounded-full px-3 py-2 text-xs font-medium transition-colors ${period === item.value ? "bg-gold text-black shadow-sm" : "text-muted-foreground hover:bg-muted"}`}>{item.label}</button>)}
          </div>
          <Button size="sm" variant="outline" onClick={refreshAll} disabled={isFetching} aria-label="Actualiser les statistiques"><RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} /></Button>
        </div>
      </header>

      {period === "custom" && <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border/70 bg-card p-3">
        <CalendarDays className="h-4 w-4 text-gold-dark" />
        <input aria-label="Date de début" type="date" value={startDate} max={endDate || todayString()} onChange={(event) => setStartDate(event.target.value)} className="rounded-lg border border-border bg-background px-3 py-2 text-xs" />
        <span className="text-xs text-muted-foreground">au</span>
        <input aria-label="Date de fin" type="date" value={endDate} min={startDate} max={todayString()} onChange={(event) => setEndDate(event.target.value)} className="rounded-lg border border-border bg-background px-3 py-2 text-xs" />
      </div>}

      {announcement ? <button type="button" onClick={() => onNavigate("announcements")} className="flex w-full items-center gap-3 rounded-xl border border-gold/30 bg-gold/5 px-4 py-3 text-left text-sm hover:bg-gold/10"><span className="font-semibold text-gold-dark">Annonce</span><span className="min-w-0 flex-1 truncate">{announcement.title}</span></button> : null}

      {isLoading ? <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" />Chargement des statistiques…</div> : null}
      {(overviewError || analyticsError) && <Card className="border-destructive/30"><CardContent className="p-3 text-sm text-destructive">{overviewError?.message || analyticsError?.message || "Impossible de charger les statistiques."}</CardContent></Card>}

      <section aria-label="Indicateurs principaux" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric icon={Users} label="Visiteurs uniques" value={number(summary.unique_visitors)} note="Sur la période sélectionnée" />
        <Metric icon={Eye} label="Pages vues" value={number(summary.page_views)} note="Consultations enregistrées" />
        <Metric icon={UserRoundPlus} label="Utilisateurs inscrits" value={number(totals.users)} note="Comptes enregistrés" />
        <Metric icon={Rocket} label="Projets actifs" value={number(totals.active_projects)} note="Projets en cours" />
      </section>

      <section className="grid grid-cols-1 gap-3 xl:grid-cols-[minmax(0,1.85fr)_minmax(260px,.75fr)]">
        <Panel title="Audience du site" icon={BarChart3} action={<button type="button" onClick={() => onNavigate("audience")} className="text-xs font-medium text-gold-dark hover:underline">Détails <ArrowRight className="ml-1 inline h-3 w-3" /></button>}>
          {series.length ? <div className="h-[245px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={series} margin={{ top: 10, right: 8, left: -18, bottom: 0 }}>
                <defs><linearGradient id="koraVisitorsFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={GOLD} stopOpacity={0.3} /><stop offset="100%" stopColor={GOLD} stopOpacity={0.02} /></linearGradient></defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={10} minTickGap={18} />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={10} />
                <Tooltip />
                <Area type="monotone" dataKey="visitors" name="Visiteurs uniques" stroke={GOLD} strokeWidth={2.5} fill="url(#koraVisitorsFill)" />
                <Area type="monotone" dataKey="page_views" name="Pages vues" stroke={INK} strokeWidth={2} fill="transparent" />
              </AreaChart>
            </ResponsiveContainer>
          </div> : <p className="py-12 text-center text-xs text-muted-foreground">{isLoading ? "Chargement…" : "Aucune visite mesurée sur cette période. La collecte commence après consentement."}</p>}
        </Panel>

        <Panel title="Visiteurs en direct" icon={Activity}>
          <div className="flex items-end gap-3 py-2">
            <span className="text-4xl font-bold leading-none text-emerald-600 tabular-nums">{number(summary.live_visitors)}</span>
            <span className="pb-1 text-sm text-muted-foreground">actifs maintenant</span>
            <span className="mb-2 ml-auto h-2.5 w-2.5 rounded-full bg-emerald-500" />
          </div>
          <div className="my-3 h-px bg-border" />
          <p className="mb-2 text-xs font-semibold">Pages actuelles</p>
          {analytics?.live_pages?.length ? <ul className="space-y-2">{analytics.live_pages.map((item) => <li key={item.path} className="flex items-center gap-2 text-xs"><span className="min-w-0 flex-1 truncate">{item.path}</span><span className="font-semibold tabular-nums">{number(item.visitors)}</span></li>)}</ul> : <p className="py-5 text-xs text-muted-foreground">Aucun visiteur actif détecté.</p>}
          <p className="mt-4 rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-3 py-2 text-center text-xs text-emerald-700 dark:text-emerald-400">Actualisation automatique · 30 s</p>
        </Panel>
      </section>

      <section className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        <Panel title="Pages les plus consultées" icon={BarChart3}>
          <BarRows items={analytics?.top_pages} labelKey="path" shareKey="share" />
        </Panel>
        <Panel title="Origine du trafic" icon={Globe2}>
          <BarRows items={analytics?.sources} labelKey="source" shareKey="share" />
        </Panel>
        <Panel title="Appareils utilisés" icon={Monitor}>
          {devices.length ? <div className="grid grid-cols-[118px_1fr] items-center gap-2">
            <div className="h-[132px]">
              <ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={devices} dataKey="visits" nameKey="label" innerRadius={35} outerRadius={58} paddingAngle={2}>{devices.map((item, index) => <Cell key={item.device} fill={pieColors[index % pieColors.length]} />)}</Pie><Tooltip /></PieChart></ResponsiveContainer>
            </div>
            <ul className="space-y-3">{devices.map((item, index) => { const Icon = deviceIcons[item.device] || Monitor; return <li key={item.device} className="flex items-center gap-2 text-xs"><Icon className="h-4 w-4 shrink-0 text-muted-foreground" /><span className="min-w-0 flex-1">{item.label}</span><b className="tabular-nums">{Number(item.share || 0).toLocaleString("fr-FR", { maximumFractionDigits: 1 })}%</b></li> })}</ul>
          </div> : <p className="py-8 text-center text-xs text-muted-foreground">Aucune donnée d’appareil pour cette période.</p>}
        </Panel>
      </section>

      <section className="grid grid-cols-1 gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <Panel title="Pays des visiteurs" icon={Globe2}>
          {analytics?.countries?.length ? <div className="space-y-3">{analytics.countries.map((item) => <div key={item.country_code} className="grid grid-cols-[minmax(85px,1fr)_minmax(55px,1.2fr)_38px_38px] items-center gap-2 text-xs"><span className="truncate">{formatCountryName(item.country_code)}</span><span className="h-2 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-gold" style={{ width: `${Math.max(0, Math.min(100, Number(item.share || 0)))}%` }} /></span><span className="text-right font-semibold tabular-nums">{number(item.visits)}</span><span className="text-right tabular-nums text-muted-foreground">{Number(item.share || 0).toLocaleString("fr-FR", { maximumFractionDigits: 1 })}%</span></div>)}</div> : <p className="py-8 text-center text-xs text-muted-foreground">Les pays seront renseignés par la région Vercel lorsque disponible.</p>}
        </Panel>
        <Panel title="Activité récente" icon={Activity} action={<button type="button" onClick={() => onNavigate("audience")} className="text-xs font-medium text-gold-dark hover:underline">Voir tout <ArrowRight className="ml-1 inline h-3 w-3" /></button>}>
          {analytics?.recent_events?.length ? <div className="overflow-x-auto"><table className="w-full min-w-[480px] text-left text-xs"><thead className="text-muted-foreground"><tr><th className="pb-2 font-medium">Date / Heure</th><th className="pb-2 font-medium">Événement</th><th className="pb-2 font-medium">Détail</th><th className="pb-2 font-medium">Source</th></tr></thead><tbody>{analytics.recent_events.map((event, index) => <tr key={`${event.created_at}-${index}`} className="border-t border-border"><td className="py-2 tabular-nums">{dateLabel(event.created_at)}</td><td className="py-2">Visite</td><td className="max-w-[150px] truncate py-2">{event.path}</td><td className="py-2">{event.source || "Direct"}</td></tr>)}</tbody></table></div> : <p className="py-8 text-center text-xs text-muted-foreground">Aucune activité mesurée pour cette période.</p>}
        </Panel>
      </section>
      <p className="text-[11px] text-muted-foreground">Les statistiques de fréquentation sont mesurées uniquement après acceptation de la mesure d’audience. Les visites de l’administration sont exclues.</p>
    </div>
  )
}
