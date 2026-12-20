import { Download, Smartphone } from "lucide-react"
import { useI18n } from "@/i18n/kora-i18n.jsx"
import { APK_DOWNLOAD_URL } from "@/lib/appDownload.js"
import Reveal from "./Reveal.jsx"

// Téléchargement direct de l'app Android (APK signé), avec les étapes d'installation.
export default function HomeApp() {
  const { language } = useI18n()
  const en = language === "en"
  const steps = en
    ? [
        "Tap the button: the KORA.apk file downloads (about 7 MB).",
        "Open it. If Android asks, allow installation from this source.",
        "Sign in with your KORA account. Later updates install themselves.",
      ]
    : [
        "Appuyez sur le bouton : le fichier KORA.apk se télécharge (environ 7 Mo).",
        "Ouvrez-le. Si Android le demande, autorisez l'installation depuis cette source.",
        "Connectez-vous avec votre compte KORA. Les mises à jour suivantes s'installent seules.",
      ]

  return (
    <section id="app" className="kh-section kh-light" aria-labelledby="app-title">
      <div className="kh-container">
        <Reveal className="kh-app-card">
          <div className="kh-final-rings" aria-hidden="true"><i /><i /><i /></div>
          <div className="kh-app-text">
            <p className="kh-eyebrow">{en ? "Android app" : "Application Android"}</p>
            <h2 id="app-title" className="kh-final-title">
              {en ? <>KORA in your <em className="kh-accent">pocket</em>.</> : <>KORA dans votre <em className="kh-accent">poche</em>.</>}
            </h2>
            <p className="kh-app-lead">
              {en
                ? "Requests, messages and notifications on your phone, for clients and managers. One app, the same account as on the website."
                : "Demandes, messages et notifications sur votre téléphone, pour les clients comme pour les managers. Une seule app, le même compte que sur le site."}
            </p>
            <a className="kh-btn kh-btn-gold kh-btn-lg" href={APK_DOWNLOAD_URL} rel="noopener">
              {en ? "Download the app" : "Télécharger l'app"} <Download size={18} aria-hidden="true" />
            </a>
            <p className="kh-app-note">{en ? "Android 8 or later. Not yet on the Play Store." : "Android 8 ou plus récent. Pas encore sur le Play Store."}</p>
          </div>
          <ol className="kh-app-steps">
            {steps.map((step, index) => (
              <li key={step}><span aria-hidden="true">{index + 1}</span>{step}</li>
            ))}
          </ol>
          <Smartphone className="kh-app-icon" size={120} strokeWidth={1} aria-hidden="true" />
        </Reveal>
      </div>
    </section>
  )
}
