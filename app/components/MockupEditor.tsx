import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router";

import { CATEGORY_LABELS, formatSize } from "~/components/TemplateGrid";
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
  const action =
    "cursor-pointer underline underline-offset-4 hover:no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";

  return (
    <div className="page-grid gap-y-8 pt-10 lg:grid-rows-[auto_1fr]">
      <header className="col-span-4 lg:col-span-3">
        <nav aria-label="Breadcrumb" className="text-muted">
          <Link to="/" className="underline-offset-4 hover:underline">
            Templates
          </Link>{" "}
          / {CATEGORY_LABELS[template.category] ?? template.category}
        </nav>
        <h1 className="mt-6 font-medium">{template.title} mockup</h1>
        <p className="max-w-[36ch]">{template.description}</p>
        <dl className="mt-6 grid grid-cols-[auto_1fr] gap-x-3 whitespace-nowrap tabular-nums">
          <dt className="text-muted">Template</dt>
          <dd>{formatSize(template)}</dd>
          <dt className="text-muted">Mockup area</dt>
          <dd>{formatSize(template.surface)}</dd>
          <dt className="text-muted">Background</dt>
          <dd>{template.transparent ? "Transparent" : "Photo"}</dd>
        </dl>
      </header>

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
        className="col-span-4 lg:sticky lg:top-6 lg:col-span-9 lg:col-start-4 lg:row-span-2 lg:row-start-1 lg:self-start"
      >
        <div
          className={`relative ${template.transparent ? "checkerboard" : ""} ${
            dragging ? "outline-2 outline-offset-4 outline-ink" : ""
          }`}
          style={{
            aspectRatio: `${template.width} / ${template.height}`,
            width: `min(100%, max(16rem, calc((100dvh - 8rem) * ${ratio})))`,
          }}
        >
          {/* Shown until the first frame is rendered, and to visitors without JavaScript. */}
          <img
            src={template.thumb.src}
            width={template.thumb.width}
            height={template.thumb.height}
            alt={`${template.title} mockup`}
            className={`absolute inset-0 h-full w-full object-contain ${painted ? "invisible" : ""}`}
          />
          <canvas
            ref={canvasRef}
            width={template.width}
            height={template.height}
            data-painted={painted}
            aria-label={`Preview of your design on the ${template.title} template`}
            role="img"
            className={`absolute inset-0 h-full w-full ${painted ? "" : "invisible"}`}
          />
          {dragging && (
            <p className="absolute inset-0 grid place-items-center bg-paper/85 font-medium">Drop your image</p>
          )}
        </div>
      </div>

      <div className="col-span-4 flex flex-col gap-8 lg:col-span-3 lg:row-start-2">
        <section>
          <h2 className="font-medium">Your design</h2>
          <p className={`text-muted ${file ? "truncate" : ""}`} data-testid="design-name" title={file?.name}>
            {file ? file.name : "Choose, drop or paste an image."}
          </p>
          <p className="mt-2 flex gap-4">
            <label className={`${action} has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink`}>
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
              <button type="button" onClick={() => setFile(null)} className={action}>
                Remove
              </button>
            )}
          </p>
          <p className="mt-2 text-muted tabular-nums">
            Sharpest at {formatSize(template.surface)} or larger.
          </p>
        </section>

        <fieldset>
          <legend className="font-medium">Scaling</legend>
          <div className="flex gap-4">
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
                <span className="text-muted underline-offset-4 peer-checked:text-ink peer-checked:underline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink hover:text-ink">
                  {choice.label}
                </span>
              </label>
            ))}
          </div>
          <p className="mt-2 text-muted">{FITS.find((choice) => choice.value === fit)?.hint}</p>
        </fieldset>

        {fit !== "fill" && (
          <section>
            <h2 className="font-medium">Position</h2>
            <label className="grid grid-cols-[6rem_1fr] items-center text-muted">
              Horizontal
              <input
                type="range"
                min={0}
                max={100}
                value={alignX}
                onChange={(event) => setAlignX(Number(event.target.value))}
                className="w-full accent-ink"
              />
            </label>
            <label className="grid grid-cols-[6rem_1fr] items-center text-muted">
              Vertical
              <input
                type="range"
                min={0}
                max={100}
                value={alignY}
                onChange={(event) => setAlignY(Number(event.target.value))}
                className="w-full accent-ink"
              />
            </label>
          </section>
        )}

        <section>
          <label htmlFor={`${id}-background`} className="block font-medium">
            Surface colour
          </label>
          <p className="text-muted">Shows wherever your design does not cover the mockup area.</p>
          <input
            id={`${id}-background`}
            type="color"
            value={background}
            onChange={(event) => setBackground(event.target.value)}
            className="mt-2 block h-8 w-16 cursor-pointer bg-transparent"
          />
        </section>

        <section>
          <button
            type="button"
            onClick={download}
            disabled={!painted || exporting}
            className="w-full cursor-pointer bg-ink px-4 py-3 text-left font-medium text-paper hover:bg-ink/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-not-allowed disabled:opacity-40"
          >
            {exporting ? "Preparing…" : "Download PNG"}
          </button>
          <p className="mt-2 text-muted tabular-nums">
            {formatSize(template)}
            {template.transparent ? ", transparent background" : ""}. Rendered in your browser; your image is never
            uploaded.
          </p>
          {error && (
            <p role="alert" className="mt-2 text-red-700">
              {error}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
