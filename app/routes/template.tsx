import { data } from "react-router";

import { MockupEditor } from "~/components/MockupEditor";
import { summarize, TemplateGrid } from "~/components/TemplateGrid";
import { getTemplate, listTemplates } from "~/data/templates.server";
import { SITE_NAME } from "~/lib/site";

import type { Route } from "./+types/template";

export function loader({ params }: Route.LoaderArgs) {
  const template = getTemplate(params.slug);
  if (!template) throw data("Template not found", { status: 404 });
  const others = listTemplates()
    .filter((other) => other.slug !== template.slug)
    .map(summarize);
  return { template, others };
}

export function meta({ loaderData }: Route.MetaArgs) {
  if (!loaderData) return [{ title: `Template not found | ${SITE_NAME}` }];
  const { template } = loaderData;
  const title = `${template.title} mockup, free | ${SITE_NAME}`;
  const description = `${template.description} Add your own image and download the mockup as a PNG, free and without signing up.`;
  return [
    { title },
    { name: "description", content: description },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { property: "og:type", content: "website" },
  ];
}

export default function Template({ loaderData }: Route.ComponentProps) {
  const { template, others } = loaderData;
  return (
    <main className="pb-16">
      <MockupEditor template={template} />
      <div className="pt-16">
        <TemplateGrid heading="More templates" headingId="more-heading" templates={others} />
      </div>
    </main>
  );
}
