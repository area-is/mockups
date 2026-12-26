import { invert, quadSize, unitSquareToQuad } from "./homography.ts";
import type { Fit, Pixels, Quad, Rgb } from "./types.ts";

export interface CompositeInput {
  /**
   * The template photo with the key colour already removed from the surface,
   * so the surface holds only what should stay on top of the content (bezel
   * edges, reflections). It may be transparent around its subject. It is not
   * modified.
   */
  scene: Pixels;
  /**
   * How strongly the content shows at each pixel, read from the red channel:
   * 0 keeps the scene, 255 adds the content at full brightness. Values in
   * between carry both soft edges and the surface's shading.
   */
  matte: Pixels;
  /** Position of the matte's top-left pixel in the scene. */
  matteX: number;
  matteY: number;
  /** Corners of the surface in scene pixels. */
  quad: Quad;
  /** True aspect ratio (width / height) of the surface. */
  aspect: number;
  /** The image to place on the surface. */
  content: Pixels;
  fit?: Fit;
  /** Which part of the content stays visible when it is cropped, or where it sits when letterboxed. 0–1, default 0.5. */
  alignX?: number;
  alignY?: number;
  /** Colour behind transparent content and in letterbox bars. */
  background?: Rgb;
}

interface ContentRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * The region of the content's pixel grid that maps onto the whole surface.
 * It is smaller than the content when cropping and extends past it when
 * letterboxing.
 */
export function fitContent(
  contentWidth: number,
  contentHeight: number,
  aspect: number,
  fit: Fit,
  alignX: number,
  alignY: number,
): ContentRect {
  if (fit === "fill") return { x: 0, y: 0, width: contentWidth, height: contentHeight };
  const contentIsWider = contentWidth / contentHeight > aspect;
  // "cover" matches the content's shorter side to the surface, "contain" its longer side.
  const matchHeight = fit === "cover" ? contentIsWider : !contentIsWider;
  const width = matchHeight ? contentHeight * aspect : contentWidth;
  const height = matchHeight ? contentHeight : contentWidth / aspect;
  return { x: (contentWidth - width) * alignX, y: (contentHeight - height) * alignY, width, height };
}

interface Size {
  width: number;
  height: number;
}

/**
 * Which axes `alignX` and `alignY` have a visible effect on: those where the
 * content is cropped or letterboxed by at least one pixel of the surface.
 */
export function movableAxes(content: Size, surface: Size, aspect: number, fit: Fit): { x: boolean; y: boolean } {
  const rect = fitContent(content.width, content.height, aspect, fit, 0, 0);
  return {
    x: (Math.abs(content.width - rect.width) / rect.width) * surface.width >= 1,
    y: (Math.abs(content.height - rect.height) / rect.height) * surface.height >= 1,
  };
}

/** Halves an image by averaging 2×2 blocks (alpha-weighted). */
function halve(src: Pixels): Pixels {
  const width = Math.max(1, src.width >> 1);
  const height = Math.max(1, src.height >> 1);
  const data = new Uint8ClampedArray(width * height * 4);
  const s = src.data;
  for (let y = 0; y < height; y++) {
    const y0 = Math.min(y * 2, src.height - 1);
    const y1 = Math.min(y * 2 + 1, src.height - 1);
    for (let x = 0; x < width; x++) {
      const x0 = Math.min(x * 2, src.width - 1);
      const x1 = Math.min(x * 2 + 1, src.width - 1);
      const i0 = (y0 * src.width + x0) * 4;
      const i1 = (y0 * src.width + x1) * 4;
      const i2 = (y1 * src.width + x0) * 4;
      const i3 = (y1 * src.width + x1) * 4;
      const a0 = s[i0 + 3], a1 = s[i1 + 3], a2 = s[i2 + 3], a3 = s[i3 + 3];
      const a = a0 + a1 + a2 + a3;
      const o = (y * width + x) * 4;
      if (a === 0) continue;
      data[o] = (s[i0] * a0 + s[i1] * a1 + s[i2] * a2 + s[i3] * a3) / a;
      data[o + 1] = (s[i0 + 1] * a0 + s[i1 + 1] * a1 + s[i2 + 1] * a2 + s[i3 + 1] * a3) / a;
      data[o + 2] = (s[i0 + 2] * a0 + s[i1 + 2] * a1 + s[i2 + 2] * a2 + s[i3 + 2] * a3) / a;
      data[o + 3] = a / 4;
    }
  }
  return { width, height, data };
}

