import { useCallback, useEffect, useState } from "react"
import { Check, Loader2, RefreshCw, Save, Tags } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { supabase } from "@/lib/supabase"

const PLAN_ORDER = ["FREE", "PRO", "BUSINESS"]

function toDraft(plan) {
  return {
    id: plan.id,
    name: plan.name || plan.id,
    price: String(Number(plan.price || 0)),
    talent_limit: plan.talent_limit === null || plan.talent_limit === undefined ? "" : String(plan.talent_limit),
    trial_days: String(Number(plan.trial_days || 0)),
    features: Array.isArray(plan.features) ? plan.features.join("\n") : "",
    is_active: plan.is_active !== false,
    currency: plan.currency || "XOF",
  }
}

export default function AdminPlans({ canEdit = false }) {
  const [drafts, setDrafts] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState("")
  const [saved, setSaved] = useState("")
  const [error, setError] = useState("")

  const load = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const { data, error: loadError } = await supabase
        .from("plans")
        .select("id, name, price, currency, talent_limit, trial_days, features, is_active")
      if (loadError) throw loadError
      const rows = (data || [])
        .filter((plan) => PLAN_ORDER.includes(String(plan.id).toUpperCase()))
        .sort((a, b) => PLAN_ORDER.indexOf(String(a.id).toUpperCase()) - PLAN_ORDER.indexOf(String(b.id).toUpperCase()))
      setDrafts(rows.map(toDraft))
    } catch (loadError) {
      setError(loadError?.message || "Impossible de charger les formules.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void load() }, [load])

  const update = (id, field, value) => {
    setSaved("")
    setDrafts((current) => current.map((draft) => draft.id === id ? { ...draft, [field]: value } : draft))
  }

  const save = async (draft) => {
    setSaving(draft.id)
    setSaved("")
    setError("")
    try {
      const price = Number(draft.price)
      const trialDays = Number(draft.trial_days)
      const talentLimit = draft.talent_limit.trim() === "" ? null : Number(draft.talent_limit)
      if (!Number.isInteger(price) || price < 0) throw new Error("Le prix doit être un nombre entier en XOF.")
      if (!Number.isInteger(trialDays) || trialDays < 0) throw new Error("La durée d'essai doit être un nombre entier de jours.")
      if (talentLimit !== null && (!Number.isInteger(talentLimit) || talentLimit < 1)) {
        throw new Error("Le quota de talents doit être un entier supérieur à 0, ou vide pour illimité.")
      }
      const features = draft.features.split("\n").map((line) => line.trim()).filter(Boolean)

      const { error: rpcError } = await supabase.rpc("admin_update_plan", {
        p_plan_id: draft.id,
        p_name: draft.name.trim(),
        p_price: price,
        p_talent_limit: talentLimit,
        p_trial_days: trialDays,
        p_features: features,
        p_is_active: draft.is_active,
      })
      if (rpcError) throw rpcError
      setSaved(draft.id)
      await load()
    } catch (saveError) {
      setError(saveError?.message || "Impossible d'enregistrer cette formule.")
    } finally {
      setSaving("")
    }
  }

  return (
    <Card className="border-border/60">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <CardTitle className="flex items-center gap-2 font-black"><Tags className="h-5 w-5 text-gold" /> Formules et tarifs</CardTitle>
          <CardDescription>
            Source unique des prix, quotas, durées d'essai et fonctionnalités affichés aux managers et utilisés pour les paiements SasPay.
            Une modification s'applique aux nouvelles souscriptions ; les paiements déjà créés gardent leur montant.
          </CardDescription>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={() => void load()} disabled={loading} className="gap-2">
          <RefreshCw className="h-4 w-4" /> Actualiser
        </Button>
      </CardHeader>
      <CardContent className="space-y-6">
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {!canEdit && <p className="text-sm text-muted-foreground">Lecture seule : seul le Super Admin peut modifier les formules.</p>}
        {loading ? (
          <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-gold" /></div>
        ) : drafts.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aucune formule trouvée.</p>
        ) : (
          <div className="grid gap-5 lg:grid-cols-3">
            {drafts.map((draft) => (
              <div key={draft.id} className="space-y-3 rounded-2xl border border-border/60 p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Code : {draft.id}</p>
                <div className="space-y-1">
                  <Label htmlFor={`plan-name-${draft.id}`}>Nom affiché</Label>
                  <Input id={`plan-name-${draft.id}`} value={draft.name} maxLength={40} disabled={!canEdit} onChange={(e) => update(draft.id, "name", e.target.value)} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label htmlFor={`plan-price-${draft.id}`}>Prix mensuel ({draft.currency})</Label>
                    <Input id={`plan-price-${draft.id}`} type="number" min="0" step="1" value={draft.price} disabled={!canEdit || draft.id === "FREE"} onChange={(e) => update(draft.id, "price", e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor={`plan-trial-${draft.id}`}>Essai (jours)</Label>
                    <Input id={`plan-trial-${draft.id}`} type="number" min="0" step="1" value={draft.trial_days} disabled={!canEdit} onChange={(e) => update(draft.id, "trial_days", e.target.value)} />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label htmlFor={`plan-limit-${draft.id}`}>Quota de talents (vide = illimité)</Label>
                  <Input id={`plan-limit-${draft.id}`} type="number" min="1" step="1" value={draft.talent_limit} disabled={!canEdit} onChange={(e) => update(draft.id, "talent_limit", e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor={`plan-features-${draft.id}`}>Fonctionnalités affichées (une par ligne)</Label>
                  <textarea
                    id={`plan-features-${draft.id}`}
                    rows={7}
                    value={draft.features}
                    disabled={!canEdit}
                    onChange={(e) => update(draft.id, "features", e.target.value)}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  />
                  <p className="text-xs text-muted-foreground">Les droits techniques (demandes, projets, équipe…) sont fixés par le code de la formule, pas par ce texte.</p>
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={draft.is_active} disabled={!canEdit || draft.id === "FREE"} onChange={(e) => update(draft.id, "is_active", e.target.checked)} />
                  Formule proposée aux managers
                </label>
                {canEdit && (
                  <Button type="button" size="sm" className="w-full gap-2" disabled={saving === draft.id} onClick={() => void save(draft)}>
                    {saving === draft.id ? <Loader2 className="h-4 w-4 animate-spin" /> : saved === draft.id ? <Check className="h-4 w-4" /> : <Save className="h-4 w-4" />}
                    {saved === draft.id ? "Enregistré" : "Enregistrer"}
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
