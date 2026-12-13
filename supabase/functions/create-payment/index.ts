import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const ALLOWED_ORIGINS = new Set([
  "https://www.koratalent.online", "https://koratalent.online", "https://app.koratalent.online",
  "https://kora-one-black.vercel.app", "https://localhost",
  "capacitor://localhost", "http://localhost", "http://localhost:5173",
  "http://localhost:4173", "http://127.0.0.1:5173",
]);
function isAllowedOrigin(origin: string) {
  return ALLOWED_ORIGINS.has(origin) ||
    /^https:\/\/kora-[a-z0-9-]+-elviskienou0-2186s-projects\.vercel\.app$/.test(origin);
}
function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("Origin");
  const headers: Record<string, string> = {
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
    "Content-Type": "application/json",
  };
  if (origin && isAllowedOrigin(origin)) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
}
function respond(req: Request, body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders(req) });
}
function getSecretKey(): string | null {
  const raw = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (raw) {
    try { const parsed = JSON.parse(raw); if (parsed?.default) return parsed.default; } catch {}
  }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ||
    Deno.env.get("SUPABASE_SECRET_KEY") || null;
}
function getPublishableKey(): string {
  const raw = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
  if (raw) {
    try {
      const keys = JSON.parse(raw);
      if (typeof keys?.default === "string" && keys.default.trim()) return keys.default;
    } catch {}
  }
  return Deno.env.get("SUPABASE_ANON_KEY") || "";
}
function getSasPayBase(key: string): string | null {
  const override = Deno.env.get("SASPAY_API_BASE_URL")?.trim();
  if (override) {
    const normalized = override.replace(/\/+$/, "");
    if (normalized === "https://api.saspay.me/api/v1" ||
        normalized === "https://sandbox-api.saspay.me/api/v1") return normalized;
    return null;
  }
  if (key.startsWith("sk_live_")) return "https://api.saspay.me/api/v1";
  if (key.startsWith("sk_test_")) return "https://sandbox-api.saspay.me/api/v1";
  return null;
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    const origin = req.headers.get("Origin");
    if (origin && !isAllowedOrigin(origin)) return new Response("Origin not allowed", { status: 403, headers: { Vary: "Origin" } });
    return new Response(null, { status: 204, headers: corsHeaders(req) });
  }
  const origin = req.headers.get("Origin");
  if (origin && !isAllowedOrigin(origin)) return respond(req, { error: "Origine non autorisée." }, 403);
  if (req.method !== "POST") return respond(req, { error: "Méthode non autorisée." }, 405);

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const publishableKey = getPublishableKey();
    const serviceKey = getSecretKey();
    const apiKey = Deno.env.get("SASPAY_API_KEY");
    if (!supabaseUrl || !publishableKey || !serviceKey || !apiKey) {
      return respond(req, { error: "Configuration serveur incomplète." }, 503);
    }
    const apiBase = getSasPayBase(apiKey);
    if (!apiBase) return respond(req, { error: "Clé SasPay ou environnement API non reconnu. Vérifie le préfixe sk_live_ / sk_test_ et la configuration." }, 503);

    const authorization = req.headers.get("Authorization");
    if (!authorization) return respond(req, { error: "Connexion requise." }, 401);
    const userClient = createClient(supabaseUrl, publishableKey, {
      global: { headers: { Authorization: authorization } },
    });
    const { data: { user }, error: authError } = await userClient.auth.getUser();
    if (authError || !user) return respond(req, { error: "Session utilisateur invalide." }, 401);

    const body = await req.json().catch(() => ({}));
    const planId = String(body?.plan_id || "").toUpperCase();
    const billingCycle = String(body?.billing_cycle || "monthly");
    if (!["PRO", "BUSINESS"].includes(planId)) return respond(req, { error: "Ce plan ne nécessite pas de paiement SasPay." }, 400);
    if (billingCycle !== "monthly") return respond(req, { error: "KORA utilise actuellement un abonnement mensuel." }, 400);

    const { data: plan, error: planError } = await userClient
      .from("plans").select("id,name,price,currency,duration_months,is_active")
      .eq("id", planId).eq("is_active", true).maybeSingle();
    if (planError) throw planError;
    if (!plan) return respond(req, { error: "Plan introuvable ou désactivé." }, 404);

    // Le prix vient de la table plans (éditable par le Super Admin), jamais du code.
    const planPrice = Number(plan.price);
    if (!Number.isInteger(planPrice) || planPrice <= 0 || plan.currency !== "XOF") {
      return respond(req, { error: "Configuration tarifaire KORA invalide." }, 409);
    }

    const { data: payment, error: paymentError } = await userClient.rpc("create_subscription_payment", {
      p_plan_id: planId, p_billing_cycle: "monthly", p_provider: "saspay",
    });
    if (paymentError) throw paymentError;
    if (!payment?.id) return respond(req, { error: "Impossible de créer le paiement KORA." }, 500);

    // Le montant facturé est celui enregistré sur le paiement KORA : c'est aussi
    // celui que le webhook SasPay vérifie avant d'activer l'abonnement.
    const expectedAmount = Number(payment.amount);
    if (!Number.isInteger(expectedAmount) || expectedAmount <= 0) {
      return respond(req, { error: "Montant du paiement KORA invalide." }, 409);
    }

    // Réutiliser une session SasPay seulement si elle est très récente (anti
    // double-clic). Une session hébergée expire vite : au-delà, resservir son
    // lien afficherait « Cette session de paiement a expiré ». On recrée alors
    // une session fraîche sur le MÊME paiement — le webhook retrouve le paiement
    // via metadata.kora_payment_id, pas via l'id de session, donc sans risque.
    const FRESH_SESSION_MS = 2 * 60 * 1000;
    const sessionAgeMs = payment.updated_at
      ? Date.now() - new Date(payment.updated_at).getTime()
      : Number.POSITIVE_INFINITY;
    if (payment.checkout_url && payment.provider_payment_id &&
        /^https:\/\/(checkout|pay|link)\.saspay\.me\//i.test(payment.checkout_url) &&
        Number.isFinite(sessionAgeMs) && sessionAgeMs >= 0 && sessionAgeMs < FRESH_SESSION_MS) {
      return respond(req, {
        success: true, payment_id: payment.id, reference: payment.reference,
        provider: "saspay", status: "pending", validation_mode: "automatic_saspay_webhook",
        checkout_url: payment.checkout_url, amount: expectedAmount, currency: "XOF", plan_id: planId,
      });
    }

    const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
    const { data: profile } = await admin.from("profiles").select("name").eq("id", user.id).maybeSingle();
    const reference = payment.reference || payment.transaction_reference || `KORA-${crypto.randomUUID()}`;
    // Retour vers l'origine qui a lancé le paiement (site, préversion, app), si elle est autorisée.
    const returnOrigin = origin && isAllowedOrigin(origin) && origin.startsWith("https://") && origin !== "https://localhost" && origin !== "https://app.koratalent.online"
      ? origin
      : "https://www.koratalent.online";
    const returnUrl = `${returnOrigin}/manager/subscription?payment=return`;
    const metadata = {
      kora_payment_id: payment.id,
      kora_reference: reference,
      user_id: user.id,
      plan_id: planId,
      billing_cycle: "monthly",
      source: "kora_subscription",
    };

    const response = await fetch(`${apiBase}/checkout-sessions/`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: expectedAmount.toFixed(2),
        currency: "XOF",
        description: `KORA ${planId} - abonnement mensuel`,
        customer_email: user.email || undefined,
        customer_name: profile?.name || user.email || "Client KORA",
        return_url: returnUrl,
        metadata,
      }),
      signal: AbortSignal.timeout(20000),
    });
    const providerBody = await response.json().catch(() => ({}));
    const checkout = providerBody?.data;
    if (!response.ok || providerBody?.success === false || !checkout?.id || !checkout?.checkout_url) {
      console.error("SasPay checkout creation rejected", { status: response.status, code: providerBody?.error?.code || null });
      return respond(req, { error: "SasPay n'a pas pu créer la session de paiement. Aucun abonnement n'a été activé." }, 502);
    }

    const { error: updateError } = await admin.from("payments").update({
      provider: "saspay",
      provider_payment_id: String(checkout.id),
      transaction_reference: reference,
      checkout_url: String(checkout.checkout_url),
      metadata: {
        source: "kora_subscription",
        provider: "saspay",
        validation_mode: "automatic_saspay_webhook",
        plan_id: planId,
        amount: expectedAmount,
        currency: "XOF",
        billing_cycle: "monthly",
        kora_payment_id: payment.id,
        kora_reference: reference,
        saspay_checkout_session_id: String(checkout.id),
        saspay_status: String(checkout.status || "PENDING"),
      },
      updated_at: new Date().toISOString(),
    }).eq("id", payment.id).eq("user_id", user.id);
    if (updateError) throw updateError;

    return respond(req, {
      success: true, payment_id: payment.id, reference, provider: "saspay",
      status: "pending", validation_mode: "automatic_saspay_webhook",
      checkout_url: String(checkout.checkout_url), amount: expectedAmount,
      currency: "XOF", plan_id: planId, billing_cycle: "monthly",
    });
  } catch (error) {
    console.error("create-payment failed", error instanceof Error ? error.message : "unknown error");
    return respond(req, { error: "Une erreur interne est survenue. Réessaie plus tard ou contacte le support KORA.", code: "PAYMENT_CREATION_FAILED" }, 500);
  }
});