import assert from "node:assert/strict";
import test from "node:test";
import { isTerminalSasPayWebhookStatus } from "../../supabase/functions/_shared/saspay-webhook-idempotency.js";

test("only an activated SasPay transaction is a terminal duplicate", () => {
  assert.equal(isTerminalSasPayWebhookStatus("auto_activated"), true);
  assert.equal(isTerminalSasPayWebhookStatus("received"), false);
  assert.equal(isTerminalSasPayWebhookStatus("ignored"), false);
  assert.equal(isTerminalSasPayWebhookStatus("unmatched"), false);
});
