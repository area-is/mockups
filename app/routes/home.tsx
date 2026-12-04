import { TemplateCard } from "~/components/TemplateCard";
import { listTemplates } from "~/data/templates.server";
import { SITE_DESCRIPTION, SITE_NAME, SITE_TAGLINE } from "~/lib/site";

import type { Route } from "./+types/home";

export function meta({}: Route.MetaArgs) {
  const title = `${SITE_NAME}: ${SITE_TAGLINE}`;
  return [
    { title },
    { name: "description", content: SITE_DESCRIPTION },
    { property: "og:title", content: title },
    { property: "og:description", content: SITE_DESCRIPTION },
    { property: "og:type", content: "website" },
  ];
}

export function loader() {
  return {
    templates: listTemplates().map(({ slug, title, category, thumb }) => ({ slug, title, category, thumb })),
  };
}

export default function Home({ loaderData }: Route.ComponentProps) {
  return (
    <main className="mx-auto max-w-6xl px-5 pb-20">
      <section className="max-w-2xl py-14 sm:py-20">
        <h1 className="text-4xl font-semibold tracking-tight text-balance text-zinc-950 sm:text-5xl dark:text-white">
          Put your design in the picture
        </h1>
        <p className="mt-5 text-lg text-pretty">
          Pick a template, drop in a screenshot or artwork, and download a finished mockup. It is free, there is
          nothing to sign up for, and your images never leave your browser.
        </p>
      </section>

      <section aria-labelledby="templates-heading">
        <h2 id="templates-heading" className="sr-only">
          Templates
        </h2>
        <div className="columns-1 gap-5 sm:columns-2 lg:columns-3">
          {loaderData.templates.map((template, index) => (
            <div key={template.slug} className="mb-5 break-inside-avoid">
              <TemplateCard template={template} eager={index < 3} />
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
