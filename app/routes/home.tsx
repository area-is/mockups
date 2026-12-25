import { useSyncExternalStore } from "react";
import { Link, useSearchParams } from "react-router";

import { CATEGORY_LABELS, summarize, TemplateGrid } from "~/components/TemplateGrid";
import { getTemplate, listTemplates } from "~/data/templates.server";
import { pageMeta } from "~/lib/meta";
import { SITE_DESCRIPTION, SITE_NAME, SITE_TAGLINE } from "~/lib/site";

import type { Route } from "./+types/home";

export function meta({ loaderData }: Route.MetaArgs) {
  return pageMeta({
    title: `${SITE_NAME}: ${SITE_TAGLINE}`,
    description: SITE_DESCRIPTION,
    path: "/",
    image: { ...loaderData.shareImage, alt: "A laptop on a desk showing a design" },
  });
}

export function loader() {
  const templates = listTemplates();
  const used = new Set(templates.map((template) => template.category));
  return {
    scenes: templates.filter((template) => !template.transparent).map(summarize),
    cutouts: templates.filter((template) => template.transparent).map(summarize),
    categories: Object.keys(CATEGORY_LABELS).filter((category) => used.has(category)),
    shareImage: (getTemplate("laptop-on-desk") ?? templates[0]).thumb,
  };
}

/** The loader's data is fixed at build time, so changing the filter does not refetch it. */
export const shouldRevalidate = () => false;

const subscribe = () => () => {};

/**
 * The category in the address, or null for all of them. The page is
 * prerendered without one, so the first render has to ignore it.
 */
function useCategory(categories: string[]): string | null {
  const hydrated = useSyncExternalStore(subscribe, () => true, () => false);
  const [searchParams] = useSearchParams();
  const category = searchParams.get("category");
  return hydrated && category && categories.includes(category) ? category : null;
}

export default function Home({ loaderData }: Route.ComponentProps) {
  const { categories } = loaderData;
  const category = useCategory(categories);
  const inCategory = (template: { category: string }) => !category || template.category === category;
  const scenes = loaderData.scenes.filter(inCategory);
  const cutouts = loaderData.cutouts.filter(inCategory);

  return (
    <main className="pb-16">
      <section className="page-grid pt-16 pb-16">
        <div className="col-span-4 lg:col-span-6 lg:col-start-4">
          <h1 className="font-medium">Put your design in the picture.</h1>
          <p className="max-w-[52ch]">
            Pick a template, drop in a screenshot or artwork, and download a finished mockup. It is free, there is
            nothing to sign up for, and your images never leave your browser.
          </p>
        </div>
      </section>

      <nav aria-labelledby="category-heading" className="page-grid pb-6">
        <h2 id="category-heading" className="col-span-4 font-medium lg:col-span-3">
          Category
        </h2>
        <ul className="col-span-4 -my-1 flex flex-wrap gap-x-4 lg:col-span-9">
          {[null, ...categories].map((value) => (
            <li key={value ?? "all"}>
              <Link
                to={value ? `/?category=${value}` : "/"}
                replace
                preventScrollReset
                aria-current={value === category ? "true" : undefined}
                className="block min-w-6 py-1 text-muted underline-offset-4 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink aria-[current]:text-ink aria-[current]:underline"
              >
                {value ? CATEGORY_LABELS[value] : "All"}
              </Link>
            </li>
          ))}
        </ul>
        <p role="status" className="sr-only">
          {scenes.length + cutouts.length} templates shown
        </p>
      </nav>

      {scenes.length > 0 && (
        <TemplateGrid
          heading="Scenes"
          headingId="scenes-heading"
          note="The product in a plain, quiet setting."
          templates={scenes}
          eager={3}
        />
      )}
      {cutouts.length > 0 && (
        <TemplateGrid
          heading="Cutouts"
          headingId="cutouts-heading"
          note="Transparent backgrounds, ready to place on anything."
          templates={cutouts}
        />
      )}
    </main>
  );
}
