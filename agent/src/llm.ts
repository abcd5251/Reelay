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

export class DeliveryError extends Error {}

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

  let res;
  try {
    res = await anthropic.beta.messages.parse({
      model,
      max_tokens: p.maxTokens,
      ...(fallback ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
      output_config: { effort: p.effort, format: betaZodOutputFormat(p.schema) },
      system: [{ type: "text", text: p.system, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: userPrompt(brief, reference) }],
    });
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) throw new DeliveryError("model rate-limited");
    if (err instanceof Anthropic.APIError) throw new DeliveryError(`model error ${err.status}`);
    throw err;
  }

  if (res.stop_reason === "refusal") throw new DeliveryError("model declined this brief");
  if (res.stop_reason === "max_tokens") throw new DeliveryError("output truncated");
  if (!res.parsed_output) throw new DeliveryError("model output did not match the product schema");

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

  return {
    output: res.parsed_output,
    model: served,
    usage: { input: u.input_tokens, output: u.output_tokens, cacheRead, cacheWrite },
    costUsd,
  };
}
