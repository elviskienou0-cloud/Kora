import { useEffect, useRef, useState } from "react"
import { Link } from "react-router-dom"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { Check, Upload } from "lucide-react"

import { useAuth } from "@/lib/AuthContext"
import { supabase } from "@/lib/supabase"
import { getSasPayCheckoutUrl } from "@/lib/saspayCheckout"
import { isNativeApp } from "@/lib/platform"
import { formatDay, formatMoney, useTx } from "../../tx"
import { ErrorBlock, Loading, Screen, Sheet, TopBar } from "../../ui"
import { SubscriptionCard } from "./Dashboard"

const PROOF_DELAY_MS = 30 * 60 * 1000
const PROVIDER_NAMES = { saspay: "SasPay" }
const PAY_STATUS = { paid: ["ok", "Payé", "Paid"], pending: ["wait", "En attente", "Pending"], failed: ["no", "Échoué", "Failed"], cancelled: ["done", "Annulé", "Cancelled"] }

export default function Subscription() {
  const { tx, language } = useTx()
  const queryClient = useQueryClient()
  const { user } = useAuth()
  const managerId = user?.authId
  const [cgv, setCgv] = useState(false)
  const [busyPlan, setBusyPlan] = useState(null)
  const [proofFor, setProofFor] = useState(null)
  const [uploading, setUploading] = useState(false)
  const fileRef = useRef(null)

  const query = useQuery({
    queryKey: ["app", "subscription-page", managerId],
    enabled: Boolean(managerId),
    queryFn: async () => {
      const [plans, sub, payments, proofSetting] = await Promise.all([
        supabase.from("plans").select("id, name, price, currency, duration_months, talent_limit, features, trial_days, is_active").eq("is_active", true).order("price"),
        supabase.rpc("get_my_subscription"),
        supabase.from("payments").select("id, reference, provider, plan_id, amount, currency, status, proof_url, paid_at, created_at").eq("user_id", managerId).order("created_at", { ascending: false }).limit(20),
        supabase.from("app_settings").select("value").eq("key", "payment_proof_enabled").maybeSingle(),
      ])
      if (plans.error) throw plans.error
      // Réglage admin « Preuve de paiement » : absent ou illisible = activé (même règle que le site).
      const proofValue = proofSetting.error ? undefined : proofSetting.data?.value
      const proofEnabled = proofValue !== false && proofValue !== "false"
      return { plans: plans.data || [], subscription: sub.data?.[0] || null, payments: payments.data || [], proofEnabled }
    },
  })

  const pending = (query.data?.payments || []).some((p) => p.status === "pending")
  useEffect(() => {
    if (!pending) return undefined
    const refresh = () => query.refetch()
    const timer = setInterval(refresh, 15_000)
    document.addEventListener("visibilitychange", refresh)
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", refresh) }
  }, [pending]) // query.refetch est stable

  if (query.isLoading) return <Loading />
  if (query.isError) return <Screen><TopBar title={tx("Abonnement", "Subscription")} /><ErrorBlock error={query.error} onRetry={() => query.refetch()} /></Screen>
  const { plans, subscription, payments, proofEnabled } = query.data
  const currentId = String(subscription?.plan_id || subscription?.plan || "FREE").toUpperCase()
  const active = ["trialing", "active"].includes(subscription?.status)
  const refreshAll = () => [["app", "subscription-page"], ["app", "subscription"]].forEach((queryKey) => queryClient.invalidateQueries({ queryKey }))

  const pay = async (plan) => {
    const id = String(plan.id).toUpperCase()
    if (!["PRO", "BUSINESS"].includes(id)) return
    if (!cgv) { toast.error(tx("Accepte d'abord les conditions générales de vente.", "Accept the terms of sale first.")); return }
    setBusyPlan(id)
    try {
      const { data: sessionData } = await supabase.auth.getSession()
      const token = sessionData?.session?.access_token
      if (!token) throw new Error(tx("Session introuvable, reconnecte-toi.", "Session not found, sign in again."))
      const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/create-payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ plan_id: id, billing_cycle: "monthly" }),
      })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(payload?.error || tx("Impossible de lancer le paiement.", "Could not start the payment."))
      const url = getSasPayCheckoutUrl(payload)
      toast.info(tx("Termine le paiement SasPay, puis reviens dans l'app : l'abonnement s'active tout seul.", "Finish paying on SasPay, then come back: the subscription activates by itself."))
      if (isNativeApp()) window.open(url, "_blank", "noopener,noreferrer")
      else window.location.assign(url)
      refreshAll()
    } catch (err) {
      toast.error(err?.message || tx("Paiement impossible", "Payment failed"))
    } finally {
      setBusyPlan(null)
    }
  }

  const sendProof = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file || !proofFor) return
    if (!["image/jpeg", "image/png", "image/webp", "application/pdf"].includes(file.type)) { toast.error(tx("JPG, PNG, WebP ou PDF uniquement.", "JPG, PNG, WebP or PDF only.")); return }
    if (file.size > 5 * 1024 * 1024) { toast.error(tx("5 Mo maximum.", "5 MB max.")); return }
    setUploading(true)
    let path = ""
    try {
      const safe = file.name.replace(/[^A-Za-z0-9._-]/g, "_").slice(-90) || "preuve.png"
      path = `${managerId}/${proofFor.id}/${`${Date.now()}-${safe}`.slice(0, 120)}`
      const { error: upErr } = await supabase.storage.from("payment-proofs").upload(path, file, { upsert: false, contentType: file.type })
      if (upErr) throw upErr
      const { error } = await supabase.rpc("attach_payment_proof", { p_payment_id: proofFor.id, p_path: path })
      if (error) { await supabase.storage.from("payment-proofs").remove([path]); throw error }
      toast.success(tx("Preuve envoyée. KORA va vérifier le paiement.", "Proof sent. KORA will check the payment."))
      setProofFor(null)
      refreshAll()
    } catch (err) {
      toast.error(err?.message || tx("Envoi impossible", "Could not send"))
    } finally {
      setUploading(false)
    }
  }

  return (
    <Screen>
      <TopBar title={tx("Abonnement", "Subscription")} />
      <div className="ka-stack">
        <SubscriptionCard subscription={subscription} talentCount={0} linked={false} />
        {subscription?.status === "pending" && <p className="ka-note">{tx("Ton paiement est en cours de vérification.", "Your payment is being checked.")}</p>}

        <label className="ka-check ka-card" style={{ alignItems: "flex-start" }}>
          <input type="checkbox" checked={cgv} onChange={(e) => setCgv(e.target.checked)} />
          <span style={{ fontSize: 13, lineHeight: 1.5 }}>{tx("J'accepte les", "I accept the")} <Link to="/cgv" className="ka-link" style={{ fontSize: 13 }}>{tx("conditions générales de vente", "terms of sale")}</Link> {tx(": abonnement de 30 jours, sans renouvellement automatique, non remboursable une fois activé.", ": 30-day subscription, no automatic renewal, non-refundable once active.")}</span>
        </label>

        {plans.map((plan) => {
          const id = String(plan.id).toUpperCase()
          const isCurrent = currentId === id && active
          const features = Array.isArray(plan.features) ? plan.features : []
          return (
            <div key={plan.id} className={`ka-card${isCurrent ? " gold" : ""}`} style={{ display: "flex", flexDirection: "column", gap: 10, borderWidth: isCurrent ? 2 : 1 }}>
              <div className="ka-between">
                <span style={{ fontWeight: 700, fontSize: 17 }}>{plan.name}</span>
                {isCurrent && <span className="ka-pill new">{tx("Formule actuelle", "Current plan")}</span>}
              </div>
              <span style={{ fontFamily: "Sora, Inter, sans-serif", fontSize: 24, fontWeight: 700 }} className="ka-gold">
                {Number(plan.price) > 0 ? formatMoney(plan.price, plan.currency, language) : tx("Gratuit", "Free")}
                <span className="ka-small" style={{ fontFamily: "Inter, sans-serif", fontWeight: 400 }}> / 30 {tx("jours", "days")}</span>
              </span>
              <span className="ka-small">{plan.talent_limit == null ? tx("Talents illimités", "Unlimited talents") : tx(`Jusqu'à ${plan.talent_limit} talent${plan.talent_limit > 1 ? "s" : ""}`, `Up to ${plan.talent_limit} talent${plan.talent_limit > 1 ? "s" : ""}`)}</span>
              {features.length > 0 && (
                <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 6 }}>
                  {features.map((f) => <li key={f} className="ka-row" style={{ gap: 8, fontSize: 14, color: "var(--ka-soft)" }}><Check size={16} className="ka-ic-gold" style={{ flexShrink: 0 }} />{f}</li>)}
                </ul>
              )}
              {id === "FREE" ? (
                <span className="ka-small">{isCurrent ? tx("Formule active", "Active plan") : tx("Offerte à l'inscription uniquement", "Included at sign-up only")}</span>
              ) : (
                <button type="button" className={`ka-btn sm${isCurrent ? "" : " ghost"}`} onClick={() => pay(plan)} disabled={busyPlan === id || !cgv}>
                  {busyPlan === id ? tx("Ouverture de SasPay…", "Opening SasPay…") : isCurrent ? tx(`Renouveler ${plan.name}`, `Renew ${plan.name}`) : tx(`Choisir ${plan.name}`, `Choose ${plan.name}`)}
                </button>
              )}
            </div>
          )
        })}

        <h2 className="ka-h2" style={{ marginTop: 8 }}>{tx("Paiements", "Payments")}</h2>
        {payments.length === 0 ? <p className="ka-sub">{tx("Aucun paiement pour l'instant.", "No payments yet.")}</p> : (
          <div className="ka-list">
            {payments.map((p) => {
              const [kind, fr, en] = PAY_STATUS[String(p.status).toLowerCase()] || ["done", p.status, p.status]
              const canProof = proofEnabled && p.status === "pending" && !p.proof_url && (p.provider !== "saspay" || Date.now() - new Date(p.created_at).getTime() >= PROOF_DELAY_MS)
              return (
                <div key={p.id} style={{ padding: "12px 14px", display: "flex", flexDirection: "column", gap: 6 }}>
                  <div className="ka-between">
                    <span style={{ fontWeight: 600 }}>{formatMoney(p.amount, p.currency, language)} · {plans.find((pl) => pl.id === p.plan_id)?.name || p.plan_id}</span>
                    <span className={`ka-pill ${kind}`}>{tx(fr, en)}</span>
                  </div>
                  <span className="ka-small">{formatDay(p.paid_at || p.created_at, language)} · {PROVIDER_NAMES[p.provider] || p.provider}{p.reference ? ` · ${p.reference}` : ""}</span>
                  {p.proof_url && <span className="ka-small ka-gold">{tx("Preuve envoyée", "Proof sent")}</span>}
                  {canProof && <button type="button" className="ka-btn sm ghost" onClick={() => setProofFor(p)}><Upload size={16} />{tx("Débité mais pas activé ? Envoie le reçu", "Charged but not active? Send the receipt")}</button>}
                </div>
              )
            })}
          </div>
        )}
      </div>
      <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" hidden onChange={sendProof} />
      <Sheet open={Boolean(proofFor)} onClose={() => !uploading && setProofFor(null)} title={tx("Reçu de paiement", "Payment receipt")}>
        <p className="ka-sub" style={{ marginBottom: 16 }}>{tx("Ton paiement SasPay n'a pas activé l'abonnement. Envoie la capture du reçu Mobile Money (JPG, PNG ou PDF, 5 Mo max) : KORA vérifie et active l'abonnement à la main.", "Your SasPay payment didn't activate the plan. Send the Mobile Money receipt screenshot (JPG, PNG or PDF, 5 MB max): KORA checks it and activates the plan manually.")}</p>
        <button type="button" className="ka-btn block" onClick={() => fileRef.current?.click()} disabled={uploading}>{uploading ? tx("Envoi…", "Uploading…") : tx("Choisir le fichier", "Choose the file")}</button>
      </Sheet>
    </Screen>
  )
}
