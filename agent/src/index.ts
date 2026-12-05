import { serve } from "@hono/node-server";
import { env, FACILITATOR_URL, HASHSCAN, NETWORK } from "./config.js";
import { checkpoint, payInference, tick } from "./economics.js";
import { record } from "./ledger.js";
import { app } from "./server.js";

await tick();
record({ kind: "event", event: "boot", detail: `Reelay online on ${NETWORK}, facilitator ${FACILITATOR_URL}` });

setInterval(tick, 60_000);
setInterval(() => void payInference(), 60_000);
setInterval(checkpoint, 15 * 60_000);

serve({ fetch: app.fetch, port: env.PORT }, (info) => {
  console.log(`Reelay agent listening on http://localhost:${info.port}`);
  console.log(`  account  ${HASHSCAN}/account/${env.AGENT_ACCOUNT_ID}`);
  if (env.LEDGER_TOPIC_ID) console.log(`  ledger   ${HASHSCAN}/topic/${env.LEDGER_TOPIC_ID}`);
  else console.log("  ledger   (no LEDGER_TOPIC_ID yet: run `npm run setup`)");
});

const shutdown = async () => {
  await payInference(true);
  checkpoint();
  setTimeout(() => process.exit(0), 4000); // let the HCS outbox flush
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
