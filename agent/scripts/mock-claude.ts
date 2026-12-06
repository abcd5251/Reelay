/**
 * Mock Claude API for demos without an Anthropic key.
 *
 *   npm run mock:claude                 # listens on :8788
 *   ANTHROPIC_BASE_URL=http://localhost:8788 ANTHROPIC_API_KEY=mock npm run dev
 *
 * Returns canned, schema-valid outputs for each product with realistic token
 * usage, so the agent prices, books and pays for "inference" exactly as it
 * would with the real API. Everything on Hedera stays real.
 */
import { serve } from "@hono/node-server";
import { Hono } from "hono";

const PORT = Number(process.env.MOCK_CLAUDE_PORT ?? 8788);

const OUTPUTS = {
  hooks: {
    usage: { input_tokens: 430, output_tokens: 690 },
    output: {
      hooks: [
        { line: "Your commute just got a sunrise.", visual: "E-bike glides out of a dark garage into golden light", angle: "contrast" },
        { line: "This bike charges while you park.", visual: "Macro on solar panel catching sun, battery meter ticking up", angle: "curiosity" },
        { line: "Zero gas. Zero sweat. Zero excuses.", visual: "Rider passes a gas station sign, unbothered", angle: "pain" },
        { line: "10,000 riders swapped their car keys.", visual: "Wall of hanging car keys, one hand adds another", angle: "proof" },
        { line: "Neon city. Silent engine.", visual: "Night street, bike lights streak through rain", angle: "aesthetic" },
      ],
    },
  },
  script: {
    usage: { input_tokens: 520, output_tokens: 1580 },
    output: {
      title: "Charge the Night",
      durationSec: 15,
      scenes: [
        { start: 0, end: 3, visual: "Rain-soaked neon street, bike headlight cuts through", voiceover: "The city never sleeps.", onScreenText: "VOLTA" },
        { start: 3, end: 8, visual: "Solar panel macro, battery fills", voiceover: "Neither does your ride.", onScreenText: "Charges in the sun" },
        { start: 8, end: 12, visual: "Couple rides past skyline, laughing", voiceover: "Go further. Spend nothing.", onScreenText: "80 km per charge" },
        { start: 12, end: 15, visual: "Logo lockup over city lights", voiceover: "Volta. Ride the light.", onScreenText: "Pre-order today" },
      ],
      cta: "Pre-order today",
      musicDirection: "Synthwave, 100 BPM, builds to a bright final chord",
    },
  },
  storyboard: {
    usage: { input_tokens: 560, output_tokens: 2950 },
    output: {
      title: "Ride the Light",
      aspectRatio: "9:16",
      style: "Cinematic neon noir, anamorphic flares, teal and amber",
      shots: [1, 2, 3, 4].map((n) => ({
        n,
        durationSec: n === 4 ? 2 : 3,
        shotType: ["wide establishing", "macro", "tracking", "hero close-up"][n - 1],
        camera: ["24mm slow push-in", "100mm macro rack focus", "gimbal tracking at bike height", "50mm locked off"][n - 1],
        lighting: "Wet asphalt reflecting magenta and cyan signs",
        action: ["City at night in rain", "Solar cell sparkles as sun breaks", "Rider weaves through traffic", "Rider smiles, logo appears"][n - 1],
        videoPrompt: `Shot ${n}: cinematic 9:16 neon city at night, solar e-bike, rain reflections, anamorphic flare, 24fps`,
        negativePrompt: "text artifacts, extra limbs, blurry faces",
        transition: n === 4 ? "fade to logo" : "match cut",
      })),
      soundDesign: "Rain ambience, soft electric whir, synth swell on the final shot",
    },
  },
};

const app = new Hono();
app.post("/v1/messages", async (c) => {
  const raw = await c.req.text();
  const product = raw.includes('"shots"') ? "storyboard" : raw.includes('"scenes"') ? "script" : "hooks";
  const o = OUTPUTS[product];
  const model = (JSON.parse(raw) as { model: string }).model;
  await new Promise((r) => setTimeout(r, 1200)); // feel like a model call
  console.log(`[mock-claude] ${product} on ${model}`);
  return c.json({
    id: `msg_mock_${Date.now()}`,
    type: "message",
    role: "assistant",
    model,
    content: [{ type: "text", text: JSON.stringify(o.output) }],
    stop_reason: "end_turn",
    stop_sequence: null,
    usage: { ...o.usage, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
  });
});
app.get("/v1/models/:id", (c) => c.json({ id: c.req.param("id"), type: "model", display_name: "mock" }));

serve({ fetch: app.fetch, port: PORT }, () => console.log(`mock Claude on http://localhost:${PORT}`));
