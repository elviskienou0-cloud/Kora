import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { CheckCircle2 } from "lucide-react"

import { supabase } from "@/lib/supabase"
import { useAuth } from "@/lib/AuthContext"
import { countPasswordBreaches, PWNED_PASSWORD_MESSAGE } from "@/lib/pwnedPassword"
import { useTx } from "../../tx"
import { Empty, Field, Loading, Screen, TopBar } from "../../ui"
import { PasswordInput } from "./Login"

export default function Reset() {
  const { tx, language } = useTx()
  const { user } = useAuth()
  const [checking, setChecking] = useState(true)
  const [hasSession, setHasSession] = useState(false)
  const [pw, setPw] = useState({ next: "", confirm: "" })
  const [error, setError] = useState("")
  const [saving, setSaving] = useState(false)
  const [done, setDone] = useState(false)

  useEffect(() => {
    let alive = true
    supabase.auth.getSession().then(({ data }) => { if (alive) { setHasSession(Boolean(data?.session)); setChecking(false) } })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (alive && (event === "PASSWORD_RECOVERY" || session)) setHasSession(Boolean(session))
    })
    return () => { alive = false; subscription.unsubscribe() }
  }, [])

  const submit = async (e) => {
    e.preventDefault()
    setError("")
    if (pw.next.length < 12) { setError(tx("12 caractères minimum.", "At least 12 characters.")); return }
    if (pw.next !== pw.confirm) { setError(tx("Les deux mots de passe ne correspondent pas.", "Passwords don't match.")); return }
    setSaving(true)
    try {
      if ((await countPasswordBreaches(pw.next)) > 0) throw new Error(PWNED_PASSWORD_MESSAGE[language] || PWNED_PASSWORD_MESSAGE.fr)
      const { error: err } = await supabase.auth.updateUser({ password: pw.next })
      if (err) throw err
      setDone(true)
    } catch (err) {
      setError(err?.message || tx("Le lien a peut-être expiré.", "The link may have expired."))
    } finally {
      setSaving(false)
    }
  }

  if (checking) return <Loading />

  return (
    <Screen>
      <TopBar />
      {done ? (
        <>
          <Empty icon={CheckCircle2} title={tx("Mot de passe mis à jour", "Password updated")} text={tx("Tu peux continuer avec ton nouveau mot de passe.", "You can continue with your new password.")} />
          <Link to={user ? "/app" : "/login"} className="ka-btn block">{tx("Continuer", "Continue")}</Link>
        </>
      ) : !hasSession ? (
        <>
          <Empty title={tx("Lien expiré", "Link expired")} text={tx("Ce lien n'est plus valable. Demande-en un nouveau.", "This link is no longer valid. Ask for a new one.")} />
          <Link to="/forgot-password" className="ka-btn block">{tx("Recevoir un nouveau lien", "Get a new link")}</Link>
        </>
      ) : (
        <>
          <h1 className="ka-h1">{tx("Nouveau mot de passe", "New password")}</h1>
          <p className="ka-sub" style={{ margin: "8px 0 24px" }}>{tx("12 caractères minimum, que tu n'utilises nulle part ailleurs.", "At least 12 characters you don't use anywhere else.")}</p>
          <form className="ka-stack" onSubmit={submit} noValidate>
            <Field id="new" label={tx("Nouveau mot de passe", "New password")}><PasswordInput id="new" value={pw.next} onChange={(e) => setPw((p) => ({ ...p, next: e.target.value }))} autoComplete="new-password" /></Field>
            <Field id="conf" label={tx("Confirmer", "Confirm")}><PasswordInput id="conf" value={pw.confirm} onChange={(e) => setPw((p) => ({ ...p, confirm: e.target.value }))} autoComplete="new-password" /></Field>
            {error && <p className="ka-error" role="alert">{error}</p>}
            <button type="submit" className="ka-btn block" disabled={saving}>{saving ? tx("Enregistrement…", "Saving…") : tx("Enregistrer", "Save")}</button>
          </form>
        </>
      )}
    </Screen>
  )
}
