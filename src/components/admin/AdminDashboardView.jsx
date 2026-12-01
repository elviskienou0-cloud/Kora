import { ArrowUpRight, CreditCard, FolderKanban, Loader2, RefreshCw, Users, UserRound, UserCog } from "lucide-react"
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"

import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { useAdminOverviewQuery, useActiveAnnouncementQuery } from "@/hooks/queries/useAdminOverviewQuery"

const GOLD = "#D9A323"
const number = (value) => new Intl.NumberFormat("fr-FR").format(Number(value || 0))

function Metric({ icon: Icon, label, value, note }) {
  return (
    <Card className="border-border/60 shadow-none">
      <CardContent className="flex items-center gap-3 p-4">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gold/10 text-gold-dark"><Icon className="h-5 w-5" /></span>
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className="text-xl font-bold tabular-nums">{value}</p>
          {note ? <p className="text-[11px] text-muted-foreground">{note}</p> : null}
        </div>
      </CardContent>
    </Card>
  )
}

export default function AdminDashboardView({ onNavigate }) {
  const { data, isLoading, error, refetch } = useAdminOverviewQuery()
  const { data: announcement } = useActiveAnnouncementQuery()

  if (isLoading) return <div className="flex items-center justify-center gap-2 py-24 text-sm text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" />Chargement du tableau de bord…</div>

  if (error || !data) {
    return <Card className="border-destructive/30"><CardContent className="flex flex-col items-start gap-3 p-5 text-sm"><p className="text-destructive">{error?.message || "Impossible de charger les données."}</p><Button variant="outline" onClick={() => refetch()}><RefreshCw className="mr-2 h-4 w-4" />Réessayer</Button></CardContent></Card>
  }

  const totals = data.totals || {}
  const series = data.series || []
  const recentUsers = (data.recent_users || []).slice(0, 4)

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-dark">KORA · Administration</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">Vue d’ensemble</h1>
          <p className="mt-1 text-sm text-muted-foreground">L’essentiel de l’activité de votre plateforme.</p>
        </div>
        <span className="text-xs text-muted-foreground">Données actualisées depuis Supabase</span>
      </header>

      {announcement ? <button type="button" onClick={() => onNavigate("announcements")} className="flex w-full items-center gap-3 rounded-xl border border-gold/30 bg-gold/5 px-4 py-3 text-left text-sm hover:bg-gold/10"><span className="font-semibold text-gold-dark">Annonce</span><span className="min-w-0 flex-1 truncate">{announcement.title}</span><ArrowUpRight className="h-4 w-4 shrink-0" /></button> : null}

      <section aria-label="Indicateurs principaux" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric icon={Users} label="Utilisateurs" value={number(totals.users)} note="Comptes enregistrés" />
        <Metric icon={UserCog} label="Managers" value={number(totals.managers)} note="Comptes managers" />
        <Metric icon={UserRound} label="Talents" value={number(totals.talents)} note="Profils gérés" />
        <Metric icon={FolderKanban} label="Projets actifs" value={number(totals.active_projects)} note="Projets en cours" />
      </section>

      <section className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(260px,1fr)]">
        <Card className="border-border/60 shadow-none">
          <CardContent className="p-4 sm:p-5">
            <div className="mb-3"><h2 className="font-semibold">Évolution des inscriptions</h2><p className="text-xs text-muted-foreground">Clients et managers</p></div>
            {series.length ? <div className="h-[230px]"><ResponsiveContainer width="100%" height="100%"><AreaChart data={series} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}><defs><linearGradient id="adminUsersFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={GOLD} stopOpacity={0.24} /><stop offset="100%" stopColor={GOLD} stopOpacity={0} /></linearGradient></defs><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" /><XAxis dataKey="day" tickLine={false} axisLine={false} fontSize={11} /><YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={11} /><Tooltip /><Area type="monotone" dataKey="clients" name="Clients" stackId="1" stroke={GOLD} strokeWidth={2} fill="url(#adminUsersFill)" /><Area type="monotone" dataKey="managers" name="Managers" stackId="2" stroke="#64748b" strokeWidth={2} fillOpacity={0} /></AreaChart></ResponsiveContainer></div> : <p className="py-16 text-center text-sm text-muted-foreground">Pas encore assez de données pour afficher une évolution.</p>}
          </CardContent>
        </Card>

        <Card className="border-border/60 shadow-none">
          <CardContent className="p-4 sm:p-5">
            <div className="mb-3"><h2 className="font-semibold">Activité récente</h2><p className="text-xs text-muted-foreground">Derniers comptes créés</p></div>
            {recentUsers.length ? <ul className="divide-y divide-border">{recentUsers.map((user) => <li key={user.id} className="flex items-center gap-3 py-3">{user.avatar ? <img src={user.avatar} alt="" className="h-8 w-8 rounded-full object-cover" /> : <span className="flex h-8 w-8 items-center justify-center rounded-full bg-muted text-xs font-semibold">{String(user.name || "?").trim().slice(0, 1).toUpperCase()}</span>}<span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{user.name || "Utilisateur"}</span><span className="block text-xs text-muted-foreground">{user.role || "Compte"} · {user.created_at ? new Date(user.created_at).toLocaleDateString("fr-FR") : "Date inconnue"}</span></span></li>)}</ul> : <p className="py-12 text-center text-sm text-muted-foreground">Aucune inscription récente.</p>}
            <div className="mt-3 border-t border-border pt-3"><div className="flex items-center justify-between text-sm"><span className="text-muted-foreground">Paiements ce mois</span><span className="font-semibold tabular-nums">{number(totals.payments_month)} {totals.payments_currency || "FCFA"}</span></div><button type="button" onClick={() => onNavigate("payments")} className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-gold-dark hover:underline">Consulter les paiements <ArrowUpRight className="h-3.5 w-3.5" /></button></div>
          </CardContent>
        </Card>
      </section>

      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/60 bg-card px-4 py-3">
        <div><p className="text-sm font-semibold">Besoin d’analyser la fréquentation du site ?</p><p className="text-xs text-muted-foreground">Les analyses de visiteurs sont dans un espace indépendant.</p></div>
        <Button variant="outline" size="sm" onClick={() => onNavigate("audience")}>Ouvrir les statistiques <ArrowUpRight className="ml-2 h-4 w-4" /></Button>
      </section>
    </div>
  )
}
