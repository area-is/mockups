/**
 * Decodes images and runs the compositor off the main thread, so the page
 * stays responsive while a mockup renders.
 */
import { composite, type Pixels } from "../compositor/index.ts";
import { toQuad, type TemplateRecord } from "../templates.ts";
import type { RenderOptions, WorkerRequest, WorkerResponse } from "./protocol.ts";

/** Designs larger than this are scaled down while decoding to bound memory. */
const MAX_CONTENT_EDGE = 4096;

let template: TemplateRecord | null = null;
let scene: Pixels | null = null;
let matte: Pixels | null = null;
let placeholder: Pixels | null = null;
let content: Pixels | null = null;

async function decode(source: string | Blob, maxEdge = Infinity): Promise<Pixels> {
  let blob: Blob;
  if (typeof source === "string") {
    const response = await fetch(source).catch(() => null);
    if (!response?.ok) throw new Error("The template could not be loaded. Check your connection and reload the page.");
    blob = await response.blob();
  } else {
    blob = source;
  }
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(blob);
  } catch {
    throw new Error("That file could not be read as an image. Try a PNG, JPEG or WebP.");
  }
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("This browser cannot decode images in a worker.");
  context.imageSmoothingQuality = "high";
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const image = context.getImageData(0, 0, width, height);
  return { width, height, data: image.data };
}

function render(options: RenderOptions): Pixels {
  const design = content ?? placeholder;
  if (!template || !scene || !matte || !design) throw new Error("The template has not finished loading.");
  return composite({
    scene,
    matte,
    matteX: template.matte.x,
    matteY: template.matte.y,
    quad: toQuad(template.quad),
    aspect: template.aspect,
    content: design,
    ...options,
  });
}

async function handle(request: WorkerRequest): Promise<{ response: WorkerResponse; transfer?: Transferable[] }> {
  const { id } = request;
  switch (request.type) {
    case "load": {
      template = request.template;
      [scene, matte, placeholder] = await Promise.all([
        decode(template.scene),
        decode(template.matte.src),
        decode(template.placeholder),
      ]);
      return { response: { id, type: "loaded" } };
    }
    case "content": {
      content = request.image ? await decode(request.image, MAX_CONTENT_EDGE) : null;
      const design = content ?? placeholder;
      if (!design) throw new Error("The template has not finished loading.");
      return { response: { id, type: "content", width: design.width, height: design.height } };
    }
    case "render": {
      const result = render(request.options);
      const pixels = result.data.buffer as ArrayBuffer;
      return {
        response: { id, type: "rendered", width: result.width, height: result.height, pixels },
        transfer: [pixels],
      };
    }
    case "export": {
      const result = render(request.options);
      const canvas = new OffscreenCanvas(result.width, result.height);
      const context = canvas.getContext("2d");
      if (!context) throw new Error("This browser cannot export images from a worker.");
      context.putImageData(new ImageData(result.data as Uint8ClampedArray<ArrayBuffer>, result.width, result.height), 0, 0);
      const blob = await canvas.convertToBlob({ type: request.format, quality: 0.92 });
      return { response: { id, type: "exported", blob } };
    }
  }
}

// Requests are handled strictly in order, so a render never runs against a
// half-loaded template or design.
let queue: Promise<void> = Promise.resolve();
self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const request = event.data;
  queue = queue.then(async () => {
    try {
      const { response, transfer } = await handle(request);
      self.postMessage(response, { transfer });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      self.postMessage({ id: request.id, type: "error", message } satisfies WorkerResponse);
    }
  });
};
