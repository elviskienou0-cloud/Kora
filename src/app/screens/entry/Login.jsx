import { useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { Eye, EyeOff } from "lucide-react"

import { useAuth } from "@/lib/AuthContext"
import { getReturnTo } from "@/lib/authReturnTo"
import { useTx } from "../../tx"
import { Field, Screen, TopBar } from "../../ui"

export function PasswordInput({ id, value, onChange, autoComplete, placeholder }) {
  const [show, setShow] = useState(false)
  const { tx } = useTx()
  return (
    <div style={{ position: "relative" }}>
      <input id={id} className="ka-input" type={show ? "text" : "password"} value={value} onChange={onChange} autoComplete={autoComplete} placeholder={placeholder} style={{ paddingRight: 52 }} required />
      <button type="button" className="ka-icon-btn bare" onClick={() => setShow((v) => !v)} aria-label={show ? tx("Masquer le mot de passe", "Hide password") : tx("Afficher le mot de passe", "Show password")} style={{ position: "absolute", right: 4, top: 4 }}>
        {show ? <EyeOff size={20} /> : <Eye size={20} />}
      </button>
    </div>
  )
}

export default function Login() {
  const { tx } = useTx()
  const navigate = useNavigate()
  const { login } = useAuth()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    setError("")
    const cleanEmail = email.trim().toLowerCase()
    if (!cleanEmail || !password) {
      setError(tx("Remplis l'e-mail et le mot de passe.", "Enter your email and password."))
      return
    }
    setLoading(true)
    try {
      const user = await login({ email: cleanEmail, password })
      if (["admin", "superadmin"].includes(user?.role)) {
        navigate("/app", { replace: true })
        return
      }
      const home = user?.role === "manager" ? "/manager/dashboard" : "/home"
      navigate(getReturnTo(home), { replace: true })
    } catch (err) {
      setError(err?.message || tx("Connexion impossible.", "Could not sign in."))
    } finally {
      setLoading(false)
    }
  }

  return (
    <Screen>
      <TopBar onBack={() => navigate("/")} />
      <span className="ka-logo">KORA</span>
      <h1 className="ka-h1" style={{ marginTop: 20 }}>{tx("Content de te revoir", "Welcome back")}</h1>
      <p className="ka-sub" style={{ margin: "8px 0 28px" }}>{tx("Connecte-toi pour retrouver tes talents, demandes et messages.", "Sign in to get back to your talents, requests and messages.")}</p>
      <form className="ka-stack" onSubmit={submit} noValidate>
        <Field id="email" label={tx("E-mail", "Email")}>
          <input id="email" className="ka-input" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nom@exemple.com" required />
        </Field>
        <Field id="password" label={tx("Mot de passe", "Password")}>
          <PasswordInput id="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
        </Field>
        <Link to="/forgot-password" className="ka-link" style={{ alignSelf: "flex-end" }}>{tx("Mot de passe oublié ?", "Forgot password?")}</Link>
        {error && <p className="ka-error" role="alert">{error}</p>}
        <button type="submit" className="ka-btn block" disabled={loading} style={{ marginTop: 8 }}>
          {loading ? tx("Connexion…", "Signing in…") : tx("Se connecter", "Sign in")}
        </button>
      </form>
      <p className="ka-sub ka-push" style={{ textAlign: "center", paddingTop: 24 }}>
        {tx("Pas encore de compte ?", "No account yet?")} <Link to="/" className="ka-link">{tx("Créer un compte", "Create one")}</Link>
      </p>
    </Screen>
  )
}
