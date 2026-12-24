import { useState } from "react"
import { Link, useLocation } from "react-router-dom"
import { ChevronDown, HelpCircle, Mail } from "lucide-react"

import { FAQS } from "@/pages/FAQ.jsx"
import { useTx } from "../../tx"
import { Field, Screen, TopBar } from "../../ui"

const KORA_EMAIL = "kora.contact1@gmail.com"

function openMail(subject, body) {
  window.location.href = `mailto:${KORA_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}

export function FaqScreen() {
  const { tx } = useTx()
  const [open, setOpen] = useState(0)
  return (
    <Screen>
      <TopBar title={tx("Questions fréquentes", "FAQ")} />
      <div className="ka-list">
        {FAQS.map((item, i) => (
          <div key={item.question}>
            <button type="button" aria-expanded={open === i} onClick={() => setOpen(open === i ? -1 : i)} style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", padding: "14px", background: "none", border: 0, textAlign: "left" }}>
              <span className="ka-grow" style={{ fontWeight: 600, fontSize: 15 }}>{tx(item.question, item.questionEn)}</span>
              <ChevronDown size={18} className="ka-ic-gold" style={{ transform: open === i ? "rotate(180deg)" : "none", transition: "transform .15s", flexShrink: 0 }} />
            </button>
            {open === i && <p className="ka-sub" style={{ padding: "0 14px 14px", lineHeight: 1.55 }}>{tx(item.answer, item.answerEn)}</p>}
          </div>
        ))}
      </div>
      <p className="ka-sub" style={{ textAlign: "center", padding: "20px 0" }}>{tx("Pas de réponse ?", "No answer?")} <Link to="/contact" className="ka-link">{tx("Écris-nous", "Write to us")}</Link></p>
    </Screen>
  )
}

/** Contact et signalement : un formulaire qui prépare l'e-mail dans l'application de messagerie. */
export function ContactScreen() {
  const { tx } = useTx()
  const { pathname } = useLocation()
  const isBug = pathname.startsWith("/signaler")
  const [subject, setSubject] = useState("")
  const [where, setWhere] = useState("")
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")

  const send = () => {
    if (!message.trim()) { setError(tx("Écris ton message.", "Write your message.")); return }
    const title = isBug ? `[Bug app] ${where || tx("Problème", "Problem")}` : subject.trim() || tx("Question sur KORA", "Question about KORA")
    const body = isBug
      ? `${tx("Écran concerné", "Screen")} : ${where || "—"}\n\n${message.trim()}\n\n— ${tx("Envoyé depuis l'app KORA", "Sent from the KORA app")} (${navigator.userAgent})`
      : `${message.trim()}\n\n— ${tx("Envoyé depuis l'app KORA", "Sent from the KORA app")}`
    openMail(title, body)
  }

  return (
    <Screen>
      <TopBar title={isBug ? tx("Signaler un problème", "Report a problem") : tx("Contacter KORA", "Contact KORA")} />
      <p className="ka-sub" style={{ marginBottom: 18 }}>
        {isBug ? tx("Décris ce qui s'est passé et ce que tu faisais juste avant. Ton application e-mail s'ouvrira avec le message prêt.", "Describe what happened and what you were doing just before. Your email app will open with the message ready.")
          : tx("Une question sur ton compte, un profil ou l'app ? Ton application e-mail s'ouvrira avec le message prêt.", "A question about your account, a profile or the app? Your email app will open with the message ready.")}
      </p>
      <div className="ka-stack">
        {isBug ? (
          <Field id="where" label={tx("Écran ou fonction concernée", "Screen or feature")}><input id="where" className="ka-input" value={where} onChange={(e) => setWhere(e.target.value)} placeholder={tx("Ex. Messagerie, Réservation…", "E.g. Messages, Booking…")} /></Field>
        ) : (
          <Field id="subject" label={tx("Sujet", "Subject")}><input id="subject" className="ka-input" value={subject} onChange={(e) => setSubject(e.target.value)} /></Field>
        )}
        <Field id="msg" label={isBug ? tx("Ce qui s'est passé *", "What happened *") : tx("Message *", "Message *")} error={error}>
          <textarea id="msg" className="ka-textarea" value={message} onChange={(e) => setMessage(e.target.value)} placeholder={isBug ? tx("Étapes pour reproduire, message d'erreur affiché…", "Steps to reproduce, error message shown…") : ""} />
        </Field>
        <button type="button" className="ka-btn block" onClick={send}><Mail size={18} />{tx("Préparer l'e-mail", "Prepare the email")}</button>
        <div className="ka-list">
          <a href={`mailto:${KORA_EMAIL}`}><Mail size={20} className="ka-ic-gold" /><span className="ka-grow">{KORA_EMAIL}</span></a>
          <Link to="/faq"><HelpCircle size={20} className="ka-ic-gold" /><span className="ka-grow">{tx("Questions fréquentes", "FAQ")}</span></Link>
        </div>
      </div>
    </Screen>
  )
}
