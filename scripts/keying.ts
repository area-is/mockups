/**
 * Chroma-key analysis of a template source photo: finds the key-coloured
 * surface, separates it from the rest of the scene, and locates its corners.
 *
 * Pure functions over pixel arrays, like the compositor.
 */
import type { Pixels, Point, Quad } from "../app/lib/compositor/index.ts";
import type { KeyColor } from "../templates/templates.config.ts";

export interface KeyResult {
  /** The scene with the key colour subtracted from the surface. */
  scene: Pixels;
  /** Content strength per pixel (red channel), cropped to `matteX/Y`. */
  matte: Pixels;
  matteX: number;
  matteY: number;
  /** Surface corners, clockwise from the corner nearest the photo's top-left. */
  quad: Quad;
  /** The key colour as the model actually painted it. */
  keyColor: [number, number, number];
  /** Share of the image the surface covers, 0–1. */
  coverage: number;
}

/** How much of the key colour's hue a pixel carries, in 8-bit levels. */
const KEYNESS: Record<KeyColor, (r: number, g: number, b: number) => number> = {
  green: (r, g, b) => g - Math.max(r, b),
  magenta: (r, g, b) => Math.min(r, b) - g,
};

/** Largest 4-connected region of `mask`, as a new mask. */
function largestComponent(mask: Uint8Array, width: number, height: number): { mask: Uint8Array; size: number } {
  const labels = new Int32Array(width * height);
  const stack = new Int32Array(width * height);
  let best = 0;
  let bestSize = 0;
  let label = 0;
  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || labels[start]) continue;
    label++;
    let size = 0;
    let top = 0;
    stack[top++] = start;
    labels[start] = label;
    while (top > 0) {
      const i = stack[--top];
      size++;
      const x = i % width;
      if (x > 0 && mask[i - 1] && !labels[i - 1]) (labels[i - 1] = label), (stack[top++] = i - 1);
      if (x < width - 1 && mask[i + 1] && !labels[i + 1]) (labels[i + 1] = label), (stack[top++] = i + 1);
      if (i >= width && mask[i - width] && !labels[i - width]) (labels[i - width] = label), (stack[top++] = i - width);
      if (i < mask.length - width && mask[i + width] && !labels[i + width])
        (labels[i + width] = label), (stack[top++] = i + width);
    }
    if (size > bestSize) (bestSize = size), (best = label);
  }
  const out = new Uint8Array(mask.length);
  if (best) for (let i = 0; i < out.length; i++) out[i] = labels[i] === best ? 1 : 0;
  return { mask: out, size: bestSize };
}

/** Grows a mask by `radius` pixels in every direction (square kernel). */
function dilate(mask: Uint8Array, width: number, height: number, radius: number): Uint8Array {
  const horizontal = new Uint8Array(mask.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!mask[y * width + x]) continue;
      const from = Math.max(0, x - radius);
      const to = Math.min(width - 1, x + radius);
      horizontal.fill(1, y * width + from, y * width + to + 1);
    }
  }
  const out = new Uint8Array(mask.length);
  for (let x = 0; x < width; x++) {
    for (let y = 0; y < height; y++) {
      if (!horizontal[y * width + x]) continue;
      const from = Math.max(0, y - radius);
      const to = Math.min(height - 1, y + radius);
      for (let yy = from; yy <= to; yy++) out[yy * width + x] = 1;
    }
  }
  return out;
}

const cross = (o: Point, a: Point, b: Point) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

/** Convex hull (Andrew's monotone chain). */
function convexHull(points: Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  const build = (input: Point[]) => {
    const chain: Point[] = [];
    for (const p of input) {
      while (chain.length >= 2 && cross(chain[chain.length - 2], chain[chain.length - 1], p) <= 0) chain.pop();
      chain.push(p);
    }
    chain.pop();
    return chain;
  };
  return [...build(sorted), ...build(sorted.reverse())];
}

/** Intersection of line a1→a2 with line b1→b2, or null when parallel. */
function intersect(a1: Point, a2: Point, b1: Point, b2: Point): Point | null {
  const dax = a2.x - a1.x;
  const day = a2.y - a1.y;
  const dbx = b2.x - b1.x;
  const dby = b2.y - b1.y;
  const denominator = dax * dby - day * dbx;
  if (Math.abs(denominator) < 1e-9) return null;
  const t = ((b1.x - a1.x) * dby - (b1.y - a1.y) * dbx) / denominator;
  return { x: a1.x + t * dax, y: a1.y + t * day };
}

