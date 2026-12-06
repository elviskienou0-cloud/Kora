import { useCallback, useEffect, useState } from "react"
import { Loader2, LogOut, ShieldCheck } from "lucide-react"

import { Button } from "@/components/ui/button"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/lib/AuthContext.jsx"
import { describeMfaError, readMfaState, readServerMfaStatus } from "@/lib/adminMfa"
import MfaCodeInput from "@/components/admin/MfaCodeInput.jsx"
import MfaEnroll from "@/components/admin/MfaEnroll.jsx"

const SKIP_KEY = "kora-admin-mfa-later"

function Shell({ title, subtitle, children }) {
  return (
    <div className="flex min-h-[80svh] items-center justify-center px-4 py-10">
      <div className="w-full max-w-md space-y-6 rounded-[28px] border border-gold/20 bg-card p-6 shadow-xl shadow-gold/5">
        <div className="space-y-2 text-center">
          <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-gold/15 text-gold-dark">
            <ShieldCheck className="h-7 w-7" />
          </span>
          <h1 className="font-heading text-2xl font-extrabold tracking-tight">{title}</h1>
          {subtitle ? <p className="text-sm text-muted-foreground">{subtitle}</p> : null}
        </div>
        {children}
      </div>
    </div>
  )
}

/**
 * Protège l'espace admin : demande le code à 6 chiffres à chaque nouvelle session.
 * La vraie protection est dans la base (is_admin() exige aal2 quand le verrou est activé) ;
 * cet écran évite simplement d'afficher un tableau de bord qui serait vide.
 */
export default function AdminMfaGate({ children }) {
  const { logout } = useAuth()
  const [state, setState] = useState({ step: "loading" })
  const [code, setCode] = useState("")
  const [factorId, setFactorId] = useState("")
  const [verifying, setVerifying] = useState(false)
  const [error, setError] = useState("")

  const check = useCallback(async () => {
    try {
      const mfa = await readMfaState()
      if (mfa.currentLevel === "aal2") {
        setState({ step: "ok" })
        return
      }
      if (mfa.verifiedFactors.length > 0) {
        setFactorId(mfa.verifiedFactors[0].id)
        setState({ step: "challenge", factors: mfa.verifiedFactors })
        return
      }
      const server = await readServerMfaStatus()
      if (!server.required && sessionStorage.getItem(SKIP_KEY) === "1") {
        setState({ step: "ok" })
        return
      }
      setState({ step: "enroll", required: server.required })
    } catch (mfaError) {
      // Si la vérification échoue (réseau…) et que le verrou est désactivé,
      // on laisse passer : la base reste seule juge des droits admin.
      const server = await readServerMfaStatus()
      if (!server.required) {
        setState({ step: "ok" })
        return
      }
      setError(describeMfaError(mfaError))
      setState({ step: "error" })
    }
  }, [])

  useEffect(() => {
    check()
  }, [check])

  const verify = async (value = code) => {
    if (value.length !== 6 || !factorId) return
    setVerifying(true)
    setError("")
    const { error: verifyError } = await supabase.auth.mfa.challengeAndVerify({ factorId, code: value })
    setVerifying(false)
    if (verifyError) {
      setError(describeMfaError(verifyError))
      setCode("")
      return
    }
    setState({ step: "ok" })
  }

  if (state.step === "ok") return children

  if (state.step === "loading") {
    return (
      <div className="flex min-h-[60svh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-gold" aria-label="Vérification de sécurité" />
      </div>
    )
  }

  if (state.step === "error") {
    return (
      <Shell title="Vérification impossible" subtitle={error}>
        <Button className="h-12 w-full rounded-2xl" onClick={() => { setState({ step: "loading" }); check() }}>Réessayer</Button>
      </Shell>
    )
  }

  if (state.step === "challenge") {
    return (
      <Shell title="Code de sécurité" subtitle="Ouvrez votre appli d'authentification et saisissez le code KORA à 6 chiffres.">
        {state.factors.length > 1 ? (
          <div className="flex flex-wrap justify-center gap-2">
            {state.factors.map((factor) => (
              <button
                key={factor.id}
                type="button"
                onClick={() => setFactorId(factor.id)}
                className={`kx-chip h-8 px-3 text-xs ${factor.id === factorId ? "is-active" : ""}`}
              >
                {factor.friendly_name || "Appareil"}
              </button>
            ))}
          </div>
        ) : null}
        <MfaCodeInput value={code} onChange={setCode} onComplete={verify} disabled={verifying} />
        {error ? <p className="text-center text-sm text-red-600 dark:text-red-300" role="alert">{error}</p> : null}
        <Button className="h-12 w-full rounded-2xl gold-gradient font-bold text-[#17140f]" disabled={verifying || code.length !== 6} onClick={() => verify()}>
          {verifying ? <Loader2 className="h-4 w-4 animate-spin" /> : "Valider"}
        </Button>
        <button type="button" onClick={logout} className="flex w-full items-center justify-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          <LogOut className="h-4 w-4" /> Se déconnecter
        </button>
      </Shell>
    )
  }

  return (
    <Shell
      title="Protégez l'espace admin"
      subtitle={state.required
        ? "Le code à 6 chiffres est obligatoire pour accéder à l'administration de KORA."
        : "Ajoutez un code à 6 chiffres : même avec votre mot de passe, personne ne pourra entrer sans votre téléphone."}
    >
      <MfaEnroll
        onDone={() => setState({ step: "ok" })}
        onCancel={state.required ? logout : () => { sessionStorage.setItem(SKIP_KEY, "1"); setState({ step: "ok" }) }}
        cancelLabel={state.required ? "Se déconnecter" : "Plus tard"}
      />
    </Shell>
  )
}
