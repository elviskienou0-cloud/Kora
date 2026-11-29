// KORA — ancien webhook CinetPay désactivé.
// Le flux actif utilise saspay-webhook et active les abonnements uniquement
// après confirmation SUCCESS d'un événement SasPay signé.
// Ce tombstone répond HTTP 410 pour empêcher toute réactivation de l'ancien flux.

function jsonResponse(body: Record<string, unknown>, status = 410) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  })
}

Deno.serve(async (req) => {
  if (req.method === "GET") {
    return jsonResponse({
      ok: false,
      service: "KORA payment webhook",
      provider: "saspay",
      status: "disabled_legacy_cinetpay_webhook",
    }, 410)
  }

  return jsonResponse({
    ok: false,
    error: "Cet ancien webhook CinetPay est désactivé. KORA utilise le webhook SasPay avec activation automatique après confirmation signée.",
  }, 410)
})
