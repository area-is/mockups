import type { Fit, Rgb } from "../compositor/index.ts";
import type { TemplateRecord } from "../templates.ts";

/** Messages between the editor (main thread) and the render worker. */

export interface RenderOptions {
  fit: Fit;
  alignX: number;
  alignY: number;
  background: Rgb;
}

export type ExportFormat = "image/png" | "image/jpeg" | "image/webp";

export type WorkerRequest =
  /** Fetch and decode a template's assets. URLs in `template` must be absolute. */
  | { id: number; type: "load"; template: TemplateRecord }
  /** Set the design to place on the surface; `null` restores the placeholder. */
  | { id: number; type: "content"; image: Blob | null }
  | { id: number; type: "render"; options: RenderOptions }
  | { id: number; type: "export"; options: RenderOptions; format: ExportFormat };

export type WorkerResponse =
  | { id: number; type: "loaded" }
  /** The size of the design now in place, as decoded. */
  | { id: number; type: "content"; width: number; height: number }
  | { id: number; type: "rendered"; width: number; height: number; pixels: ArrayBuffer }
  | { id: number; type: "exported"; blob: Blob }
  | { id: number; type: "error"; message: string };
