// Shared by the Edge Function and Node regression tests.
export function isTerminalSasPayWebhookStatus(status) {
  return status === "auto_activated";
}
