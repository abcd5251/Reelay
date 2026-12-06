import { serve } from "@hono/node-server";
import { env, FACILITATOR_URL, HASHSCAN, NETWORK } from "./config.js";
import { accrueCompute, checkpoint, payInference, tick } from "./economics.js";
import { record, restoreFromHcs, rollupHcsFees } from "./ledger.js";
import { app } from "./server.js";

// A fresh host has no local ledger: rebuild it from the agent's own HCS topic.
const restored = await restoreFromHcs().catch((err) => {
  console.error("[ledger] restore from HCS failed:", (err as Error).message);
  return 0;
});
if (restored) console.log(`Restored ${restored} ledger entries from HCS topic ${env.LEDGER_TOPIC_ID}`);

await tick();
record({ kind: "event", event: "boot", detail: `Reelay online on ${NETWORK}, facilitator ${FACILITATOR_URL}` });

setInterval(tick, 60_000);
setInterval(() => void payInference(), 60_000);
setInterval(accrueCompute, 60 * 60_000);
setInterval(() => {
  rollupHcsFees();
  checkpoint();
}, 15 * 60_000);

serve({ fetch: app.fetch, port: env.PORT }, (info) => {
  console.log(`Reelay agent listening on http://localhost:${info.port}`);
  console.log(`  public   ${env.PUBLIC_URL}`);
  console.log(`  account  ${HASHSCAN}/account/${env.AGENT_ACCOUNT_ID}`);
  if (env.LEDGER_TOPIC_ID) console.log(`  ledger   ${HASHSCAN}/topic/${env.LEDGER_TOPIC_ID}`);
  else console.log("  ledger   (no LEDGER_TOPIC_ID yet: run `npm run setup`)");
  if (!env.OPERATOR_PAYEE_ACCOUNT_ID) console.log("  WARNING  OPERATOR_PAYEE_ACCOUNT_ID unset: costs accrue but are never paid on-chain");
});

const shutdown = async () => {
  accrueCompute();
  await payInference(true);
  rollupHcsFees();
  checkpoint();
  setTimeout(() => process.exit(0), 5000); // let the HCS outbox flush
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
