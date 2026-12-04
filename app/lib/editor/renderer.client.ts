import type { TemplateRecord } from "../templates.ts";
import type { ExportFormat, RenderOptions, WorkerRequest, WorkerResponse } from "./protocol.ts";

type Outgoing = WorkerRequest extends infer R ? (R extends { id: number } ? Omit<R, "id"> : never) : never;

/** Promise-based handle on a render worker bound to one template. */
export class Renderer {
  private worker: Worker;
  private nextId = 1;
  private pending = new Map<number, { resolve: (r: WorkerResponse) => void; reject: (e: Error) => void }>();
  private disposed = false;
  private frameBusy = false;
  private frameQueued: RenderOptions | null = null;
  /** Called with each finished preview frame requested through `requestFrame`. */
  onFrame: ((image: ImageData) => void) | null = null;
  onError: ((error: Error) => void) | null = null;
  /** Resolves once the template's assets are decoded. */
  readonly ready: Promise<void>;

  constructor(template: TemplateRecord) {
    this.worker = new Worker(new URL("./render.worker.ts", import.meta.url), { type: "module" });
    this.worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const entry = this.pending.get(event.data.id);
      if (!entry) return;
      this.pending.delete(event.data.id);
      if (event.data.type === "error") entry.reject(new Error(event.data.message));
      else entry.resolve(event.data);
    };
    this.worker.onerror = (event) => {
      const error = new Error(event.message || "The render worker failed to start.");
      for (const entry of this.pending.values()) entry.reject(error);
      this.pending.clear();
    };

    // The worker resolves URLs against its own script, so make them absolute here.
    const absolute = (path: string) => new URL(path, window.location.href).href;
    this.ready = this.send({
      type: "load",
      template: {
        ...template,
        scene: absolute(template.scene),
        matte: { ...template.matte, src: absolute(template.matte.src) },
        placeholder: absolute(template.placeholder),
      },
    }).then(() => undefined);
  }

  private send(message: Outgoing): Promise<WorkerResponse> {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.worker.postMessage({ ...message, id } as WorkerRequest);
    });
  }

  /** Sets the design to show; `null` restores the template's placeholder. */
  async setContent(image: Blob | null): Promise<void> {
    await this.send({ type: "content", image });
  }

  async render(options: RenderOptions): Promise<ImageData> {
    const response = await this.send({ type: "render", options });
    if (response.type !== "rendered") throw new Error("Unexpected reply from the render worker.");
    return new ImageData(new Uint8ClampedArray(response.pixels), response.width, response.height);
  }

  /**
   * Renders a preview frame and hands it to `onFrame`. While a frame is being
   * rendered, newer requests replace each other, so dragging a slider renders
   * the latest position instead of queueing every step.
   */
  requestFrame(options: RenderOptions): void {
    if (this.frameBusy) {
      this.frameQueued = options;
      return;
    }
    this.frameBusy = true;
    this.render(options)
      .then(
        (image) => this.onFrame?.(image),
        (error: Error) => this.onError?.(error),
      )
      .finally(() => {
        this.frameBusy = false;
        const next = this.frameQueued;
        this.frameQueued = null;
        if (next && !this.disposed) this.requestFrame(next);
      });
  }

  async export(options: RenderOptions, format: ExportFormat = "image/png"): Promise<Blob> {
    const response = await this.send({ type: "export", options, format });
    if (response.type !== "exported") throw new Error("Unexpected reply from the render worker.");
    return response.blob;
  }

  dispose(): void {
    this.disposed = true;
    this.onFrame = null;
    this.onError = null;
    this.worker.terminate();
    this.pending.clear();
  }
}
