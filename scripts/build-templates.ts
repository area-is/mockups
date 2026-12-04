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
import sharp, { type Sharp } from "sharp";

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

/**
 * Cleans up the alpha channel of a generated cutout, in place. The image model
 * paints "opaque" as roughly 253 of 255 and leaves specks of alpha 1 in the
 * background; stretch both to true opaque and true transparent.
 */
function normalizeAlpha(image: Pixels): void {
  const histogram = new Uint32Array(256);
  for (let i = 3; i < image.data.length; i += 4) histogram[image.data[i]]++;
  let solid = 0;
  for (let a = 128; a < 256; a++) solid += histogram[a];
  // The level that all but the faintest 2% of solid pixels reach.
  let high = 255;
  for (let a = 128, seen = 0; a < 256; a++) {
    seen += histogram[a];
    if (seen >= solid * 0.02) {
      high = a;
      break;
    }
  }
  const low = 2;
  for (let i = 3; i < image.data.length; i += 4) {
    const a = image.data[i];
    image.data[i] = a <= low ? 0 : a >= high ? 255 : Math.round(((a - low) / (high - low)) * 255);
  }
}

/** Bounding box of the pixels that are not fully transparent, with a margin. */
function subjectBounds(image: Pixels, margin: number) {
  let minX = image.width, minY = image.height, maxX = -1, maxY = -1;
  for (let y = 0; y < image.height; y++) {
    for (let x = 0; x < image.width; x++) {
      if (image.data[(y * image.width + x) * 4 + 3] <= 8) continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  if (maxX < 0) throw new Error("The image is fully transparent.");
  const left = Math.max(0, minX - margin);
  const top = Math.max(0, minY - margin);
  return {
    left,
    top,
    width: Math.min(image.width, maxX + 1 + margin) - left,
    height: Math.min(image.height, maxY + 1 + margin) - top,
  };
}

function crop(image: Pixels, box: { left: number; top: number; width: number; height: number }): Pixels {
  const data = new Uint8ClampedArray(box.width * box.height * 4);
  for (let y = 0; y < box.height; y++) {
    const start = ((y + box.top) * image.width + box.left) * 4;
    data.set(image.data.subarray(start, start + box.width * 4), y * box.width * 4);
  }
  return { width: box.width, height: box.height, data };
}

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
  const transparent = def.transparent ?? false;
  if (transparent) normalizeAlpha(source);
  let keyed = keyOut(source, def.key, def.rotate);
  // Estimated before any cropping: the estimate assumes the lens points at the image centre.
  const aspect = def.aspect ?? estimateAspect(keyed.quad, source.width, source.height);
  const sourceQuad = keyed.quad;

  if (transparent) {
    // Trim a cutout to its subject, so exports carry no wasted margin.
    const box = subjectBounds(keyed.scene, Math.round(Math.max(source.width, source.height) * 0.02));
    keyed = {
      ...keyed,
      scene: crop(keyed.scene, box),
      matteX: keyed.matteX - box.left,
      matteY: keyed.matteY - box.top,
      quad: keyed.quad.map((p) => ({ x: p.x - box.left, y: p.y - box.top })) as unknown as typeof keyed.quad,
    };
  }
  const { scene } = keyed;
  /** Flatten an opaque template; keep the alpha channel of a cutout. */
  const finish = (image: Sharp) => (transparent ? image : image.removeAlpha());

  const outDir = join(PUBLIC_DIR, def.slug);
  await rm(outDir, { recursive: true, force: true });
  await mkdir(outDir, { recursive: true });

  await finish(fromPixels(scene)).webp({ quality: 92, alphaQuality: 100, effort: 6 }).toFile(join(outDir, "scene.webp"));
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
  // A cutout's thumbnail is trimmed tight, so its subject lines up with the gallery grid.
  const thumbSource = transparent ? crop(finished, subjectBounds(finished, 0)) : finished;
  const thumb = await finish(fromPixels(thumbSource))
    .resize({ width: THUMB_SIZE, height: THUMB_SIZE, fit: "inside" })
    .webp({ quality: 84, alphaQuality: 100 })
    .toFile(join(outDir, "thumb.webp"));

  if (args.debug) {
    await mkdir(args.debug, { recursive: true });
    const points = sourceQuad.map((p) => `${p.x},${p.y}`).join(" ");
    const overlay = `<svg xmlns="http://www.w3.org/2000/svg" width="${source.width}" height="${source.height}">
      <polygon points="${points}" fill="none" stroke="#ff0033" stroke-width="2"/>
      ${sourceQuad.map((p, i) => `<circle cx="${p.x}" cy="${p.y}" r="7" fill="${["#ff0033", "#ffd400", "#00b7ff", "#ffffff"][i]}" stroke="#000"/>`).join("")}
    </svg>`;
    await fromPixels(source).flatten({ background: "#808080" }).composite([{ input: Buffer.from(overlay) }]).jpeg({ quality: 90 }).toFile(join(args.debug, `${def.slug}-corners.jpg`));
    // Flattened onto mid-grey, so transparent areas are easy to tell apart.
    const flat = { background: "#808080" };
    await fromPixels(finished).flatten(flat).jpeg({ quality: 92 }).toFile(join(args.debug, `${def.slug}-result.jpg`));
    await fromPixels(scene).flatten(flat).jpeg({ quality: 92 }).toFile(join(args.debug, `${def.slug}-scene.jpg`));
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
    width: scene.width,
    height: scene.height,
    transparent,
    scene: url("scene.webp"),
    matte: { src: url("matte.png"), x: keyed.matteX, y: keyed.matteY, width: keyed.matte.width, height: keyed.matte.height },
    quad: keyed.quad.map((p) => [p.x, p.y]) as TemplateRecord["quad"],
    aspect: Math.round(aspect * 10000) / 10000,
    surface: { width: Math.round(size.width), height: Math.round(size.height) },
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
