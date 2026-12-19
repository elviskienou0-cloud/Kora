import { useEffect } from "react"
import { Link } from "react-router-dom"
import { removeLandingPrerender } from "@/lib/landingPrerender.js"

const maintenanceStyles = `
@import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');
.kora-maintenance-page{min-height:100vh;margin:0;background:#0B0B0C}
.kora-maintenance-page .m{font-family:'Plus Jakarta Sans',system-ui,sans-serif;color:#F4F1EA}
.kora-maintenance-page .m *{box-sizing:border-box}
.kora-maintenance-page .m a{color:#F2B93B;text-decoration:none;font-weight:600}
.kora-maintenance-page .m a:hover{text-decoration:underline}
.kora-maintenance-page .m>*:not(.fx){position:relative;z-index:1}
.kora-maintenance-page .fx{position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:0}
.kora-maintenance-page .pt{position:absolute;bottom:-20px;border-radius:50%;background:#E0A526;opacity:0;animation:fl linear infinite}
.kora-maintenance-page .gear{position:absolute;color:#2C2410;animation:spin linear infinite}
.kora-maintenance-page .swing{transform-origin:50% 50%;animation:swing 2.4s ease-in-out infinite}
.kora-maintenance-page .pulse{animation:pulse 2.8s ease-out infinite}
.kora-maintenance-page .blink{animation:blink 1.6s ease-in-out infinite}
.kora-maintenance-page .bar{position:relative;width:100%;max-width:360px;height:6px;border-radius:999px;background:#1C1C1F;overflow:hidden}
.kora-maintenance-page .bar i{position:absolute;top:0;bottom:0;width:35%;border-radius:999px;background:#E0A526;animation:bar 1.9s ease-in-out infinite}
@keyframes fl{0%{transform:translate(0,0);opacity:0}12%{opacity:.75}88%{opacity:.75}100%{transform:translate(var(--dx,24px),-1000px);opacity:0}}
@keyframes spin{to{transform:rotate(360deg)}}
@keyframes swing{0%,100%{transform:rotate(-16deg)}50%{transform:rotate(16deg)}}
@keyframes pulse{0%{box-shadow:0 0 0 0 rgba(224,165,38,.4)}100%{box-shadow:0 0 0 28px rgba(224,165,38,0)}}
@keyframes blink{0%,100%{opacity:1}50%{opacity:.2}}
@keyframes bar{0%{left:-35%}100%{left:100%}}
@media (max-width:640px){
 .kora-maintenance-page .m{min-height:100vh!important;padding:24px 18px!important}
 .kora-maintenance-page .m main{gap:20px!important;padding:36px 0!important}
 .kora-maintenance-page .m h1{font-size:32px!important}
 .kora-maintenance-page .m main>div[style*="width: 168px"]{width:136px!important;height:136px!important}
 .kora-maintenance-page .m main>div[style*="width: 168px"] .pulse{width:96px!important;height:96px!important}
}
@media (prefers-reduced-motion:reduce){.kora-maintenance-page .pt,.kora-maintenance-page .gear,.kora-maintenance-page .swing,.kora-maintenance-page .pulse,.kora-maintenance-page .blink,.kora-maintenance-page .bar i{animation:none}.kora-maintenance-page .pt{opacity:.5}}
`

