/**
 * Plain data types for the compositor.
 *
 * Nothing in this folder may touch the DOM, canvas, WebGL or Node APIs: the
 * same code runs in the browser (inside a Web Worker), in the Node authoring
 * scripts, and later in a Cloudflare Worker behind the REST API.
 */

/** RGBA pixels, 8 bits per channel, row-major, not premultiplied. */
export interface Pixels {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

export interface Point {
  x: number;
  y: number;
}

/**
 * Corners of the mockup surface in scene pixels, in the order the content's
 * own corners map onto them: top-left, top-right, bottom-right, bottom-left.
 */
export type Quad = readonly [Point, Point, Point, Point];

/** How content of a different shape is placed on the surface. */
export type Fit = "cover" | "contain" | "fill";

export type Rgb = readonly [number, number, number];
