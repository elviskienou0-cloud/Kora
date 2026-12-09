import { useState } from "react"
import { Link, Navigate, useNavigate } from "react-router-dom"
import { Search, Users, Check, Moon, Sun } from "lucide-react"

import { useAuth } from "@/lib/AuthContext"
import { useTx } from "../../tx"
import { Loading, Screen } from "../../ui"
import { useAppTheme } from "../../theme"

export const ROLE_KEY = "kora-app-role"

export function LanguageToggle() {
  const { language, setLanguage } = useTx()
  return (
    <button
      type="button"
      className="ka-chip"
      style={{ height: 34 }}
      onClick={() => setLanguage(language === "en" ? "fr" : "en")}
      aria-label={language === "en" ? "Passer en français" : "Switch to English"}
    >
      {language === "en" ? "EN · FR" : "FR · EN"}
    </button>
  )
}

export function ThemeToggle() {
  const { tx } = useTx()
  const { effective, setChoice } = useAppTheme()
  const light = effective === "light"
  return (
    <button type="button" className="ka-icon-btn" style={{ width: 34, height: 34, borderRadius: 999 }} onClick={() => setChoice(light ? "dark" : "light")} aria-label={light ? tx("Passer en mode sombre", "Switch to dark mode") : tx("Passer en mode clair", "Switch to light mode")}>
      {light ? <Moon size={16} /> : <Sun size={16} />}
    </button>
  )
}

export default function Start() {
  const { tx } = useTx()
  const navigate = useNavigate()
  const { isAuthenticated, isLoading, user } = useAuth()
  const [role, setRole] = useState(() => {
    try { return localStorage.getItem(ROLE_KEY) || "client" } catch { return "client" }
  })

  if (isLoading && !user) return <Loading />
  if (isAuthenticated && user) {
    return <Navigate to={user.role === "manager" ? "/manager/dashboard" : "/home"} replace />
  }

  const next = () => {
    try { localStorage.setItem(ROLE_KEY, role) } catch { /* stockage indisponible */ }
    navigate(`/bienvenue/${role}`)
  }

  const options = [
    { value: "client", icon: Search, title: tx("Client", "Client"), text: tx("Je cherche un talent pour un événement, une campagne ou un projet.", "I'm looking for talent for an event, a campaign or a project.") },
    { value: "manager", icon: Users, title: tx("Manager", "Manager"), text: tx("Je gère un ou plusieurs talents et je reçois leurs demandes de réservation.", "I manage one or more talents and receive their booking requests.") },
  ]

  return (
    <Screen>
      <div className="ka-between" style={{ paddingTop: 8 }}>
        <span className="ka-logo">KORA</span>
        <div className="ka-row" style={{ gap: 8 }}><ThemeToggle /><LanguageToggle /></div>
      </div>
      <h1 className="ka-h1" style={{ marginTop: 32 }}>{tx("Tu rejoins KORA en tant que…", "You're joining KORA as…")}</h1>
      <p className="ka-sub" style={{ margin: "8px 0 28px" }}>{tx("L'app s'adapte à ce que tu fais.", "The app adapts to what you do.")}</p>
      <div className="ka-stack" role="radiogroup" aria-label={tx("Type de compte", "Account type")}>
        {options.map(({ value, icon: Icon, title, text }) => {
          const on = role === value
          return (
            <button key={value} type="button" role="radio" aria-checked={on} className={`ka-role${on ? " on" : ""}`} onClick={() => setRole(value)}>
              <span className="ka-role-icon"><Icon size={24} /></span>
              <span className="ka-grow" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <span style={{ fontWeight: 600, fontSize: 17 }}>{title}</span>
                <span className="ka-sub">{text}</span>
              </span>
              {on && <span style={{ width: 22, height: 22, borderRadius: "50%", background: "var(--ka-gold)", color: "var(--ka-on-gold)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Check size={14} strokeWidth={3} /></span>}
            </button>
          )
        })}
      </div>
      <div className="ka-push" style={{ paddingTop: 24 }}>
        <button type="button" className="ka-btn block" onClick={next}>{tx("Continuer", "Continue")}</button>
        <p className="ka-sub" style={{ textAlign: "center", marginTop: 16 }}>
          {tx("Déjà un compte ?", "Already have an account?")} <Link to="/login" className="ka-link">{tx("Se connecter", "Sign in")}</Link>
        </p>
      </div>
    </Screen>
  )
}
