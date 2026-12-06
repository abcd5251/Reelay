import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { PRODUCTS, userPrompt, type Brief, type ProductId } from "./products.js";

const anthropic = new Anthropic();

/** USD per million tokens. Cache writes are billed at 1.25x input. */
const PRICES: Record<string, { input: number; output: number; cacheRead: number }> = {
  "claude-opus-5-5": { input: 4, output: 20, cacheRead: 0.2 },
  "claude-sonnet-5-5": { input: 2, output: 10, cacheRead: 0.1 },
  "claude-haiku-5-5": { input: 0.1, output: 0.5, cacheRead: 0.01 },
};
/** Models that accept server-side refusal fallbacks. */
const FALLBACK_MODELS = new Set(["claude-opus-5-5", "claude-sonnet-5-5"]);

export function priceTable(model: string) {
  return PRICES[model] ?? PRICES["claude-opus-5-5"];
}

export function tokenCostUsd(model: string, input: number, output: number): number {
  const p = priceTable(model);
  return (input * p.input + output * p.output) / 1e6;
}

/**
 * The job could not be delivered. `costUsd` is what the attempt still cost
 * (tokens are billed even when the output is unusable), so the books stay honest.
 */
export class DeliveryError extends Error {
  constructor(
    message: string,
    readonly costUsd = 0,
    readonly model?: string,
  ) {
    super(message);
  }
}

export interface Delivery {
  output: unknown;
  model: string;
  usage: { input: number; output: number; cacheRead: number; cacheWrite: number };
  costUsd: number;
}

export async function generate(
  product: ProductId,
  brief: Brief,
  model: string,
  reference?: string | null,
): Promise<Delivery> {
  const p = PRODUCTS[product];
  const fallback = FALLBACK_MODELS.has(model);
  const format = betaZodOutputFormat(p.schema);

  let res;
  try {
    // create() rather than parse(): we validate ourselves so a bad output still reports its token cost.
    res = await anthropic.beta.messages.create({
      model,
      max_tokens: p.maxTokens,
      ...(fallback ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
      output_config: { effort: p.effort, format },
      system: [{ type: "text", text: p.system, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: userPrompt(brief, reference) }],
    });
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) throw new DeliveryError("model rate-limited");
    if (err instanceof Anthropic.APIError) throw new DeliveryError(`model error ${err.status}`);
    throw err;
  }

  const u = res.usage;
  const served = res.model;
  const price = priceTable(served);
  const cacheRead = u.cache_read_input_tokens ?? 0;
  const cacheWrite = u.cache_creation_input_tokens ?? 0;
  const costUsd =
    (u.input_tokens * price.input +
      cacheWrite * price.input * 1.25 +
      cacheRead * price.cacheRead +
      u.output_tokens * price.output) /
    1e6;

  if (res.stop_reason === "refusal") throw new DeliveryError("model declined this brief", costUsd, served);
  if (res.stop_reason === "max_tokens") throw new DeliveryError("output truncated", costUsd, served);
  const text = res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
  let output: unknown;
  try {
    output = format.parse(text);
  } catch {
    throw new DeliveryError("model output did not match the product schema", costUsd, served);
  }

  return {
    output,
    model: served,
    usage: { input: u.input_tokens, output: u.output_tokens, cacheRead, cacheWrite },
    costUsd,
  };
}