/**
 * Places `content` on the template's surface and returns the finished image
 * at the scene's resolution.
 *
 * For every pixel the matte covers, the pixel is traced back through the
 * surface's perspective to a position in the content, the content is sampled
 * there, and the result is added to the scene in proportion to the matte.
 */
export function composite(input: CompositeInput): Pixels {
  const { scene, matte, matteX, matteY, quad, aspect, content } = input;
  const fit = input.fit ?? "cover";
  const [bgR, bgG, bgB] = input.background ?? [0, 0, 0];
  const out: Pixels = { width: scene.width, height: scene.height, data: new Uint8ClampedArray(scene.data) };

  const rect = fitContent(content.width, content.height, aspect, fit, input.alignX ?? 0.5, input.alignY ?? 0.5);

  // Bilinear sampling aliases when the content is much larger than the
  // surface, so shrink it by halves until it is within 2× of the surface.
  const surface = quadSize(quad);
  let src = content;
  let minification = Math.min(rect.width / surface.width, rect.height / surface.height);
  while (minification >= 2 && src.width > 1 && src.height > 1) {
    src = halve(src);
    minification /= 2;
  }
  const kx = src.width / content.width;
  const ky = src.height / content.height;
  const offsetX = rect.x * kx - 0.5;
  const offsetY = rect.y * ky - 0.5;
  const spanX = rect.width * kx;
  const spanY = rect.height * ky;
  // Where the content fills an axis, repeat its edge pixels instead of
  // letting the background bleed in at the surface's border.
  const clampX = rect.x >= 0 && rect.x + rect.width <= content.width;
  const clampY = rect.y >= 0 && rect.y + rect.height <= content.height;

  const inverse = invert(unitSquareToQuad(quad));
  const s = src.data;
  const sw = src.width;
  const sh = src.height;
  const o = out.data;
  const m = matte.data;

  for (let my = 0; my < matte.height; my++) {
    const y = my + matteY;
    if (y < 0 || y >= scene.height) continue;
    const px = matteX + 0.5;
    const py = y + 0.5;
    let X = inverse[0] * px + inverse[1] * py + inverse[2];
    let Y = inverse[3] * px + inverse[4] * py + inverse[5];
    let W = inverse[6] * px + inverse[7] * py + inverse[8];

    for (let mx = 0; mx < matte.width; mx++, X += inverse[0], Y += inverse[3], W += inverse[6]) {
      const coverage = m[(my * matte.width + mx) * 4];
      const x = mx + matteX;
      if (coverage === 0 || x < 0 || x >= scene.width) continue;

      const u = Math.min(1, Math.max(0, X / W));
      const v = Math.min(1, Math.max(0, Y / W));
      const cx = offsetX + u * spanX;
      const cy = offsetY + v * spanY;

      let x0 = Math.floor(cx);
      let y0 = Math.floor(cy);
      const fx = cx - x0;
      const fy = cy - y0;
      let x1 = x0 + 1;
      let y1 = y0 + 1;
      if (clampX) {
        x0 = x0 < 0 ? 0 : x0 >= sw ? sw - 1 : x0;
        x1 = x1 < 0 ? 0 : x1 >= sw ? sw - 1 : x1;
      }
      if (clampY) {
        y0 = y0 < 0 ? 0 : y0 >= sh ? sh - 1 : y0;
        y1 = y1 < 0 ? 0 : y1 >= sh ? sh - 1 : y1;
      }

      let r = 0;
      let g = 0;
      let b = 0;
      for (let tap = 0; tap < 4; tap++) {
        const tx = tap & 1 ? x1 : x0;
        const ty = tap & 2 ? y1 : y0;
        const weight = (tap & 1 ? fx : 1 - fx) * (tap & 2 ? fy : 1 - fy);
        if (weight === 0) continue;
        if (tx < 0 || tx >= sw || ty < 0 || ty >= sh) {
          r += bgR * weight;
          g += bgG * weight;
          b += bgB * weight;
        } else {
          const i = (ty * sw + tx) * 4;
          const alpha = s[i + 3] / 255;
          r += (s[i] * alpha + bgR * (1 - alpha)) * weight;
          g += (s[i + 1] * alpha + bgG * (1 - alpha)) * weight;
          b += (s[i + 2] * alpha + bgB * (1 - alpha)) * weight;
        }
      }

      const strength = coverage / 255;
      const i = (y * scene.width + x) * 4;
      o[i] += r * strength;
      o[i + 1] += g * strength;
      o[i + 2] += b * strength;
      // A transparent scene stays transparent, except where the content shows.
      if (o[i + 3] < coverage) o[i + 3] = coverage;
    }
  }

  return out;
}