/**
 * Shrinks a convex polygon to the four-sided polygon that encloses it, by
 * repeatedly removing the edge whose neighbours can be extended to meet at
 * the smallest cost in added area. Short edges, such as the arc of a rounded
 * screen corner, go first, leaving the surface's four straight sides.
 */
function enclosingQuad(hull: Point[]): Point[] {
  const poly = [...hull];
  while (poly.length > 4) {
    const n = poly.length;
    let bestIndex = -1;
    let bestArea = Infinity;
    let bestPoint: Point | null = null;
    for (let i = 0; i < n; i++) {
      const before = poly[(i + n - 1) % n];
      const a = poly[i];
      const b = poly[(i + 1) % n];
      const after = poly[(i + 2) % n];
      const p = intersect(before, a, after, b);
      if (!p) continue;
      // The neighbouring edges must meet beyond this edge, not behind it.
      const beyondA = (p.x - a.x) * (a.x - before.x) + (p.y - a.y) * (a.y - before.y);
      const beyondB = (p.x - b.x) * (b.x - after.x) + (p.y - b.y) * (b.y - after.y);
      if (beyondA < 0 || beyondB < 0) continue;
      const area = Math.abs(cross(a, p, b)) / 2;
      if (area < bestArea) (bestArea = area), (bestIndex = i), (bestPoint = p);
    }
    if (bestIndex < 0 || !bestPoint) throw new Error("Could not reduce the surface outline to four sides.");
    poly[bestIndex] = bestPoint;
    poly.splice((bestIndex + 1) % n, 1);
  }
  return poly;
}

/** Moves every edge of a clockwise polygon outward by `distance`. */
function grow(poly: Point[], distance: number): Point[] {
  const n = poly.length;
  const lines = poly.map((a, i) => {
    const b = poly[(i + 1) % n];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    // Outward normal of a clockwise edge in y-down image coordinates.
    const nx = ((b.y - a.y) / length) * distance;
    const ny = (-(b.x - a.x) / length) * distance;
    return [
      { x: a.x + nx, y: a.y + ny },
      { x: b.x + nx, y: b.y + ny },
    ] as const;
  });
  return poly.map((p, i) => {
    const previous = lines[(i + n - 1) % n];
    return intersect(previous[0], previous[1], lines[i][0], lines[i][1]) ?? p;
  });
}

function quantile(sorted: Float32Array, q: number): number {
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.round(q * (sorted.length - 1))))];
}

