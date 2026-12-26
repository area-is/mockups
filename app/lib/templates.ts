import type { Quad } from "./compositor/index.ts";

/**
 * The template manifest: everything a client needs to render a mockup.
 * Written by `npm run templates:build`; bump `version` on breaking changes so
 * the future REST API and SDKs can tell formats apart.
 */
export interface TemplateManifest {
  version: 1;
  templates: TemplateRecord[];
}

export interface TemplateRecord {
  slug: string;
  title: string;
  description: string;
  category: string;
  /** Size of the scene, and of exported images, in pixels. */
  width: number;
  height: number;
  /** Whether the scene is a cutout on a transparent background. */
  transparent: boolean;
  /** The photo, with the key colour removed from the mockup surface. */
  scene: string;
  /** Per-pixel content strength for the region of the scene it covers. */
  matte: { src: string; x: number; y: number; width: number; height: number };
  /** Surface corners in scene pixels: top-left, top-right, bottom-right, bottom-left. */
  quad: [[number, number], [number, number], [number, number], [number, number]];
  /** True aspect ratio (width / height) of the surface. */
  aspect: number;
  /** Size of the surface as it appears in the scene, in pixels: its longest edges. */
  surface: { width: number; height: number };
  /** Colour of the bare surface, `#rrggbb`: the default behind transparent designs and in letterbox bars. */
  surfaceColor: string;
  /** Default design, already at the surface's aspect ratio. */
  placeholder: string;
  thumb: { src: string; width: number; height: number };
}

export function toQuad(quad: TemplateRecord["quad"]): Quad {
  const [a, b, c, d] = quad;
  return [
    { x: a[0], y: a[1] },
    { x: b[0], y: b[1] },
    { x: c[0], y: c[1] },
    { x: d[0], y: d[1] },
  ];
}
