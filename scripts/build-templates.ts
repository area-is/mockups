/**
 * Turns the chroma-key source photos in `templates/source/` into what the app
 * serves: a scene with the key colour removed, a matte, a placeholder design,
 * a gallery thumbnail, and the manifest that describes them.
 *
 *   npm run templates:build
 *   npm run templates:build -- --debug out/   # also write corner overlays for review
 */
import { existsSync } from "node:fs";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import sharp from "sharp";

import { composite, estimateAspect, quadSize, type Pixels } from "../app/lib/compositor/index.ts";
import type { TemplateManifest, TemplateRecord } from "../app/lib/templates.ts";
import { templates } from "../templates/templates.config.ts";
import { keyOut } from "./keying.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const SOURCE_DIR = join(root, "templates/source");
const PUBLIC_DIR = join(root, "public/templates");
const MANIFEST_PATH = join(root, "app/data/templates.json");
const THUMB_SIZE = 720;
const PLACEHOLDER_SIZE = 1200;

const { values: args } = parseArgs({ options: { debug: { type: "string" } } });

async function readPixels(input: string | Buffer): Promise<Pixels> {
  const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { width: info.width, height: info.height, data: new Uint8ClampedArray(data.buffer, data.byteOffset, data.length) };
}

const fromPixels = (pixels: Pixels) =>
  sharp(Buffer.from(pixels.data.buffer, pixels.data.byteOffset, pixels.data.byteLength), {
    raw: { width: pixels.width, height: pixels.height, channels: 4 },
  });

/** A wallpaper-style gradient, so templates look finished before a design is added. */
function placeholderSvg(width: number, height: number, seed: number): string {
  const palettes = [
    ["#4f46e5", "#db2777", "#f59e0b", "#0ea5e9"],
    ["#0f766e", "#2563eb", "#a855f7", "#f97316"],
    ["#be123c", "#7c3aed", "#0891b2", "#facc15"],
  ];
  const [a, b, c, d] = palettes[seed % palettes.length];
  const r = Math.max(width, height);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
  <defs>
    <linearGradient id="base" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>
    <radialGradient id="g1"><stop offset="0" stop-color="${c}" stop-opacity="0.95"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>
    <radialGradient id="g2"><stop offset="0" stop-color="${d}" stop-opacity="0.9"/><stop offset="1" stop-color="${d}" stop-opacity="0"/></radialGradient>
    <radialGradient id="g3"><stop offset="0" stop-color="#ffffff" stop-opacity="0.55"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#base)"/>
  <circle cx="${width * 0.82}" cy="${height * 0.2}" r="${r * 0.55}" fill="url(#g1)"/>
  <circle cx="${width * 0.12}" cy="${height * 0.85}" r="${r * 0.6}" fill="url(#g2)"/>
  <circle cx="${width * 0.3}" cy="${height * 0.12}" r="${r * 0.35}" fill="url(#g3)"/>
</svg>`;
}

async function build(def: (typeof templates)[number], index: number): Promise<TemplateRecord> {
  const sourcePath = join(SOURCE_DIR, `${def.slug}.webp`);
  if (!existsSync(sourcePath)) throw new Error(`${def.slug}: no source image. Run "npm run templates:generate" first.`);

  const source = await readPixels(sourcePath);
  const keyed = keyOut(source, def.key, def.rotate);
  const aspect = def.aspect ?? estimateAspect(keyed.quad, source.width, source.height);

  const outDir = join(PUBLIC_DIR, def.slug);
  await rm(outDir, { recursive: true, force: true });
  await mkdir(outDir, { recursive: true });

  await fromPixels(keyed.scene).removeAlpha().webp({ quality: 92, effort: 6 }).toFile(join(outDir, "scene.webp"));
  await fromPixels(keyed.matte)
    .extractChannel(0)
    .toColourspace("b-w")
    .png({ compressionLevel: 9 })
    .toFile(join(outDir, "matte.png"));

  const placeholderWidth = Math.round(aspect >= 1 ? PLACEHOLDER_SIZE : PLACEHOLDER_SIZE * aspect);
  const placeholderHeight = Math.round(aspect >= 1 ? PLACEHOLDER_SIZE / aspect : PLACEHOLDER_SIZE);
  const placeholder = sharp(Buffer.from(placeholderSvg(placeholderWidth, placeholderHeight, index)));
  await placeholder.clone().webp({ quality: 90 }).toFile(join(outDir, "placeholder.webp"));

  // The thumbnail is rendered by the same compositor the app uses.
  const finished = composite({ ...keyed, aspect, content: await readPixels(await placeholder.png().toBuffer()) });
  const thumb = await fromPixels(finished)
    .removeAlpha()
    .resize({ width: THUMB_SIZE, height: THUMB_SIZE, fit: "inside" })
    .webp({ quality: 84 })
    .toFile(join(outDir, "thumb.webp"));

  if (args.debug) {
    await mkdir(args.debug, { recursive: true });
    const points = keyed.quad.map((p) => `${p.x},${p.y}`).join(" ");
    const overlay = `<svg xmlns="http://www.w3.org/2000/svg" width="${source.width}" height="${source.height}">
      <polygon points="${points}" fill="none" stroke="#ff0033" stroke-width="2"/>
      ${keyed.quad.map((p, i) => `<circle cx="${p.x}" cy="${p.y}" r="7" fill="${["#ff0033", "#ffd400", "#00b7ff", "#ffffff"][i]}" stroke="#000"/>`).join("")}
    </svg>`;
    await sharp(sourcePath).composite([{ input: Buffer.from(overlay) }]).jpeg({ quality: 90 }).toFile(join(args.debug, `${def.slug}-corners.jpg`));
    await fromPixels(finished).removeAlpha().jpeg({ quality: 92 }).toFile(join(args.debug, `${def.slug}-result.jpg`));
    await fromPixels(keyed.scene).removeAlpha().jpeg({ quality: 92 }).toFile(join(args.debug, `${def.slug}-scene.jpg`));
  }

  const size = quadSize(keyed.quad);
  console.log(
    `✓ ${def.slug}  surface ${Math.round(size.width)}×${Math.round(size.height)}px (${(keyed.coverage * 100).toFixed(0)}% of image)` +
      `  aspect ${aspect.toFixed(3)}${def.aspect ? " (set)" : ""}  key rgb(${keyed.keyColor.map(Math.round).join(",")})`,
  );

  const url = (file: string) => `/templates/${def.slug}/${file}`;
  return {
    slug: def.slug,
    title: def.title,
    description: def.description,
    category: def.category,
    width: source.width,
    height: source.height,
    scene: url("scene.webp"),
    matte: { src: url("matte.png"), x: keyed.matteX, y: keyed.matteY, width: keyed.matte.width, height: keyed.matte.height },
    quad: keyed.quad.map((p) => [p.x, p.y]) as TemplateRecord["quad"],
    aspect: Math.round(aspect * 10000) / 10000,
    placeholder: url("placeholder.webp"),
    thumb: { src: url("thumb.webp"), width: thumb.width, height: thumb.height },
  };
}

const records: TemplateRecord[] = [];
for (const [index, def] of templates.entries()) records.push(await build(def, index));

const manifest: TemplateManifest = { version: 1, templates: records };
await mkdir(join(root, "app/data"), { recursive: true });
await writeFile(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + "\n");
console.log(`Wrote ${records.length} template(s) to app/data/templates.json`);
