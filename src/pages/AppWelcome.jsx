import { Navigate, useNavigate } from "react-router-dom"
import { motion } from "framer-motion"
import { CalendarCheck, MessageCircle, ShieldCheck } from "lucide-react"

import { useAuth } from "@/lib/AuthContext"
import koraLogo from "@/assets/kora-logo.svg"

const POINTS = [
  { icon: ShieldCheck, title: "Talents vérifiés", text: "Profils gérés par leurs managers, badges validés par KORA." },
  { icon: CalendarCheck, title: "Réservation simple", text: "Dates, lieu et budget envoyés en une demande." },
  { icon: MessageCircle, title: "Tout au même endroit", text: "Messagerie et notifications en temps réel." },
]

/**
 * Écran d'entrée de l'application Android / iOS (remplace la page d'accueil du site).
 * Connecté : on va directement dans son espace.
 */
export default function AppWelcome() {
  const navigate = useNavigate()
  const { isAuthenticated, isLoading } = useAuth()

  if (!isLoading && isAuthenticated) return <Navigate to="/home" replace />

  return (
    <div
      className="relative flex min-h-[100svh] flex-col overflow-hidden bg-background px-6"
      style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + 48px)", paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 24px)" }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 left-1/2 h-[420px] w-[420px] -translate-x-1/2 rounded-full opacity-40 blur-3xl"
        style={{ background: "radial-gradient(circle, #f5c542 0%, transparent 65%)" }}
      />

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="relative flex flex-col items-center text-center"
      >
        <img src={koraLogo} alt="KORA" width="88" height="88" className="h-[88px] w-[88px] rounded-[26px] shadow-2xl shadow-gold/30" />
        <h1 className="mt-6 font-heading text-[34px] font-extrabold leading-tight tracking-tight">
          Les talents d'Afrique,
          <br />
          <span className="gold-text-gradient">à portée de main</span>
        </h1>
        <p className="mt-3 max-w-xs text-[15px] text-muted-foreground">
          Trouvez, réservez et gérez des artistes et créatifs en quelques gestes.
        </p>
      </motion.div>

      <motion.ul
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.25, duration: 0.5 }}
        className="relative mx-auto mt-10 w-full max-w-sm space-y-3"
      >
        {POINTS.map(({ icon: Icon, title, text }) => (
          <li key={title} className="flex items-start gap-3 rounded-2xl border border-border bg-card/70 p-4">
            <span className="kx-row-icon shrink-0"><Icon className="h-5 w-5" /></span>
            <span>
              <span className="block text-[15px] font-bold">{title}</span>
              <span className="block text-[13px] leading-snug text-muted-foreground">{text}</span>
            </span>
          </li>
        ))}
      </motion.ul>

      <div className="relative mx-auto mt-auto w-full max-w-sm space-y-3 pt-10">
        <button
          type="button"
          onClick={() => navigate("/register")}
          className="h-14 w-full rounded-2xl gold-gradient text-base font-extrabold text-[#17140f] shadow-lg shadow-gold/25 active:scale-[0.98]"
        >
          Créer un compte
        </button>
        <button
          type="button"
          onClick={() => navigate("/login")}
          className="h-14 w-full rounded-2xl border border-border bg-card text-base font-bold active:scale-[0.98]"
        >
          J'ai déjà un compte
        </button>
        <p className="pt-1 text-center text-[11.5px] text-muted-foreground">
          Managers : 30 jours d'essai gratuit pour présenter vos talents.
        </p>
      </div>
    </div>
  )
}
