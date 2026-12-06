import { useEffect, useState } from "react"
import { Check, Copy, ExternalLink, Loader2, Smartphone } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { supabase } from "@/lib/supabase"
import { deviceLabel, describeMfaError } from "@/lib/adminMfa"
import MfaCodeInput from "@/components/admin/MfaCodeInput.jsx"

/**
 * Activation du code à 6 chiffres : QR code + clé manuelle + vérification.
 * Sur téléphone, le bouton « Ouvrir dans mon appli » ajoute le compte sans scanner.
 */
export default function MfaEnroll({ onDone, onCancel, cancelLabel = "Annuler" }) {
  const [factor, setFactor] = useState(null)
  const [code, setCode] = useState("")
  const [loading, setLoading] = useState(true)
  const [verifying, setVerifying] = useState(false)
  const [error, setError] = useState("")
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let cancelled = false
    const start = async () => {
      setLoading(true)
      setError("")
      try {
        // Nettoie les essais d'activation non terminés.
        const { data: list } = await supabase.auth.mfa.listFactors()
        for (const pending of (list?.all || []).filter((item) => item.factor_type === "totp" && item.status !== "verified")) {
          await supabase.auth.mfa.unenroll({ factorId: pending.id })
        }
        const { data, error: enrollError } = await supabase.auth.mfa.enroll({
          factorType: "totp",
          issuer: "KORA",
          friendlyName: `${deviceLabel()} · ${new Date().toLocaleDateString("fr-FR")} ${new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`,
        })
        if (enrollError) throw enrollError
        if (!cancelled) setFactor(data)
      } catch (enrollError) {
        if (!cancelled) setError(describeMfaError(enrollError))
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    start()
    return () => { cancelled = true }
  }, [])

  const verify = async (value = code) => {
    if (!factor || value.length !== 6) return
    setVerifying(true)
    setError("")
    const { error: verifyError } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code: value })
    setVerifying(false)
    if (verifyError) {
      setError(describeMfaError(verifyError))
      setCode("")
      return
    }
    toast.success("Code à 6 chiffres activé sur votre compte admin.")
    onDone?.()
  }

  const copySecret = async () => {
    try {
      await navigator.clipboard.writeText(factor?.totp?.secret || "")
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      toast.error("Copie impossible, recopiez la clé à la main.")
    }
  }

  if (loading) {
    return <div className="flex justify-center py-10"><Loader2 className="h-7 w-7 animate-spin text-gold" /></div>
  }

  return (
    <div className="space-y-5">
      <ol className="space-y-2 text-sm text-muted-foreground">
        <li><strong className="text-foreground">1.</strong> Installez une appli d'authentification : Google Authenticator, Microsoft Authenticator ou 2FAS.</li>
        <li><strong className="text-foreground">2.</strong> Ajoutez KORA : scannez le QR code depuis l'ordinateur, ou sur téléphone touchez « Ouvrir dans mon appli ».</li>
        <li><strong className="text-foreground">3.</strong> Tapez le code à 6 chiffres affiché par l'appli.</li>
      </ol>

      {factor ? (
        <div className="grid gap-4 sm:grid-cols-[180px_1fr] sm:items-center">
          <div className="mx-auto rounded-2xl bg-white p-3 shadow-sm">
            <img src={factor.totp.qr_code} alt="QR code à scanner avec votre appli d'authentification" className="h-40 w-40" />
          </div>
          <div className="space-y-3">
            <a
              href={factor.totp.uri}
              className="flex h-11 items-center justify-center gap-2 rounded-2xl border border-gold/40 text-sm font-bold text-gold-dark sm:hidden"
            >
              <Smartphone className="h-4 w-4" /> Ouvrir dans mon appli <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <div>
              <p className="mb-1 text-xs font-semibold text-muted-foreground">Ou saisissez cette clé à la main</p>
              <button
                type="button"
                onClick={copySecret}
                className="flex w-full items-center justify-between gap-2 rounded-xl border border-border bg-muted/40 px-3 py-2.5 text-left font-mono text-xs break-all"
              >
                <span>{factor.totp.secret}</span>
                {copied ? <Check className="h-4 w-4 shrink-0 text-emerald-500" /> : <Copy className="h-4 w-4 shrink-0 text-muted-foreground" />}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <div className="space-y-2">
        <MfaCodeInput value={code} onChange={setCode} onComplete={verify} disabled={verifying || !factor} autoFocus={false} />
        {error ? <p className="text-sm text-red-600 dark:text-red-300" role="alert">{error}</p> : null}
      </div>

      <div className="flex gap-2">
        {onCancel ? (
          <Button type="button" variant="outline" className="h-12 flex-1 rounded-2xl" onClick={onCancel} disabled={verifying}>
            {cancelLabel}
          </Button>
        ) : null}
        <Button type="button" className="h-12 flex-1 rounded-2xl gold-gradient font-bold text-[#17140f]" onClick={() => verify()} disabled={verifying || code.length !== 6}>
          {verifying ? <Loader2 className="h-4 w-4 animate-spin" /> : "Activer"}
        </Button>
      </div>
    </div>
  )
}
