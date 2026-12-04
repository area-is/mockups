import { summarize, TemplateGrid } from "~/components/TemplateGrid";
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
  const templates = listTemplates();
  return {
    scenes: templates.filter((template) => !template.transparent).map(summarize),
    cutouts: templates.filter((template) => template.transparent).map(summarize),
  };
}

export default function Home({ loaderData }: Route.ComponentProps) {
  return (
    <main className="pb-16">
      <section className="page-grid pt-16 pb-20">
        <div className="col-span-4 lg:col-span-6 lg:col-start-4">
          <h1 className="font-medium">Put your design in the picture.</h1>
          <p className="max-w-[52ch]">
            Pick a template, drop in a screenshot or artwork, and download a finished mockup. It is free, there is
            nothing to sign up for, and your images never leave your browser.
          </p>
        </div>
      </section>

      <TemplateGrid
        heading="Scenes"
        headingId="scenes-heading"
        note="Photographs with plain, quiet backgrounds."
        templates={loaderData.scenes}
        eager={3}
      />
      <TemplateGrid
        heading="Cutouts"
        headingId="cutouts-heading"
        note="Transparent backgrounds, ready to place on anything."
        templates={loaderData.cutouts}
      />
    </main>
  );
}
