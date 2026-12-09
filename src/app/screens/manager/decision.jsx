import { useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import { updateRequestStatus } from "@/lib/requestInvitations"
import { useTx } from "../../tx"
import { Sheet } from "../../ui"

/** Accepter / refuser une demande, avec confirmation dans une feuille du bas. */
export function useRequestDecision() {
  const { tx } = useTx()
  const queryClient = useQueryClient()
  const [pending, setPending] = useState(null)
  const [busy, setBusy] = useState(false)

  const confirm = async () => {
    if (!pending || busy) return
    setBusy(true)
    try {
      await updateRequestStatus(pending.id, pending.status)
      toast.success(pending.status === "accepted" ? tx("Demande acceptée", "Request accepted") : tx("Demande refusée", "Request declined"))
      ;[["requests"], ["app", "badges"], ["app", "request"], ["notifications"]].forEach((queryKey) => queryClient.invalidateQueries({ queryKey }))
      setPending(null)
    } catch (err) {
      toast.error(err?.message || tx("Action impossible", "Could not update"))
    } finally {
      setBusy(false)
    }
  }

  const sheet = (
    <Sheet open={Boolean(pending)} onClose={() => !busy && setPending(null)} title={pending?.status === "accepted" ? tx("Accepter cette demande ?", "Accept this request?") : tx("Refuser cette demande ?", "Decline this request?")}>
      <p className="ka-sub" style={{ marginBottom: 16 }}>
        {pending?.status === "accepted" ? tx("Le client sera prévenu et le projet passera en cours.", "The client will be notified and the project becomes active.") : tx("Le client sera prévenu. Cette action ne peut pas être annulée.", "The client will be notified. This can't be undone.")}
      </p>
      <div className="ka-actions">
        <button type="button" className="ka-btn ghost" onClick={() => setPending(null)} disabled={busy}>{tx("Annuler", "Cancel")}</button>
        <button type="button" className="ka-btn main" onClick={confirm} disabled={busy}>{busy ? "…" : pending?.status === "accepted" ? tx("Accepter", "Accept") : tx("Refuser", "Decline")}</button>
      </div>
    </Sheet>
  )

  return { ask: (id, status) => setPending({ id, status }), sheet, busy }
}

export const isPendingStatus = (s) => ["pending", "open"].includes(String(s || "").toLowerCase())
