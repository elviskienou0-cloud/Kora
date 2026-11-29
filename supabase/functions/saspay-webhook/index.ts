import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { isTerminalSasPayWebhookStatus } from "../_shared/saspay-webhook-idempotency.js";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-webhook-signature, x-webhook-timestamp",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (value) => value.toString(16).padStart(2, "0")).join("");
}
function safeEqual(left: string, right: string): boolean {
  if (left.length !== right.length) return false;
  let diff = 0;
  for (let index = 0; index < left.length; index++) diff |= left.charCodeAt(index) ^ right.charCodeAt(index);
  return diff === 0;
}
async function sign(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return toHex(new Uint8Array(signature));
}
function asObject(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}
function asText(value: unknown): string {
  return typeof value === "string" || typeof value === "number" ? String(value).trim() : "";
}
function asAmount(value: unknown): number | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });
  if (req.method !== "POST") return Response.json({ error: "Method not allowed" }, { status: 405, headers: corsHeaders });

  const secret = Deno.env.get("SASPAY_WEBHOOK_SECRET");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ||
    Deno.env.get("SUPABASE_SECRET_KEY") ||
    (() => {
      const raw = Deno.env.get("SUPABASE_SECRET_KEYS");
      if (!raw) return null;
      try { return JSON.parse(raw)?.default || null; } catch { return null; }
    })();

  if (!secret || !supabaseUrl || !serviceKey) {
    return Response.json({ error: "Webhook receiver is not configured" }, { status: 503, headers: corsHeaders });
  }

  const timestamp = req.headers.get("X-Webhook-Timestamp") || "";
  const receivedSignature = (req.headers.get("X-Webhook-Signature") || "").trim().toLowerCase();
  const timestampSeconds = Number(timestamp);
  const nowSeconds = Math.floor(Date.now() / 1000);
  if (!timestamp || !receivedSignature || !Number.isInteger(timestampSeconds) ||
      Math.abs(nowSeconds - timestampSeconds) > 300) {
    return Response.json({ error: "Invalid or expired webhook signature metadata" }, { status: 401, headers: corsHeaders });
  }

  const rawBody = await req.text();
  const expectedSignature = await sign(secret, timestamp + "." + rawBody);
  if (!safeEqual(expectedSignature, receivedSignature)) {
    return Response.json({ error: "Invalid webhook signature" }, { status: 401, headers: corsHeaders });
  }

  let payload: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(rawBody);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Invalid payload");
    payload = parsed as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Invalid JSON payload" }, { status: 400, headers: corsHeaders });
  }

  const data = asObject(payload.data);
  const metadata = asObject(data.metadata);
  const eventId = asText(data.id) || asText(payload.id);
  const eventType = asText(payload.type) || asText(payload.event) || asText(data.type) || "payment_event";
  if (!eventId) return Response.json({ error: "Missing SasPay event/transaction id" }, { status: 400, headers: corsHeaders });

  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
  const { data: existing, error: readEventError } = await admin
    .from("saspay_webhook_events").select("id,processing_status").eq("id", eventId).maybeSingle();
  if (readEventError) {
    console.error("SasPay webhook event lookup failed");
    return Response.json({ error: "Unable to inspect webhook event" }, { status: 500, headers: corsHeaders });
  }

  const status = asText(data.status).toUpperCase();
  const successful = eventType.toLowerCase() === "transaction.success" ||
    eventType.toLowerCase() === "payment.success" ||
    status === "SUCCESS" || status === "PAID";

  // SasPay may reuse data.id for the same transaction across status changes.
  // Only an already activated payment is terminal. A PENDING/FAILED/unmatched
  // delivery must not block a later SUCCESS event for that transaction.
  if (isTerminalSasPayWebhookStatus(existing?.processing_status)) {
    return Response.json({ received: true, duplicate: true, event_id: eventId }, { status: 200, headers: corsHeaders });
  }

  if (!existing) {
    const { error: insertError } = await admin.from("saspay_webhook_events").insert({
      id: eventId,
      event_type: eventType,
      payload,
      processing_status: "received",
    });
    if (insertError && !String(insertError.code || "").includes("23505")) {
      console.error("SasPay webhook event persistence failed");
      return Response.json({ error: "Unable to persist webhook event" }, { status: 500, headers: corsHeaders });
    }
  } else if (successful) {
    const { error: refreshError } = await admin.from("saspay_webhook_events").update({
      event_type: eventType,
      payload,
      processing_status: "received",
      processing_error: null,
    }).eq("id", eventId).neq("processing_status", "auto_activated");
    if (refreshError) {
      console.error("SasPay webhook event refresh failed");
      return Response.json({ error: "Unable to refresh webhook event" }, { status: 500, headers: corsHeaders });
    }
  }

  if (!successful) {
    await admin.from("saspay_webhook_events").update({
      event_type: eventType,
      payload,
      processing_status: "ignored",
      processed_at: new Date().toISOString(),
    }).eq("id", eventId).neq("processing_status", "auto_activated");
    return Response.json({ received: true, ignored: true, event_id: eventId }, { status: 200, headers: corsHeaders });
  }

  const paymentId = asText(metadata.kora_payment_id);
  const koraReference = asText(metadata.kora_reference);
  if (!paymentId && !koraReference) {
    await admin.from("saspay_webhook_events").update({
      processing_status: "unmatched",
      processing_error: "KORA payment identifier absent from SasPay metadata",
      processed_at: new Date().toISOString(),
    }).eq("id", eventId);
    return Response.json({ received: true, matched: false, event_id: eventId }, { status: 200, headers: corsHeaders });
  }

  let paymentQuery = admin.from("payments")
    .select("id,user_id,amount,currency,status,provider,provider_payment_id,reference,metadata");
  paymentQuery = paymentId ? paymentQuery.eq("id", paymentId) : paymentQuery.eq("reference", koraReference);
  const { data: payment, error: paymentLookupError } = await paymentQuery
    .eq("provider", "saspay").maybeSingle();

  if (paymentLookupError || !payment) {
    await admin.from("saspay_webhook_events").update({
      processing_status: "unmatched",
      processing_error: "No matching KORA SasPay payment",
      processed_at: new Date().toISOString(),
    }).eq("id", eventId);
    return Response.json({ received: true, matched: false, event_id: eventId }, { status: 200, headers: corsHeaders });
  }

  const receivedAmount = asAmount(data.amount) ?? asAmount(metadata.amount);
  const receivedCurrency = asText(data.currency || metadata.currency).toUpperCase();
  if (receivedAmount === null || Math.round(receivedAmount * 100) !== Math.round(Number(payment.amount) * 100) ||
      receivedCurrency !== String(payment.currency).toUpperCase() || receivedCurrency !== "XOF") {
    await admin.from("saspay_webhook_events").update({
      processing_status: "unmatched",
      processing_error: "SasPay amount/currency does not match KORA payment",
      processed_at: new Date().toISOString(),
    }).eq("id", eventId);
    return Response.json({ received: true, matched: false, reason: "amount_or_currency_mismatch", event_id: eventId }, { status: 200, headers: corsHeaders });
  }

  const providerTransactionId = asText(data.transaction_id) || asText(data.id);
  const providerReference = asText(data.reference);
  const { data: activation, error: activationError } = await admin.rpc(
    "saspay_confirm_subscription_payment",
    {
      p_payment_id: payment.id,
      p_amount: Math.round(receivedAmount),
      p_currency: receivedCurrency,
      p_event_id: eventId,
      p_provider_transaction_id: providerTransactionId || null,
      p_provider_reference: providerReference || null,
    },
  );

  if (activationError || !activation?.success) {
    await admin.from("saspay_webhook_events").update({
      processing_status: "received",
      processing_error: activationError?.message || "Automatic subscription activation failed",
    }).eq("id", eventId);
    console.error("SasPay automatic subscription activation failed", activationError?.message || "unknown error");
    return Response.json({ error: "Unable to activate KORA subscription" }, { status: 500, headers: corsHeaders });
  }

  await admin.from("saspay_webhook_events").update({
    processing_status: "auto_activated",
    processed_at: new Date().toISOString(),
    processing_error: null,
  }).eq("id", eventId);

  return Response.json({
    received: true,
    matched: true,
    activated: !activation.already_paid,
    already_paid: Boolean(activation.already_paid),
    payment_id: payment.id,
    payment_status: "paid",
    subscription_status: "active",
    requires_admin_validation: false,
    event_id: eventId,
  }, { status: 200, headers: corsHeaders });
});