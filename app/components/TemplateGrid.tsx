import { Link } from "react-router";

import type { TemplateRecord } from "~/lib/templates";

/** The fields of a template that the gallery shows. */
export type TemplateSummary = Pick<
  TemplateRecord,
  "slug" | "title" | "category" | "width" | "height" | "surface" | "transparent" | "thumb"
>;

export function summarize(template: TemplateRecord): TemplateSummary {
  const { slug, title, category, width, height, surface, transparent, thumb } = template;
  return { slug, title, category, width, height, surface, transparent, thumb };
}

export const CATEGORY_LABELS: Record<string, string> = {
  phone: "Phone",
  laptop: "Laptop",
  tablet: "Tablet",
  print: "Print",
  stationery: "Stationery",
  packaging: "Packaging",
  apparel: "Apparel",
  home: "Home",
  signage: "Signage",
  outdoor: "Outdoor",
};

export const formatSize = (size: { width: number; height: number }) => `${size.width} × ${size.height} px`;

interface TemplateGridProps {
  /** Shown in the grid's left-hand column. */
  heading: string;
  headingId: string;
  note?: string;
  templates: TemplateSummary[];
  /** How many images to load immediately instead of lazily. */
  eager?: number;
}

/**
 * A titled block of templates on the page grid: the heading takes the first
 * three columns, the templates fill the other nine, three columns each.
 * Every image sits in a square, flush with its bottom-left corner, so images
 * of different shapes share a baseline and a left edge with their captions.
 * Cutouts sit on a checkerboard that covers exactly the image's bounds, so
 * the transparent area reads as part of the template.
 */
export function TemplateGrid({ heading, headingId, note, templates, eager = 0 }: TemplateGridProps) {
  return (
    <section aria-labelledby={headingId} className="page-grid gap-y-8 py-10">
      <div className="col-span-4 lg:col-span-3">
        <h2 id={headingId} className="font-medium">
          {heading}
        </h2>
        <p className="text-muted">
          {templates.length} {templates.length === 1 ? "template" : "templates"}
        </p>
        {note && <p className="mt-4 max-w-[28ch] text-muted">{note}</p>}
      </div>
      <ul className="col-span-4 grid grid-cols-subgrid gap-y-12 lg:col-span-9">
        {templates.map((template, index) => (
          <li key={template.slug} className="@container col-span-2 lg:col-span-3">
            <Link
              to={`/templates/${template.slug}`}
              prefetch="intent"
              className="group block focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink"
            >
              <div className="flex aspect-square items-end">
                <img
                  src={template.thumb.src}
                  width={template.thumb.width}
                  height={template.thumb.height}
                  alt={`${template.title} mockup`}
                  loading={index < eager ? "eager" : "lazy"}
                  decoding="async"
                  // A portrait image is as tall as the square, a landscape one as wide.
                  style={{ width: `${Math.min(1, template.thumb.width / template.thumb.height) * 100}%` }}
                  className={`h-auto ${template.transparent ? "checkerboard" : ""}`}
                />
              </div>
              <h3 className="mt-3 font-medium underline-offset-4 group-hover:underline">{template.title}</h3>
              {/* Label beside value where the tile is wide enough, above it where not. */}
              <dl className="grid gap-x-3 whitespace-nowrap text-muted tabular-nums @[13.5rem]:grid-cols-[auto_1fr]">
                <dt>Template</dt>
                <dd>{formatSize(template)}</dd>
                <dt>Mockup area</dt>
                <dd>{formatSize(template.surface)}</dd>
              </dl>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
