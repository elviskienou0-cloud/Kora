import { useState } from "react"
import { Activity, BarChart3, CalendarDays, Globe2, Info, Laptop, MapPin, MousePointer2, RefreshCw, Smartphone, Tablet } from "lucide-react"
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { formatCountryName, useAdminSiteAnalyticsQuery } from "@/hooks/queries/useAdminSiteAnalyticsQuery"

const periods = [
  { value: "today", label: "Aujourd’hui" },
  { value: "7d", label: "7 jours" },
  { value: "30d", label: "30 jours" },
  { value: "12m", label: "12 mois" },
  { value: "custom", label: "Personnalisé" },
]
const deviceLabels = { phone: "Téléphone", computer: "Ordinateur", tablet: "Tablette", other: "Autre" }
const deviceIcons = { phone: Smartphone, computer: Laptop, tablet: Tablet, other: Info }
const pieColors = ["#D9A323", "#20232B", "#BDB5AB", "#E7C66F"]

function localDate(date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 10)
}

function StatCard({ label, value, note, icon: Icon }) {
  return <Card className="border-border/70 shadow-none"><CardContent className="flex items-center gap-3 p-4"><span className="rounded-full bg-gold/10 p-3 text-gold-dark"><Icon className="h-5 w-5" /></span><div><p className="text-xs text-muted-foreground">{label}</p><p className="text-2xl font-bold tabular-nums">{new Intl.NumberFormat("fr-FR").format(value || 0)}</p><p className="text-[11px] text-muted-foreground">{note}</p></div></CardContent></Card>
}

function Panel({ title, icon: Icon, children }) {
  return <Card className="border-border/70 shadow-none"><CardContent className="p-4"><h2 className="mb-3 flex items-center gap-2 text-sm font-semibold"><Icon className="h-4 w-4 text-gold-dark" />{title}</h2>{children}</CardContent></Card>
}

function Bars({ items, label, value }) {
  if (!items?.length) return <p className="py-8 text-center text-xs text-muted-foreground">Aucune donnée pour cette période.</p>
  return <ul className="space-y-3">{items.map((item, index) => <li key={item[label] || index} className="grid grid-cols-[minmax(90px,1fr)_minmax(60px,1.2fr)_42px] items-center gap-2 text-xs"><span className="truncate">{item[label]}</span><span className="h-2 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-gold" style={{ width: `${Math.max(0, Math.min(100, Number(item.share || 0)))}%` }} /></span><span className="text-right font-semibold tabular-nums">{new Intl.NumberFormat("fr-FR").format(item[value] || 0)}</span></li>)}</ul>
}

