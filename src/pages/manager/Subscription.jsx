import { useCallback, useEffect, useRef, useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { CheckCircle2, Clock3, CreditCard, Crown, Loader2, ShieldCheck, Upload } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { useAuth } from "@/lib/AuthContext"
import { useI18n } from "@/i18n/kora-i18n.jsx"
import { supabase } from "@/lib/supabase"
import { getSasPayCheckoutUrl } from "@/lib/saspayCheckout"

const PENDING_PAYMENT_KEY = "kora_pending_saspay_payment"

function readPendingPayment() {
  try {
    const value = JSON.parse(sessionStorage.getItem(PENDING_PAYMENT_KEY) || "null")
    return value && typeof value.paymentId === "string" ? value : null
  } catch {
    return null
  }
}

function formatMoney(value, currency = "XOF") {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(Number(value || 0))
}

// Les fonctionnalités affichées viennent de la table `plans` (source unique,
// éditable par le Super Admin), jamais d'une liste écrite dans le code.
function getPlanHighlights(plan) {
  return Array.isArray(plan?.features)
    ? plan.features.filter((feature) => typeof feature === "string" && feature.trim())
    : []
}

function getTalentLimitLabel(plan, language) {
  const limit = plan?.talent_limit
  if (limit === null || limit === undefined) return language === "en" ? "Unlimited talents" : "Talents illimités"
  const count = Number(limit)
  return language === "en"
    ? `Up to ${count} talent${count > 1 ? "s" : ""}`
    : `Jusqu'à ${count} talent${count > 1 ? "s" : ""}`
}

// Délai après lequel un paiement SasPay toujours en attente peut être débloqué
// par l'envoi d'une preuve, puis une validation manuelle de l'administrateur.
const SASPAY_PROOF_DELAY_MS = 30 * 60 * 1000

function formatDate(value, language = "fr") {
  if (!value) return "—"
  const d = new Date(value)
  return Number.isNaN(d.getTime())
    ? "—"
    : d.toLocaleDateString(language === "en" ? "en-GB" : "fr-FR", { dateStyle: "long" })
}

export default function ManagerSubscription() {
  const { t, language } = useI18n()
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const autoCheckoutStarted = useRef(false)
  const requestPaymentRef = useRef(null)
  const managerId = user?.authId || user?.id

  const [plans, setPlans] = useState([])
  const [subscription, setSubscription] = useState(null)
  const [payments, setPayments] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadingPlan, setLoadingPlan] = useState(null)
  const [nowMs, setNowMs] = useState(Date.now())
  const [pendingPayment, setPendingPayment] = useState(readPendingPayment)
  const [proofFiles, setProofFiles] = useState({})
  const [uploadingProofId, setUploadingProofId] = useState(null)
  const [acceptedCgv, setAcceptedCgv] = useState(false)
  // Recours « preuve de paiement » activable/désactivable par l'admin (app_settings).
  const [proofEnabled, setProofEnabled] = useState(true)

  const load = useCallback(async ({ silent = false } = {}) => {
    if (!managerId) return
    if (!silent) setLoading(true)
    try {
      const [{ data: planRows, error: plansError }, { data: subRows, error: subError }, { data: paymentRows, error: paymentsError }] = await Promise.all([
        supabase.from("plans").select("id, name, price, currency, duration_months, talent_limit, features, trial_days, annual_discount_pct, is_active").eq("is_active", true).order("price"),
        supabase.rpc("get_my_subscription"),
        supabase.from("payments").select("id, reference, provider, amount, currency, billing_cycle, status, proof_url, paid_at, created_at").eq("user_id", managerId).order("created_at", { ascending: false }).limit(20),
      ])
      if (plansError) throw plansError
      if (subError) throw subError
      if (paymentsError) throw paymentsError
      setPlans((planRows || []).filter((p) => ["FREE", "PRO", "BUSINESS"].includes(String(p.id).toUpperCase())))
      setSubscription(subRows?.[0] || null)
      setPayments(paymentRows || [])
    } catch (error) {
      console.error("Erreur abonnement :", error)
      if (!silent) toast.error(error?.message || "Impossible de charger l'abonnement.")
    } finally {
      if (!silent) setLoading(false)
    }
  }, [managerId])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    let active = true
    supabase.from("app_settings").select("value").eq("key", "payment_proof_enabled").maybeSingle()
      .then(({ data }) => { if (active) setProofEnabled(data?.value !== false && data?.value !== "false") })
    return () => { active = false }
  }, [])

  const hasPendingSasPay = payments.some((payment) =>
    payment.provider === "saspay" && payment.status === "pending"
  )
  useEffect(() => {
    if (!hasPendingSasPay) return
    const timer = window.setInterval(() => load({ silent: true }), 15000)
    return () => window.clearInterval(timer)
  }, [hasPendingSasPay, load])

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  const currentPlanId = String(subscription?.plan_id || subscription?.plan || "FREE").toUpperCase()
  const currentIsActive = ["trialing", "active"].includes(subscription?.status)
  const expiresAt = subscription?.status === "trialing"
    ? subscription?.trial_end || subscription?.current_period_end
    : subscription?.current_period_end || subscription?.trial_end
  const isExpired = subscription?.status === "expired" || Boolean(
    expiresAt && new Date(expiresAt).getTime() <= nowMs
  )
  const remainingMs = expiresAt ? Math.max(0, new Date(expiresAt).getTime() - nowMs) : null
  const remainingDays = remainingMs === null ? null : Math.floor(remainingMs / 86_400_000)
  const remainingHours = remainingMs === null ? null : Math.floor((remainingMs % 86_400_000) / 3_600_000)
  const remainingMinutes = remainingMs === null ? null : Math.floor((remainingMs % 3_600_000) / 60_000)
  const countdownText = remainingMs === null ? null : language === "en"
    ? `${remainingDays}d ${remainingHours}h ${remainingMinutes}m remaining`
    : `${remainingDays} j ${remainingHours} h ${remainingMinutes} min restantes`
  const freeTrialExpired =
    String(subscription?.plan_id || subscription?.plan || "").toUpperCase() === "FREE" && isExpired

  const activateFree = async () => {
    setLoadingPlan("FREE")
    try {
      const { error } = await supabase.rpc("activate_free_plan")
      if (error) throw error
      toast.success(t("manager.useFree"))
      await load()
    } catch (error) {
      toast.error(error?.message || t("errors.generic"))
    } finally {
      setLoadingPlan(null)
    }
  }

  const requestPayment = async (plan) => {
    if (!managerId || !plan) return
    const planId = String(plan.id).toUpperCase()
    if (planId === "FREE") return activateFree()
    if (!["PRO", "BUSINESS"].includes(planId)) return
    if (!acceptedCgv) {
      toast.error(language === "en"
        ? "Please accept the Terms of Sale before paying."
        : "Acceptez les Conditions générales de vente avant de payer.")
      document.getElementById("kora-cgv-consent")?.focus()
      return
    }

    setLoadingPlan(plan.id)
    try {
      const { data: sessionData } = await supabase.auth.getSession()
      const token = sessionData?.session?.access_token
      if (!token) throw new Error("Session de connexion introuvable.")

      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
      const response = await fetch(supabaseUrl + "/functions/v1/create-payment", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + token,
        },
        body: JSON.stringify({ plan_id: planId, billing_cycle: "monthly" }),
      })

      const payload = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(payload?.error || "Impossible d'initialiser le paiement.")

      const checkoutUrl = getSasPayCheckoutUrl(payload)
      const pending = {
        paymentId: String(payload.payment_id || ""),
        reference: String(payload.reference || ""),
        planId,
        confirmed: false,
        createdAt: new Date().toISOString(),
      }
      if (!pending.paymentId) throw new Error("Référence de paiement KORA manquante.")
      sessionStorage.setItem(PENDING_PAYMENT_KEY, JSON.stringify(pending))
      setPendingPayment(pending)
      window.location.assign(checkoutUrl)
      return
    } catch (error) {
      console.error("Erreur initialisation paiement :", error)
      toast.error(error?.message || t("errors.generic"))
    } finally {
      setLoadingPlan(null)
    }
  }

  requestPaymentRef.current = requestPayment

  useEffect(() => {
    const planId = String(searchParams.get("checkout") || "").toUpperCase()
    if (!managerId || loading || !plans.length || !["PRO", "BUSINESS"].includes(planId) || autoCheckoutStarted.current) return

    const selectedPlan = plans.find((plan) => String(plan.id).toUpperCase() === planId)
    autoCheckoutStarted.current = true
    const nextParams = new URLSearchParams(searchParams)
    nextParams.delete("checkout")
    setSearchParams(nextParams, { replace: true })

    if (!selectedPlan) {
      toast.error(t("manager.paymentPlanUnavailable"))
      return
    }

    void requestPaymentRef.current?.(selectedPlan)
  }, [managerId, loading, plans, searchParams, setSearchParams, t])

  useEffect(() => {
    if (!pendingPayment?.paymentId || !payments.length) return
    const latest = payments.find((payment) => String(payment.id) === pendingPayment.paymentId)
    if (latest && ["paid", "failed", "cancelled"].includes(String(latest.status).toLowerCase())) {
      sessionStorage.removeItem(PENDING_PAYMENT_KEY)
      setPendingPayment(null)
    }
  }, [payments, pendingPayment?.paymentId])

  const uploadPaymentProof = async (payment) => {
    const file = proofFiles[payment.id]
    if (!managerId || !payment?.id || !file) {
      toast.error(language === "en" ? "Choose a proof file first." : "Choisissez d'abord une capture.")
      return
    }

    const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp", "application/pdf"])
    if (!allowedTypes.has(file.type)) {
      toast.error(language === "en" ? "Use a JPG, PNG, WebP or PDF file." : "Utilisez un fichier JPG, PNG, WebP ou PDF.")
      return
    }
    if (!Number.isFinite(file.size) || file.size <= 0 || file.size > 5 * 1024 * 1024) {
      toast.error(language === "en" ? "The file must not exceed 5 MB." : "Le fichier ne doit pas dépasser 5 Mo.")
      return
    }

    setUploadingProofId(payment.id)
    let uploadedPath = ""
    try {
      const safeName = file.name.replace(/[^A-Za-z0-9._-]/g, "_").slice(-90) || "preuve.png"
      const fileName = `${Date.now()}-${safeName}`.slice(0, 120)
      uploadedPath = `${managerId}/${payment.id}/${fileName}`

      const { error: uploadError } = await supabase.storage
        .from("payment-proofs")
        .upload(uploadedPath, file, { upsert: false, contentType: file.type })
      if (uploadError) throw uploadError

      const { error: attachError } = await supabase.rpc("attach_payment_proof", {
        p_payment_id: payment.id,
        p_path: uploadedPath,
      })
      if (attachError) {
        await supabase.storage.from("payment-proofs").remove([uploadedPath])
        uploadedPath = ""
        throw attachError
      }

      setProofFiles((current) => {
        const next = { ...current }
        delete next[payment.id]
        return next
      })

      if (pendingPayment?.paymentId === payment.id) {
        const confirmed = { ...pendingPayment, confirmed: true, declaredAt: new Date().toISOString() }
        sessionStorage.setItem(PENDING_PAYMENT_KEY, JSON.stringify(confirmed))
        setPendingPayment(confirmed)
      }

      toast.success(language === "en"
        ? "Proof sent. An administrator will check it and activate your subscription."
        : "Preuve envoyée. Un administrateur va la vérifier et activer votre abonnement.")
      await load()
    } catch (error) {
      console.error("Erreur envoi preuve paiement :", error)
      toast.error(error?.message || (language === "en" ? "Unable to send the proof." : "Impossible d'envoyer la preuve."))
    } finally {
      setUploadingProofId(null)
    }
  }

  if (loading) {
    return <div className="min-h-[60vh] flex items-center justify-center"><Loader2 className="h-7 w-7 animate-spin text-gold" /></div>
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-gold">{t("account.manager")}</p>
          <h1 className="text-2xl font-black tracking-tight">{t("subscriptions.title")}</h1>
          <p className="text-sm text-muted-foreground">{t("manager.choosePlan")} </p>
        </div>
        <Badge variant="outline" className="w-fit gap-1.5 border-gold/30 bg-gold/10 text-gold-dark">
          <Crown className="h-3.5 w-3.5" />
          {subscription?.plan_name || plans.find((plan) => String(plan.id).toUpperCase() === currentPlanId)?.name || currentPlanId}
        </Badge>
      </div>

      {pendingPayment && (
        <Card className={pendingPayment.confirmed ? "border-primary/25 bg-primary/5" : "border-border bg-muted/30"}>
          <CardContent className="p-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <Clock3 className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
              <div>
                <p className="font-black">
                  {pendingPayment.confirmed ? t("manager.paymentAwaitingValidation") : t("manager.paymentReturnTitle")}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {language === "en"
                    ? `KORA is waiting for SasPay's secure payment confirmation. Your subscription activates automatically once SasPay confirms.${proofEnabled ? " If nothing happens after 30 minutes, you can send a payment proof from the history below." : ""}`
                    : `KORA attend la confirmation sécurisée du paiement par SasPay. Votre abonnement s'active automatiquement dès cette confirmation.${proofEnabled ? " Si rien ne se passe après 30 minutes, vous pouvez envoyer une preuve depuis l'historique ci-dessous." : ""}`}
                </p>
                {pendingPayment.reference && (
                  <p className="mt-2 text-xs font-semibold text-muted-foreground">
                    {t("manager.paymentReference")}: {pendingPayment.reference}
                  </p>
                )}
                <Link
                  to={"/manager/payment-tracking?payment=" + encodeURIComponent(pendingPayment.paymentId)}
                  className="mt-3 inline-flex min-h-10 items-center rounded-full border border-primary/30 px-4 text-sm font-bold text-primary hover:bg-primary/5"
                >
                  {language === "en" ? "Track my subscription" : "Suivre ma souscription"}
                </Link>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {subscription?.status === "pending" && (
        <Card className="border-amber-500/30 bg-amber-500/5">
          <CardContent className="p-5 flex items-center gap-3">
            <Clock3 className="h-5 w-5 text-amber-600" />
            <div>
              <p className="font-black">{t("subscriptions.pending")}</p>
              <p className="text-sm text-muted-foreground">{t("manager.paymentRecorded")}</p>
            </div>
          </CardContent>
        </Card>
      )}

      {isExpired && (
        <Card className="border-amber-500/30 bg-amber-500/5">
          <CardContent className="p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <Clock3 className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
              <div>
                <p className="font-black">{t("subscriptions.expired")}</p>
                <p className="text-sm text-muted-foreground">
                  {language === "en" ? "Expired on" : "Expiré le"} {formatDate(expiresAt, language)}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {language === "en"
                    ? "Your information and talents are retained. Choose a paid plan below to renew access after payment validation."
                    : "Vos informations et vos talents sont conservés. Choisissez un forfait payant ci-dessous pour renouveler votre accès après validation du paiement."}
                </p>
              </div>
            </div>
            <Button
              className="shrink-0 gap-2"
              onClick={() => document.getElementById("kora-subscription-plans")?.scrollIntoView({ behavior: "smooth", block: "start" })}
            >
              <CreditCard className="h-4 w-4" />
              {t("subscriptions.renew")}
            </Button>
          </CardContent>
        </Card>
      )}

      {currentIsActive && expiresAt && countdownText && remainingMs > 0 && (
        <Card className="border-gold/30 bg-gold/5">
          <CardContent className="p-5 flex items-center gap-3">
            <Clock3 className="h-5 w-5 text-gold" />
            <div>
              <p className="font-black">{language === "en" ? "Subscription time remaining" : "Temps restant sur l’abonnement"}</p>
              <p className="text-sm text-muted-foreground">{countdownText}</p>
              <p className="text-xs text-muted-foreground">{language === "en" ? "Access is automatically restricted at expiry." : "Les accès sont automatiquement limités à l’expiration."}</p>
            </div>
          </CardContent>
        </Card>
      )}

      <label className="flex items-start gap-3 rounded-2xl border border-border/60 bg-card p-4 text-sm">
        <input
          id="kora-cgv-consent"
          type="checkbox"
          checked={acceptedCgv}
          onChange={(event) => setAcceptedCgv(event.target.checked)}
          className="mt-1"
        />
        <span>
          {language === "en" ? "Before paying, I accept the " : "Avant tout paiement, j'accepte les "}
          <Link to="/cgv" target="_blank" className="font-semibold text-gold-dark hover:underline">
            {language === "en" ? "Terms of Sale" : "Conditions générales de vente"}
          </Link>
          {language === "en"
            ? ": monthly subscription, no automatic renewal, no refund once activated."
            : " : abonnement mensuel, sans renouvellement automatique, non remboursable une fois activé."}
        </span>
      </label>

      <div id="kora-subscription-plans" className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {plans.map((plan) => {
          const id = String(plan.id).toUpperCase()
          const isCurrent = currentPlanId === id && currentIsActive
          const isExpiredFree = id === "FREE" && freeTrialExpired
          const price = Number(plan.price || 0)
          const buttonLabel = id === "FREE"
            ? isCurrent
              ? t("manager.activePlan")
              : isExpiredFree
                ? t("manager.trialEnded")
                : (language === "en" ? "Included at sign-up only" : "Offert à l'inscription uniquement")
            : isCurrent
              ? (language === "en" ? `Renew ${plan.name}` : `Renouveler ${plan.name}`)
              : isExpired
                ? t("subscriptions.renew")
                : (language === "en" ? `Choose ${plan.name}` : `Choisir ${plan.name}`)

          return (
            <Card key={plan.id} className={`h-full border-border/60 ${isCurrent ? "border-gold/50 shadow-xl shadow-gold/10" : ""}`}>
              <CardHeader>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <CardTitle className="font-black">{plan.name}</CardTitle>
                    <CardDescription>
                      {Number(plan.trial_days) > 0
                        ? (language === "en" ? `${plan.trial_days}-day free trial` : `${plan.trial_days} jours d'essai offerts`)
                        : (language === "en" ? "30 days, no automatic renewal" : "30 jours, sans renouvellement automatique")}
                    </CardDescription>
                  </div>
                  {isCurrent && <Badge className="bg-gold/10 text-gold-dark border-gold/30">{t("subscriptions.active")}</Badge>}
                </div>
              </CardHeader>

              <CardContent className="space-y-5">
                <div>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-4xl font-black gold-text-gradient">{formatMoney(price, plan.currency)}</span>
                    {price > 0 && <span className="text-xs font-bold text-muted-foreground">{t("manager.perMonth")}</span>}
                  </div>
                </div>

                <Separator />

                <div className="space-y-2.5">
                  {[getTalentLimitLabel(plan, language), ...getPlanHighlights(plan)].map((feature) => (
                    <div key={feature} className="flex items-start gap-2 text-sm text-muted-foreground">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{feature}</span>
                    </div>
                  ))}
                </div>

                <Button
                  className="w-full gap-2"
                  disabled={id === "FREE" || !acceptedCgv || loadingPlan === plan.id}
                  onClick={() => requestPayment(plan)}
                >
                  {loadingPlan === plan.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <CreditCard className="h-4 w-4" />}
                  {buttonLabel}
                </Button>
              </CardContent>
            </Card>
          )
        })}
      </div>

      <Card className="border-border/60">
        <CardHeader>
          <CardTitle className="font-black flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-gold" /> {t("manager.paymentHistory")}</CardTitle>
          <CardDescription>{t("manager.saspayPending")}</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b bg-muted/30 text-left">
                <th className="px-6 py-3 text-xs uppercase tracking-wider text-muted-foreground">{t("payments.reference")}</th>
                <th className="px-6 py-3 text-xs uppercase tracking-wider text-muted-foreground">{t("payments.provider")}</th>
                <th className="px-6 py-3 text-xs uppercase tracking-wider text-muted-foreground">{t("payments.amount")}</th>
                <th className="px-6 py-3 text-xs uppercase tracking-wider text-muted-foreground">{t("payments.status")}</th>
                <th className="px-6 py-3 text-xs uppercase tracking-wider text-muted-foreground">{language === "en" ? "Proof" : "Preuve"}</th>
                <th className="px-6 py-3 text-xs uppercase tracking-wider text-muted-foreground">{t("payments.date")}</th>
              </tr></thead>
              <tbody>
                {payments.length === 0 ? (
                  <tr><td colSpan={6} className="px-6 py-10 text-center text-muted-foreground">{t("common.noData")}</td></tr>
                ) : payments.map((payment) => (
                  <tr key={payment.id} className="border-b border-border/40">
                    <td className="px-6 py-3.5 font-medium">
                      <p>{payment.reference}</p>
                      <Link to={"/manager/payment-tracking?payment=" + encodeURIComponent(payment.id)} className="mt-1 inline-flex text-xs font-semibold text-primary hover:underline">
                        {language === "en" ? "Track" : "Suivre"}
                      </Link>
                    </td>
                    <td className="px-6 py-3.5">{payment.provider}</td>
                    <td className="px-6 py-3.5 font-black">{formatMoney(payment.amount, payment.currency)}</td>
                    <td className="px-6 py-3.5"><Badge variant="outline">{payment.status}</Badge></td>
                    <td className="px-6 py-3.5">
                      {payment.proof_url ? (
                        <Badge className="border-emerald-500/30 bg-emerald-500/10 text-emerald-700">{language === "en" ? "Sent" : "Envoyée"}</Badge>
                      ) : payment.status === "pending" && payment.provider === "saspay" && nowMs - new Date(payment.created_at).getTime() < SASPAY_PROOF_DELAY_MS ? (
                        <span className="text-xs text-muted-foreground">{language === "en" ? "Waiting for SasPay confirmation" : "En attente de confirmation SasPay"}</span>
                      ) : payment.status === "pending" && proofEnabled ? (
                        <div className="min-w-[220px] space-y-2">
                          <input
                            key={proofFiles[payment.id]?.name || payment.id}
                            type="file"
                            accept="image/jpeg,image/png,image/webp,application/pdf"
                            aria-label={language === "en" ? "Choose payment proof" : "Choisir la preuve de paiement"}
                            onChange={(event) => setProofFiles((current) => ({ ...current, [payment.id]: event.target.files?.[0] || null }))}
                            className="block w-full text-xs file:mr-2 file:rounded-md file:border-0 file:bg-muted file:px-2 file:py-1.5 file:text-xs"
                          />
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => uploadPaymentProof(payment)}
                            disabled={!proofFiles[payment.id] || uploadingProofId === payment.id}
                            className="gap-1.5"
                          >
                            {uploadingProofId === payment.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                            {language === "en" ? "Send proof" : "Envoyer la preuve"}
                          </Button>
                          <p className="text-[10px] text-muted-foreground">{language === "en" ? "JPG, PNG, WebP or PDF · 5 MB max" : "JPG, PNG, WebP ou PDF · 5 Mo max"}</p>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-6 py-3.5 text-muted-foreground">{formatDate(payment.created_at, language)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
