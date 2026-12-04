/**
 * Generates the chroma-key source photo for each template definition with the
 * OpenAI Image API and stores it in `templates/source/`.
 *
 *   npm run templates:generate                    # only templates with no source yet
 *   npm run templates:generate -- --only a,b      # just these slugs
 *   npm run templates:generate -- --force         # regenerate existing sources
 *   npm run templates:generate -- --quality high --model gpt-image-2.6-flare
 *
 * Needs OPENAI_API_KEY. Run `npm run templates:build` afterwards.
 */
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import sharp from "sharp";

import { buildPrompt, templates, type TemplateDefinition } from "../templates/templates.config.ts";

const SOURCE_DIR = new URL("../templates/source/", import.meta.url);
/** USD per million image output tokens, for the cost estimate in the log. */
const OUTPUT_PRICE_PER_MILLION = 30;
const CONCURRENCY = 3;

const { values: args } = parseArgs({
  options: {
    only: { type: "string" },
    force: { type: "boolean", default: false },
    model: { type: "string", default: "gpt-image-2.6-sunburst" },
    quality: { type: "string", default: "low" },
  },
});

interface ImageResponse {
  data?: { b64_json?: string }[];
  usage?: { input_tokens?: number; output_tokens?: number; total_tokens?: number };
  error?: { message?: string; code?: string };
}

async function generate(def: TemplateDefinition): Promise<number> {
  const prompt = buildPrompt(def);
  const started = Date.now();
  const response = await fetch("https://api.openai.com/v1/images/generations", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: args.model,
      prompt,
      size: def.size,
      quality: args.quality,
      // Lossless output: lossy compression smears the key colour at edges.
      output_format: "png",
      background: def.transparent ? "transparent" : "opaque",
      n: 1,
    }),
  });
  const body = (await response.json()) as ImageResponse;
  const b64 = body.data?.[0]?.b64_json;
  if (!response.ok || !b64) {
    throw new Error(`${def.slug}: ${response.status} ${body.error?.message ?? "no image returned"}`);
  }

  // Keep the source lossless but smaller than the PNG the API returns.
  const image = sharp(Buffer.from(b64, "base64"));
  const { width, height } = await image.metadata();
  await image.webp({ lossless: true, effort: 6 }).toFile(new URL(`${def.slug}.webp`, SOURCE_DIR).pathname);
  await writeFile(
    new URL(`${def.slug}.json`, SOURCE_DIR),
    JSON.stringify(
      {
        slug: def.slug,
        model: args.model,
        quality: args.quality,
        size: `${width}x${height}`,
        key: def.key,
        background: def.transparent ? "transparent" : "opaque",
        generatedAt: new Date().toISOString(),
        usage: body.usage ?? null,
        prompt,
      },
      null,
      2,
    ) + "\n",
  );

  const outputTokens = body.usage?.output_tokens ?? 0;
  const cost = (outputTokens / 1_000_000) * OUTPUT_PRICE_PER_MILLION;
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  console.log(`✓ ${def.slug}  ${width}x${height}  ${seconds}s  ${outputTokens} output tokens  ~$${cost.toFixed(4)}`);
  return cost;
}

if (!process.env.OPENAI_API_KEY) {
  console.error("OPENAI_API_KEY is not set.");
  process.exit(1);
}

const only = args.only?.split(",").map((s) => s.trim());
const unknown = only?.filter((slug) => !templates.some((t) => t.slug === slug)) ?? [];
if (unknown.length) {
  console.error(`Unknown template slug(s): ${unknown.join(", ")}`);
  process.exit(1);
}

const queue = templates.filter((def) => {
  if (only && !only.includes(def.slug)) return false;
  if (args.force || only) return true;
  return !existsSync(new URL(`${def.slug}.webp`, SOURCE_DIR));
});

if (queue.length === 0) {
  console.log("Every template already has a source image. Use --force or --only to regenerate.");
  process.exit(0);
}

await mkdir(SOURCE_DIR, { recursive: true });
console.log(`Generating ${queue.length} template(s) with ${args.model}, quality ${args.quality}…`);

let total = 0;
const failures: string[] = [];
const pending = [...queue];
await Promise.all(
  Array.from({ length: Math.min(CONCURRENCY, pending.length) }, async () => {
    for (let def = pending.shift(); def; def = pending.shift()) {
      try {
        const cost = await generate(def);
        total += cost;
      } catch (error) {
        failures.push(error instanceof Error ? error.message : String(error));
      }
    }
  }),
);

console.log(`Estimated image output cost: ~$${total.toFixed(4)}`);
if (failures.length) {
  console.error(`Failed:\n  ${failures.join("\n  ")}`);
  process.exit(1);
}