export default function AdminAudience() {
  const [period, setPeriod] = useState("30d")
  const [startDate, setStartDate] = useState(() => { const date = new Date(); date.setDate(date.getDate() - 29); return localDate(date) })
  const [endDate, setEndDate] = useState(() => localDate(new Date()))
  const query = useAdminSiteAnalyticsQuery({
    period,
    startDate: period === "custom" && startDate ? `${startDate}T00:00:00.000Z` : null,
    endDate: period === "custom" && endDate ? `${endDate}T00:00:00.000Z` : null,
    enabled: period !== "custom" || Boolean(startDate && endDate),
  })
  const data = query.data || {}
  const summary = data.summary || {}

  return <div className="mx-auto max-w-[1500px] space-y-4">
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-dark">KORA · Analyse</p><h1 className="mt-1 text-2xl font-bold tracking-tight">Audience du site</h1><p className="mt-1 text-sm text-muted-foreground">Fréquentation réelle de KORA, actualisée automatiquement.</p></div>
      <div className="flex flex-wrap items-center gap-1 rounded-full border border-border bg-card p-1">{periods.map((item) => <button key={item.value} type="button" onClick={() => setPeriod(item.value)} aria-pressed={period === item.value} className={`rounded-full px-3 py-2 text-xs font-medium ${period === item.value ? "bg-gold text-black" : "text-muted-foreground hover:bg-muted"}`}>{item.label}</button>)}</div>
    </header>
    {period === "custom" && <Card className="border-border/70 shadow-none"><CardContent className="flex flex-wrap items-center gap-3 p-3"><CalendarDays className="h-4 w-4 text-gold-dark" /><input type="date" aria-label="Date de début" value={startDate} max={endDate} onChange={(event) => setStartDate(event.target.value)} className="rounded-lg border border-border bg-background px-3 py-2 text-xs" /><span className="text-xs text-muted-foreground">au</span><input type="date" aria-label="Date de fin" value={endDate} min={startDate} max={localDate(new Date())} onChange={(event) => setEndDate(event.target.value)} className="rounded-lg border border-border bg-background px-3 py-2 text-xs" /></CardContent></Card>}
    <div className="flex items-center justify-between gap-3"><p className="text-xs text-muted-foreground">Les données se rafraîchissent toutes les 30 secondes.</p><Button variant="outline" size="sm" onClick={() => query.refetch()} disabled={query.isFetching}><RefreshCw className={`mr-2 h-4 w-4 ${query.isFetching ? "animate-spin" : ""}`} />Actualiser</Button></div>
    {query.error && <Card className="border-destructive/30"><CardContent className="p-3 text-sm text-destructive">{query.error.message}</CardContent></Card>}
    <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard label="Visiteurs uniques" value={summary.unique_visitors} note="Visiteurs anonymes" icon={Activity} />
      <StatCard label="Pages vues" value={summary.page_views} note="Pages consultées" icon={BarChart3} />
      <StatCard label="Visiteurs en direct" value={summary.live_visitors} note="Actifs dans les 2 dernières minutes" icon={Activity} />
      <StatCard label="Sessions" value={summary.sessions} note="Sessions mesurées" icon={CalendarDays} />
    </section>
    <Panel title="Évolution de l’audience" icon={BarChart3}>
      {data.series?.length ? <div className="h-[300px]"><ResponsiveContainer width="100%" height="100%"><AreaChart data={data.series} margin={{ top: 10, right: 10, left: -16, bottom: 0 }}><defs><linearGradient id="koraAudienceFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#D9A323" stopOpacity={0.28} /><stop offset="100%" stopColor="#D9A323" stopOpacity={0.02} /></linearGradient></defs><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" /><XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={11} /><YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={11} /><Tooltip /><Area type="monotone" dataKey="visitors" name="Visiteurs uniques" stroke="#D9A323" strokeWidth={2.5} fill="url(#koraAudienceFill)" /><Area type="monotone" dataKey="page_views" name="Pages vues" stroke="#20232B" strokeWidth={2} fill="transparent" /></AreaChart></ResponsiveContainer></div> : <p className="py-12 text-center text-xs text-muted-foreground">{query.isLoading ? "Chargement…" : "Aucune visite mesurée pour cette période."}</p>}
    </Panel>
    <section className="grid grid-cols-1 gap-3 lg:grid-cols-2">
      <Panel title="Pages les plus consultées" icon={MousePointer2}><Bars items={data.top_pages} label="path" value="views" /></Panel>
      <Panel title="Origine du trafic" icon={Globe2}><Bars items={data.sources} label="source" value="visits" /></Panel>
      <Panel title="Pays des visiteurs" icon={MapPin}><Bars items={(data.countries || []).map((item) => ({ ...item, visits: item.visitors ?? item.visits, country: formatCountryName(item.country_code) }))} label="country" value="visits" /></Panel>
      <Panel title="Appareils utilisés" icon={Smartphone}>
        {data.devices?.length ? <div className="grid grid-cols-[130px_1fr] items-center gap-3"><div className="h-36"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={data.devices} dataKey="visits" nameKey="device" innerRadius={38} outerRadius={62} paddingAngle={2}>{data.devices.map((item, index) => <Cell key={item.device} fill={pieColors[index % pieColors.length]} />)}</Pie><Tooltip /></PieChart></ResponsiveContainer></div><ul className="space-y-3">{data.devices.map((item) => { const Icon = deviceIcons[item.device] || Info; return <li key={item.device} className="flex items-center gap-2 text-xs"><Icon className="h-4 w-4 text-muted-foreground" /><span className="flex-1">{deviceLabels[item.device] || "Autre"}</span><b>{Number(item.share || 0).toLocaleString("fr-FR", { maximumFractionDigits: 1 })}%</b></li> })}</ul></div> : <p className="py-8 text-center text-xs text-muted-foreground">Aucune donnée d’appareil pour cette période.</p>}
      </Panel>
    </section>
    <Panel title="Visiteurs en direct" icon={Activity}>
      <div className="flex flex-wrap items-center gap-3"><strong className="text-4xl text-emerald-600 tabular-nums">{new Intl.NumberFormat("fr-FR").format(summary.live_visitors || 0)}</strong><span className="text-sm text-muted-foreground">visiteurs actifs actuellement</span></div>
      {data.live_pages?.length ? <div className="mt-4 flex flex-wrap gap-2">{data.live_pages.map((item) => <span key={item.path} className="rounded-full border border-border px-3 py-1.5 text-xs">{item.path} · {item.visitors}</span>)}</div> : <p className="mt-3 text-xs text-muted-foreground">Aucun visiteur actif détecté.</p>}
    </Panel>
    <p className="flex items-start gap-2 rounded-xl border border-border/70 bg-muted/30 p-3 text-xs leading-5 text-muted-foreground"><Info className="mt-0.5 h-4 w-4 shrink-0" />La mesure d’audience est activée uniquement après consentement. Les adresses IP et les agents utilisateurs bruts ne sont pas enregistrés.</p>
  </div>
}
