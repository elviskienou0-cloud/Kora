import { BarChart3, Info } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"

export default function AdminAudience() {
  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-dark">KORA · Analyse</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight">Statistiques de fréquentation</h1>
        <p className="mt-1 text-sm text-muted-foreground">Suivez les visites et comprenez comment les visiteurs découvrent KORA.</p>
      </header>
      <Card className="border-border/60 shadow-none">
        <CardContent className="flex flex-col items-center px-5 py-12 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gold/10 text-gold-dark"><BarChart3 className="h-6 w-6" /></span>
          <h2 className="mt-4 text-lg font-semibold">Mesure d’audience à connecter</h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">La collecte des visites n’est pas encore activée dans le tableau de bord KORA. Les nombres de visiteurs, pages consultées, sources de trafic, appareils et pays apparaîtront ici une fois la source d’analytique configurée.</p>
          <div className="mt-5 flex max-w-xl items-start gap-2 rounded-xl bg-muted/60 p-3 text-left text-xs text-muted-foreground">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            Aucun chiffre n’est simulé. Les filtres par jour, semaine, mois, année et période personnalisée seront activés avec les données réelles.
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
