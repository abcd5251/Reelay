/**
 * One-time setup: creates the HCS topic the agent publishes its ledger to.
 * Prints the LEDGER_TOPIC_ID to put in .env.
 */
import { env, HASHSCAN } from "../src/config.js";
import { client, createTopic, hbarBalance } from "../src/hedera.js";

const bal = await hbarBalance();
console.log(`Agent ${env.AGENT_ACCOUNT_ID} balance: ${bal} HBAR`);

if (env.LEDGER_TOPIC_ID) {
  console.log(`LEDGER_TOPIC_ID already set: ${HASHSCAN}/topic/${env.LEDGER_TOPIC_ID}`);
} else {
  const topic = await createTopic(`Reelay revenue & cost ledger · agent ${env.AGENT_ACCOUNT_ID}`);
  console.log(`\nCreated ledger topic ${topic}`);
  console.log(`  ${HASHSCAN}/topic/${topic}`);
  console.log(`\nAdd this line to agent/.env:\nLEDGER_TOPIC_ID=${topic}`);
}
client.close();