export function keyOut(source: Pixels, key: KeyColor, rotate = 0): KeyResult {
  const { width, height, data } = source;
  const count = width * height;
  const keynessOf = KEYNESS[key];

  const keyness = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    // Transparent pixels have no meaningful colour.
    if (data[i * 4 + 3] < 16) continue;
    keyness[i] = keynessOf(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]);
  }

  // 1. Find the surface: the largest connected patch of strongly keyed pixels.
  const strong = keyness.filter((k) => k > 60).sort();
  if (strong.length < count * 0.01) throw new Error("No key-coloured surface found.");
  const seedThreshold = quantile(strong, 0.5) * 0.5;
  const seed = new Uint8Array(count);
  for (let i = 0; i < count; i++) seed[i] = keyness[i] > seedThreshold ? 1 : 0;
  const core = largestComponent(seed, width, height);

  // 2. Measure the key colour as painted. Using a fairly dark sample of the
  //    surface as the reference means most of it reaches full strength and
  //    only genuine shading dims the content.
  const coreKeyness = new Float32Array(core.size);
  for (let i = 0, n = 0; i < count; i++) if (core.mask[i]) coreKeyness[n++] = keyness[i];
  coreKeyness.sort();
  const low = quantile(coreKeyness, 0.15);
  const high = quantile(coreKeyness, 0.35);
  const sum = [0, 0, 0];
  let samples = 0;
  for (let i = 0; i < count; i++) {
    if (!core.mask[i] || keyness[i] < low || keyness[i] > high) continue;
    sum[0] += data[i * 4];
    sum[1] += data[i * 4 + 1];
    sum[2] += data[i * 4 + 2];
    samples++;
  }
  const keyColor: [number, number, number] = [sum[0] / samples, sum[1] / samples, sum[2] / samples];
  const reference = keynessOf(...keyColor);

  // 3. Split every pixel on or near the surface into "key colour × strength"
  //    plus a remainder. The strength becomes the matte; the remainder (bezel
  //    edges, reflections) stays in the scene and is added back on top.
  const margin = Math.max(2, Math.round(Math.max(width, height) / 256));
  const region = dilate(core.mask, width, height, margin);
  const scene: Pixels = { width, height, data: new Uint8ClampedArray(data) };
  const strength = new Float32Array(count);
  let minX = width, minY = height, maxX = -1, maxY = -1;
  for (let i = 0; i < count; i++) {
    if (!region[i] || keyness[i] <= 0) continue;
    const s = keyness[i] / reference;
    strength[i] = Math.min(1, s);
    scene.data[i * 4] = data[i * 4] - s * keyColor[0];
    scene.data[i * 4 + 1] = data[i * 4 + 1] - s * keyColor[1];
    scene.data[i * 4 + 2] = data[i * 4 + 2] - s * keyColor[2];
    const x = i % width;
    const y = (i - x) / width;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }

  const matte: Pixels = {
    width: maxX - minX + 1,
    height: maxY - minY + 1,
    data: new Uint8ClampedArray((maxX - minX + 1) * (maxY - minY + 1) * 4),
  };
  for (let y = 0; y < matte.height; y++) {
    for (let x = 0; x < matte.width; x++) {
      const value = Math.round(strength[(y + minY) * width + x + minX] * 255);
      const o = (y * matte.width + x) * 4;
      matte.data[o] = matte.data[o + 1] = matte.data[o + 2] = value;
      matte.data[o + 3] = 255;
    }
  }

  // 4. Corners: the four straight sides of the surface's outline, extended to
  //    where they meet. That recovers the true corners of rounded screens.
  const outline: Point[] = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (!core.mask[i]) continue;
      const edge =
        x === 0 || y === 0 || x === width - 1 || y === height - 1 ||
        !core.mask[i - 1] || !core.mask[i + 1] || !core.mask[i - width] || !core.mask[i + width];
      if (edge) outline.push({ x: x + 0.5, y: y + 0.5 });
    }
  }
  let corners = enclosingQuad(convexHull(outline));
  // Clockwise in image coordinates (y down) means a positive shoelace sum.
  const area = corners.reduce((a, p, i) => a + cross({ x: 0, y: 0 }, p, corners[(i + 1) % 4]), 0);
  if (area < 0) corners.reverse();
  // Pixel centres sit half a pixel inside the surface's true edge.
  corners = grow(corners, 0.5);

  // Start from the corner that is top-left as the photo is viewed.
  const box = {
    minX: Math.min(...corners.map((p) => p.x)),
    maxX: Math.max(...corners.map((p) => p.x)),
    minY: Math.min(...corners.map((p) => p.y)),
    maxY: Math.max(...corners.map((p) => p.y)),
  };
  const targets = [
    { x: box.minX, y: box.minY },
    { x: box.maxX, y: box.minY },
    { x: box.maxX, y: box.maxY },
    { x: box.minX, y: box.maxY },
  ];
  let start = 0;
  let bestDistance = Infinity;
  for (let shift = 0; shift < 4; shift++) {
    const d = targets.reduce((total, t, i) => {
      const p = corners[(i + shift) % 4];
      return total + Math.hypot(p.x - t.x, p.y - t.y);
    }, 0);
    if (d < bestDistance) (bestDistance = d), (start = shift);
  }
  // `rotate` turns the content clockwise, so its top-left moves one corner on.
  start = (start + (rotate % 4)) % 4;
  const round = (p: Point) => ({ x: Math.round(p.x * 100) / 100, y: Math.round(p.y * 100) / 100 });
  const quad: Quad = [
    round(corners[start]),
    round(corners[(start + 1) % 4]),
    round(corners[(start + 2) % 4]),
    round(corners[(start + 3) % 4]),
  ];

  return { scene, matte, matteX: minX, matteY: minY, quad, keyColor, coverage: core.size / count };
}
