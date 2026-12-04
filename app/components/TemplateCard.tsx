import { Link } from "react-router";

export interface TemplateCardData {
  slug: string;
  title: string;
  category: string;
  thumb: { src: string; width: number; height: number };
}

export const CATEGORY_LABELS: Record<string, string> = {
  phone: "Phone",
  laptop: "Laptop",
  tablet: "Tablet",
  print: "Print",
  outdoor: "Outdoor",
};

interface TemplateCardProps {
  template: TemplateCardData;
  /** Load the image immediately; use for cards visible without scrolling. */
  eager?: boolean;
  /** Smaller caption without the category, for dense rows. */
  compact?: boolean;
}

export function TemplateCard({ template, eager = false, compact = false }: TemplateCardProps) {
  return (
    <Link
      to={`/templates/${template.slug}`}
      prefetch="intent"
      className="group block overflow-hidden rounded-2xl bg-white ring-1 ring-zinc-950/10 transition hover:ring-zinc-950/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:bg-zinc-900 dark:ring-white/10 dark:hover:ring-white/25"
    >
      <img
        src={template.thumb.src}
        width={template.thumb.width}
        height={template.thumb.height}
        alt={`${template.title} mockup`}
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        className="h-auto w-full transition duration-300 group-hover:scale-[1.02]"
      />
      <div className={`flex items-baseline justify-between gap-3 ${compact ? "px-3 py-2.5 text-sm" : "px-4 py-3"}`}>
        <h3 className="font-medium text-zinc-950 dark:text-white">{template.title}</h3>
        {!compact && (
          <span className="text-sm text-zinc-500 dark:text-zinc-400">
            {CATEGORY_LABELS[template.category] ?? template.category}
          </span>
        )}
      </div>
    </Link>
  );
}
