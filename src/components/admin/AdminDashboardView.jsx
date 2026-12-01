import {
  Activity, ArrowRight, ArrowUpRight, BarChart3, CalendarDays, Eye,
  FolderKanban, Globe2, Laptop, Loader2, MapPin, Monitor, MousePointer2,
  RefreshCw, Smartphone, Tablet, Users, UserRoundPlus, UserCog, Rocket,
} from "lucide-react"
import {
  Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { useAdminOverviewQuery, useActiveAnnouncementQuery } from "@/hooks/queries/useAdminOverviewQuery"

const GOLD = "#D9A323"
const number = (value) => new Intl.NumberFormat("fr-FR").format(Number(value || 0))

function Metric({ icon: Icon, label, value, note, unavailable = false }) {
  return (
    <Card className="kora-admin-metric border-border/60 shadow-none">
      <CardContent className="flex min-h-[104px] items-center gap-3 p-4">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gold/10 text-gold-dark"><Icon className="h-5 w-5" /></span>
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className="text-2xl font-bold tabular-nums">{value}</p>
          <p className="text-[11px] text-muted-foreground">{note || (unavailable ? "Collecte à connecter" : "Données Supabase")}</p>
        </div>
      </CardContent>
    </Card>
  )
}

function EmptyAnalytics({ icon: Icon = Activity, children = "La collecte des données de fréquentation n’est pas encore activée." }) {
  return (
    <div className="flex min-h-[112px] flex-col items-center justify-center gap-2 px-3 py-5 text-center">
      <Icon className="h-5 w-5 text-muted-foreground/60" />
      <p className="max-w-[260px] text-xs leading-5 text-muted-foreground">{children}</p>
    </div>
  )
}

function Panel({ title, icon: Icon, children, action }) {
  return (
    <Card className="border-border/60 shadow-none">
      <CardContent className="p-4">
        <div className="mb-2 flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-sm font-semibold"><Icon className="h-4 w-4 text-gold-dark" />{title}</h2>
          {action}
        </div>
        {children}
      </CardContent>
    </Card>
  )
}

export default function AdminDashboardView({ onNavigate }) {
  const { data, isLoading, error, refetch, isFetching } = useAdminOverviewQuery()
  const { data: announcement } = useActiveAnnouncementQuery()

  if (isLoading) return <div className="flex items-center justify-center gap-2 py-24 text-sm text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" />Chargement du tableau de bord…</div>
  if (error || !data) return <Card className="border-destructive/30"><CardContent className="flex flex-col items-start gap-3 p-5 text-sm"><p className="text-destructive">{error?.message || "Impossible de charger les données."}</p><Button variant="outline" onClick={() => refetch()}><RefreshCw className="mr-2 h-4 w-4" />Réessayer</Button></CardContent></Card>

  const totals = data.totals || {}
  const series = (data.series || []).map((item) => ({
    ...item,
    total: Number(item.clients || 0) + Number(item.managers || 0),
  }))
  const recentUsers = (data.recent_users || []).slice(0, 4)

  return (
    <div className="kora-admin-dashboard space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-dark">KORA · Administration</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">Vue d’ensemble</h1>
          <p className="mt-1 text-sm text-muted-foreground">Pilotez l’activité et la croissance de KORA</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="hidden text-xs text-muted-foreground sm:inline-flex sm:items-center sm:gap-1"><CalendarDays className="h-3.5 w-3.5" /> 7 derniers jours</span>
          <Button size="sm" variant="outline" onClick={() => refetch()} disabled={isFetching} aria-label="Actualiser les données">
            <RefreshCw className={`mr-2 h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />Actualiser
          </Button>
        </div>
      </header>

      {announcement ? <button type="button" onClick={() => onNavigate("announcements")} className="flex w-full items-center gap-3 rounded-xl border border-gold/30 bg-gold/5 px-4 py-3 text-left text-sm hover:bg-gold/10"><span className="font-semibold text-gold-dark">Annonce</span><span className="min-w-0 flex-1 truncate">{announcement.title}</span><ArrowUpRight className="h-4 w-4 shrink-0" /></button> : null}

      <section aria-label="Indicateurs principaux" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric icon={Users} label="Visiteurs uniques" value="—" note="Suivi des visiteurs à connecter" unavailable />
        <Metric icon={Eye} label="Pages vues" value="—" note="Suivi des pages à connecter" unavailable />
        <Metric icon={UserRoundPlus} label="Utilisateurs inscrits" value={number(totals.users)} note="Comptes enregistrés" />
        <Metric icon={Rocket} label="Projets actifs" value={number(totals.active_projects)} note="Projets en cours" />
      </section>

      <section className="grid grid-cols-1 gap-3 xl:grid-cols-[minmax(0,1.8fr)_minmax(250px,.8fr)]">
        <Panel title="Évolution des inscriptions" icon={BarChart3}>
          {series.length ? (
            <div className="h-[250px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={series} margin={{ top: 10, right: 8, left: -18, bottom: 0 }}>
                  <defs><linearGradient id="koraAdminGrowth" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={GOLD} stopOpacity={0.28} /><stop offset="100%" stopColor={GOLD} stopOpacity={0.02} /></linearGradient></defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="day" tickLine={false} axisLine={false} fontSize={11} />
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={11} />
                  <Tooltip />
                  <Area type="monotone" dataKey="total" name="Comptes clients et managers" stroke={GOLD} strokeWidth={2.5} fill="url(#koraAdminGrowth)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : <EmptyAnalytics>Les données d’inscription apparaîtront ici dès leur disponibilité.</EmptyAnalytics>}
        </Panel>

        <Panel title="Activité récente" icon={Activity} action={<button type="button" onClick={() => onNavigate("users")} className="text-xs font-medium text-gold-dark hover:underline">Voir tout <ArrowRight className="ml-1 inline h-3 w-3" /></button>}>
          {recentUsers.length ? <ul className="divide-y divide-border">{recentUsers.map((user) => <li key={user.id} className="flex items-center gap-3 py-3">{user.avatar ? <img src={user.avatar} alt="" loading="lazy" className="h-8 w-8 rounded-full object-cover" /> : <span className="flex h-8 w-8 items-center justify-center rounded-full bg-muted text-xs font-semibold">{String(user.name || "?").trim().slice(0, 1).toUpperCase()}</span>}<span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{user.name || "Utilisateur"}</span><span className="block text-xs text-muted-foreground">{user.role || "Compte"} · {user.created_at ? new Date(user.created_at).toLocaleDateString("fr-FR") : "Date inconnue"}</span></span></li>)}</ul> : <EmptyAnalytics icon={Users}>Aucune inscription récente.</EmptyAnalytics>}
          <div className="mt-2 border-t border-border pt-3">
            <div className="flex items-center justify-between text-sm"><span className="text-muted-foreground">Paiements ce mois</span><span className="font-semibold tabular-nums">{number(totals.payments_month)} {totals.payments_currency || "FCFA"}</span></div>
            <button type="button" onClick={() => onNavigate("payments")} className="mt-2 text-xs font-medium text-gold-dark hover:underline">Consulter les paiements <ArrowUpRight className="ml-1 inline h-3.5 w-3.5" /></button>
          </div>
        </Panel>
      </section>

      <section className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        <Panel title="Pages les plus consultées" icon={BarChart3}><EmptyAnalytics icon={MousePointer2} /></Panel>
        <Panel title="Origine du trafic" icon={Globe2}><EmptyAnalytics icon={Globe2} /></Panel>
        <Panel title="Appareils utilisés" icon={Monitor}>
          <div className="grid grid-cols-3 gap-2 py-4 text-center text-muted-foreground">
            <div className="flex flex-col items-center gap-2"><Smartphone className="h-5 w-5" /><span className="text-[11px]">Téléphone</span></div>
            <div className="flex flex-col items-center gap-2"><Laptop className="h-5 w-5" /><span className="text-[11px]">Ordinateur</span></div>
            <div className="flex flex-col items-center gap-2"><Tablet className="h-5 w-5" /><span className="text-[11px]">Tablette</span></div>
          </div>
          <p className="pb-2 text-center text-xs text-muted-foreground">Répartition disponible après activation du suivi</p>
        </Panel>
      </section>

      <section className="grid grid-cols-1 gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Panel title="Pays des visiteurs" icon={MapPin}><EmptyAnalytics icon={Globe2} /></Panel>
        <Panel title="Visiteurs en direct" icon={Activity}>
          <div className="flex items-center gap-3 py-4"><span className="h-2.5 w-2.5 rounded-full bg-muted-foreground/50" /><span className="text-3xl font-bold tabular-nums">—</span><span className="text-sm text-muted-foreground">Suivi en direct à connecter</span></div>
          <p className="text-xs text-muted-foreground">Aucune présence n’est estimée tant que la collecte n’est pas activée.</p>
        </Panel>
      </section>
    </div>
  )
}
