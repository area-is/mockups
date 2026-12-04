import type { Point, Quad } from "./types.ts";

/** Row-major 3×3 matrix. */
export type Mat3 = [number, number, number, number, number, number, number, number, number];

type Vec3 = [number, number, number];

/**
 * Homography that maps the unit square onto `quad`: (0,0) → top-left,
 * (1,0) → top-right, (1,1) → bottom-right, (0,1) → bottom-left.
 */
export function unitSquareToQuad(quad: Quad): Mat3 {
  const [p0, p1, p2, p3] = quad;
  const dx1 = p1.x - p2.x;
  const dx2 = p3.x - p2.x;
  const sx = p0.x - p1.x + p2.x - p3.x;
  const dy1 = p1.y - p2.y;
  const dy2 = p3.y - p2.y;
  const sy = p0.y - p1.y + p2.y - p3.y;
  const det = dx1 * dy2 - dx2 * dy1;
  const g = (sx * dy2 - dx2 * sy) / det;
  const h = (dx1 * sy - sx * dy1) / det;
  return [
    p1.x - p0.x + g * p1.x,
    p3.x - p0.x + h * p3.x,
    p0.x,
    p1.y - p0.y + g * p1.y,
    p3.y - p0.y + h * p3.y,
    p0.y,
    g,
    h,
    1,
  ];
}

export function invert(m: Mat3): Mat3 {
  const [a, b, c, d, e, f, g, h, i] = m;
  const A = e * i - f * h;
  const B = f * g - d * i;
  const C = d * h - e * g;
  const det = a * A + b * B + c * C;
  return [
    A / det,
    (c * h - b * i) / det,
    (b * f - c * e) / det,
    B / det,
    (a * i - c * g) / det,
    (c * d - a * f) / det,
    C / det,
    (b * g - a * h) / det,
    (a * e - b * d) / det,
  ];
}

export function applyHomography(m: Mat3, x: number, y: number): Point {
  const w = m[6] * x + m[7] * y + m[8];
  return { x: (m[0] * x + m[1] * y + m[2]) / w, y: (m[3] * x + m[4] * y + m[5]) / w };
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** Approximate size of the surface in scene pixels: its longest horizontal and vertical edges. */
export function quadSize(quad: Quad): { width: number; height: number } {
  const [tl, tr, br, bl] = quad;
  return {
    width: Math.max(distance(tl, tr), distance(bl, br)),
    height: Math.max(distance(tl, bl), distance(tr, br)),
  };
}

export function scaleQuad(quad: Quad, scale: number): Quad {
  const s = (p: Point) => ({ x: p.x * scale, y: p.y * scale });
  return [s(quad[0]), s(quad[1]), s(quad[2]), s(quad[3])];
}

const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/**
 * Estimates the true aspect ratio (width / height) of a rectangle from its
 * perspective projection, assuming square pixels and a principal point at the
 * image centre (Zhang & He, "Whiteboard scanning and image enhancement").
 *
 * The focal length is recovered from the quad's two vanishing points. When
 * the view has too little perspective to do that reliably, a typical focal
 * length is assumed instead, so near-frontal views fall back to roughly the
 * ratio of the quad's side lengths.
 */
export function estimateAspect(quad: Quad, imageWidth: number, imageHeight: number): number {
  const cx = imageWidth / 2;
  const cy = imageHeight / 2;
  const [tl, tr, br, bl] = quad;
  const m1: Vec3 = [tl.x - cx, tl.y - cy, 1];
  const m2: Vec3 = [tr.x - cx, tr.y - cy, 1];
  const m3: Vec3 = [bl.x - cx, bl.y - cy, 1];
  const m4: Vec3 = [br.x - cx, br.y - cy, 1];

  const k2 = dot(cross(m1, m4), m3) / dot(cross(m2, m4), m3);
  const k3 = dot(cross(m1, m4), m2) / dot(cross(m3, m4), m2);
  const n2: Vec3 = [k2 * m2[0] - m1[0], k2 * m2[1] - m1[1], k2 - 1];
  const n3: Vec3 = [k3 * m3[0] - m1[0], k3 * m3[1] - m1[1], k3 - 1];

  const size = Math.max(imageWidth, imageHeight);
  let f2 = (1.2 * size) ** 2;
  if (Math.abs(n2[2]) > 0.03 && Math.abs(n3[2]) > 0.03) {
    const estimate = -(n2[0] * n3[0] + n2[1] * n3[1]) / (n2[2] * n3[2]);
    if (estimate > (0.4 * size) ** 2 && estimate < (6 * size) ** 2) f2 = estimate;
  }

  const w2 = (n2[0] * n2[0] + n2[1] * n2[1]) / f2 + n2[2] * n2[2];
  const h2 = (n3[0] * n3[0] + n3[1] * n3[1]) / f2 + n3[2] * n3[2];
  return Math.sqrt(w2 / h2);
}
