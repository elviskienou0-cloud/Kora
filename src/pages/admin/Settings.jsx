import { useCallback, useEffect, useMemo, useState } from "react"
import { Check, Loader2, RefreshCw, Save, Settings as SettingsIcon, ShieldCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { supabase } from "@/lib/supabase"

// Seuls les réglages réellement lus par l'application sont proposés ici.
// Les tarifs et formules se gèrent dans la section « Formules et tarifs ».
const DEFAULTS = {
  maintenance_mode: false,
  default_theme: "system",
  payment_proof_enabled: true,
}

const SECTIONS = [
  { title: "Plateforme", description: "Contrôles opérationnels de KORA.", keys: ["maintenance_mode", "default_theme"] },
  { title: "Paiements", description: "Options liées aux paiements d'abonnement.", keys: ["payment_proof_enabled"] },
]

const LABELS = {
  site_name: "Nom de la plateforme",
  site_tagline: "Slogan",
  support_email: "Email support",
  contact_email: "Email de contact",
  currency: "Devise",
  maintenance_mode: "Mode maintenance",
  registrations_enabled: "Nouvelles inscriptions",
  talent_auto_publish: "Publication automatique des talents",
  default_theme: "Thème par défaut",
  payment_proof_enabled: "Preuve de paiement (recours manuel)",
}

const DESCRIPTION = {
  maintenance_mode: "Redirige automatiquement les clients, managers et visiteurs vers l’écran de maintenance. Les administrateurs conservent l’accès pour intervenir. Le changement est appliqué dès l’activation.",
  registrations_enabled: "Autorise ou bloque les nouvelles inscriptions.",
  talent_auto_publish: "Contrôle la publication automatique des nouveaux talents.",
  default_theme: "Thème appliqué aux nouveaux visiteurs et utilisateurs sans préférence locale.",
  payment_proof_enabled: "Autorise le manager à envoyer une capture de preuve de paiement (vérifiée ensuite par un administrateur) si SasPay ne confirme pas automatiquement. Désactivé : seule l’activation automatique SasPay reste possible.",
}

function parseValue(key, value) {
  if (value === undefined || value === null) return DEFAULTS[key]
  if (["maintenance_mode", "registrations_enabled", "talent_auto_publish", "payment_proof_enabled"].includes(key)) return value === true || value === "true"
  if (key === "default_theme") return ["light", "dark", "system"].includes(value) ? value : "system"
  return String(value)
}

export default function AdminSettings({ canEdit = false }) {
  const [settings, setSettings] = useState(DEFAULTS)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState("")
  const [error, setError] = useState("")
  const [saved, setSaved] = useState("")

  const loadSettings = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const { data, error: rpcError } = await supabase.rpc("get_kora_settings")
      if (rpcError) throw rpcError

      const next = { ...DEFAULTS }
      for (const row of data || []) next[row.key] = parseValue(row.key, row.value)
      setSettings(next)
    } catch (loadError) {
      setError(loadError?.message || "Impossible de charger les paramètres.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { loadSettings() }, [loadSettings])

  const updateLocal = (key, value) => {
    setSettings((current) => ({ ...current, [key]: value }))
    setSaved("")
  }

  const save = async (key, overrideValue = settings[key]) => {
    setSaving(key)
    setError("")
    setSaved("")
    try {
      const value = overrideValue
      const { error: rpcError } = await supabase.rpc("update_kora_setting", {
        p_key: key,
        p_value: value,
      })
      if (rpcError) throw rpcError
      setSaved(key)
      window.setTimeout(() => setSaved((current) => current === key ? "" : current), 2500)
    } catch (err) {
      if (typeof DEFAULTS[key] === "boolean") {
        setSettings((current) => ({ ...current, [key]: !Boolean(overrideValue) }))
      }
      setError(err?.message || "Impossible d'enregistrer ce paramètre.")
    } finally {
      setSaving("")
    }
  }

  const toggleSetting = (key, currentValue) => {
    const nextValue = !currentValue
    if (key === "maintenance_mode" && nextValue) {
      const confirmed = window.confirm(
        "Activer le mode maintenance ? Tous les clients, managers et visiteurs seront redirigés vers l’écran de maintenance jusqu’à sa désactivation. Les administrateurs conserveront l’accès."
      )
      if (!confirmed) return
    }

    updateLocal(key, nextValue)
    if (typeof DEFAULTS[key] === "boolean") {
      void save(key, nextValue)
    }
  }

  const sections = useMemo(() => SECTIONS, [])

  return (
    <div className="space-y-6">
      <Card className="border-border/60">
        <CardHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <SettingsIcon className="h-5 w-5" />
                Paramètres KORA
              </CardTitle>
              <CardDescription>
                Les modifications sont enregistrées directement dans Supabase et utilisées par les workflows KORA concernés.
              </CardDescription>
              {!canEdit && (
                <p className="mt-2 text-xs text-muted-foreground">
                  Mode lecture seule. Seul le Super Admin peut modifier ces paramètres.
                </p>
              )}
            </div>
            <Button variant="outline" className="gap-2" onClick={loadSettings} disabled={loading}>
              <RefreshCw className={loading ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
              Actualiser
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          {error && (
            <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">{error}</div>
          )}

          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4 text-sm">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            <span>Seul un compte administrateur peut modifier ces paramètres.</span>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-12 text-muted-foreground">
              <Loader2 className="mr-2 h-5 w-5 animate-spin" />
              Chargement des paramètres…
            </div>
          ) : (
            sections.map((section) => (
              <section key={section.title} className="space-y-3">
                <div>
                  <h2 className="text-base font-bold">{section.title}</h2>
                  <p className="text-sm text-muted-foreground">{section.description}</p>
                </div>

                {section.keys.map((key) => {
                  const value = settings[key]
                  const isBoolean = typeof DEFAULTS[key] === "boolean"

                  return (
                    <div key={key} className="rounded-xl border border-border/60 p-4">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0">
                          <Label className="font-semibold">{LABELS[key]}</Label>
                          {DESCRIPTION[key] && (
                            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted-foreground">{DESCRIPTION[key]}</p>
                          )}
                        </div>

                        <div className="flex items-center gap-2 sm:min-w-[280px] sm:justify-end">
                          {isBoolean ? (
                            <button
                              type="button"
                              onClick={() => toggleSetting(key, value)}
                              className={`relative h-8 w-14 rounded-full border transition-colors ${value ? "bg-primary" : "bg-muted"}`}
                              role="switch"
                              aria-checked={Boolean(value)}
                              aria-label={LABELS[key]}
                              disabled={!canEdit}
                            >
                              <span className={`absolute top-1 h-6 w-6 rounded-full bg-background shadow transition-transform ${value ? "translate-x-7" : "translate-x-1"}`} />
                            </button>
                          ) : key === "default_theme" ? (
                            <select
                              value={value}
                              disabled={!canEdit}
                              onChange={(event) => updateLocal(key, event.target.value)}
                              className="h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm sm:w-64"
                            >
                              <option value="system">🌓 Système</option>
                              <option value="light">☀️ Clair</option>
                              <option value="dark">🌙 Sombre</option>
                            </select>
                          ) : (
                            <Input
                              type={key.includes("email") ? "email" : "text"}
                              value={value ?? ""}
                              disabled={!canEdit}
                              onChange={(event) => updateLocal(key, event.target.value)}
                              className="w-full sm:w-64"
                            />
                          )}

                          {canEdit && isBoolean && (
                            <span className="min-w-[110px] text-right text-xs font-semibold text-muted-foreground" role="status" aria-live="polite">
                              {saving === key ? "Application…" : saved === key ? "Appliqué" : value ? "Activé" : "Désactivé"}
                            </span>
                          )}
                          {canEdit && !isBoolean && (
                            <Button type="button" size="sm" onClick={() => save(key)} disabled={saving === key} className="shrink-0 gap-2">
                              {saving === key ? <Loader2 className="h-4 w-4 animate-spin" /> : saved === key ? <Check className="h-4 w-4" /> : <Save className="h-4 w-4" />}
                              {saved === key ? "Enregistré" : "Enregistrer"}
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </section>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  )
}
