import { useState } from "react"
import { Activity, CalendarDays, ChartNoAxesCombined, Globe2, Info, Laptop, MapPin, MousePointer2, Smartphone, Tablet } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"

const periods = [
  { value: "today", label: "Aujourd’hui" },
  { value: "7d", label: "7 jours" },
  { value: "30d", label: "30 jours" },
  { value: "12m", label: "12 mois" },
  { value: "custom", label: "Personnalisé" },
]

function EmptyBlock({ icon: Icon, title, detail }) {
  return (
    <Card className="border-border/60 shadow-none">
      <CardContent className="p-4">
        <h2 className="flex items-center gap-2 text-sm font-semibold"><Icon className="h-4 w-4 text-gold-dark" />{title}</h2>
        <div className="flex min-h-28 flex-col items-center justify-center gap-2 text-center">
          <Info className="h-5 w-5 text-muted-foreground/60" />
          <p className="text-xs text-muted-foreground">{detail || "Les données apparaîtront après activation de la collecte."}</p>
        </div>
      </CardContent>
    </Card>
  )
}

export default function AdminAudience() {
  const [period, setPeriod] = useState("30d")
  return (
    <div className="mx-auto max-w-[1500px] space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-dark">KORA · Analyse</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">Audience du site</h1>
          <p className="mt-1 text-sm text-muted-foreground">Comprenez la fréquentation de KORA et son évolution.</p>
        </div>
        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-border bg-card p-1">
          {periods.map((item) => <button key={item.value} type="button" onClick={() => setPeriod(item.value)} aria-pressed={period === item.value} className={`rounded-lg px-3 py-2 text-xs font-medium transition-colors ${period === item.value ? "bg-gold text-black" : "text-muted-foreground hover:bg-muted"}`}>{item.label}</button>)}
        </div>
      </header>

      {period === "custom" ? <Card className="border-border/60 shadow-none"><CardContent className="flex flex-wrap items-center gap-3 p-4 text-sm text-muted-foreground"><CalendarDays className="h-4 w-4 text-gold-dark" />La sélection d’une période personnalisée sera disponible lorsque la collecte sera activée.</CardContent></Card> : null}

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Visiteurs uniques", icon: Activity },
          { label: "Pages vues", icon: ChartNoAxesCombined },
          { label: "Visiteurs en direct", icon: Activity },
          { label: "Durée moyenne", icon: CalendarDays },
        ].map(({ label, icon: Icon }) => <Card key={label} className="border-border/60 shadow-none"><CardContent className="flex items-center gap-3 p-4"><span className="rounded-full bg-gold/10 p-3 text-gold-dark"><Icon className="h-5 w-5" /></span><div><p className="text-xs text-muted-foreground">{label}</p><p className="text-2xl font-bold">—</p><p className="text-[11px] text-muted-foreground">Collecte à connecter</p></div></CardContent></Card>)}
      </section>

      <section className="grid grid-cols-1 gap-3 xl:grid-cols-2">
        <EmptyBlock icon={MousePointer2} title="Pages les plus consultées" />
        <EmptyBlock icon={Globe2} title="Origine du trafic" detail="Google, Facebook, TikTok et accès direct seront mesurés ici." />
        <EmptyBlock icon={Smartphone} title="Appareils utilisés" detail="Téléphones, ordinateurs et tablettes." />
        <EmptyBlock icon={MapPin} title="Pays des visiteurs" />
      </section>

      <p className="flex items-start gap-2 rounded-xl border border-border/60 bg-muted/30 p-3 text-xs leading-5 text-muted-foreground"><Info className="mt-0.5 h-4 w-4 shrink-0" />Les filtres sont prêts dans l’interface, mais aucune statistique de fréquentation n’est inventée. La collecte doit être reliée à une source d’analytics avant d’afficher des chiffres.</p>
    </div>
  )
}
