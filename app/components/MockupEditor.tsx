import { useEffect, useId, useRef, useState } from "react";

import type { Fit, Rgb } from "~/lib/compositor";
import type { RenderOptions } from "~/lib/editor/protocol";
import { Renderer } from "~/lib/editor/renderer.client";
import type { TemplateRecord } from "~/lib/templates";

const FITS: { value: Fit; label: string; hint: string }[] = [
  { value: "cover", label: "Fill", hint: "Crops the design so it fills the whole surface." },
  { value: "contain", label: "Fit", hint: "Shows the whole design, with bars where it does not reach." },
  { value: "fill", label: "Stretch", hint: "Stretches the design to the surface's shape." },
];

const ACCEPT = "image/png,image/jpeg,image/webp,image/avif,image/gif";

function hexToRgb(hex: string): Rgb {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

export function MockupEditor({ template }: { template: TemplateRecord }) {
  const id = useId();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [renderer, setRenderer] = useState<Renderer | null>(null);
  const [file, setFile] = useState<File | null>(null);
  /** Increases each time the worker holds a new design, to trigger a render. */
  const [contentVersion, setContentVersion] = useState(0);
  const [painted, setPainted] = useState(false);
  const [fit, setFit] = useState<Fit>("cover");
  const [alignX, setAlignX] = useState(50);
  const [alignY, setAlignY] = useState(50);
  const [background, setBackground] = useState("#000000");
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [dragging, setDragging] = useState(false);

  const options: RenderOptions = {
    fit,
    alignX: alignX / 100,
    alignY: alignY / 100,
    background: hexToRgb(background),
  };

  // One worker per template.
  useEffect(() => {
    const next = new Renderer(template);
    next.onFrame = (image) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      if (canvas.width !== image.width || canvas.height !== image.height) {
        canvas.width = image.width;
        canvas.height = image.height;
      }
      canvas.getContext("2d")?.putImageData(image, 0, 0);
      setPainted(true);
    };
    next.onError = (e) => setError(e.message);
    setPainted(false);
    setRenderer(next);
    return () => next.dispose();
    // The template's assets are identified by its slug.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [template.slug]);

  // Hand the chosen design (or the placeholder) to the worker.
  useEffect(() => {
    if (!renderer) return;
    let cancelled = false;
    renderer.ready
      .then(() => renderer.setContent(file))
      .then(() => {
        if (!cancelled) setContentVersion((version) => version + 1);
      })
      .catch((e: Error) => {
        if (cancelled) return;
        setError(e.message);
        setFile(null);
      });
    return () => {
      cancelled = true;
    };
  }, [renderer, file]);

  // Re-render whenever the design or a setting changes.
  useEffect(() => {
    if (!renderer || contentVersion === 0) return;
    renderer.requestFrame(options);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [renderer, contentVersion, fit, alignX, alignY, background]);

  function chooseFile(next: File | undefined) {
    if (!next) return;
    if (!next.type.startsWith("image/")) {
      setError("That file is not an image. Try a PNG, JPEG or WebP.");
      return;
    }
    setError(null);
    setFile(next);
  }

  // Paste an image from the clipboard anywhere on the page.
  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const image = Array.from(event.clipboardData?.files ?? []).find((f) => f.type.startsWith("image/"));
      if (!image) return;
      event.preventDefault();
      chooseFile(image);
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, []);

  async function download() {
    if (!renderer) return;
    setExporting(true);
    setError(null);
    try {
      const blob = await renderer.export(options, "image/png");
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${template.slug}-mockup.png`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The image could not be exported.");
    } finally {
      setExporting(false);
    }
  }

  const ratio = template.width / template.height;
  const fieldLabel = "text-sm font-medium text-zinc-950 dark:text-white";
  const hint = "text-sm text-zinc-500 dark:text-zinc-400";

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          chooseFile(event.dataTransfer.files[0]);
        }}
        className="flex items-start justify-center"
      >
        <div
          className={`relative overflow-hidden rounded-2xl bg-zinc-200 ring-1 ring-zinc-950/10 dark:bg-zinc-800 dark:ring-white/10 ${
            dragging ? "outline-3 outline-offset-4 outline-indigo-500" : ""
          }`}
          style={{ aspectRatio: `${template.width} / ${template.height}`, width: `min(100%, max(18rem, calc((100dvh - 15rem) * ${ratio})))` }}
        >
          {/* Shown until the first frame is rendered, and to visitors without JavaScript. */}
          <img
            src={template.thumb.src}
            width={template.thumb.width}
            height={template.thumb.height}
            alt={`${template.title} mockup`}
            className="absolute inset-0 h-full w-full"
          />
          <canvas
            ref={canvasRef}
            width={template.width}
            height={template.height}
            data-painted={painted}
            aria-label={`Preview of your design on the ${template.title} template`}
            role="img"
            className={`absolute inset-0 h-full w-full transition-opacity duration-200 ${painted ? "opacity-100" : "opacity-0"}`}
          />
          {dragging && (
            <div className="absolute inset-0 grid place-items-center bg-indigo-600/30 text-lg font-medium text-white">
              Drop your image
            </div>
          )}
        </div>
      </div>

      <aside className="flex flex-col gap-7 lg:sticky lg:top-6 lg:self-start">
        <section className="flex flex-col gap-3">
          <h2 className={fieldLabel}>Your design</h2>
          <div className="flex flex-wrap items-center gap-2">
            <label className="cursor-pointer rounded-lg bg-zinc-950 px-3.5 py-2 text-sm font-medium text-white hover:bg-zinc-800 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-indigo-600 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200">
              Choose image
              <input
                type="file"
                accept={ACCEPT}
                className="sr-only"
                onChange={(event) => {
                  chooseFile(event.target.files?.[0]);
                  event.target.value = "";
                }}
              />
            </label>
            {file && (
              <button
                type="button"
                onClick={() => setFile(null)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-zinc-700 ring-1 ring-zinc-950/15 hover:bg-zinc-950/5 dark:text-zinc-200 dark:ring-white/15 dark:hover:bg-white/5"
              >
                Remove
              </button>
            )}
          </div>
          <p className={`${hint} truncate`} title={file?.name}>
            {file ? file.name : "Or drop an image on the preview, or paste one."}
          </p>
        </section>

        <fieldset className="flex flex-col gap-3">
          <legend className={`${fieldLabel} mb-3`}>Scaling</legend>
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-zinc-950/5 p-1 dark:bg-white/10">
            {FITS.map((choice) => (
              <label key={choice.value} className="cursor-pointer">
                <input
                  type="radio"
                  name={`${id}-fit`}
                  value={choice.value}
                  checked={fit === choice.value}
                  onChange={() => setFit(choice.value)}
                  className="peer sr-only"
                />
                <span className="block rounded-lg px-2 py-1.5 text-center text-sm font-medium text-zinc-600 peer-checked:bg-white peer-checked:text-zinc-950 peer-checked:shadow-sm peer-focus-visible:outline-2 peer-focus-visible:outline-indigo-600 dark:text-zinc-300 dark:peer-checked:bg-zinc-700 dark:peer-checked:text-white">
                  {choice.label}
                </span>
              </label>
            ))}
          </div>
          <p className={hint}>{FITS.find((choice) => choice.value === fit)?.hint}</p>
        </fieldset>

        {fit !== "fill" && (
          <section className="flex flex-col gap-3">
            <h2 className={fieldLabel}>Position</h2>
            <label className={`${hint} flex items-center gap-3`}>
              <span className="w-20 shrink-0">Horizontal</span>
              <input
                type="range"
                min={0}
                max={100}
                value={alignX}
                onChange={(event) => setAlignX(Number(event.target.value))}
                className="w-full accent-indigo-600"
              />
            </label>
            <label className={`${hint} flex items-center gap-3`}>
              <span className="w-20 shrink-0">Vertical</span>
              <input
                type="range"
                min={0}
                max={100}
                value={alignY}
                onChange={(event) => setAlignY(Number(event.target.value))}
                className="w-full accent-indigo-600"
              />
            </label>
          </section>
        )}

        <section className="flex flex-col gap-3">
          <label htmlFor={`${id}-background`} className={fieldLabel}>
            Background
          </label>
          <div className="flex items-center gap-3">
            <input
              id={`${id}-background`}
              type="color"
              value={background}
              onChange={(event) => setBackground(event.target.value)}
              className="h-9 w-12 cursor-pointer rounded-md bg-transparent"
            />
            <p className={hint}>Shows behind transparent designs and in the bars around fitted ones.</p>
          </div>
        </section>

        <section className="flex flex-col gap-3 border-t border-zinc-950/10 pt-6 dark:border-white/10">
          <button
            type="button"
            onClick={download}
            disabled={!painted || exporting}
            className="rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white hover:bg-indigo-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {exporting ? "Preparing…" : "Download PNG"}
          </button>
          <p className={hint}>
            {template.width} × {template.height} px. Rendered in your browser; your image is never uploaded.
          </p>
          {error && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800 dark:bg-red-950/50 dark:text-red-200">
              {error}
            </p>
          )}
        </section>
      </aside>
    </div>
  );
}