export default function MaintenancePage() {
  useEffect(() => { removeLandingPrerender() }, [])

  return (
    <div className="kora-maintenance-page">
      <style>{maintenanceStyles}</style>
      <div className="m" style={{ position: "relative", overflow: "hidden", width: "100%", minHeight: "900px", background: "#0B0B0C", display: "flex", flexDirection: "column", alignItems: "center", padding: "32px 24px" }}>
        <div className="fx" aria-hidden="true">
          <svg className="gear" style={{ left: "-60px", top: "140px", animationDuration: "38s" }} width="260" height="260" viewBox="0 0 100 100" fill="none" stroke="currentColor">
            <circle cx="50" cy="50" r="40" strokeWidth="12" strokeDasharray="9.4 6.3" />
            <circle cx="50" cy="50" r="30" strokeWidth="4" />
            <circle cx="50" cy="50" r="10" strokeWidth="4" />
          </svg>
          <svg className="gear" style={{ right: "-40px", bottom: "90px", animationDuration: "52s", animationDirection: "reverse" }} width="340" height="340" viewBox="0 0 100 100" fill="none" stroke="currentColor">
            <circle cx="50" cy="50" r="40" strokeWidth="12" strokeDasharray="9.4 6.3" />
            <circle cx="50" cy="50" r="30" strokeWidth="4" />
            <circle cx="50" cy="50" r="10" strokeWidth="4" />
          </svg>
          <svg className="gear" style={{ right: "18%", top: "60px", animationDuration: "24s" }} width="120" height="120" viewBox="0 0 100 100" fill="none" stroke="currentColor">
            <circle cx="50" cy="50" r="40" strokeWidth="12" strokeDasharray="9.4 6.3" />
            <circle cx="50" cy="50" r="28" strokeWidth="5" />
          </svg>
          <span className="pt" style={{ left: "6%", width: "6px", height: "6px", animationDuration: "13s", animationDelay: "-2s", "--dx": "30px" }} />
          <span className="pt" style={{ left: "13%", width: "4px", height: "4px", animationDuration: "9s", animationDelay: "-7s", "--dx": "-24px" }} />
          <span className="pt" style={{ left: "21%", width: "8px", height: "8px", animationDuration: "17s", animationDelay: "-11s", "--dx": "40px" }} />
          <span className="pt" style={{ left: "29%", width: "5px", height: "5px", animationDuration: "11s", animationDelay: "-4s", "--dx": "-36px" }} />
          <span className="pt" style={{ left: "37%", width: "3px", height: "3px", animationDuration: "8s", animationDelay: "-1s", "--dx": "18px" }} />
          <span className="pt" style={{ left: "44%", width: "7px", height: "7px", animationDuration: "15s", animationDelay: "-9s", "--dx": "-20px" }} />
          <span className="pt" style={{ left: "52%", width: "4px", height: "4px", animationDuration: "10s", animationDelay: "-6s", "--dx": "34px" }} />
          <span className="pt" style={{ left: "59%", width: "6px", height: "6px", animationDuration: "19s", animationDelay: "-14s", "--dx": "-42px" }} />
          <span className="pt" style={{ left: "66%", width: "3px", height: "3px", animationDuration: "7s", animationDelay: "-3s", "--dx": "22px" }} />
          <span className="pt" style={{ left: "73%", width: "8px", height: "8px", animationDuration: "16s", animationDelay: "-8s", "--dx": "-30px" }} />
          <span className="pt" style={{ left: "81%", width: "5px", height: "5px", animationDuration: "12s", animationDelay: "-5s", "--dx": "38px" }} />
          <span className="pt" style={{ left: "88%", width: "4px", height: "4px", animationDuration: "14s", animationDelay: "-12s", "--dx": "-18px" }} />
          <span className="pt" style={{ left: "94%", width: "7px", height: "7px", animationDuration: "10s", animationDelay: "-2s", "--dx": "26px" }} />
          <span className="pt" style={{ left: "48%", width: "5px", height: "5px", animationDuration: "21s", animationDelay: "-16s", "--dx": "-50px" }} />
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "12px", alignSelf: "flex-start" }}>
          <div style={{ width: "44px", height: "44px", borderRadius: "12px", background: "#E0A526", color: "#15110A", fontWeight: 800, fontSize: "26px", display: "grid", placeItems: "center" }}>K</div>
          <div>
            <div style={{ fontSize: "22px", fontWeight: 800, color: "#F2B93B", lineHeight: 1 }}>KORA</div>
            <div style={{ fontSize: "11px", color: "#A8A39A", marginTop: "4px" }}>Talent · Opportunité · Réussite</div>
          </div>
        </div>

        <main style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", gap: "26px", maxWidth: "640px", padding: "40px 0" }}>
          <div style={{ width: "168px", height: "168px", borderRadius: "50%", background: "radial-gradient(circle,#2A200A 0%,#0B0B0C 70%)", display: "grid", placeItems: "center" }}>
            <div className="pulse" style={{ width: "112px", height: "112px", borderRadius: "50%", border: "2px solid #E0A526", background: "#141416", display: "grid", placeItems: "center", color: "#F2B93B" }}>
              <svg className="swing" width="52" height="52" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label="Outil de maintenance">
                <path d="M14.700 6.300a4 4 0 005 5l-2.200-.4-1.600-1.600-.4-2.200z" fill="currentColor" stroke="none" />
                <path d="M14.700 6.300L4.500 16.500a2.100 2.100 0 003 3L17.700 9.300" />
                <circle cx="6" cy="18" r=".8" fill="currentColor" />
              </svg>
            </div>
          </div>

          <div style={{ display: "inline-flex", alignItems: "center", gap: "10px", padding: "8px 16px", borderRadius: "999px", border: "1px solid #5A4514", background: "#1A1507", fontSize: "13px", fontWeight: 700, color: "#F2B93B" }}>
            <span className="blink" style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#E0A526" }} />
            Maintenance en cours
          </div>

          <h1 style={{ margin: 0, fontSize: "46px", lineHeight: 1.1, fontWeight: 800, letterSpacing: "-.025em" }}>KORA fait peau neuve pour mieux vous servir</h1>

          <p style={{ margin: 0, fontSize: "17px", lineHeight: 1.6, color: "#C9C4BA", maxWidth: "520px" }}>
            Une intervention technique est en cours. La plateforme est momentanément indisponible, nous revenons très vite.
          </p>

          <div style={{ display: "flex", gap: "14px", flexWrap: "wrap", justifyContent: "center", width: "100%" }}>
            <div style={{ flex: 1, minWidth: "220px", padding: "16px 20px", border: "1px solid #26262A", borderRadius: "16px", background: "#141416", textAlign: "left" }}>
              <div style={{ fontSize: "12.5px", color: "#A8A39A", fontWeight: 500 }}>Retour estimé</div>
              <div style={{ fontSize: "20px", fontWeight: 800, marginTop: "4px" }}>Non communiqué</div>
            </div>
            <div style={{ flex: 1, minWidth: "220px", padding: "16px 20px", border: "1px solid #26262A", borderRadius: "16px", background: "#141416", textAlign: "left" }}>
              <div style={{ fontSize: "12.5px", color: "#A8A39A", fontWeight: 500 }}>Vos comptes et vos données</div>
              <div style={{ fontSize: "20px", fontWeight: 800, marginTop: "4px" }}>Conservés</div>
            </div>
          </div>

          <div className="bar" role="img" aria-label="Intervention en cours"><i /></div>

          <p style={{ margin: 0, fontSize: "14px", color: "#A8A39A" }}>
            Une question urgente ? Écrivez-nous : <a href="mailto:kora.support2@gmail.com">kora.support2@gmail.com</a>
          </p>
        </main>

        <footer style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", fontSize: "13px", color: "#A8A39A" }}>
          <span>Vous êtes administrateur ? <Link to="/login">Accès réservé</Link></span>
          <span>© KORA · Merci de votre patience</span>
        </footer>
      </div>
    </div>
  )
}
