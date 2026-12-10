import { useState } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import { MailCheck } from "lucide-react"

import { useAuth } from "@/lib/AuthContext"
import { getReturnTo } from "@/lib/authReturnTo"
import { countPasswordBreaches, PWNED_PASSWORD_MESSAGE } from "@/lib/pwnedPassword"
import { useTx } from "../../tx"
import { Field, Screen, TopBar } from "../../ui"
import { PasswordInput } from "./Login"
import { ROLE_KEY } from "./Start"

export default function Register() {
  const { tx, language } = useTx()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { register } = useAuth()
  const initialRole = params.get("role") || (() => { try { return localStorage.getItem(ROLE_KEY) } catch { return null } })() || "client"
  const [role, setRole] = useState(initialRole === "manager" ? "manager" : "client")
  const [form, setForm] = useState({ firstName: "", lastName: "", email: "", password: "" })
  const [terms, setTerms] = useState(false)
  const [marketing, setMarketing] = useState(false)
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  const [sentTo, setSentTo] = useState("")

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  const submit = async (event) => {
    event.preventDefault()
    setError("")
    if (!form.firstName.trim() || !form.lastName.trim() || !form.email.trim()) {
      setError(tx("Remplis ton prénom, ton nom et ton e-mail.", "Fill in your first name, last name and email."))
      return
    }
    if (form.password.length < 12) {
      setError(tx("Le mot de passe doit contenir au moins 12 caractères.", "Your password needs at least 12 characters."))
      return
    }
    if (!terms) {
      setError(tx("Accepte les conditions d'utilisation pour continuer.", "Accept the terms of use to continue."))
      return
    }
    setLoading(true)
    try {
      if ((await countPasswordBreaches(form.password)) > 0) {
        setError(PWNED_PASSWORD_MESSAGE[language] || PWNED_PASSWORD_MESSAGE.fr)
        return
      }
      const result = await register({
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim().toLowerCase(),
        password: form.password,
        role,
        acceptedTerms: true,
        acceptedPrivacy: true,
        marketingConsent: marketing,
      })
      if (result?.pendingEmailConfirmation) {
        setSentTo(result.email)
        return
      }
      navigate(getReturnTo(result?.role === "manager" ? "/manager/dashboard" : "/home"), { replace: true })
    } catch (err) {
      setError(err?.message || tx("Impossible de créer le compte.", "Could not create the account."))
    } finally {
      setLoading(false)
    }
  }

  if (sentTo) {
    return (
      <Screen>
        <div className="ka-empty" style={{ flex: 1, justifyContent: "center" }}>
          <MailCheck size={44} />
          <b style={{ fontSize: 22, fontFamily: "Sora, Inter, sans-serif" }}>{tx("Vérifie ta boîte mail", "Check your inbox")}</b>
          <span style={{ fontSize: 15, lineHeight: 1.5 }}>{tx(`Un lien de confirmation a été envoyé à ${sentTo}. Ouvre-le, puis reviens te connecter.`, `A confirmation link was sent to ${sentTo}. Open it, then come back and sign in.`)}</span>
        </div>
        <Link to="/login" className="ka-btn block">{tx("Aller à la connexion", "Go to sign in")}</Link>
      </Screen>
    )
  }

  return (
    <Screen>
      <TopBar onBack={() => navigate(-1)} />
      <h1 className="ka-h1">{tx("Crée ton compte", "Create your account")}</h1>
      <div className="ka-chips" style={{ margin: "16px 0 24px" }} role="radiogroup" aria-label={tx("Type de compte", "Account type")}>
        {[["client", tx("Client", "Client")], ["manager", tx("Manager", "Manager")]].map(([value, label]) => (
          <button key={value} type="button" role="radio" aria-checked={role === value} className={`ka-chip${role === value ? " on" : ""}`} onClick={() => setRole(value)}>{label}</button>
        ))}
      </div>
      <form className="ka-stack" onSubmit={submit} noValidate>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0,1fr))", gap: 10 }}>
          <Field id="firstName" label={tx("Prénom", "First name")}><input id="firstName" className="ka-input" autoComplete="given-name" value={form.firstName} onChange={set("firstName")} required /></Field>
          <Field id="lastName" label={tx("Nom", "Last name")}><input id="lastName" className="ka-input" autoComplete="family-name" value={form.lastName} onChange={set("lastName")} required /></Field>
        </div>
        <Field id="email" label={tx("E-mail", "Email")}><input id="email" className="ka-input" type="email" inputMode="email" autoComplete="email" value={form.email} onChange={set("email")} required /></Field>
        <Field id="password" label={tx("Mot de passe", "Password")} hint={tx("12 caractères minimum.", "At least 12 characters.")}>
          <PasswordInput id="password" value={form.password} onChange={set("password")} autoComplete="new-password" />
        </Field>
        <label className="ka-check" style={{ alignItems: "flex-start" }}>
          <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} />
          <span>{tx("J'accepte les", "I accept the")} <Link to="/conditions" className="ka-link">{tx("conditions d'utilisation", "terms of use")}</Link> {tx("et la", "and the")} <Link to="/confidentialite" className="ka-link">{tx("politique de confidentialité", "privacy policy")}</Link>.</span>
        </label>
        <label className="ka-check" style={{ alignItems: "flex-start" }}>
          <input type="checkbox" checked={marketing} onChange={(e) => setMarketing(e.target.checked)} />
          <span>{tx("Je veux recevoir les nouveautés de KORA (facultatif).", "Send me KORA news (optional).")}</span>
        </label>
        {error && <p className="ka-error" role="alert">{error}</p>}
        <button type="submit" className="ka-btn block" disabled={loading}>{loading ? tx("Création…", "Creating…") : tx("Créer mon compte", "Create my account")}</button>
      </form>
      <p className="ka-sub" style={{ textAlign: "center", paddingTop: 20 }}>
        {tx("Déjà un compte ?", "Already have an account?")} <Link to="/login" className="ka-link">{tx("Se connecter", "Sign in")}</Link>
      </p>
    </Screen>
  )
}
