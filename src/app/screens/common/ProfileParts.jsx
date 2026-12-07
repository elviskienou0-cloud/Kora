import { useState } from "react"
import { Link } from "react-router-dom"
import { Bell, ChevronRight, FileText, HelpCircle, LifeBuoy, Lock, LogOut, Mail, Moon } from "lucide-react"

import { useAuth } from "@/lib/AuthContext"
import { isNotificationSoundEnabled, setNotificationSoundEnabled, testNotificationSound } from "@/lib/notificationSound"
import { useTx } from "../../tx"
import { Avatar, CountUp, Sheet, Switch } from "../../ui"
import { useAppTheme } from "../../theme"

export function MenuItem({ icon: Icon, label, sub, to, onClick, badge }) {
  const content = (
    <>
      <span className="ka-mi-icon" aria-hidden="true"><Icon size={18} /></span>
      <span className="ka-grow" style={{ display: "flex", flexDirection: "column", gap: 1 }}>
        <span style={{ fontSize: 15 }}>{label}</span>
        {sub && <span className="ka-small">{sub}</span>}
      </span>
      {badge > 0 && <span className="ka-badge">{badge}</span>}
      <ChevronRight size={16} className="ka-ic-dim" aria-hidden="true" />
    </>
  )
  return to ? <Link to={to}>{content}</Link> : <button type="button" onClick={onClick}>{content}</button>
}

export function ProfileHeader({ subtitle, stats = [] }) {
  const { user } = useAuth()
  return (
    <div className="ka-welcome" style={{ gap: 16 }}>
      <span className="ka-aurora" aria-hidden="true" />
      <span className="ka-deco" aria-hidden="true" />
    <div className="ka-row" style={{ gap: 14, position: "relative" }}>
      <span className="ka-halo"><Avatar src={user?.avatar} name={user?.name} size={64} square /></span>
      <span style={{ display: "flex", flexDirection: "column", gap: 3, minWidth: 0 }}>
        <span style={{ fontFamily: "Sora, Inter, sans-serif", fontSize: 20, fontWeight: 700 }} className="ka-ellipsis">{user?.name || "KORA"}</span>
        <span className="ka-small ka-ellipsis">{subtitle || user?.email}</span>
      </span>
    </div>
      {stats.length > 0 && (
        <div style={{ display: "grid", gridTemplateColumns: `repeat(${stats.length}, minmax(0,1fr))`, gap: 8, position: "relative" }}>
          {stats.map(([label, value, format]) => (
            <div key={label} style={{ display: "flex", flexDirection: "column", gap: 2, padding: "10px 12px", borderRadius: 14, background: "var(--ka-surface)" }}>
              <b style={{ fontFamily: "Sora, Inter, sans-serif", fontSize: 20 }}><CountUp value={value} format={format} /></b>
              <span className="ka-small">{label}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function SoundSettings() {
  const { tx } = useTx()
  const [on, setOn] = useState(() => isNotificationSoundEnabled())
  const toggle = async (next) => {
    setNotificationSoundEnabled(next)
    setOn(next)
    if (next) await testNotificationSound()
  }
  return (
    <div className="ka-stack">
      <div className="ka-between">
        <span style={{ display: "flex", flexDirection: "column", gap: 2 }}><span>{tx("Son des notifications", "Notification sound")}</span><span className="ka-small">{tx("Nouveaux messages et demandes, quand l'app est ouverte", "New messages and requests while the app is open")}</span></span>
        <Switch checked={on} onChange={toggle} label={tx("Son des notifications", "Notification sound")} />
      </div>
      <button type="button" className="ka-btn ghost block" onClick={() => testNotificationSound()} disabled={!on}>{tx("Tester le son", "Test the sound")}</button>
    </div>
  )
}

/** Réglages communs aux clients et aux managers : langue, son, sécurité, aide, déconnexion. */
export function CommonSettings({ notificationsBadge = 0 }) {
  const { tx, language, setLanguage } = useTx()
  const { choice, setChoice } = useAppTheme()
  const themeLabel = { dark: tx("Sombre", "Dark"), light: tx("Clair", "Light"), system: tx("Comme le téléphone", "Match phone") }
  const { logout } = useAuth()
  const [sheet, setSheet] = useState(null)
  return (
    <>
      <div className="ka-list">
        <MenuItem icon={Lock} label={tx("Compte", "Account")} sub={tx("Profil, mot de passe", "Profile, password")} to="/compte" />
        <MenuItem icon={Bell} label={tx("Notifications", "Notifications")} badge={notificationsBadge} onClick={() => setSheet("notif")} />
        <MenuItem icon={Moon} label={tx("Affichage", "Display")} sub={`${themeLabel[choice]} · ${language === "en" ? "English" : "Français"}`} onClick={() => setSheet("display")} />
        <MenuItem icon={HelpCircle} label={tx("Aide", "Help")} onClick={() => setSheet("help")} />
      </div>
      <button type="button" className="ka-link" style={{ alignSelf: "center", color: "var(--ka-red)", padding: 12, display: "inline-flex", gap: 8, alignItems: "center" }} onClick={() => setSheet("logout")}><LogOut size={18} />{tx("Se déconnecter", "Sign out")}</button>

      <Sheet open={sheet === "display"} onClose={() => setSheet(null)} title={tx("Affichage", "Display")}>
        <div className="ka-stack">
          <span className="ka-label">{tx("Apparence", "Appearance")}</span>
          <div className="ka-chips">
            {["dark", "light", "system"].map((v) => <button key={v} type="button" className={`ka-chip${choice === v ? " on" : ""}`} onClick={() => setChoice(v)}>{themeLabel[v]}</button>)}
          </div>
          <span className="ka-label">{tx("Langue", "Language")}</span>
          <div className="ka-chips">
            {[["fr", "Français"], ["en", "English"]].map(([code, label]) => <button key={code} type="button" className={`ka-chip${language === code ? " on" : ""}`} onClick={() => setLanguage(code)}>{label}</button>)}
          </div>
        </div>
      </Sheet>
      <Sheet open={sheet === "notif"} onClose={() => setSheet(null)} title={tx("Notifications", "Notifications")}>
        <div className="ka-stack">
          <SoundSettings />
          <Link to="/notifications" className="ka-btn block">{tx("Voir mes notifications", "See my notifications")}{notificationsBadge > 0 ? ` (${notificationsBadge})` : ""}</Link>
        </div>
      </Sheet>
      <Sheet open={sheet === "help"} onClose={() => setSheet(null)} title={tx("Aide", "Help")}>
        <div className="ka-list">
          <MenuItem icon={HelpCircle} label={tx("Questions fréquentes", "FAQ")} to="/faq" />
          <MenuItem icon={Mail} label={tx("Contacter KORA", "Contact KORA")} to="/contact" />
          <MenuItem icon={LifeBuoy} label={tx("Signaler un problème", "Report a problem")} to="/signaler-un-probleme" />
          <MenuItem icon={FileText} label={tx("Conditions et confidentialité", "Terms and privacy")} to="/conditions" />
        </div>
      </Sheet>
      <Sheet open={sheet === "logout"} onClose={() => setSheet(null)} title={tx("Se déconnecter ?", "Sign out?")}>
        <div className="ka-actions">
          <button type="button" className="ka-btn ghost" onClick={() => setSheet(null)}>{tx("Annuler", "Cancel")}</button>
          <button type="button" className="ka-btn main" onClick={() => logout()}>{tx("Se déconnecter", "Sign out")}</button>
        </div>
      </Sheet>
    </>
  )
}
