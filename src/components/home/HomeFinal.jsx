import { useNavigate } from "react-router-dom"
import { ArrowRight, Search } from "lucide-react"
import { useI18n } from "@/i18n/kora-i18n.jsx"
import Reveal from "./Reveal.jsx"

export default function HomeFinal() {
  const navigate = useNavigate()
  const { language } = useI18n()
  const en = language === "en"

  return (
    <section className="kh-final" aria-labelledby="orientation-title">
      <div className="kh-container">
        <Reveal className="kh-final-card">
          <div className="kh-final-rings" aria-hidden="true"><i /><i /><i /></div>
          <p className="kh-eyebrow kh-eyebrow-gold">{en ? "30-day free trial · 0% commission" : "Essai gratuit 30 jours · 0 % de commission"}</p>
          <h2 id="orientation-title" className="kh-final-title">{en ? "Your talents are ready. Give them their stage." : "Vos talents sont prêts. Donnez-leur leur scène."}</h2>
          <div className="kh-final-actions">
            <button type="button" className="kh-btn kh-btn-gold kh-btn-lg" onClick={() => navigate("/register?role=manager")}>
              {en ? "Create my manager space" : "Créer mon espace manager"} <ArrowRight size={18} aria-hidden="true" />
            </button>
            <button type="button" className="kh-btn kh-btn-ghost kh-btn-lg" onClick={() => navigate("/register?role=client")}>
              {en ? "Create my client space" : "Créer mon espace client"} <ArrowRight size={18} aria-hidden="true" />
            </button>
          </div>
        </Reveal>
        <Reveal className="kh-client-band" delay={0.1}>
          <Search size={20} aria-hidden="true" />
          <p><strong>{en ? "Looking for a talent?" : "Vous cherchez un talent ?"}</strong> {en ? "Browse published profiles and contact their manager directly." : "Parcourez les profils publiés et contactez directement leur manager."}</p>
          <button type="button" className="kh-link" onClick={() => navigate("/categories")}>{en ? "Browse categories" : "Parcourir les catégories"} <ArrowRight size={16} aria-hidden="true" /></button>
        </Reveal>
      </div>
    </section>
  )
}
