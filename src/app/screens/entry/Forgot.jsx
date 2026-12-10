import { useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { MailCheck } from "lucide-react"

import { supabase } from "@/lib/supabase"
import { publicOrigin } from "@/lib/platform"
import { useTx } from "../../tx"
import { Field, Screen, TopBar } from "../../ui"

export default function Forgot() {
  const { tx } = useTx()
  const navigate = useNavigate()
  const [email, setEmail] = useState("")
  const [sent, setSent] = useState(false)
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    const clean = email.trim().toLowerCase()
    if (!clean) { setError(tx("Indique ton e-mail.", "Enter your email.")); return }
    setLoading(true)
    setError("")
    try {
      const { error: err } = await supabase.auth.resetPasswordForEmail(clean, { redirectTo: `${publicOrigin()}/reset-password` })
      if (err) throw err
      setSent(true)
    } catch (err) {
      setError(err?.message || tx("Envoi impossible pour le moment.", "Could not send right now."))
    } finally {
      setLoading(false)
    }
  }

  return (
    <Screen>
      <TopBar onBack={() => navigate("/login")} />
      {sent ? (
        <>
          <div className="ka-empty" style={{ flex: 1, justifyContent: "center" }}>
            <MailCheck size={44} />
            <b style={{ fontSize: 22 }}>{tx("E-mail envoyé", "Email sent")}</b>
            <span style={{ fontSize: 15, lineHeight: 1.5 }}>{tx("Si un compte existe pour cette adresse, tu vas recevoir un lien pour choisir un nouveau mot de passe.", "If an account exists for this address, you'll get a link to choose a new password.")}</span>
          </div>
          <Link to="/login" className="ka-btn block">{tx("Retour à la connexion", "Back to sign in")}</Link>
        </>
      ) : (
        <>
          <h1 className="ka-h1">{tx("Mot de passe oublié", "Forgot password")}</h1>
          <p className="ka-sub" style={{ margin: "8px 0 28px" }}>{tx("On t'envoie un lien pour en choisir un nouveau.", "We'll send you a link to choose a new one.")}</p>
          <form className="ka-stack" onSubmit={submit} noValidate>
            <Field id="email" label={tx("E-mail", "Email")} error={error}>
              <input id="email" className="ka-input" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </Field>
            <button type="submit" className="ka-btn block" disabled={loading}>{loading ? tx("Envoi…", "Sending…") : tx("Envoyer le lien", "Send the link")}</button>
          </form>
        </>
      )}
    </Screen>
  )
}
