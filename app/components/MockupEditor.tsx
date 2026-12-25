import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router";

import { CATEGORY_LABELS, formatSize } from "~/components/TemplateGrid";
import { movableAxes, type Fit, type Rgb } from "~/lib/compositor";
import { carriedDesign, carryDesign } from "~/lib/editor/carried-design";
import { prepareDesign } from "~/lib/editor/design.client";
import type { RenderOptions } from "~/lib/editor/protocol";
import { DisposedError, Renderer } from "~/lib/editor/renderer.client";
import type { TemplateRecord } from "~/lib/templates";

const FITS: { value: Fit; label: string; hint: string }[] = [
  { value: "cover", label: "Fill", hint: "Crops the design so it fills the whole surface." },
  { value: "contain", label: "Fit", hint: "Shows the whole design, with bars where it does not reach." },
  { value: "fill", label: "Stretch", hint: "Stretches the design to the surface's shape." },
];

const ACCEPT = "image/png,image/jpeg,image/webp,image/avif,image/gif,image/svg+xml";

function hexToRgb(hex: string): Rgb {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

/** A failure, and the part of the editor it is reported next to. */
interface Problem {
  at: "design" | "download";
  message: string;
}

/** The design a renderer currently holds. */
interface Loaded {
  renderer: Renderer;
  width: number;
  height: number;
}

const ProblemMessage = ({ children }: { children: string }) => (
  <p role="alert" className="mt-2 text-red-700">
    {children}
  </p>
);

export function MockupEditor({ template }: { template: TemplateRecord }) {
  const id = useId();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [renderer, setRenderer] = useState<Renderer | null>(null);
  const [file, setFile] = useState<File | null>(carriedDesign);
  /** The last design that decoded, to go back to when a new one does not. */
  const lastGood = useRef<File | null>(null);
  /** A new object each time the worker holds a new design, to trigger a render. */
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [painted, setPainted] = useState(false);
  const [fit, setFit] = useState<Fit>("cover");
  const [alignX, setAlignX] = useState(50);
  const [alignY, setAlignY] = useState(50);
  /** The visitor's surface colour; the template's own until they pick one. */
  const [pickedColor, setPickedColor] = useState<string | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [exporting, setExporting] = useState(false);
  const [dragging, setDragging] = useState(false);

  const background = pickedColor ?? template.surfaceColor;
  const options: RenderOptions = {
    fit,
    alignX: alignX / 100,
    alignY: alignY / 100,
    background: hexToRgb(background),
  };
  const movable = loaded ? movableAxes(loaded, template.surface, template.aspect, fit) : { x: false, y: false };

  // One worker per template.
  useEffect(() => {
    const next = new Renderer(template);
    const report = (error: Error) => {
      if (!(error instanceof DisposedError)) setProblem({ at: "design", message: error.message });
    };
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
    next.onError = report;
    next.ready.catch(report);
    setPainted(false);
    setProblem(null);
    setRenderer(next);
    return () => next.dispose();
    // The template's assets are identified by its slug.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [template.slug]);

  // Hand the chosen design (or the placeholder) to the worker.
  useEffect(() => {
    if (!renderer) return;
    let cancelled = false;
    const load = async () => {
      // A template that fails to load is reported where the renderer is made.
      const ready = await renderer.ready.then(
        () => true,
        () => false,
      );
      if (cancelled || !ready) return;
      try {
        const image = file && (await prepareDesign(file));
        if (cancelled) return;
        const size = await renderer.setContent(image);
        if (cancelled) return;
        lastGood.current = file;
        carryDesign(file);
        setLoaded({ renderer, ...size });
      } catch (e) {
        if (cancelled || e instanceof DisposedError) return;
        setProblem({ at: "design", message: e instanceof Error ? e.message : "That file could not be read." });
        setFile(lastGood.current);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [renderer, file]);

  // Re-render whenever the design or a setting changes. A renderer that does
  // not hold the design yet is skipped, or it would show its placeholder first.
  useEffect(() => {
    if (!renderer || loaded?.renderer !== renderer) return;
    renderer.requestFrame(options);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [renderer, loaded, fit, alignX, alignY, background]);

  function chooseFile(next: File | undefined) {
    if (!next) return;
    if (!next.type.startsWith("image/")) {
      setProblem({ at: "design", message: "That file is not an image. Try a PNG, JPEG, WebP or SVG." });
      return;
    }
    setProblem(null);
    setFile(next);
  }

  function removeFile() {
    setProblem(null);
    setFile(null);
  }

  // Paste or drop an image anywhere on the page. Handling drops on the whole
  // window also stops the browser from opening a file that misses the preview.
  useEffect(() => {
    /** How many nested elements the pointer has entered and not left. */
    let depth = 0;
    /** Whether the drag started on this page, on a link or picture of ours. */
    let ownDrag = false;
    const carriesFile = (event: DragEvent) => !ownDrag && (event.dataTransfer?.types.includes("Files") ?? false);

    const listeners = new AbortController();
    const { signal } = listeners;
    window.addEventListener("dragstart", () => (ownDrag = true), { signal });
    window.addEventListener("dragend", () => (ownDrag = false), { signal });
    window.addEventListener(
      "dragenter",
      (event) => {
        if (!carriesFile(event)) return;
        event.preventDefault();
        depth++;
        setDragging(true);
      },
      { signal },
    );
    window.addEventListener("dragover", (event) => carriesFile(event) && event.preventDefault(), { signal });
    window.addEventListener(
      "dragleave",
      (event) => {
        if (!carriesFile(event)) return;
        depth = Math.max(0, depth - 1);
        if (depth === 0) setDragging(false);
      },
      { signal },
    );
    window.addEventListener(
      "drop",
      (event) => {
        if (!carriesFile(event)) return;
        event.preventDefault();
        depth = 0;
        setDragging(false);
        chooseFile(event.dataTransfer?.files[0]);
      },
      { signal },
    );
    window.addEventListener(
      "paste",
      (event) => {
        const image = Array.from(event.clipboardData?.files ?? []).find((f) => f.type.startsWith("image/"));
        if (!image) return;
        event.preventDefault();
        chooseFile(image);
      },
      { signal },
    );
    return () => listeners.abort();
  }, []);

  async function download() {
    if (!renderer) return;
    setExporting(true);
    setProblem(null);
    try {
      const blob = await renderer.export(options, "image/png");
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${template.slug}-mockup.png`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (e) {
      // Moving to another template abandons the export.
      if (e instanceof DisposedError) return;
      setProblem({ at: "download", message: e instanceof Error ? e.message : "The image could not be exported." });
    } finally {
      setExporting(false);
    }
  }

  const ratio = template.width / template.height;
  const action =
    "cursor-pointer underline underline-offset-4 hover:no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";
  const slider = "grid grid-cols-[6rem_1fr] items-center text-muted";

  return (
    <div className="page-grid gap-y-8 pt-10 lg:grid-rows-[auto_1fr]">
      <header className="col-span-4 lg:col-span-3">
        <nav aria-label="Breadcrumb" className="text-muted">
          <Link to="/" className="underline-offset-4 hover:underline">
            Templates
          </Link>{" "}
          /{" "}
          <Link to={`/?category=${template.category}`} className="underline-offset-4 hover:underline">
            {CATEGORY_LABELS[template.category] ?? template.category}
          </Link>
        </nav>
        <h1 className="mt-6 font-medium">{template.title} mockup</h1>
        <p className="max-w-[36ch]">{template.description}</p>
        <dl className="mt-6 grid grid-cols-[auto_1fr] gap-x-3 whitespace-nowrap tabular-nums">
          <dt className="text-muted">Template</dt>
          <dd>{formatSize(template)}</dd>
          <dt className="text-muted">Mockup area</dt>
          <dd>{formatSize(template.surface)}</dd>
          <dt className="text-muted">Background</dt>
          <dd>{template.transparent ? "Transparent" : "Included"}</dd>
        </dl>
      </header>

      {/*
       * Stays in view while the controls scroll. On small screens, where the
       * controls are below it, it takes at most 45% of the height.
       */}
      <div className="sticky top-0 z-10 col-span-4 -my-3 bg-paper py-3 [--preview-height:45svh] [--preview-min:8rem] lg:top-6 lg:z-auto lg:col-span-9 lg:col-start-4 lg:row-span-2 lg:row-start-1 lg:my-0 lg:self-start lg:py-0 lg:[--preview-height:calc(100dvh-8rem)] lg:[--preview-min:16rem]">
        <div
          className={`relative ${template.transparent ? "checkerboard" : ""} ${
            dragging ? "outline-2 outline-offset-4 outline-ink" : ""
          }`}
          style={{
            aspectRatio: `${template.width} / ${template.height}`,
            width: `min(100%, max(var(--preview-min), calc(var(--preview-height) * ${ratio})))`,
          }}
        >
          {/*
           * Shown until the first frame is rendered, and to visitors without
           * JavaScript. It holds the placeholder design, so it is left out when
           * the visitor's own design is about to appear in its place.
           */}
          <img
            src={template.thumb.src}
            width={template.thumb.width}
            height={template.thumb.height}
            alt={`${template.title} mockup`}
            className={`absolute inset-0 h-full w-full object-contain ${painted || (file && !problem) ? "invisible" : ""}`}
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
            <p className="pointer-events-none absolute inset-0 grid place-items-center bg-paper/85 font-medium">
              Drop your image
            </p>
          )}
        </div>
      </div>

      {/* The scroll margins keep a focused control clear of the pinned preview and download button. */}
      <div className="col-span-4 flex flex-col gap-6 lg:col-span-3 lg:row-start-2 [&_:is(input,button)]:scroll-mt-[55svh] lg:[&_:is(input,button)]:scroll-mt-8 lg:[&_:is(input,button)]:scroll-mb-28">
        <section>
          <h2 className="font-medium">Your design</h2>
          <p className={`text-muted ${file ? "truncate" : ""}`} data-testid="design-name" title={file?.name}>
            {file ? file.name : "Choose, drop or paste an image."}
          </p>
          <p className="mt-1 flex gap-4">
            <label className={`${action} py-1 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink`}>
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
              <button type="button" onClick={removeFile} className={`${action} py-1`}>
                Remove
              </button>
            )}
          </p>
          <p className="mt-2 text-muted tabular-nums">
            Sharpest at {formatSize(template.surface)} or larger. It is never uploaded.
          </p>
          {problem?.at === "design" && <ProblemMessage>{problem.message}</ProblemMessage>}
        </section>

        <fieldset>
          <legend className="font-medium">Scaling</legend>
          <div className="flex gap-4">
            {FITS.map((choice) => (
              <label key={choice.value} className="min-w-6 cursor-pointer py-1">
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
          <p className="mt-1 text-muted">{FITS.find((choice) => choice.value === fit)?.hint}</p>
        </fieldset>

        {fit !== "fill" && (
          <section>
            <h2 className="font-medium">Position</h2>
            <label className={`${slider} ${movable.x ? "" : "opacity-50"}`}>
              Horizontal
              <input
                type="range"
                min={0}
                max={100}
                value={alignX}
                disabled={!movable.x}
                onChange={(event) => setAlignX(Number(event.target.value))}
                className="h-7 w-full accent-ink"
              />
            </label>
            <label className={`${slider} ${movable.y ? "" : "opacity-50"}`}>
              Vertical
              <input
                type="range"
                min={0}
                max={100}
                value={alignY}
                disabled={!movable.y}
                onChange={(event) => setAlignY(Number(event.target.value))}
                className="h-7 w-full accent-ink"
              />
            </label>
            {loaded && !movable.x && !movable.y && (
              <p className="text-muted">Nothing to move: the design has the shape of the mockup area.</p>
            )}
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
            onChange={(event) => setPickedColor(event.target.value)}
            className="mt-2 block h-8 w-16 cursor-pointer bg-transparent"
          />
        </section>

        {/* Pinned to the bottom of the window on large screens, so it never sits below the fold. */}
        <section className="bg-paper lg:sticky lg:bottom-0 lg:-mt-4 lg:pt-4 lg:pb-6">
          <button
            type="button"
            onClick={download}
            disabled={!painted || exporting}
            className="w-full cursor-pointer bg-ink px-4 py-3 text-left font-medium text-paper hover:bg-ink/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-not-allowed disabled:opacity-40"
          >
            {exporting ? "Preparing…" : "Download PNG"}
          </button>
          {problem?.at === "download" && <ProblemMessage>{problem.message}</ProblemMessage>}
        </section>
      </div>
    </div>
  );
}
