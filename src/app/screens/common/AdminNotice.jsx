import { useState } from "react"
import { toast } from "sonner"
import { Copy, LogOut, Monitor, ShieldCheck, Smartphone } from "lucide-react"

import { useAuth } from "@/lib/AuthContext"
import { PUBLIC_SITE_URL } from "@/lib/platform"
import { useTx } from "../../tx"
import { Screen, Sheet } from "../../ui"

/** Compte administrateur ouvert dans l'app : l'administration reste sur le site, sur ordinateur. */
export default function AdminNotice() {
  const { tx } = useTx()
  const { user, logout } = useAuth()
  const [confirm, setConfirm] = useState(false)
  const firstName = String(user?.name || "").split(" ")[0]
  const site = String(PUBLIC_SITE_URL || "https://www.koratalent.online").replace(/^https?:\/\//, "").replace(/\/$/, "")

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`https://${site}`)
      toast.success(tx("Adresse du site copiée", "Site address copied"))
    } catch {
      toast.error(tx("Copie impossible", "Could not copy"))
    }
  }

  return (
    <Screen className="ka-admin">
      <div className="ka-between" style={{ paddingTop: 8 }}>
        <span className="ka-logo">KORA</span>
        <span className="ka-pill wait">{tx("Administrateur", "Administrator")}</span>
      </div>

      <div className="ka-admin-hero" aria-hidden="true">
        <span className="ka-admin-ring" />
        <span className="ka-admin-ring two" />
        <span className="ka-admin-core"><ShieldCheck size={44} /></span>
      </div>

      <h1 className="ka-h1" style={{ textAlign: "center" }}>
        {firstName ? tx(`Bonjour ${firstName}`, `Hi ${firstName}`) : tx("Espace protégé", "Protected area")}
      </h1>
      <p className="ka-sub" style={{ textAlign: "center", margin: "10px 0 24px", fontSize: 15 }}>
        {tx("Pour protéger KORA, l'administration ne s'ouvre pas dans l'application.", "To keep KORA safe, administration doesn't open in the app.")}
      </p>

      <div className="ka-stack" style={{ gap: 10 }}>
        <div className="ka-card ka-row ka-admin-step" style={{ alignItems: "flex-start" }}>
          <span className="ka-role-icon" style={{ width: 40, height: 40 }}><Monitor size={20} /></span>
          <span style={{ display: "flex", flexDirection: "column", gap: 3 }}>
            <span style={{ fontWeight: 600 }}>{tx("Sur ton ordinateur", "On your computer")}</span>
            <span className="ka-sub">{tx(`Ouvre ${site}, connecte-toi, puis valide avec ton code à 6 chiffres.`, `Open ${site}, sign in, then confirm with your 6-digit code.`)}</span>
          </span>
        </div>
        <div className="ka-card ka-row ka-admin-step" style={{ alignItems: "flex-start" }}>
          <span className="ka-role-icon" style={{ width: 40, height: 40 }}><Smartphone size={20} /></span>
          <span style={{ display: "flex", flexDirection: "column", gap: 3 }}>
            <span style={{ fontWeight: 600 }}>{tx("Dans l'app", "In the app")}</span>
            <span className="ka-sub">{tx("Utilise un compte client ou manager pour tester les parcours.", "Use a client or manager account to try the flows.")}</span>
          </span>
        </div>
      </div>

      <div className="ka-stack ka-push" style={{ paddingTop: 24, gap: 10 }}>
        <button type="button" className="ka-btn block" onClick={copy}><Copy size={18} />{tx("Copier l'adresse du site", "Copy the site address")}</button>
        <button type="button" className="ka-btn ghost block" onClick={() => setConfirm(true)}><LogOut size={18} />{tx("Se déconnecter", "Sign out")}</button>
      </div>

      <Sheet open={confirm} onClose={() => setConfirm(false)} title={tx("Se déconnecter ?", "Sign out?")}>
        <div className="ka-actions">
          <button type="button" className="ka-btn ghost" onClick={() => setConfirm(false)}>{tx("Annuler", "Cancel")}</button>
          <button type="button" className="ka-btn main" onClick={() => logout()}>{tx("Se déconnecter", "Sign out")}</button>
        </div>
      </Sheet>
    </Screen>
  )
}
